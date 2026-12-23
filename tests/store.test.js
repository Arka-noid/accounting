// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const Store = require('../js/store.js');
const Engine = require('../js/engine.js');

const memory = data => ({ getItem: k => (k in data ? data[k] : null) });

test('fresh state: demo year with every preset', () => {
  const s = Store.fresh('2026-12-10');
  assert.strictEqual(s.year, 2026);
  assert.ok(s.demo);
  const a = Engine.aggregate(s, { year: 2026 });
  assert.strictEqual(a.income, 105600);
  assert.strictEqual(a.expenses, 5400);
  assert.strictEqual(a.unpaidCount, 2);
  assert.deepStrictEqual(s.scenarios.map(x => x.id), ['be-smart', 'be-self', 'be-self-side', 'be-employee', 'be-srl', 'eor-be', 'es-autonomo', 'es-sl', 'eor-es', 'it-forfettario', 'it-ordinario', 'it-srl', 'eor-it', 'generic']);
});

test('migration from the first version keeps invoices and expenses', () => {
  const old = {
    inputs: {
      invoices: [{ client: 'ACME', month: 3, amount: 1000, vat: 21 }, { client: 'Beta', month: 13, amount: 500, vat: 6 }],
      expenses: [
        { label: 'Rent share', amount: 3600, category: 'structural', smartReimbursed: false },
        { label: 'Laptop', amount: 1200, category: 'structural', deductiblePct: 50 },
        { label: 'Train', amount: 200, category: 'direct' }
      ]
    },
    templates: [{ id: 'be-smart', builtin: true, modified: true }, { id: 'x', builtin: false }]
  };
  const s = Store.load(memory({ [Store.OLD_KEY]: JSON.stringify(old) }), '2026-12-10');
  assert.deepStrictEqual(s.income.map(x => [x.date, x.client, x.amount, x.vat, x.paid]), [['2026-03-15', 'ACME', 1000, 21, true], ['2026-12-15', 'Beta', 500, 6, true]]);
  assert.deepStrictEqual(s.expenses.map(x => [x.description, x.category, x.deductiblePct]), [['Rent share', 'Home office', 100], ['Laptop', 'Office & fixed costs', 50], ['Train', 'Project costs', 100]]);
  assert.ok(!s.demo);
  assert.match(s.notice, /2 edited or custom template/);
  assert.strictEqual(s.scenarios.length, 14);
});

test('repair adds missing presets and settings without dropping data', () => {
  const s = Store.load(memory({ [Store.KEY]: JSON.stringify({ income: [{ date: '2026-01-01', amount: 5 }], expenses: [], scenarios: [{ id: 'mine', name: 'Mine', lines: [] }], active: 'gone' }) }), '2026-12-10');
  assert.strictEqual(s.income.length, 1);
  assert.ok(s.income[0].id);
  assert.strictEqual(s.scenarios[0].id, 'mine');
  assert.strictEqual(s.scenarios.length, 15);
  assert.strictEqual(s.active, 'mine');
  assert.ok(s.settings.categories.includes('Home office'));
});

test('repair moves ready-made scenarios into their current group, keeping edits', () => {
  const Presets = require('../js/presets.js');
  const old = Object.assign(Presets.preset('eor-es'), { group: 'Employer of record', edited: true });
  old.values.find(v => v.key === 'eor_fee_month').value = 450;
  const mine = { id: 'my-x', name: 'Mine', group: 'My scenarios', values: [], lines: [] };
  const s = Store.load(memory({ [Store.KEY]: JSON.stringify({ income: [], expenses: [], scenarios: [old, mine], active: 'eor-es' }) }), '2026-12-10');
  const es = s.scenarios.find(x => x.id === 'eor-es');
  assert.strictEqual(es.group, 'Spain');
  assert.strictEqual(es.edited, true);
  assert.strictEqual(es.values.find(v => v.key === 'eor_fee_month').value, 450);
  assert.strictEqual(s.scenarios.find(x => x.id === 'my-x').group, 'My scenarios');
  assert.ok(s.scenarios.every(x => !x.preset || x.group !== 'Employer of record'));
});

