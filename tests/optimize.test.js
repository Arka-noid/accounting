// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../js/engine.js');
const Presets = require('../js/presets.js');
const Optimize = require('../js/optimize.js');

// The same books as engine.test.js: 12 invoices of 8 800 € and 5 400 € of expenses.
const books = {
  income: Array.from({ length: 12 }, (_, i) => ({ date: `2026-${String(i + 1).padStart(2, '0')}-15`, amount: 8800, vat: 21 })),
  expenses: [
    { date: '2026-01-01', amount: 3600, vat: 0, category: 'Home office' },
    { date: '2026-02-01', amount: 600, vat: 21, category: 'Office & fixed costs' },
    { date: '2026-04-01', amount: 600, vat: 21, category: 'Software & equipment' },
    { date: '2026-07-01', amount: 400, vat: 0, category: 'Travel' },
    { date: '2026-10-01', amount: 200, vat: 21, category: 'Project costs' }
  ]
};
const A = Engine.aggregate(books, { year: 2026 });
const P = id => Presets.preset(id);
const line = (r, key) => r.lines.find(l => l.key === key);
const item = (scn, id, o) => Optimize.items(scn, { [id]: o }).filter(x => x.id === id);

test('engine: withExpense adds to the books without changing the original', () => {
  const b = Engine.withExpense(A, 1000, 'Travel', 50);
  assert.strictEqual(b.expenses, A.expenses + 1000);
  assert.strictEqual(b.deductible, A.deductible + 500);
  assert.strictEqual(b.byCategory.Travel.amount, 1400);
  assert.strictEqual(A.byCategory.Travel.amount, 400);
  assert.strictEqual(Engine.withExpense(A, 0, 'Travel'), A);
});

test('presets: every lever and condition names something the scenario has', () => {
  for (const p of Presets.presets()) {
    const keys = new Set([...p.values.map(v => v.key), ...p.lines.map(l => l.key)]);
    for (const l of p.optimize.levers) assert.ok(p.values.some(v => v.key === l.key), `${p.id}: lever ${l.key}`);
    for (const c of p.optimize.constraints || []) for (const n of Engine.namesIn(c.expr)) assert.ok(keys.has(n), `${p.id}: ${n} in ${c.expr}`);
    // tagging lines leaves the books balanced
    const r = Engine.run(p, A);
    const total = r.net + Object.values(r.buckets).reduce((x, y) => x + y, 0);
    assert.ok(Math.abs(total - r.income) < 0.01, p.id);
  }
});

test('worth: cash plus what is set aside, at its weight', () => {
  const s = Engine.withValues(P('be-srl'), { payout_pct: 50, pension_personal: 1000 }), r = Engine.run(s, A);
  const w = Optimize.worth(r, { pension: 80, company: 70, perk: 100 });
  assert.strictEqual(w.cash, r.net);
  assert.ok(Math.abs(w.pension - 1000) < 0.01);
  assert.ok(Math.abs(w.company - line(r, 'retained').value) < 0.01);
  assert.ok(Math.abs(w.total - (r.net + 800 + 0.7 * w.company)) < 0.01);
  assert.strictEqual(Optimize.worth(r, { pension: 0, company: 0, perk: 0 }).total, r.net);
});

test('levers: ranges from the scenario\'s rules, narrowed by the user', () => {
  const ls = Optimize.levers(P('be-srl'), A, { payout_pct: { min: 20 }, ipt_premium: { on: false } });
  const by = k => ls.find(l => l.key === k);
  assert.strictEqual(by('director_pay').max, A.income);
  assert.strictEqual(by('payout_pct').min, 20);
  assert.strictEqual(by('ipt_premium').max, 0);          // no IPT maximum entered: nothing to optimise
  assert.strictEqual(by('ipt_premium').on, false);
  assert.strictEqual(by('pension_personal').max, 1350);
  const emp = Optimize.levers(P('be-employee'), A);
  assert.ok(Math.abs(emp.find(l => l.key === 'ho_month').max - 1938.44 / 12) < 1e-9);
  // a value the user adds
  const add = Optimize.levers(P('generic'), A, { accountant: { on: true, added: true } });
  assert.deepStrictEqual(add.map(l => [l.key, l.min, l.max, l.added]), [['accountant', 0, 2000, true]]);
});

