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
  near(run('be-self').net, 47981.23);
  near(run('be-srl').net, 59376.22);
  near(run('es-autonomo').net, 61659.48);
  near(run('es-sl').net, 65687.35);
  near(run('generic').net, 57966.67);
  near(run('be-self', { other_income: 30000 }).net, 39123.24);
  near(run('be-srl', { company_year: 1 }).net, 55026.74);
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
