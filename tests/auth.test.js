// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const Auth = require('../js/auth.js');

test('auth: hash is deterministic and checks the right password only', async () => {
  const cfg = { salt: 'AAAAAAAAAAAAAAAAAAAAAA==', iterations: 1000 };
  cfg.hash = await Auth.hash('correct horse', cfg.salt, cfg.iterations);
  assert.strictEqual(await Auth.hash('correct horse', cfg.salt, cfg.iterations), cfg.hash);
  assert.ok(await Auth.check('correct horse', cfg));
  assert.ok(!(await Auth.check('wrong horse', cfg)));
});
