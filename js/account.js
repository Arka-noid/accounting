/*
 * Accounts: a numeric code (4 to 8 digits) opens the data and settings that belong to it.
 * There is no server: accounts live in this browser's localStorage. Each account is stored
 * under an id derived from its code, and its data is encrypted (AES-GCM) with a key derived
 * from the same code (PBKDF2-SHA256), so localStorage never shows a code or plain data.
 * A short code can be guessed by someone who copies the browser's storage: this keeps other
 * people using the same browser out, it is not strong security. A lost code cannot be recovered.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Account = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PREFIX = 'accounting-acct-';
  const DEVICE = 'accounting-device';
  const SESSION = 'accounting-session';
  const LEGACY = 'accounting-app-v2';
  const LEGACY_V1 = 'accounting-app-v1';
  const ADOPTED = 'accounting-app-v2-adopted';
  const ITERATIONS = 600000;

  const subtle = () => {
    const s = globalThis.crypto && globalThis.crypto.subtle;
    if (!s) throw new Error('This browser cannot open accounts here (Web Crypto unavailable). Open the site over https or localhost.');
    return s;
  };
  const toB64 = bytes => {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s);
  };
  const fromB64 = str => {
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(str, 'base64'));
    return Uint8Array.from(atob(str), c => c.charCodeAt(0));
  };
  const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  const random = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };

  /** A code is 4 to 8 digits. */
  const valid = code => /^\d{4,8}$/.test(String(code || ''));

  /** This browser's salt for account ids, created on first use. */
  function device(storage, iterations) {
    let d = parse(storage.getItem(DEVICE));
    if (!d || !d.salt || !(+d.iterations > 0)) {
      d = { salt: toB64(random(16)), iterations: iterations || ITERATIONS };
      storage.setItem(DEVICE, JSON.stringify(d));
    }
    return d;
  }

  /** One PBKDF2 run gives the account's id (first 16 bytes) and its encryption key (next 32). */
  async function derive(code, d) {
    const key = await subtle().importKey('raw', new TextEncoder().encode(String(code)), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(d.salt), iterations: d.iterations }, key, 384));
    return { id: hex(bits.slice(0, 16)), key: toB64(bits.slice(16, 48)) };
  }
  const aes = keyB64 => subtle().importKey('raw', fromB64(keyB64), 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function seal(keyB64, obj) {
    const iv = random(12), plain = new TextEncoder().encode(JSON.stringify(obj));   // the state as it is now, before any await
    const data = await subtle().encrypt({ name: 'AES-GCM', iv }, await aes(keyB64), plain);
    return { v: 1, iv: toB64(iv), data: toB64(new Uint8Array(data)) };
  }
  async function unseal(keyB64, rec) {
    const plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(rec.iv) }, await aes(keyB64), fromB64(rec.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  const exists = (storage, id) => storage.getItem(PREFIX + id) != null;
  /** How many accounts this browser holds. */
  function count(storage) {
    let n = 0;
    for (let i = 0; i < storage.length; i++) if (String(storage.key(i)).startsWith(PREFIX)) n++;
    return n;
  }

  /**
   * Look a code up. Resolves { id, key, exists, state }: state is the account's data,
   * or null for a code with no account yet (create it by saving).
   */
  async function open(storage, code, iterations) {
    if (!valid(code)) throw new Error('A code is 4 to 8 digits.');
    const s = await derive(code, device(storage, iterations));
    const rec = parse(storage.getItem(PREFIX + s.id));
    if (!rec) return Object.assign(s, { exists: false, state: null });
    try { return Object.assign(s, { exists: true, state: await unseal(s.key, rec) }); }
    catch (e) { throw new Error('This account could not be opened: its data is damaged.'); }
  }
  /** Open the account of a saved session ({ id, key }), or null when it is gone. */
  async function resume(storage, session) {
    if (!session || !session.id || !session.key) return null;
    const rec = parse(storage.getItem(PREFIX + session.id));
    if (!rec) return null;
    try { return { id: session.id, key: session.key, exists: true, state: await unseal(session.key, rec) }; }
    catch (e) { return null; }
  }
  /** Encrypt and store an account's data. */
  async function save(storage, session, state) {
    const rec = Object.assign(await seal(session.key, state), { updated: new Date().toISOString() });
    storage.setItem(PREFIX + session.id, JSON.stringify(rec));
  }
  /** Move an account to a new code. Resolves the new session; the old code stops working. */
  async function changeCode(storage, session, code, state, iterations) {
    if (!valid(code)) throw new Error('A code is 4 to 8 digits.');
    const s = await derive(code, device(storage, iterations));
    if (s.id === session.id) return session;
    if (exists(storage, s.id)) throw new Error('Another account on this device already uses that code.');
    await save(storage, s, state);
    storage.removeItem(PREFIX + session.id);
    return { id: s.id, key: s.key };
  }
  function remove(storage, session) { storage.removeItem(PREFIX + session.id); }
  /** Browser: after a change of code, keep the remembered sign-in pointing at the account. */
  function rekey(session) {
    const v = JSON.stringify({ id: session.id, key: session.key });
    if (sessionStorage.getItem(SESSION)) sessionStorage.setItem(SESSION, v);
    if (localStorage.getItem(SESSION)) localStorage.setItem(SESSION, v);
  }
  const signOut = () => window.dispatchEvent(new Event('account-signout'));

  /** Data saved before accounts existed, not moved into an account yet. */
  const legacy = storage => !!(storage.getItem(LEGACY) || storage.getItem(LEGACY_V1)) && !storage.getItem(ADOPTED);
  const markAdopted = (storage, id) => storage.setItem(ADOPTED, JSON.stringify({ id, at: new Date().toISOString() }));
  /** The unencrypted copy from before accounts, once moved into an account (it is kept until you remove it). */
  const legacyCopy = storage => !!storage.getItem(LEGACY) && !!storage.getItem(ADOPTED);
  const removeLegacyCopy = storage => storage.removeItem(LEGACY);

  /** A random code of `n` digits that no account on this browser uses yet. */
  async function suggest(storage, n, iterations) {
    for (let i = 0; i < 20; i++) {
      const code = [...random(n || 6)].map(b => b % 10).join('');
      if (code[0] === '0') continue;
      const s = await derive(code, device(storage, iterations));
      if (!exists(storage, s.id)) return code;
    }
    throw new Error('Could not find a free code.');
  }

  // ---------- browser: the sign-in screen ----------
  function gate(scripts) {
    const $ = id => document.getElementById(id);
    const ls = localStorage;
    const remembered = () => parse(sessionStorage.getItem(SESSION)) || parse(ls.getItem(SESSION));

    function load(i) {
      if (i >= scripts.length) return;
      const s = document.createElement('script');
      s.src = scripts[i]; s.onload = () => load(i + 1);
      document.body.appendChild(s);
    }
    function unlock(acc, extra) {
      window.ACCOUNT = Object.assign({ id: acc.id, key: acc.key, state: acc.state, isNew: !acc.exists, adopt: false, hint: acc.hint || '' }, extra || {});
      $('login').hidden = true;
      $('app').hidden = false;
      load(0);
    }
    function remember(acc, persist) {
      const v = JSON.stringify({ id: acc.id, key: acc.key });
      sessionStorage.setItem(SESSION, v);
      if (persist) ls.setItem(SESSION, v); else ls.removeItem(SESSION);
    }
    window.addEventListener('account-signout', () => { sessionStorage.removeItem(SESSION); ls.removeItem(SESSION); location.reload(); });
    $('logoutBtn').addEventListener('click', () => window.dispatchEvent(new Event('account-signout')));

    (async () => {
      const acc = await resume(ls, remembered()).catch(() => null);
      if (acc) { unlock(acc); return; }
      sessionStorage.removeItem(SESSION); ls.removeItem(SESSION);
      show();
    })();

    let pending = null;   // a code with no account yet, waiting for "Create"
    function mode(m) {
      $('loginForm').dataset.mode = m;
      $('createBox').hidden = m !== 'create';
      $('loginBtn').hidden = m === 'create';
      $('newBtn').hidden = m === 'create';
      $('legacyBox').hidden = !(m === 'create' && legacy(ls));
    }
    function show() {
      $('login').hidden = false;
      const old = legacy(ls);
      $('loginIntro').textContent = old
        ? 'This browser has data from before accounts. Create an account to keep it: choose a code, and the data moves into it.'
        : count(ls) ? 'Enter your account code.' : 'Enter the code of your account, or create a new one.';
      mode('open');
      $('code').focus();
    }
    const msg = t => { $('loginMsg').textContent = t || ''; };

    $('code').addEventListener('input', () => { if ($('loginForm').dataset.mode === 'create') { pending = null; mode('open'); msg(''); } });
    $('newBtn').addEventListener('click', async () => {
      msg('Finding a free code…');
      try {
        const code = await suggest(ls);
        $('code').value = code; $('code').type = 'text';
        pending = code;
        $('createText').textContent = `Your new code is ${code}. Write it down: it cannot be recovered. You can change it before creating the account.`;
        mode('create'); msg('');
      } catch (e) { msg(e.message); }
    });
    $('cancelCreate').addEventListener('click', () => { pending = null; $('code').type = 'password'; mode('open'); msg(''); $('code').focus(); });
    $('loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      const code = $('code').value.trim(), creating = $('loginForm').dataset.mode === 'create';
      if (!valid(code)) { msg('A code is 4 to 8 digits.'); $('code').select(); return; }
      $('loginBtn').disabled = $('createBtn').disabled = true; msg('Checking…');
      try {
        const acc = await open(ls, code);
        acc.hint = code.slice(-2);
        if (acc.exists) { remember(acc, $('remember').checked); msg(''); unlock(acc); }
        else if (creating && pending === code) {
          remember(acc, $('remember').checked); msg('');
          unlock(acc, { adopt: legacy(ls) && $('adopt').checked });
        } else {
          pending = code;
          $('createText').textContent = `No account uses code ${code.replace(/\d(?=\d{2})/g, '•')} on this device. Create a new account with it? Write the code down: it cannot be recovered.`;
          mode('create'); msg('');
          $('createBtn').focus();
        }
      } catch (err) { msg(err.message); }
      $('loginBtn').disabled = $('createBtn').disabled = false;
    });
  }

  return { PREFIX, DEVICE, SESSION, LEGACY, LEGACY_V1, ADOPTED, ITERATIONS, valid, device, derive, seal, unseal, open, resume, save, changeCode, remove, rekey, signOut, count, legacy, markAdopted, legacyCopy, removeLegacyCopy, suggest, gate };
});