test('be-srl: the best mix beats the current values and a brute-force grid', () => {
  const res = Optimize.maximize(P('be-srl'), A, { levers: { pension_personal: { on: false } } });
  assert.ok(res.best.feasible);
  assert.ok(res.best.score >= res.base.score);
  assert.ok(line(res.best.r, 'company_profit').value >= 0);
  const ctx = Optimize.context(P('be-srl'), A, {});
  let brute = -Infinity;
  for (let d = 0; d <= A.income; d += 500) for (const p of [0, 50, 100]) {
    const e = Optimize.evaluate(ctx, { vals: { director_pay: d, payout_pct: p }, items: {} });
    if (e.feasible) brute = Math.max(brute, e.score);
  }
  assert.ok(res.best.score >= brute - 20, `${res.best.score} vs ${brute}`);
});

test('be-srl: what profit kept in the company is worth decides the payout', () => {
  const lev = { director_pay: { on: false }, pension_personal: { on: false } };
  assert.strictEqual(Optimize.maximize(P('be-srl'), A, { weights: { company: 0 }, levers: lev }).values.payout_pct, 100);
  assert.strictEqual(Optimize.maximize(P('be-srl'), A, { weights: { company: 100 }, levers: lev }).values.payout_pct, 0);
});

test('be-srl: after the start-up years, finds the minimum director pay for the reduced rate', () => {
  // from 40 000 €, the best pay is the lowest that keeps the reduced corporate tax rate: min(51 000 €, taxable profit)
  const s = Engine.withValues(P('be-srl'), { company_year: 6, payout_pct: 100 });
  const res = Optimize.maximize(s, A, { levers: { director_pay: { min: 40000 }, payout_pct: { on: false }, pension_personal: { on: false } } });
  assert.strictEqual(line(res.best.r, 'reduced_ok').value, 1);
  // one step (500 €) less and the rule is no longer met
  const ctx = Optimize.context(s, A, {}), pay = res.values.director_pay;
  const less = Optimize.evaluate(ctx, { vals: { director_pay: pay - 500 }, items: {} });
  assert.strictEqual(line(less.r, 'reduced_ok').value, 0, `${pay}`);
  assert.ok(res.best.score > less.score);
});

test('pension savings in Belgium: the 30 % band beats the 25 % ceiling', () => {
  assert.strictEqual(Optimize.maximize(P('be-smart'), A, { weights: { pension: 80 } }).values.pension_personal, 1050);
  const none = Optimize.maximize(P('be-smart'), A, { weights: { pension: 0 } });
  assert.strictEqual(none.values.pension_personal, 0);
  assert.strictEqual(none.changes.length, 0);
});

test('Belgian employee: meal vouchers and home-office allowance up to their tax-free limits', () => {
  const res = Optimize.maximize(P('be-employee'), A, { levers: { pension_personal: { on: false } } });
  assert.strictEqual(res.values.mv_days, 220);
  assert.ok(Math.abs(res.values.ho_month - 1938.44 / 12) < 0.01);
  assert.ok(res.best.w.perk > 0);
  assert.ok(res.best.w.cash < res.base.w.cash, 'less cash, more value');
});

test('mixed-use expenses: the business share goes through when it saves tax', () => {
  const self = P('be-self');
  const res = Optimize.maximize(self, A, { items: item(self, 'phone', { amount: 2000, share: 50 }), levers: { pension_personal: { on: false }, plci_premium: { on: false } } });
  assert.strictEqual(res.through.length, 1);
  const saved = res.best.score - res.base.score;
  assert.ok(saved > 300 && saved < 1000, `${saved}`);   // ~ 1 000 € deducted at a marginal rate of about 50 %
  // Smart does not reimburse home-office costs: nothing to gain
  const smart = P('be-smart');
  const r2 = Optimize.maximize(smart, A, { items: item(smart, 'home', { amount: 3000 }), weights: { pension: 0 } });
  assert.strictEqual(r2.through.length, 0);
  // restaurant: 69 % deductible in Belgium, 75 % in Italy, 100 % elsewhere
  assert.strictEqual(Optimize.items(self).find(x => x.id === 'meals').ded, 69);
  assert.strictEqual(Optimize.items(P('it-ordinario')).find(x => x.id === 'meals').ded, 75);
  assert.strictEqual(Optimize.items(P('es-autonomo')).find(x => x.id === 'meals').ded, 100);
});

