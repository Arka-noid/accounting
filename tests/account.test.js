// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const Account = require('../js/account.js');
const Store = require('../js/store.js');

/** A localStorage stand-in. Low PBKDF2 iterations keep the tests fast. */
function memory(data) {
  data = data || {};
  return {
    data,
    getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: k => { delete data[k]; },
    key: i => Object.keys(data)[i], get length() { return Object.keys(data).length; }
  };
}
const IT = 1000;

test('account: codes are 4 to 8 digits', () => {
  for (const ok of ['1234', '123456', '12345678']) assert.ok(Account.valid(ok), ok);
  for (const bad of ['', '123', '123456789', '12a4', ' 1234', null]) assert.ok(!Account.valid(bad), String(bad));
});

test('account: a new code opens nothing, then its saved data, encrypted', async () => {
  const ls = memory();
  const a = await Account.open(ls, '482913', IT);
  assert.strictEqual(a.exists, false);
  assert.strictEqual(a.state, null);
  assert.match(a.id, /^[0-9a-f]{32}$/);
  await Account.save(ls, a, { hello: 'secret figures' });
  const raw = ls.getItem(Account.PREFIX + a.id);
  assert.ok(raw && !raw.includes('secret') && !raw.includes('482913'), 'stored encrypted, without the code');
  const b = await Account.open(ls, '482913', IT);
  assert.ok(b.exists);
  assert.deepStrictEqual(b.state, { hello: 'secret figures' });
  assert.strictEqual(Account.count(ls), 1);
  assert.deepStrictEqual((await Account.resume(ls, { id: a.id, key: a.key })).state, { hello: 'secret figures' });
});

test('account: two codes keep separate data; a wrong code opens nothing', async () => {
  const ls = memory();
  const a = await Account.open(ls, '1111', IT); await Account.save(ls, a, { who: 'a' });
  const b = await Account.open(ls, '2222', IT); await Account.save(ls, b, { who: 'b' });
  assert.notStrictEqual(a.id, b.id);
  assert.deepStrictEqual((await Account.open(ls, '1111', IT)).state, { who: 'a' });
  assert.deepStrictEqual((await Account.open(ls, '2222', IT)).state, { who: 'b' });
  assert.strictEqual((await Account.open(ls, '3333', IT)).exists, false);
  assert.strictEqual(await Account.resume(ls, { id: a.id, key: b.key }), null, 'the wrong key does not decrypt');
});

test('account: change the code, refuse a code already in use, delete', async () => {
  const ls = memory();
  const a = await Account.open(ls, '1111', IT); await Account.save(ls, a, { n: 1 });
  const b = await Account.open(ls, '2222', IT); await Account.save(ls, b, { n: 2 });
  await assert.rejects(Account.changeCode(ls, a, '2222', { n: 1 }, IT), /already uses/);
  const moved = await Account.changeCode(ls, a, '9999', { n: 1 }, IT);
  assert.strictEqual((await Account.open(ls, '1111', IT)).exists, false);
  assert.deepStrictEqual((await Account.open(ls, '9999', IT)).state, { n: 1 });
  Account.remove(ls, moved);
  assert.strictEqual(Account.count(ls), 1);
});

test('account: data from before accounts moves into the first account and is kept', async () => {
  const before = { income: [{ date: '2026-01-01', amount: 5 }], expenses: [], scenarios: [], active: 'be-smart' };
  const ls = memory({ [Store.KEY]: JSON.stringify(before) });
  assert.ok(Account.legacy(ls));
  const s = Store.forAccount({ state: null, adopt: true }, ls, '2026-12-10');
  assert.strictEqual(s.income.length, 1);
  assert.strictEqual(s.setup.done, true, 'an existing user does not get the setup wizard');
  Account.markAdopted(ls, 'x');
  assert.ok(!Account.legacy(ls));
  assert.ok(Account.legacyCopy(ls));
  assert.ok(ls.getItem(Store.KEY), 'the old copy stays until the user removes it');
});

test('account: a new account starts empty, with the setup wizard to do', () => {
  const s = Store.forAccount({ state: null }, memory(), '2026-12-10');
  assert.deepStrictEqual([s.income.length, s.expenses.length, s.demo, s.setup.done], [0, 0, false, false]);
  assert.strictEqual(s.scenarios.length, 14);
});