test('entries: hours × rate, foreign currency converted to EUR, VAT treatment', () => {
  // 80 hours at 55 €/h, domestic client: 4 400 € and 21 % VAT
  const a = Store.finishEntry({ hours: 80, hourlyRate: 55, amountCur: 0, currency: 'EUR', vat: 21, vatRule: 'domestic' }, 'income');
  assert.deepStrictEqual([a.amountCur, a.amount, a.fx, a.vat], [4400, 4400, 1, 21]);
  // 80 hours at 60 $/h to a US company at 0.86 €/$: 4 800 $ = 4 128 €, no EU VAT
  const b = Store.finishEntry({ hours: 80, hourlyRate: 60, currency: 'USD', fx: 0.86, vat: 21, vatRule: 'non_eu' }, 'income');
  assert.deepStrictEqual([b.amountCur, b.amount, b.vat], [4800, 4128, 0]);
  // an expense in USD
  const c = Store.finishEntry({ amountCur: 20, currency: 'USD', fx: 0.86, vat: 0 }, 'expenses');
  assert.strictEqual(c.amount, 17.2);
  // the books add up in EUR, and VAT is only on domestic sales
  const A = Engine.aggregate({ income: [a, b].map((x, i) => Object.assign(x, { date: '2026-0' + (i + 1) + '-10' })), expenses: [] }, { year: 2026 });
  assert.strictEqual(A.income, 8528);
  assert.strictEqual(A.hours, 160);
  assert.strictEqual(A.vat, 924);
  assert.deepStrictEqual([A.quarters[0].domestic, A.quarters[0].nonEu, A.quarters[0].collected], [4400, 4128, 924]);
});

test('repair: calculations are in EUR, and remembered exchange rates survive', () => {
  const s = Store.load(memory({ [Store.KEY]: JSON.stringify({ income: [], expenses: [], scenarios: [], settings: { currency: 'USD', fx: { USD: 0.9 } } }) }), '2026-12-10');
  assert.strictEqual(s.settings.currency, 'EUR');
  assert.deepStrictEqual(s.settings.fx, { USD: 0.9 });
});

test('repair: comparison settings and regime details follow the preset, the ticked value stays', () => {
  const S = Store.fresh('2026-12-10');
  delete S.settings.compare;
  const v = S.scenarios.find(s => s.id === 'eor-es').values.find(x => x.key === 'beckham');
  v.value = 1; delete v.years; v.note = 'old note';
  S.scenarios.find(s => s.id === 'eor-es').edited = true;   // ticking a regime marks the scenario edited
  const r = Store.repair(JSON.parse(JSON.stringify(S)), '2026-12-10');
  assert.deepStrictEqual(r.settings.compare, { hours: 0, target: 3000, picked: [], colors: {} });
  const w = r.scenarios.find(s => s.id === 'eor-es').values.find(x => x.key === 'beckham');
  assert.strictEqual(w.value, 1);
  assert.strictEqual(w.years, 6);
  assert.notStrictEqual(w.note, 'old note');
});

test('repair: an unedited preset follows the updated one, an edited one is kept', () => {
  const Presets = require('../js/presets.js'), Store = require('../js/store.js');
  const s = Store.fresh('2026-06-01');
  const a = s.scenarios.find(x => x.id === 'be-self'), b = s.scenarios.find(x => x.id === 'es-autonomo');
  a.values = a.values.filter(v => v.key !== 'starter');         // an old saved copy without the new regime
  b.values = b.values.filter(v => v.key !== 'tarifa_plana'); b.edited = true;
  Store.repair(s, '2026-06-01');
  assert.ok(s.scenarios.find(x => x.id === 'be-self').values.some(v => v.key === 'starter'));
  assert.ok(!s.scenarios.find(x => x.id === 'es-autonomo').values.some(v => v.key === 'tarifa_plana'));
  assert.ok(Presets.presets().length === s.scenarios.length);
});

