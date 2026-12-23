// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../js/engine.js');
const Presets = require('../js/presets.js');

const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a.toFixed(2)} != ${b}`);
const P = Object.fromEntries(Presets.presets().map(p => [p.id, p]));

// 12 invoices of 8 800 € and 5 400 € of expenses: the inputs the figures below were checked on.
const books = {
  income: Array.from({ length: 12 }, (_, i) => ({ date: `2026-${String(i + 1).padStart(2, '0')}-15`, amount: 8800, vat: 21, paid: i < 10 })),
  expenses: [
    { date: '2026-01-01', amount: 3600, vat: 0, category: 'Home office' },
    { date: '2026-02-01', amount: 600, vat: 21, category: 'Office & fixed costs' },
    { date: '2026-04-01', amount: 600, vat: 21, category: 'Software & equipment' },
    { date: '2026-07-01', amount: 400, vat: 0, category: 'Travel' },
    { date: '2026-10-01', amount: 200, vat: 21, category: 'Project costs' }
  ]
};
const A = Engine.aggregate(books, { year: 2026 });
const run = (id, values) => {
  const s = JSON.parse(JSON.stringify(P[id]));
  for (const [k, v] of Object.entries(values || {})) s.values.find(x => x.key === k).value = v;
  return Engine.run(s, A);
};
const line = (r, key) => r.lines.find(l => l.key === key);

// ---------- formulas ----------
test('formulas: precedence, functions, comparisons', () => {
  const f = (s, v) => Engine.compile(s)(v || {});
  assert.strictEqual(f('1 + 2 * 3'), 7);
  assert.strictEqual(f('(1 + 2) * 3'), 9);
  assert.strictEqual(f('-2 * -3'), 6);
  assert.strictEqual(f('10 / 4'), 2.5);
  assert.strictEqual(f('10 / 0'), 0);
  assert.strictEqual(f('min(3, 1, 2) + max(4, 5)'), 6);
  assert.strictEqual(f('min(1,5)'), 1);
  assert.strictEqual(f('if(a >= 3, 18, 30)', { a: 3 }), 18);
  assert.strictEqual(f('if(a >= 3, 18, 30)', { a: 2 }), 30);
  assert.strictEqual(f('or(a < 1, b == 2) + and(1, 0) + not(0)', { a: 5, b: 2 }), 2);
  assert.strictEqual(f('round(2.6) + abs(-1)'), 4);
});

test('formulas: errors are reported, not thrown at load', () => {
  assert.throws(() => Engine.compile('1 +'), /ends too early/);
  assert.throws(() => Engine.compile('foo(1)'), /Unknown function/);
  assert.throws(() => Engine.compile('2 $ 3'), /Unexpected/);
  assert.throws(() => Engine.compile('x * 2')({}), /Unknown name "x"/);
  assert.deepStrictEqual(Engine.namesIn('min(a, b) * c + if(d, 1, 2)'), ['a', 'b', 'c', 'd']);
  assert.strictEqual(Engine.num('6,5', {}), 6.5);
});

// ---------- engine ----------
test('engine: running total, subtotal, info, buckets', () => {
  const s = { values: [{ key: 'rate', value: 10 }], lines: [
    { key: 'in', effect: 'add', bucket: 'income', calc: { type: 'fixed', amount: 1000 } },
    { key: 'fee', effect: 'subtract', bucket: 'fees', calc: { type: 'percent', rate: 'rate' } },
    { key: 'left', effect: 'subtotal' },
    { key: 'note', effect: 'info', calc: { type: 'formula', expr: 'left * 2' } },
    { key: 'monthly', effect: 'subtract', bucket: 'tax', calc: { type: 'fixed', amount: 10, per: 'month' } }
  ] };
  const r = Engine.run(s, Engine.aggregate({}, {}));
  assert.strictEqual(line(r, 'fee').value, 100);       // percent of the running total by default
  assert.strictEqual(line(r, 'left').value, 900);
  assert.strictEqual(line(r, 'note').value, 1800);
  assert.strictEqual(r.net, 780);
  assert.deepStrictEqual([r.income, r.buckets.fees, r.buckets.tax], [1000, 100, 120]);
});

test('engine: percent limits, progressive and band scales, allowance and stacking', () => {
  const L = calc => Engine.run({ lines: [{ key: 'x', effect: 'info', calc }] }, Engine.aggregate({}, {})).lines[0].value;
  assert.strictEqual(L({ type: 'percent', rate: 10, base: 50, minBase: 100 }), 10);
  assert.strictEqual(L({ type: 'percent', rate: 10, base: 5000, maxBase: 1000 }), 100);
  assert.strictEqual(L({ type: 'percent', rate: 10, base: 5000, cap: 300 }), 300);
  const br = [[10000, 10], [null, 20]];
  assert.strictEqual(L({ type: 'scale', base: 20000, brackets: br }), 3000);
  assert.strictEqual(L({ type: 'scale', base: 20000, brackets: br, allowance: 10000 }), 2000);   // tax(base) − tax(allowance)
  assert.strictEqual(L({ type: 'scale', base: 5000, brackets: br, stackOn: 10000 }), 1000);     // taxed above other income
  near(L({ type: 'scale', base: 1000, brackets: br, surcharge: 10 }), 110, 1e-9);
  assert.strictEqual(L({ type: 'scale', mode: 'band', base: 1500, brackets: [[1000, 5], [2000, 7], [null, 9]] }), 7);
  assert.strictEqual(L({ type: 'scale', mode: 'band', base: 9999, brackets: [[1000, 5], [null, 9]] }), 9);
});

test('engine: each line reports the rate it applied', () => {
  const R = calc => Engine.run({ values: [{ key: 'r', value: 12.5 }], lines: [{ key: 'x', effect: 'info', calc }] }, Engine.aggregate({}, {})).lines[0].rule;
  assert.deepStrictEqual(R({ type: 'percent', rate: 'r', base: 1000 }), { rate: 12.5, base: 1000 });
  assert.deepStrictEqual(R({ type: 'percent', rate: 10, base: 5000, cap: 300 }), { rate: 10, base: 5000, capped: true });
  const br = [[10000, 10], [null, 20]];
  assert.deepStrictEqual(R({ type: 'scale', base: 20000, brackets: br }), { base: 20000, marginal: 20, average: 15 });
  assert.strictEqual(R({ type: 'scale', base: 5000, brackets: br, stackOn: 10000 }).marginal, 20);   // stacked on other income
  assert.strictEqual(R({ type: 'scale', base: 5000, brackets: br, allowance: 6000 }).marginal, 0);   // below the allowance
  assert.strictEqual(R({ type: 'scale', mode: 'band', base: 1500, brackets: [[1000, 5], [null, 9]] }), null);   // a band is an amount, not a rate
  assert.strictEqual(R({ type: 'formula', expr: '1 + 1' }), null);
  assert.strictEqual(line(run('be-smart'), 'employee_soc').rule.rate, 13.07);
});

test('engine: bracket limits and rates may be formulas', () => {
  const values = [{ key: 'band', value: 10000 }, { key: 'low', value: 10 }, { key: 'high', value: 20 }];
  const R = calc => Engine.run({ values, lines: [{ key: 'x', effect: 'info', calc }] }, Engine.aggregate({}, {})).lines[0];
  const l = R({ type: 'scale', base: 20000, brackets: [['band', 'low'], [null, 'high']] });
  assert.strictEqual(l.value, 3000);
  assert.deepStrictEqual(l.rule, { base: 20000, marginal: 20, average: 15 });
  assert.strictEqual(R({ type: 'scale', base: 20000, brackets: [['band * 0', 'low'], [null, 'high + 5']] }).value, 5000);   // a limit of 0: all at the second rate
  assert.strictEqual(R({ type: 'scale', mode: 'band', base: 500, brackets: [['band / 10', 'low * 2'], [null, 0]] }).value, 20);
});

test('presets: corporate tax, dividend withholding and contributions report the rate they apply', () => {
  const srl = run('be-srl');
  assert.strictEqual(line(srl, 'corporate_tax').rule.marginal, 20);                    // reduced rate on the first 100 000 €
  assert.strictEqual(line(srl, 'dividend_tax').rule.rate, 18);                         // VVPRbis rate (art. 269 CIR 92)
  // the third financial year after the one of the contribution is the company's fourth (Doc. 56 1378/027, case 5)
  for (const y of [1, 2, 3]) assert.strictEqual(line(run('be-srl', { company_year: y }), 'dividend_tax').rule.rate, 30);
  assert.strictEqual(line(run('be-srl', { company_year: 4 }), 'dividend_tax').rule.rate, 18);
  assert.strictEqual(line(run('be-srl', { director_pay: 0, company_year: 6 }), 'corporate_tax').rule.marginal, 25);   // no minimum pay: standard rate
  const it = run('it-srl');
  for (const [k, rate] of [['ires', 24], ['irap', 3.9], ['dividend_tax', 26]]) assert.strictEqual(line(it, k).rule.rate, rate, k);
  // every tax line shows a rate, except these: the tax after credits (the line above it shows the scale) and tax paid abroad
  const noRate = ['irpef', 'foreign_tax', 'foreign_credit'];
  for (const p of Presets.presets())
    for (const l of run(p.id).lines.filter(l => l.bucket === 'tax' && l.effect === 'subtract' && l.value > 0 && !l.rule && !noRate.includes(l.key)))
      assert.fail(`${p.id}: ${l.key} is a tax but shows no rate`);
});

test('engine: circular rules converge', () => {
  // Contribution of 20 % on what is left after the contribution: x = 0.2 (1000 − x) → x = 166.67
  const r = Engine.run({ lines: [
    { key: 'in', effect: 'add', bucket: 'income', calc: { type: 'fixed', amount: 1000 } },
    { key: 'c', effect: 'subtract', bucket: 'social', calc: { type: 'percent', rate: 20, base: 'net' } },
    { key: 'net', effect: 'subtotal' }
  ] }, Engine.aggregate({}, {}));
  assert.ok(r.converged);
  near(line(r, 'c').value, 166.67, 0.01);
});

test('engine: a bad line shows an error and the rest still runs', () => {
  const r = Engine.run({ lines: [
    { key: 'in', effect: 'add', bucket: 'income', calc: { type: 'fixed', amount: 100 } },
    { key: 'bad', effect: 'subtract', bucket: 'tax', calc: { type: 'formula', expr: 'nope * 2' } },
    { key: 'in', effect: 'add', bucket: 'income', calc: { type: 'fixed', amount: 1 } }
  ] }, Engine.aggregate({}, {}));
  assert.strictEqual(r.net, 101);
  assert.match(line(r, 'bad').error, /Unknown name "nope"/);
  assert.ok(r.errors.some(e => /used twice/.test(e)));
});

// ---------- bookkeeping ----------
test('aggregate: year filter, categories, months, VAT per quarter, unpaid', () => {
  assert.strictEqual(A.income, 105600);
  assert.strictEqual(A.expenses, 5400);
  assert.strictEqual(A.byCategory['Home office'].amount, 3600);
  assert.strictEqual(A.months[0].income, 8800);
  assert.strictEqual(A.months[0].expenses, 3600);
  near(A.quarters[0].collected, 3 * 8800 * 0.21, 0.001);
  near(A.quarters[0].deductible, 600 * 0.21, 0.001);
  near(A.quarters[1].due, 3 * 1848 - 126, 0.001);
  near(A.unpaid, 2 * 8800 * 1.21, 0.001);
  assert.strictEqual(Engine.aggregate(books, { year: 2025 }).income, 0);
  const half = Engine.aggregate(books, { year: 2026, project: true, today: '2026-07-02' });
  near(half.factor, 2, 0.02);
  assert.strictEqual(Engine.aggregate(books, { year: 2026, project: true, today: '2027-03-01' }).factor, 1);
});

// ---------- presets ----------
// These figures were produced by the previous, hand-coded models on the same inputs.
test('presets reproduce the reference figures', () => {
  near(run('be-self').net, 48080.21);
  near(run('be-srl').net, 59475.19);
  near(run('es-autonomo').net, 61659.48);
  near(run('es-sl').net, 65687.35);
  near(run('generic').net, 57966.67);
  near(run('be-self', { other_income: 30000 }).net, 39123.24);
  near(run('be-srl', { company_year: 1 }).net, 55125.72);
  near(run('es-autonomo', { children: 2 }).net, 62628.48);
  near(run('es-autonomo', { tarifa_plana: 1 }).net, 65082.98);
});

test('every preset: no errors, converges, and the buckets add up to what was invoiced', () => {
  for (const id of Object.keys(P)) {
    const r = run(id), b = r.buckets;
    assert.deepStrictEqual(r.errors, [], id);
    assert.ok(r.converged, id);
    near(r.net + b.expenses + b.social + b.tax + b.fees + b.retained, r.income, 0.01);
    assert.strictEqual(r.income, 105600, id);
  }
});

test('Smart: matches the worked example in Smart\'s guide (1 000 € invoiced → 468 € net)', () => {
  const r = Engine.run(P['be-smart'], Engine.aggregate({ income: [{ date: '2026-03-01', amount: 1000 }], expenses: [] }, { year: 2026 }));
  near(line(r, 'smart_fee').value, 65, 0.01);
  near(line(r, 'salary_budget').value, 935, 0.01);
  near(line(r, 'employer_costs').value, 332, 1);
  near(line(r, 'gross').value, 603, 1);
  near(line(r, 'employee_soc').value, 78, 1);
  const taxable = line(r, 'taxable').value;
  near(taxable - taxable * 0.11, 468, 2);             // the guide's example withholds 11 %
  assert.strictEqual(line(r, 'withholding_rate').value, 11.11);
});

test('Smart: reimbursed expenses are tax-free, others come out of your net', () => {
  const r = run('be-smart');
  assert.strictEqual(line(r, 'reimbursed').value, 1800);
  assert.strictEqual(line(r, 'not_reimbursed').value, 3600);
  near(line(r, 'gross').value, (105600 * 0.935 - 1800) / 1.55, 0.01);
});

// ---------- Italy ----------
const small = Engine.aggregate({ income: [{ date: '2026-05-01', amount: 50000 }], expenses: [{ date: '2026-05-01', amount: 2000, category: 'Travel' }] }, { year: 2026 });
const runOn = (id, a, values) => {
  const s = JSON.parse(JSON.stringify(P[id]));
  for (const [k, v] of Object.entries(values || {})) s.values.find(x => x.key === k).value = v;
  return Engine.run(s, a);
};

test('Italy, flat-rate regime: 78 % of revenue, INPS 26.07 % deducted, 15 % or 5 % substitute tax', () => {
  const r = runOn('it-forfettario', small);
  assert.strictEqual(line(r, 'within_limit').value, 1);
  near(line(r, 'flat_income').value, 39000, 0.01);
  near(line(r, 'inps').value, 39000 * 0.2607, 0.01);
  near(line(r, 'substitute_tax').value, (39000 - 39000 * 0.2607) * 0.15, 0.01);
  near(r.net, 50000 - 39000 * 0.2607 - (39000 - 39000 * 0.2607) * 0.15 - 2000 - 1000 - 24, 0.01);
  near(line(runOn('it-forfettario', small, { startup: 1 }), 'substitute_tax').value, (39000 - 39000 * 0.2607) * 0.05, 0.01);
  assert.strictEqual(line(run('it-forfettario'), 'within_limit').value, 0);   // 105 600 € is above the 85 000 € limit
});

test('Italy: IRPEF 23 / 33 / 43 % and the tax credits of art. 13 TUIR', () => {
  // Ordinary regime on 50 000 € - 2 000 € expenses - 2 000 € accountant = 46 000 €
  const r = runOn('it-ordinario', small);
  const taxable = 46000 * (1 - 0.2607);
  near(line(r, 'taxable').value, taxable, 0.01);
  near(line(r, 'irpef_gross').value, 28000 * 0.23 + (taxable - 28000) * 0.33, 0.01);
  near(line(r, 'self_credit').value, 500 * (50000 - taxable) / 22000, 0.01);
  near(line(r, 'surcharges').value, taxable * 0.0253, 0.01);
  near(run('it-ordinario').net, 47344.82);
  near(run('it-srl').net, 50561.33);
  near(line(run('it-srl'), 'work_credit').value, 1910 * (50000 - 35504.45) / 22000, 0.01);
});

// ---------- employed through an employer of record ----------
test('EOR, Belgium: employer contributions and the fee come out of the budget, then Belgian payroll', () => {
  const r = run('eor-be');
  const gross = (105600 - 12 * 520) / 1.27;
  near(line(r, 'gross').value, gross, 0.01);
  near(line(r, 'employee_soc').value, gross * 0.1307, 0.01);
  assert.strictEqual(line(r, 'special_soc').value, 731.28);
  near(r.net, 44225.38);
  // A contract gross salary sets the budget instead of the income entries.
  const c = run('eor-be', { contract_gross: 60000 });
  near(line(c, 'gross').value, 60000, 0.01);
  near(c.income, 60000 * 1.27 + 12 * 520, 0.01);
  // Expat regime: 35 % free of income tax, 30 % free of social contributions.
  const x = run('eor-be', { expat_regime: 1 });
  const g = line(x, 'gross').value;
  near(line(x, 'tax_exempt').value, g * 0.35, 0.01);
  near(line(x, 'employee_soc').value, g * 0.7 * 0.1307, 0.01);
  near(line(x, 'employer_costs').value, g * 0.7 * 0.27, 0.01);
});

test('EOR, Spain: capped social security, solidarity contribution, ordinary IRPF or the Beckham law', () => {
  const r = run('eor-es');
  const gross = line(r, 'gross').value, max = 61214.40;
  const solidarity = (max * 0.1) * 0.0115 + (gross - max * 1.1) * 0.0125;
  near(line(r, 'solidarity').value, solidarity, 0.01);
  near(line(r, 'employer_costs').value, max * 0.3215 + solidarity * 0.8333, 0.01);
  near(line(r, 'employee_soc').value, max * 0.065 + solidarity * 0.1667, 0.01);
  near(r.net, 52566.04);
  const b = run('eor-es', { beckham: 1 });
  near(line(b, 'beckham_tax').value, line(b, 'gross').value * 0.24, 0.01);
  assert.strictEqual(line(b, 'irpf_state').value, 0);
  near(b.net, 56399.63);
});

test('EOR, Italy: TFR set aside, INPS, IRPEF with surcharges, the regime for people moving to Italy', () => {
  const r = run('eor-it');
  const gross = (105600 - 12 * 520) / (1 + 0.30 + 0.0691);
  near(line(r, 'gross').value, gross, 0.01);
  near(line(r, 'tfr').value, gross * 0.0691, 0.01);
  near(r.buckets.retained, gross * 0.0691, 0.01);
  near(line(r, 'employee_soc').value, gross * 0.0919 + (gross - 56224) * 0.01, 0.01);
  near(r.net, 43608.72);
  const x = run('eor-it', { impatriati: 1 });
  near(line(x, 'impatriati_exempt').value, line(x, 'employment_income').value * 0.5, 0.01);
  // Low pay: the tax-free bonus of the tax wedge cut
  const low = runOn('eor-it', Engine.aggregate({ income: [{ date: '2026-01-01', amount: 30000 }] }, { year: 2026 }));
  near(line(low, 'cuneo_bonus').value, line(low, 'employment_income').value * 0.048, 0.01);
});

test('special tax regimes are optional: off by default, with requirements and known sources', () => {
  const found = [];
  for (const p of Object.values(P)) for (const v of p.values) {
    if (!Array.isArray(v.requires)) continue;
    found.push(p.id + ':' + v.key);
    assert.strictEqual(v.unit, 'yesno', v.key);
    assert.strictEqual(v.value, 0, `${p.id}: ${v.key} must be off by default`);
    assert.ok(v.requires.length >= 3 && v.note, v.key);
    assert.ok(v.sources.length && v.sources.every(k => Presets.SOURCES[k]), v.key);
    assert.ok(v.sources.some(k => Presets.SOURCES[k].k === 'official'), `${v.key} cites an official source`);
  }
  assert.deepStrictEqual(found.sort(), ['be-employee:expat_regime', 'be-self:starter', 'be-srl:copyright_regime', 'eor-be:expat_regime', 'eor-es:beckham', 'eor-it:impatriati', 'es-autonomo:tarifa_plana', 'it-forfettario:startup', 'it-ordinario:impatriati', 'it-srl:impatriati']);
  // The Belgian regime needs 70 000 € of gross pay: below that, ticking it changes nothing.
  const low = run('eor-be', { contract_gross: 50000, expat_regime: 1 });
  assert.strictEqual(line(low, 'expat_ok').value, 0);
  near(low.net, run('eor-be', { contract_gross: 50000 }).net, 0.01);
});

test('comparisons: the income needed for a target net, and the first five years', () => {
  const Store = require('../js/store.js');
  const S = Store.fresh('2026-12-10'), a = Engine.aggregate(S, { year: 2026, project: true, today: '2026-12-10' });
  for (const scn of S.scenarios) {
    const need = Engine.solveIncome(scn, a, 36000);
    assert.ok(need, scn.id);
    assert.ok(Math.abs(need.net - 36000) < 5, scn.id + ' reaches the target: ' + need.net);
    assert.ok(Math.abs(Engine.runAt(scn, a, need.x).net - need.net) < 0.01, scn.id);
  }
  // an employer-of-record contract salary is what the solver changes
  const eor = Engine.withValues(S.scenarios.find(s => s.id === 'eor-be'), { contract_gross: 60000 });
  const need = Engine.solveIncome(eor, a, 36000);
  assert.ok(need.income > need.x, 'the client pays more than the gross salary');
  // Belgian SRL: 30 % dividend withholding in the first three years, the reduced rate from year 4
  const srl = Engine.overYears(S.scenarios.find(s => s.id === 'be-srl'), a, 5).map(r => r.net);
  assert.ok(srl[0] === srl[2] && srl[3] > srl[2] && srl[3] === srl[4], srl.join(' '));
  // a ticked regime ends after its legal duration (Beckham: 6 years)
  const es = Engine.withValues(S.scenarios.find(s => s.id === 'eor-es'), { beckham: 1, contract_gross: 120000 });
  const ys = Engine.overYears(es, a, 7).map(r => r.net);
  assert.ok(ys[5] > ys[6] + 1000, 'the regime stops in year 7: ' + ys.join(' '));
  // every regime has a legal duration, except copyright income, which has none
  for (const s of S.scenarios) for (const v of s.values) if (v.requires && v.key !== 'copyright_regime') assert.ok(v.years > 0, s.id + ' ' + v.key);
});

test('Belgium, side activity: no contributions below the threshold, 20.5 % above, no minimum base', () => {
  const on = amount => Engine.aggregate({ income: [{ date: '2026-03-01', amount }], expenses: [] }, { year: 2026 });
  const low = runOn('be-self-side', on(1500), { accountant: 0 });
  assert.strictEqual(line(low, 'social').value, 0);
  const mid = runOn('be-self-side', on(10000), { accountant: 0 });
  near(line(mid, 'social').value, (10000 - line(mid, 'social').value) * 0.205 * 1.0405, 0.5);
  const main = runOn('be-self', on(10000), { accountant: 0 });
  assert.ok(line(main, 'social').value > line(mid, 'social').value, 'a main activity pays at least the minimum base');
});

test('Belgium, starter: ticking the regime lowers the minimum base, never raises the bill', () => {
  const small = Engine.aggregate({ income: [{ date: '2026-03-01', amount: 6000 }], expenses: [] }, { year: 2026 });
  const normal = runOn('be-self', small), starter = runOn('be-self', small, { starter: 1 });
  near(line(normal, 'social').value, 17374.08 * 0.205 * 1.0405, 0.01);
  near(line(starter, 'social').value, 8972.07 * 0.205 * 1.0405, 0.01);
  near(run('be-self').net, 48080.21);                      // off by default: unchanged
});

test('Belgium, employee: employer costs, ONSS, tax and the special contribution', () => {
  const r = run('be-employee');
  near(line(r, 'gross').value, 105600 / 1.27, 0.01);
  near(line(r, 'employee_soc').value, line(r, 'gross').value * 0.1307, 0.01);
  assert.ok(r.net > 0 && r.net < line(r, 'gross').value);
  const x = run('be-employee', { expat_regime: 1 });
  assert.ok(x.net > r.net, 'the expat regime raises what you keep');
  assert.strictEqual(line(x, 'expat_ok').value, 1);
});

test('Italy, company SRL: the regime for people moving to Italy exempts part of the director fee', () => {
  const off = run('it-srl'), on = run('it-srl', { impatriati: 1 });
  near(line(on, 'impatriati_exempt').value, line(on, 'taxable').value === 0 ? 0 : (40000 - line(on, 'gs_personal').value) * 0.5, 0.01);
  assert.ok(on.net > off.net);
});

test('Spain, tarifa plana is an optional regime', () => {
  assert.ok(run('es-autonomo', { tarifa_plana: 1 }).net > run('es-autonomo').net);
});

// ---------- Benefits in kind (company car, vouchers, group insurance, IPT) ----------
const BENEFIT_ON = { car_catalog: 40000, car_cost: 7200, car_solidarity_month: 42.34, car_own: 600, mv_days: 200, ho_month: 100, gi_premium: 3000, ipt_premium: 5000,
  meal_days: 200, health_premium: 800, car_price: 30000, buoni_days: 200, fringe_amount: 600, car_km_cost: 0.45, car_deduct_pct: 50 };
const withBenefits = id => {
  const s = JSON.parse(JSON.stringify(P[id])), vals = {};
  for (const v of s.values) if (v.key in BENEFIT_ON) vals[v.key] = BENEFIT_ON[v.key];
  return [vals, Object.keys(vals).length];
};

test('benefit blocks: off by default, and with everything on the buckets still add up', () => {
  const ids = ['be-employee', 'eor-be', 'be-srl', 'eor-es', 'es-sl', 'eor-it', 'it-srl'];
  for (const id of ids) {
    const [vals, n] = withBenefits(id);
    assert.ok(n >= 4, id + ' has a benefits block');
    const base = run(id), on = run(id, vals), b = on.buckets;
    assert.deepStrictEqual(on.errors, [], id);
    assert.ok(on.converged, id);
    near(on.net + b.expenses + b.social + b.tax + b.fees + b.retained, on.income, 0.01);
    assert.ok(on.net < base.net, id + ': benefits paid by the employer or company lower the cash you keep');
    assert.strictEqual(line(base, 'extra_taxable') ? line(base, 'extra_taxable').value : 0, 0, id);
  }
});

test('Belgium, company car: benefit in kind is catalogue × 6/7 × CO2 %, never below the minimum', () => {
  const r = run('be-employee', { car_catalog: 80000, car_co2_pct: 4 });
  near(line(r, 'car_atn').value, 80000 * 6 / 7 * 0.04, 0.01);                    // 2 742.86 €
  assert.strictEqual(line(run('be-employee', { car_catalog: 30000 }), 'car_atn').value, 1690);   // 30 000 × 6/7 × 4 % is below the minimum
  const base = run('be-employee'), x = run('be-employee', { car_catalog: 30000 });
  near(line(x, 'taxable').value - line(base, 'taxable').value, 1690, 0.01);
  assert.ok(x.net < base.net);
  near(line(x, 'gross').value, line(base, 'gross').value, 0.01);                // the car costs the employer nothing here: only tax is added
});

test('Belgium, meal vouchers come out of the employer budget; the employee share out of your net', () => {
  const r = run('be-employee', { mv_days: 200 });
  near(line(r, 'mv_employer').value, 200 * 8.91, 0.01);
  near(line(r, 'mv_paid').value, 200 * 1.09, 0.01);
  near(line(r, 'gross').value, (105600 - 200 * 8.91) / 1.27, 0.01);
});

test('Belgium, SRL: the non-deductible share of the car is added back to the taxable profit; IPT is set aside', () => {
  const r = run('be-srl', { car_cost: 6000, car_deduct_pct: 50, ipt_premium: 5000 });
  near(line(r, 'taxable_profit').value - line(r, 'company_profit').value, 3000, 0.01);
  near(line(r, 'ipt_saved').value, 5000 * 0.956, 0.01);
  near(line(r, 'ipt_tax').value, 220, 0.01);
  assert.strictEqual(line(run('be-srl', { ipt_premium: 5000, ipt_cap: 4000 }), 'ipt_ok').value, 0);
  assert.strictEqual(line(run('be-srl', { ipt_premium: 3000, ipt_cap: 4000 }), 'ipt_ok').value, 1);
  near(run('be-srl').net, 59475.19);                                              // off by default: unchanged
});

test('Spain, benefits: meal tickets above 11 €, health insurance above 500 € and the 20 % car value are taxable', () => {
  const r = run('eor-es', { meal_days: 200, meal_face: 12, health_premium: 800, car_price: 30000 });
  near(line(r, 'extra_taxable').value, 200 * 1 + 300 + 6000, 0.01);
  const sl = run('es-sl', { meal_days: 200, meal_face: 11 });
  assert.strictEqual(line(sl, 'extra_taxable').value, 0);
});

test('Italy, benefits: vouchers above 10 €, fringe benefits above 1 000 € (2 000 € with children) and the car share are taxable', () => {
  const r = run('eor-it', { buoni_days: 200, buoni_face: 12, fringe_amount: 1200 });
  near(line(r, 'extra_taxable').value, 400 + 1200, 0.01);
  near(line(run('eor-it', { fringe_amount: 1200, fringe_children: 1 }), 'extra_taxable').value, 0, 0.01);
  near(line(run('eor-it', { car_km_cost: 0.5, car_pct: 20 }), 'car_benefit').value, 0.5 * 15000 * 0.2, 0.01);   // plug-in hybrid
});

// ---------- Other income, savings, equity pay, household and cross-border blocks ----------
const EXTRAS_ON = { rent_received: 12000, div_received: 5000, gain_realised: 20000, benefit_monthly: 1500, benefit_months: 3, pension_personal: 2000, foreign_tax_paid: 1000, months_here: 8,
  rent_taxable: 4000, joint_filing: 1, rsu_vest: 10000, family_credit: 500, children: 2, insured_elsewhere: 1 };

test('extras: every block on in every scenario that has them keeps the buckets balanced', () => {
  const ids = Object.keys(P).filter(id => P[id].values.some(v => v.key === 'rent_received'));
  assert.deepStrictEqual(ids.sort(), ['be-employee', 'be-self', 'be-self-side', 'be-smart', 'be-srl', 'eor-be', 'eor-es', 'eor-it', 'es-autonomo', 'es-sl', 'it-ordinario', 'it-srl']);
  for (const id of ids) {
    const vals = {}; for (const v of P[id].values) if (v.key in EXTRAS_ON) vals[v.key] = EXTRAS_ON[v.key];
    const base = run(id), on = run(id, vals), b = on.buckets;
    assert.deepStrictEqual(on.errors, [], id);
    assert.ok(on.converged, id);
    near(on.net + b.expenses + b.social + b.tax + b.fees + b.retained, on.income, 0.01);
    assert.ok(on.income > base.income, id + ': other income raises the income side');
    assert.strictEqual(line(base, 'extra_taxable').value, 0, id + ': nothing changes until a block is filled in');
  }
});

test('Belgium, extras: children, pension savings, capital gains and dividends', () => {
  const base = run('be-employee'), kids = run('be-employee', { children: 2 });
  assert.ok(kids.net > base.net, 'two children raise the tax-free amount');
  const ps = run('be-employee', { pension_personal: 1050 });
  near(line(ps, 'ps_relief').value, 315, 0.01);
  near(line(run('be-employee', { pension_personal: 5000 }), 'ps_relief_max').value, 1350 * 0.25, 0.01);
  near(line(run('be-employee', { gain_realised: 20000 }), 'gain_tax').value, 1000, 0.01);
  near(line(run('be-employee', { div_received: 1000 }), 'div_withheld').value, 300, 0.01);
  const fx = line(run('be-employee', { foreign_tax_paid: 2000 }), 'foreign_credit').value;
  near(fx, Math.min(2000, line(run('be-employee'), 'income_tax').value), 0.01);
});

test('Spain, extras: savings scale, pension plan limit, joint return, rent reduction', () => {
  near(line(run('es-autonomo', { div_received: 10000 }), 'savings_tax').value, 6000 * 0.19 + 4000 * 0.21, 0.01);
  near(line(run('es-autonomo', { pension_personal: 2000 }), 'pension_deduction').value, 1500, 0.01);
  near(line(run('es-autonomo', { rent_received: 10000 }), 'other_taxable').value, 4000, 0.01);
  const joint = run('es-autonomo', { joint_filing: 1 }), solo = run('es-autonomo');
  assert.ok(joint.net > solo.net);
});

test('Italy, extras: flat tax on rent, 26 % on dividends, pension limit, INPS 24 % when insured elsewhere', () => {
  near(line(run('it-ordinario', { rent_received: 12000 }), 'rent_flat').value, 2520, 0.01);
  near(line(run('it-ordinario', { div_received: 1000 }), 'div_withheld').value, 260, 0.01);
  near(line(run('it-ordinario', { pension_personal: 6000 }), 'pension_deduction').value, 5300, 0.01);
  const a = run('it-ordinario', { insured_elsewhere: 1 }), b = run('it-ordinario');
  near(line(a, 'inps').value / line(b, 'inps').value, 24 / 26.07, 0.001);
  assert.ok(run('it-forfettario', { insured_elsewhere: 1 }).net > run('it-forfettario').net);
  assert.ok(run('it-ordinario', { family_credit: 500 }).net > b.net);
});

test('equity pay and a salary in a foreign currency', () => {
  const r = run('eor-be', { rsu_vest: 10000, rsu_social_pct: 13.07 });
  near(line(r, 'rsu_in').value, 10000, 0.01);
  near(line(r, 'rsu_social').value, 1307, 0.01);
  near(line(r, 'extra_taxable').value, 10000, 0.01);
  const f = run('eor-be', { contract_foreign: 80000, contract_fx: 0.86 });
  near(line(f, 'contract_eur').value, 68800, 0.01);
  near(line(f, 'gross').value, 68800, 0.01);
  near(line(f, 'fx_exposure').value, 6880, 0.01);
  near(run('eor-es', { contract_gross: 60000 }).lines.find(l => l.key === 'gross').value, 60000, 0.01);   // the euro salary still works
  assert.strictEqual(line(run('be-self', { months_here: 4 }), 'resident_ok').value, 0);
});

test('Belgium, PLCI: deducted before tax and contributions, up to 8.5 % of the income and the ceiling', () => {
  for (const id of ['be-self', 'be-self-side', 'be-srl']) {
    const r0 = run(id), r = run(id, { plci_premium: 3000 });
    near(line(r, 'plci_paid').value, 3000, 0.01);
    assert.ok(r0.net - r.net < 1800, `${id}: 3 000 € of PLCI costs ${r0.net - r.net}`);
    const top = run(id, { plci_premium: 9000 });
    near(line(top, 'plci_paid').value, line(top, 'plci_max').value, 0.01);
    assert.ok(line(top, 'plci_paid').value <= 4251.39);
  }
  near(line(run('be-srl', { director_pay: 90000, plci_premium: 9000 }), 'plci_paid').value, 4251.39, 0.01);
  const low = run('be-srl', { director_pay: 24000, plci_premium: 9000 });
  near(line(low, 'plci_paid').value, (24000 - line(low, 'director_social').value) * 0.085, 0.01);
});

test('Belgium, SRL: copyright income is taxed at 15 %, at most 30 % of the total, only when the regime is ticked', () => {
  assert.strictEqual(run('be-srl', { copyright_pct: 30 }).net, run('be-srl').net);
  const r = run('be-srl', { director_pay: 35000, copyright_regime: 1, copyright_pct: 30, communal: 0 });
  near(line(r, 'copyright_gross').value, 15000, 0.01);                       // 15 000 of 50 000 is 30 %
  near(line(r, 'copyright_tax').value, 2250, 0.01);
  near(line(run('be-srl', { director_pay: 35000, copyright_regime: 1, copyright_pct: 60 }), 'copyright_gross').value, 15000, 0.01);
  const plain = run('be-srl', { director_pay: 35000, communal: 0 });
  near(line(r, 'director_social').value, line(plain, 'director_social').value, 0.01);
  near(line(r, 'director_tax') ? line(r, 'director_tax').value : 0, line(plain, 'director_tax') ? line(plain, 'director_tax').value : 0, 0.01);
});

test('Belgium, SRL: meal vouchers and home office through the company; a car above 20 % of the pay loses the reduced rate', () => {
  const r = run('be-srl', { mv_days: 200, ho_month: 150 });
  near(line(r, 'mv_employer').value, 200 * 8.91, 0.01);
  near(line(r, 'mv_disallowed').value, 200 * 4.91, 0.01);
  near(line(r, 'taxable_profit').value - line(r, 'company_profit').value, 200 * 4.91, 0.01);
  near(line(r, 'ho_paid').value, 1800, 0.01);
  assert.strictEqual(line(run('be-srl', { company_year: 1, director_pay: 20000 }), 'reduced_ok').value, 1);
  const car = run('be-srl', { company_year: 1, director_pay: 10000, car_catalog: 60000, car_co2_pct: 18 });
  assert.strictEqual(line(car, 'reduced_ok').value, line(car, 'car_atn').value <= (10000 + line(car, 'benefits_taxable').value) * 0.2 ? 1 : 0);
  assert.strictEqual(line(car, 'reduced_ok').value, 0);
});