test('company: business share deducted, the private part only as a taxed benefit in kind', () => {
  const s = P('be-srl'), lev = { director_pay: { on: false }, payout_pct: { on: false }, pension_personal: { on: false } };
  const half = Optimize.maximize(s, A, { levers: lev, items: item(s, 'home', { amount: 6000, share: 50 }) });
  assert.strictEqual(half.through.length, 1);
  assert.ok(half.best.score - half.base.score > 500);
  // the non-deductible part of restaurant costs is added back to the company's profit
  const meals = Optimize.context(s, A, { items: item(s, 'meals', { amount: 1000 }) });
  const e = Optimize.evaluate(meals, { vals: {}, items: { meals: 1 } });
  assert.ok(Math.abs(line(e.r, 'exp_disallowed').value - 310) < 0.01);
  // 100 % private, paid by the company: taxed in full as pay, so little or nothing to gain
  const priv = Optimize.context(s, A, { items: item(s, 'car', { amount: 5000, share: 0, mode: 'company' }) });
  const off = Optimize.evaluate(priv, { vals: {}, items: { car: 0 } }), on = Optimize.evaluate(priv, { vals: {}, items: { car: 1 } });
  assert.ok(Math.abs(line(on.r, 'benefits_taxable').value - 5000) < 0.01);
  assert.ok(on.score <= off.score + 1, `${on.score - off.score}`);   // taxed as pay: no gain over paying it yourself
});

test('minIncome: the least to invoice for a target, and less than without optimising', () => {
  const target = 48000, m = Optimize.minIncome(P('be-srl'), A, target, {});
  assert.ok(m.income > 0 && m.plain > 0);
  assert.ok(m.income <= m.plain);
  assert.ok(m.res.best.feasible && m.res.best.score >= target - 1);
  const below = Optimize.maximize(P('be-srl'), A, { income: m.income - 100 });
  assert.ok(below.best.score < target, `${below.best.score}`);
  // the flat-rate regime stops at 85 000 €: a target it cannot reach is out of reach
  assert.strictEqual(Optimize.minIncome(P('it-forfettario'), A, 80000, {}).income, null);
  const f = Optimize.minIncome(P('it-forfettario'), A, 30000, {});
  assert.ok(f.income > 0 && f.income <= 85000);
});

test('marginal: the next 1 000 € invoiced, of expense and of pension saving', () => {
  const res = Optimize.maximize(P('be-self'), A, {});
  const m = Optimize.marginal(res);
  assert.ok(m.invoice.cash > 300 && m.invoice.cash < 700, `${m.invoice.cash}`);
  assert.ok(m.expense.value > 300 && m.expense.value < 700, `${m.expense.value}`);
  assert.ok(m.pension.cash > 0 && m.pension.cash < 1000);
  // not deductible in the flat-rate regime: an expense costs its full amount
  const f = Optimize.marginal(Optimize.maximize(P('it-forfettario'), A, { income: 60000 }));
  assert.ok(Math.abs(f.expense.value - 1000) < 0.01);
});

test('marginal: with mixed-use expenses, they are not counted twice', () => {
  const s = P('be-srl'), items = Optimize.items(s, { home: { amount: 6000 }, phone: { amount: 1200, mode: 'company' } });
  const m = Optimize.marginal(Optimize.maximize(s, A, { items }));
  assert.ok(m.invoice.cash > 300 && m.invoice.cash < 800, `${m.invoice.cash}`);
  assert.ok(m.expense.value > 300 && m.expense.value < 1000, `${m.expense.value}`);
});

test('curve: one lever across its range, with the conditions', () => {
  const res = Optimize.maximize(P('be-srl'), A, {});
  const pts = Optimize.curve(res, 'director_pay', 20);
  assert.strictEqual(pts.length, 21);
  assert.strictEqual(pts[0].x, 0);
  assert.strictEqual(pts[20].x, A.income);
  assert.ok(pts.some(p => p.feasible));
  assert.ok(!pts[20].feasible, 'paying out everything as pay leaves the company in loss');
  assert.ok(Math.max(...pts.filter(p => p.feasible).map(p => p.score)) <= res.best.score + 1);
  assert.deepStrictEqual(Optimize.curve(res, 'nothing'), []);
});

test('best: every scenario of a country at its own best mix', () => {
  const list = Presets.presets().filter(p => p.group === 'Belgium');
  const ranked = Optimize.best(list, A, () => ({}));
  assert.strictEqual(ranked.length, list.length);
  for (let i = 1; i < ranked.length; i++) if (ranked[i].res.best.feasible) assert.ok(ranked[i - 1].res.best.score >= ranked[i].res.best.score);
  for (const x of ranked) assert.ok(x.res.best.score >= x.res.base.score || !x.res.base.feasible, x.scn.id);
});

