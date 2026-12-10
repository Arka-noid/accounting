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
  assert.deepStrictEqual(s.scenarios.map(x => x.id), ['be-smart', 'be-self', 'be-srl', 'eor-be', 'es-autonomo', 'es-sl', 'eor-es', 'it-forfettario', 'it-ordinario', 'it-srl', 'eor-it', 'generic']);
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
  assert.strictEqual(s.scenarios.length, 12);
});

test('repair adds missing presets and settings without dropping data', () => {
  const s = Store.load(memory({ [Store.KEY]: JSON.stringify({ income: [{ date: '2026-01-01', amount: 5 }], expenses: [], scenarios: [{ id: 'mine', name: 'Mine', lines: [] }], active: 'gone' }) }), '2026-12-10');
  assert.strictEqual(s.income.length, 1);
  assert.ok(s.income[0].id);
  assert.strictEqual(s.scenarios[0].id, 'mine');
  assert.strictEqual(s.scenarios.length, 13);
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
