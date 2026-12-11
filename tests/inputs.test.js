// Run with: npm test
// Your inputs: values are tagged as facts about you (input), figures of a scenario (choice) or rules,
// and facts about you live once in the account's profile.
const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../js/engine.js');
const Presets = require('../js/presets.js');
const Store = require('../js/store.js');

const memory = data => ({ getItem: k => (k in data ? data[k] : null) });
const books = (s, year) => Engine.aggregate(s, { year: year || 2026 });

test('inputs: every ready-made value says who fills it in', () => {
  const used = new Set();
  for (const p of Presets.presets()) for (const v of p.values) {
    assert.ok(['input', 'choice', 'rule'].includes(v.kind), `${p.id}.${v.key} has a kind`);
    if (v.requires) assert.strictEqual(v.kind, 'choice', `${p.id}.${v.key}: a regime is a choice`);
    used.add(v.key);
  }
  for (const k of [...Presets.INPUTS, ...Presets.CHOICES]) assert.ok(used.has(k), `${k} is a value of some preset`);
  for (const k of ['children', 'other_income', 'pension_personal', 'months_here']) assert.ok(Presets.INPUTS.includes(k), k);
  for (const k of ['director_pay', 'contract_gross', 'car_catalog']) assert.ok(Presets.CHOICES.includes(k), k);
  for (const k of ['exempt', 'communal_rate', 'ps_cap2', 'employee_soc_pct']) assert.ok(!Presets.INPUTS.includes(k) && !Presets.CHOICES.includes(k), k);
});

test('inputs: the profile fills in the same fact in every scenario, and keeps the books balanced', () => {
  const s = Store.fresh('2026-12-10');
  const a = books(s);
  const profile = { values: { children: 2, other_income: 12000 } };
  for (const id of ['be-smart', 'be-self', 'es-autonomo', 'it-ordinario']) {
    const scn = s.scenarios.find(x => x.id === id);
    const before = Engine.run(scn, a), after = Engine.run(Engine.applyProfile(scn, profile), a);
    assert.notStrictEqual(after.net, before.net, id + ' changes with the profile');
    const b = after.buckets, sum = after.net + b.expenses + b.social + b.tax + b.fees + b.retained;
    assert.ok(Math.abs(sum - after.income) < 0.01, id + ': net + buckets = income');
    assert.strictEqual(scn.values.find(v => v.key === 'other_income').value, 0, 'the scenario itself is not changed');
  }
});

test('inputs: only values of kind input take the profile', () => {
  const scn = { values: [{ key: 'children', value: 0, kind: 'input' }, { key: 'tax_rate', value: 25, kind: 'rule' }, { key: 'x', value: 1 }], lines: [] };
  const out = Engine.applyProfile(scn, { values: { children: 3, tax_rate: 50, x: 9 } });
  assert.deepStrictEqual(out.values.map(v => v.value), [3, 25, 1]);
  assert.strictEqual(Engine.applyProfile(scn, { values: {} }), scn);
  assert.strictEqual(Engine.applyProfile(scn, null), scn);
});

test('inputs: a saved state gets a profile from the facts you had changed, the active scenario first', () => {
  const smart = Object.assign(Presets.preset('be-smart'), { edited: true });
  smart.values.find(v => v.key === 'children').value = 2;
  smart.values.find(v => v.key === 'exempt').value = 12000;   // a rule: stays in the scenario
  const self = Object.assign(Presets.preset('be-self'), { edited: true });
  self.values.find(v => v.key === 'children').value = 1;
  self.values.find(v => v.key === 'other_income').value = 5000;
  for (const x of [smart, self]) for (const v of x.values) delete v.kind;   // saved before kinds existed
  const s = Store.load(memory({ [Store.KEY]: JSON.stringify({ income: [], expenses: [], scenarios: [smart, self], active: 'be-smart' }) }), '2026-12-10');
  assert.deepStrictEqual(s.profile.values, { children: 2, other_income: 5000 });
  assert.strictEqual(s.scenarios.find(x => x.id === 'be-smart').values.find(v => v.key === 'children').kind, 'input', 'kinds come back on edited presets');
  const again = Store.repair(JSON.parse(JSON.stringify(s)), '2026-12-10');
  assert.deepStrictEqual(again.profile.values, { children: 2, other_income: 5000 }, 'repair keeps the profile');
});

test('inputs: repair drops figures that are not numbers from the profile', () => {
  const s = Store.repair({ income: [], expenses: [], profile: { values: { children: '2', bad: 'x', none: null } } }, '2026-12-10');
  assert.deepStrictEqual(s.profile.values, { children: 2 });
});

test('estimate: books from your yearly figures run like entries', () => {
  const a = Engine.estimate({ income: 60000, expenses: 3000, vatRate: 21, hours: 1600 });
  assert.deepStrictEqual([a.income, a.expenses, a.deductible, a.vat, a.hours, a.estimate], [60000, 3000, 3000, 12600, 1600, true]);
  assert.strictEqual(a.months.reduce((t, m) => t + m.income, 0), 60000);
  const s = Store.fresh('2026-12-10', { empty: true });
  const r = Engine.run(s.scenarios.find(x => x.id === 'be-self'), a);
  assert.strictEqual(r.income, 60000);
  assert.ok(r.net > 0 && r.net < 60000);
  assert.deepStrictEqual(Engine.estimate({}).income, 0);
});

test('estimate: repair keeps a valid basis and estimate, and fixes the rest', () => {
  const s = Store.repair({ income: [], expenses: [], basis: 'estimate', settings: { estimate: { income: '50000', expenses: -5 }, country: 'BE' } }, '2026-12-10');
  assert.deepStrictEqual([s.basis, s.settings.estimate.income, s.settings.estimate.expenses, s.settings.country], ['estimate', 50000, 0, 'BE']);
  const t = Store.repair({ income: [], expenses: [], basis: 'nonsense', settings: { country: 'XX' } }, '2026-12-10');
  assert.deepStrictEqual([t.basis, t.settings.country, t.settings.estimate.income], ['entries', '', 0]);
});