test('employer of record: the invoice total is the company\'s budget, not the contract salary', () => {
  const s = Engine.withValues(P('eor-be'), { contract_gross: 60000 });
  const res = Optimize.maximize(s, A, { levers: { pension_personal: { on: false }, mv_days: { on: false }, ho_month: { on: false } } });
  assert.ok(Math.abs(res.best.r.income - A.income) < 0.01);
});

test('maximize: finds a mix that needs two values to move together', () => {
  // cases the one-value-at-a-time search missed by 500 € and more
  const at = income => Engine.withIncome(Object.assign({}, A, { expenses: 6000, deductible: 6000, byCategory: {} }), income);
  // pay at the minimum for the reduced corporate tax rate, together with a higher PLCI premium
  const srl = Engine.withValues(P('be-srl'), { company_year: 6 });
  assert.ok(Optimize.maximize(srl, at(160000), {}).values.director_pay >= 51000);
  // lower pay to make room for meal vouchers out of the same small profit
  assert.strictEqual(Optimize.maximize(Engine.withValues(P('be-srl'), { company_year: 1, copyright_regime: 1 }), at(30000), {}).values.mv_days, 220);
});

test('maximize: the least cash you need is a condition', () => {
  const srl = Engine.withValues(P('be-srl'), { company_year: 1 }), w = { company: 95 };
  const free = Optimize.maximize(srl, A, { weights: w }), need = Optimize.maximize(srl, A, { weights: w, minCash: 36000 });
  assert.ok(free.best.w.cash < 30000);
  assert.ok(need.best.feasible && need.best.w.cash >= 35999.5, `${need.best.w.cash}`);
  assert.ok(need.best.score <= free.best.score);
  assert.ok(!Optimize.maximize(srl, A, { weights: w, minCash: 200000 }).best.feasible);
});

test('plan: profit waits for the reduced dividend rate, and every euro is counted once', () => {
  const srl = P('be-srl'), ways = Optimize.plan(srl, A, { years: 5, from: 1, minCash: 18000 });
  const by = id => ways.find(w => w.id === id), keep = by('keep');
  assert.deepStrictEqual(ways.map(w => w.id), ['keep', 'out', 'now', 'close']);
  assert.ok(ways.every(w => w.years.length === 5));
  assert.ok(keep.feasible && keep.years.every(y => y.cash >= 17999));
  assert.ok(keep.value > by('out').value + 5000, `${keep.value} ${by('out').value}`);
  assert.deepStrictEqual(keep.years.map(y => y.rate), [30, 30, 30, 18, 18]);
  // what was kept in years 1 to 3 comes out in year 4, at 18 %, and nothing is left
  assert.ok(keep.years[2].reserve > 0 && keep.years[2].fromReserve === 0);
  assert.ok(Math.abs(keep.years[3].fromReserve - keep.years.slice(0, 4).reduce((t, y) => t + y.kept, 0)) < 0.01);
  assert.ok(Math.abs(keep.years[3].reserveTax - keep.years[3].fromReserve * 0.18) < 0.01);
  assert.strictEqual(keep.reserve, 0);
  // the plan's figures match running each year by itself
  for (const y of keep.years) {
    const r = Engine.run(Engine.withValues(srl, Object.assign({}, y.vals, { company_year: y.year })), A);
    assert.ok(Math.abs(r.net + y.fromReserve - y.reserveTax - y.cash) < 0.01, `year ${y.year}`);
  }
  // closing the company: what is kept, less the 10 % levy
  const close = by('close'), kept = close.years.reduce((t, y) => t + y.kept, 0);
  assert.ok(Math.abs(close.closing - kept / 1.1) < 0.01);
});

test('plan: too short to reach the reduced rate, and scenarios without one', () => {
  const ways = Optimize.plan(P('be-srl'), A, { years: 2, from: 1 });
  assert.ok(ways.find(w => w.id === 'keep').years.every(y => y.rate === 30));
  assert.strictEqual(Optimize.plan(P('be-self'), A, {}), null);
  const edited = P('be-srl'); edited.values = edited.values.filter(v => v.key !== 'liq_levy_pct');
  assert.strictEqual(Optimize.plan(edited, A, {}), null);
});