test('optimise settings: defaults, and wrong values put back', () => {
  const s = Store.load(memory({}), '2026-12-10');
  assert.deepStrictEqual(s.settings.optimize, { mode: 'max', invoice: 0, target: 3000, weights: { pension: 80, company: 70, perk: 100 }, need: 0, years: 5, from: 1, items: {}, levers: {}, curve: '' });
  const t = Store.load(memory({ [Store.KEY]: JSON.stringify({ income: [], expenses: [], scenarios: [], settings: { compare: { target: 4000 }, optimize: { mode: 'min', invoice: -5, weights: { pension: 150, company: 'x' }, items: { home: { amount: 1200 } }, levers: [] } } }) }), '2026-12-10');
  assert.deepStrictEqual(t.settings.optimize, { mode: 'min', invoice: 0, target: 4000, weights: { pension: 100, company: 70, perk: 100 }, need: 0, years: 5, from: 1, items: { home: { amount: 1200 } }, levers: {}, curve: '' });
});

test('repair gives an edited preset what the optimiser needs, keeping the user\'s own tags', () => {
  const Presets = require('../js/presets.js');
  const old = Object.assign(Presets.preset('be-srl'), { edited: true });
  delete old.optimize;
  for (const l of old.lines) delete l.worth;
  old.lines.find(l => l.key === 'retained').worth = '';      // the user said: worth nothing to me
  const s = Store.load(memory({ [Store.KEY]: JSON.stringify({ income: [], expenses: [], scenarios: [old], active: 'be-srl' }) }), '2026-12-10');
  const srl = s.scenarios.find(x => x.id === 'be-srl');
  assert.ok(srl.optimize.levers.some(l => l.key === 'director_pay'));
  assert.strictEqual(srl.lines.find(l => l.key === 'pension_paid').worth, 'pension');
  assert.strictEqual(srl.lines.find(l => l.key === 'retained').worth, '');
});

test('repair: reminder settings get defaults and keep valid choices', () => {
  const s = Store.repair({ settings: { reminders: { on: false, lead: [7, 5, 1, 1, '3'], notify: true } } }, '2026-12-10');
  assert.deepStrictEqual(s.settings.reminders, { on: false, lead: [7, 3, 1], auto: false, notify: true });
  assert.deepStrictEqual(s.calDone, {});
  assert.deepStrictEqual(Store.repair({}, '2026-12-10').settings.reminders, { on: true, lead: [7, 1, 0], auto: false, notify: false });
});

test('repair: an edited Belgian company gets the corrected dividend year and tax-free amount, and keeps its own figures', () => {
  const Presets = require('../js/presets.js'), Engine = require('../js/engine.js');
  const old = Object.assign(Presets.preset('be-srl'), { edited: true });
  const v = (s, k) => s.values.find(x => x.key === k);
  old.values = old.values.filter(x => !['div_reduced_year', 'liq_levy_pct'].includes(x.key));
  v(old, 'exempt').value = 11180; v(old, 'director_pay').value = 33000; v(old, 'company_year').value = 3;
  old.lines.find(l => l.key === 'dividend_tax').calc.rate = 'if(company_year >= 3, div_reduced, div_standard)';
  const s = Store.repair({ income: [], expenses: [], scenarios: [JSON.parse(JSON.stringify(old))], active: 'be-srl' }, '2026-12-10');
  const srl = s.scenarios.find(x => x.id === 'be-srl');
  assert.strictEqual(v(srl, 'exempt').value, 11550);
  assert.strictEqual(v(srl, 'director_pay').value, 33000);
  const r = Engine.run(srl, Engine.aggregate({ income: [{ date: '2026-03-01', amount: 90000 }], expenses: [] }, { year: 2026 }));
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.lines.find(l => l.key === 'dividend_tax').rule.rate, 30);
  // a figure the user changed is left alone
  v(old, 'exempt').value = 12000;
  assert.strictEqual(v(Store.repair({ income: [], expenses: [], scenarios: [old], active: 'be-srl' }, '2026-12-10').scenarios.find(x => x.id === 'be-srl'), 'exempt').value, 12000);
});
