// Every script and stylesheet in index.html carries ?v=<package version>, so browsers
// never mix a new page with old cached files. Bump "version" in package.json and the
// ?v= values together whenever a file under js/ or css/ changes.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

test('assets in index.html use the package version for cache busting', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const refs = [...html.matchAll(/['"]((?:js|css)\/[^'"?]+)(\?v=([^'"]*))?['"]/g)];
  assert.ok(refs.length >= 6, 'expected the stylesheet and all scripts to be referenced');
  for (const [, file, , v] of refs) {
    assert.strictEqual(v, version, `${file} should be loaded with ?v=${version}`);
    assert.ok(fs.existsSync(path.join(root, file)), `${file} exists`);
  }
});
