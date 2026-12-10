// Run with: npm test   (or: node --test tests/)
const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../js/engine.js');
const Templates = require('../js/templates.js');

const T = Object.fromEntries(Templates.defaults().map(t => [t.id, t]));
const months = Array.from({ length: 12 }, (_, i) => ({ client: 'Client', month: i + 1, amount: 8800, vat: 21 }));
const expenses = [
  { label: 'Rent share', amount: 3600, category: 'structural', smartReimbursed: false },
  { label: 'Internet', amount: 600, category: 'structural' },
  { label: 'Software', amount: 600, category: 'structural' },
  { label: 'Travel', amount: 400, category: 'direct' },
  { label: 'Materials', amount: 200, category: 'direct' }
];
const inputs = { invoices: months, expenses };
const situation = { communal: 7, companyYear: 3, otherIncome: 0, extraExempt: 0, months: 12 };
const run = id => Engine.run(T[id], inputs, situation);
const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${Math.round(a)} != ${b}`);

test('aggregate splits structural and direct', () => {
  const a = Engine.aggregate(inputs);
  assert.strictEqual(a.income, 105600);
  assert.strictEqual(a.structural.spent, 4800);
  assert.strictEqual(a.direct.spent, 600);
  assert.strictEqual(a.smartNotReimbursed, 3600);
});

test('progressive brackets', () => {
  assert.strictEqual(Engine.progressive(20000, [[10000, 10], [null, 20]]), 3000);
});

// These three figures match the published Smart vs self-employed vs SRL calculator.
test('Belgium: Smart', () => near(run('be-smart').net, 38824));
test('Belgium: self-employed', () => near(run('be-self').net, 47981));
test('Belgium: SRL', () => near(run('be-srl').net, 59376));

test('Belgium: Smart without expenses matches the original simulation', () => {
  const r = Engine.run(T['be-smart'], { invoices: months, expenses: [] }, situation);
  near(r.net, 42966);
});

test('every model: buckets add up to what was invoiced', () => {
  for (const id of Object.keys(T)) {
    const r = run(id), b = r.buckets;
    near(r.net + b.soc + b.tax + b.fees + b.exp + b.retained, r.income, 2);
  }
});

test('Spain: autónomo cuota uses the minimum base of the income band', () => {
  const p = T['es-autonomo'].params;
  near(Engine.esCuota(2500, p), 1356.21 * 0.315 * 12, 0.01);
  near(Engine.esCuota(10000, p), 1928.10 * 0.315 * 12, 0.01);
});

test('Spain: tarifa plana replaces the band cuota', () => {
  const r = Engine.run(T['es-autonomo'], inputs, Object.assign({}, situation, { esStarter: true }));
  near(r.buckets.soc, 88.64 * 12, 0.01);
});

test('Spain: children lower IRPF', () => {
  const a = run('es-autonomo').buckets.tax;
  const b = Engine.run(T['es-autonomo'], inputs, Object.assign({}, situation, { descendants: 2 })).buckets.tax;
  assert.ok(b < a);
});

test('other household income raises the tax on the same activity', () => {
  const a = run('be-self').buckets.tax;
  const b = Engine.run(T['be-self'], inputs, Object.assign({}, situation, { otherIncome: 30000 })).buckets.tax;
  assert.ok(b > a);
});

test('Belgian company: years 1-2 use 30 % dividend withholding', () => {
  const y1 = Engine.run(T['be-srl'], inputs, Object.assign({}, situation, { companyYear: 1 }));
  assert.ok(y1.net < run('be-srl').net);
});

test('ETF investing: personal and company routes', () => {
  const cfg = { country: 'BE', years: 15, perYear: 10000, returnPct: 7, divYieldPct: 0, terPct: 0.2, brokerFeeYear: 0, tobPct: 0.12,
    personalDivTaxPct: 30, gainsTaxPct: 10, gainsExemption: 10000, corpRatePct: 20, extractRatePct: 18, savingsBrackets: T['es-sl'].params.savingsBrackets };
  const r = Engine.investProjection(cfg);
  assert.strictEqual(r.personal.series.length, 15);
  near(r.personal.contributed, 15 * 8200, 0.01);       // 18 % taken before investing
  assert.ok(r.personal.final > r.company.final);      // accumulating ETF: personal route wins in Belgium at these rates
  const es = Engine.investProjection(Object.assign({}, cfg, { country: 'ES', corpRatePct: 19 }));
  assert.ok(es.personal.final > 0 && es.company.final > 0);
});
