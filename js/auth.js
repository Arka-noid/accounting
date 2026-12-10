/*
 * Simple password gate for a static site.
 * The page shows a login form; the app scripts are only loaded once the password matches
 * the PBKDF2 hash in js/auth-config.js. This hides the app, it does not protect the source
 * code: anyone can read the files of a public repository or GitHub Pages site.
 * Change the password with:  npm run set-password -- "new password"
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Auth = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const toB64 = bytes => {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s);
  };
  const fromB64 = str => {
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(str, 'base64'));
    return Uint8Array.from(atob(str), c => c.charCodeAt(0));
  };

  /** PBKDF2-SHA256 of the password, base64. Same result in the browser and in Node. */
  async function hash(password, saltB64, iterations) {
    const subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!subtle) throw new Error('This browser cannot check the password here (Web Crypto unavailable). Open the site over https or localhost.');
    const key = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations }, key, 256);
    return toB64(new Uint8Array(bits));
  }
  async function check(password, cfg) { return (await hash(password, cfg.salt, cfg.iterations)) === cfg.hash; }

  // ---------- browser gate ----------
  function gate(cfg, scripts) {
    const KEY = 'accounting-auth';
    const token = 'ok:' + cfg.hash; // changing the password signs everyone out
    const $ = id => document.getElementById(id);
    const stored = () => sessionStorage.getItem(KEY) === token || localStorage.getItem(KEY) === token;

    function load(i) {
      if (i >= scripts.length) return;
      const s = document.createElement('script');
      s.src = scripts[i]; s.onload = () => load(i + 1);
      document.body.appendChild(s);
    }
    function unlock() {
      $('login').hidden = true;
      $('app').hidden = false;
      load(0);
    }
    $('logoutBtn').addEventListener('click', () => {
      sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); location.reload();
    });
    if (stored()) { unlock(); return; }

    $('login').hidden = false;
    $('password').focus();
    $('loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = $('loginBtn'), msg = $('loginMsg');
      btn.disabled = true; msg.textContent = 'Checking…';
      try {
        if (await check($('password').value, cfg)) {
          (($('remember').checked) ? localStorage : sessionStorage).setItem(KEY, token);
          msg.textContent = '';
          unlock();
        } else {
          msg.textContent = 'Wrong password.';
          $('password').select();
        }
      } catch (err) { msg.textContent = err.message; }
      btn.disabled = false;
    });
  }

  return { hash, check, gate };
});
