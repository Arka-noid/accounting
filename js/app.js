/* App core: state, saving, navigation, shared pieces. Views live in js/views/*.js. */
(function () {
  'use strict';
  const { $, esc, money, number } = UI;
  // The account opened on the sign-in screen (account.js). Its key stays in this closure only.
  const ACC = window.ACCOUNT || {};
  delete window.ACCOUNT;
  let session = { id: ACC.id, key: ACC.key };
  const S = Store.forAccount(ACC, localStorage, UI.today());
  if (ACC.hint) S.accountHint = ACC.hint;
  if (ACC.adopt) Account.markAdopted(localStorage, ACC.id);

  const BUCKETS = { income: 'Income', expenses: 'Expenses', social: 'Social contributions', tax: 'Taxes', fees: 'Fees', retained: 'Kept in the company or set aside', none: 'Neither (moves money)' };
  const PAGES = [['dashboard', 'Dashboard'], ['income', 'Income'], ['expenses', 'Expenses'], ['vat', 'VAT'], ['calendar', 'Calendar'], ['compare', 'Compare'], ['optimize', 'Optimise'], ['scenarios', 'Scenarios'], ['settings', 'Settings']];

  // ---------- saving ----------
  // Each save encrypts the whole state; saves run one after another so an older one never lands last.
  let saveTimer = null, queue = Promise.resolve();
  function write() {
    clearTimeout(saveTimer); saveTimer = null;
    queue = queue.then(() => Account.save(localStorage, session, S))
      .then(() => flash('Saved'), () => flash('Could not save: storage is full or blocked', true));
    return queue;
  }
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(write, 250); }
  window.addEventListener('pagehide', () => { if (saveTimer) write(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) write(); });
  /** Change the account's code: re-encrypts the data under the new one. */
  async function changeCode(code) {
    await write();
    session = await Account.changeCode(localStorage, session, code, S);
    Account.rekey(session);
    S.accountHint = String(code).slice(-2);
    await write();
  }
  /** Delete this account from the browser and go back to the sign-in screen. */
  function deleteAccount() { clearTimeout(saveTimer); saveTimer = null; queue.then(() => { Account.remove(localStorage, session); Account.signOut(); }); }
  function flash(text, bad) {
    const el = $('#saved'); if (!el) return;
    el.textContent = text; el.classList.toggle('bad', !!bad); el.classList.add('on');
    clearTimeout(flash.t); flash.t = setTimeout(() => el.classList.remove('on'), 1600);
  }

  // ---------- data ----------
  /** Your own estimate for the year, as books (the dashboard's "Your estimate"). */
  const estimateBooks = () => { const st = S.settings; return Engine.estimate({ income: st.estimate.income, expenses: st.estimate.expenses, vatRate: st.vatRegistered ? st.defaultVat : 0, hours: st.compare.hours }); };
  /** The year's books on the chosen basis. opts.project (true or false) asks for entries, projected or not. */
  const books = (opts) => (S.basis === 'estimate' && !(opts && 'project' in opts) ? estimateBooks()
    : Engine.aggregate(S, Object.assign({ year: S.year, project: S.basis === 'projection', today: UI.today() }, opts || {})));
  const scenario = id => S.scenarios.find(x => x.id === (id || S.active)) || S.scenarios[0];
  /** A scenario with your own figures (the profile) laid over its input values. Use it for every calculation. */
  const effective = scn => Engine.applyProfile(scn, S.profile);
  const result = (scn, a) => Engine.run(effective(scn), a || books());
  const years = () => {
    const ys = new Set([+UI.today().slice(0, 4), +S.year]);
    for (const e of [...S.income, ...S.expenses]) { const y = parseInt(String(e.date).slice(0, 4), 10); if (y) ys.add(y); }
    return [...ys].sort((a, b) => b - a);
  };
  const markEdited = scn => { if (scn.preset) scn.edited = true; };

  // ---------- shared pieces ----------
  /** Options for a scenario <select>, grouped by country. */
  function scenarioOptions(selected) {
    const groups = new Map();
    for (const s of S.scenarios) {
      const g = s.preset ? s.group || 'Other' : 'My scenarios';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(s);
    }
    const order = ['My scenarios', 'Belgium', 'Spain', 'Italy', 'Other'];
    return [...groups].sort((a, b) => (order.indexOf(a[0]) + 99) % 99 - (order.indexOf(b[0]) + 99) % 99)
      .map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(s => `<option value="${esc(s.id)}"${s.id === selected ? ' selected' : ''}>${esc(s.name)}${s.edited ? ' (edited)' : ''}</option>`).join('')}</optgroup>`).join('');
  }
  function lineValue(l) {
    if (l.display === 'percent') return number(l.value, 2) + ' %';
    if (l.display === 'yesno') return l.value ? 'Yes' : 'No';
    if (l.display === 'number') return number(l.value, 2);
    return l.effect === 'subtract' ? '− ' + money(l.value) : money(l.value);
  }
  function sourcesHtml(l) {
    const links = (l.sources || []).map(k => {
      const s = typeof k === 'string' ? Presets.SOURCES[k] : k;
      if (!s) return '';
      const kind = s.k || 'secondary';
      const pill = `<span class="pill ${kind}">${kind === 'official' ? 'Official' : kind === 'provider' ? 'Provider' : 'Secondary'}</span>`;
      return s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">${pill}${esc(s.t)}</a>` : pill + esc(s.t);
    }).filter(Boolean);
    return (l.note ? `<div>${esc(l.note)}</div>` : '') + links.map(x => `<div>${x}</div>`).join('');
  }
  /** Optional special regimes: yes/no values that carry a list of requirements. Off unless ticked. */
  const regimes = scn => (scn.values || []).map((v, j) => Object.assign({ j }, v)).filter(v => v.unit === 'yesno' && Array.isArray(v.requires));
  function regimesHtml(scn, r) {
    const list = regimes(scn);
    if (!list.length) return '';
    const vars = {};
    for (const v of scn.values || []) if (v.key) vars[v.key] = +v.value || 0;
    for (const l of r.lines) if (l.key) vars[l.key] = l.value;
    const fails = v => { try { return !Engine.compile(v.check)(vars); } catch (e) { return false; } };
    return `<section class="card regimes"><h3>Special tax regimes</h3>
      ${list.map(v => { const on = !!+v.value; return `<div class="regime${on ? ' on' : ''}">
        <div class="regime-row"><label class="regime-toggle"><input type="checkbox" data-regime="${v.j}"${on ? ' checked' : ''}><span>${esc(v.label)}</span></label>
          <button type="button" class="icon regime-info" data-regime-info="${v.j}" aria-label="Requirements and references: ${esc(v.label)}" title="Requirements and references">i</button></div>
        ${on && v.check && fails(v) ? `<p class="regime-warn" role="status">${esc(v.checkFail || 'A condition of this regime is not met.')}</p>` : ''}
      </div>`; }).join('')}</section>`;
  }
  /** Pop-up with what a regime changes, its requirements and references. With ask, resolves true when the user applies it. */
  function regimeDialog(v, ask) {
    return new Promise(resolve => {
      const dlg = document.createElement('dialog');
      dlg.className = 'modal regime-dialog';
      dlg.setAttribute('aria-labelledby', 'regime-title');
      dlg.innerHTML = `<form method="dialog">
        <header><h2 id="regime-title">${esc(v.label)}</h2><button type="button" class="icon" data-close aria-label="Close">✕</button></header>
        ${v.note ? `<p>${esc(v.note)}</p>` : ''}
        <section><h3>Requirements</h3><ul>${v.requires.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
        ${(v.sources || []).length ? `<section><h3>References</h3><div class="regime-src">${sourcesHtml({ sources: v.sources })}</div></section>` : ''}
        <p class="muted">It only applies if you meet all these conditions. Check them with an adviser before relying on it.</p>
        <footer><span class="grow"></span>${ask ? '<button type="button" data-close>Cancel</button><button type="submit" class="primary">Apply</button>' : '<button type="submit" class="primary">Close</button>'}</footer>
      </form>`;
      document.body.appendChild(dlg);
      const done = ok => { dlg.close(); dlg.remove(); resolve(ok); };
      dlg.addEventListener('cancel', e => { e.preventDefault(); done(false); });
      dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => done(false)));
      dlg.querySelector('form').addEventListener('submit', e => { e.preventDefault(); done(!!ask); });
      dlg.showModal();
      dlg.querySelector('header [data-close]').focus();   // start at the top, so the title shows first on phones
    });
  }
  function bindRegimes(root, scn) {
    const set = (j, on) => { scn.values[j].value = on ? 1 : 0; markEdited(scn); save(); render(); };
    root.addEventListener('change', async e => {
      const el = e.target;
      if (!el.dataset || el.dataset.regime == null) return;
      const j = +el.dataset.regime;
      if (!el.checked) { set(j, false); return; }
      el.checked = false;                       // stays off until the requirements are confirmed
      if (await regimeDialog(Object.assign({ j }, scn.values[j]), true)) set(j, true);
    });
    root.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-regime-info]');
      if (b) regimeDialog(scn.values[+b.dataset.regimeInfo], false);
    });
  }
  const visibleLines = r => r.lines.filter(l => !(l.hideZero && Math.abs(l.value) < 0.005));
  /** The rate a line applied: a percentage, or a scale's average and marginal rates. Empty for other lines. */
  function ruleHtml(l) {
    const x = l.rule;
    if (!x) return formulaTag(l);
    if (l.display === 'percent' || l.display === 'yesno') return '';
    const capped = x.capped ? ' <span class="muted">capped</span>' : '';
    if (x.rate != null) return `<b>${number(x.rate, 2)} %</b>${capped}`;
    if (x.average != null && Math.abs(x.average - (x.marginal || 0)) < 0.05) return `<b>${number(x.average, 2)} %</b>${capped}`;   // one rate throughout
    if (x.average != null) return `<b>${number(x.average, 1)} %</b> <span class="muted">average</span>`
      + (x.marginal ? `<div class="muted">${number(x.marginal, 2)} % marginal</div>` : '') + (x.capped ? `<div class="muted">capped</div>` : '');
    return '';
  }
  /** Lines worked out by a formula show a tag; hovering or tapping it shows the formula. */
  function formulaTag(l) {
    const c = l.calc || {};
    if (l.rule || l.effect === 'subtotal' || c.type !== 'formula' || String(c.expr ?? '').trim() === '') return '';
    const f = String(c.expr).trim();
    return `<button type="button" class="formula-tag" data-tip="${esc(f)}" aria-label="Formula: ${esc(f)}">Formula</button>`;
  }
  function breakdownTable(r) {
    return `<div class="table-wrap"><table class="breakdown">
      <thead><tr><th>Line</th><th class="rule">Rule</th><th class="num">Per year</th><th class="src">Notes and sources</th></tr></thead>
      <tbody>${visibleLines(r).map(l => `<tr class="${l.effect}${l.result ? ' result' : ''}${l.error ? ' has-error' : ''}">
        <td>${esc(l.label)}${l.error ? `<div class="error">${esc(l.error)}</div>` : ''}</td>
        <td class="rule">${ruleHtml(l)}</td>
        <td class="num">${lineValue(l)}</td>
        <td class="src">${sourcesHtml(l)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  const SEG = [['net', 'You keep'], ['social', 'Social contributions'], ['tax', 'Taxes'], ['fees', 'Fees'], ['expenses', 'Expenses'], ['retained', 'Kept in the company or set aside']];
  function splitBar(r) {
    const parts = Object.assign({ net: r.net }, r.buckets), total = r.income || 1;
    const segs = SEG.filter(([k]) => parts[k] > 0.5);
    return `<div class="split" role="img" aria-label="${esc(segs.map(([k, l]) => l + ' ' + money(parts[k])).join(', '))}">${segs.map(([k, l]) =>
      `<span class="seg seg-${k}" style="width:${Math.max(parts[k], 0) / total * 100}%" data-tip="${esc(l + ': ' + money(parts[k]) + ' (' + UI.percent(parts[k] / total) + ')')}"></span>`).join('')}</div>
      <ul class="legend">${segs.map(([k, l]) => `<li><i class="seg-${k}"></i>${esc(l)} <b>${money(parts[k])}</b></li>`).join('')}</ul>`;
  }

  // ---------- tooltip (charts, bars, formulas) ----------
  // Follows the mouse; on a touch screen a tap shows it, and keyboard focus shows it beside the element.
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  const tipFor = e => e.target.closest && e.target.closest('[data-tip]');
  function showTip(t, x, y) {
    tip.textContent = t.dataset.tip; tip.classList.toggle('mono', t.classList.contains('formula-tag')); tip.hidden = false;
    const left = Math.max(8, Math.min(x + 14, innerWidth - tip.offsetWidth - 8)), top = y - tip.offsetHeight - 12;
    tip.style.left = left + 'px'; tip.style.top = (top < 8 ? y + 18 : top) + 'px';
  }
  const showAt = t => { const b = t.getBoundingClientRect(); showTip(t, b.left - 14, b.top); };
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const t = tipFor(e);
    if (t) showTip(t, e.clientX, e.clientY); else if (!tip.hidden && !(document.activeElement && document.activeElement.matches('[data-tip]:focus-visible'))) tip.hidden = true;
  });
  document.addEventListener('click', e => { const t = tipFor(e); if (t && e.pointerType !== 'mouse') showAt(t); else if (!t) tip.hidden = true; });
  document.addEventListener('focusin', e => { const t = tipFor(e); if (t && t.matches(':focus-visible')) showAt(t); });
  document.addEventListener('focusout', e => { if (tipFor(e)) tip.hidden = true; });
  window.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') tip.hidden = true; });

  // ---------- navigation ----------
  function go(page) { if (!Views[page]) page = 'dashboard'; if (location.hash !== '#' + page) location.hash = page; else render(); }
  function render() {
    let page = location.hash.slice(1);
    if (!Views[page]) page = 'dashboard';
    S.page = page;
    UI.setFormat(S.settings.locale, S.settings.currency);
    $('#nav').innerHTML = PAGES.map(([id, label]) => `<a href="#${id}"${id === page ? ' aria-current="page"' : ''}>${label}</a>`).join('');
    $('#acct').textContent = S.accountHint ? 'Account ••' + S.accountHint : '';
    $('#year').innerHTML = years().map(y => `<option${y === +S.year ? ' selected' : ''}>${y}</option>`).join('');
    const root = document.createElement('div');   // fresh element: no listeners left over from the last page
    root.className = 'view view-' + page;
    $('#page').replaceChildren(root);
    Views[page].render(root);
    if (window.Reminders) Reminders.refresh();
    topH();
    const cur = $('#nav [aria-current]'); if (cur && $('#nav').scrollWidth > $('#nav').clientWidth) $('#nav').scrollLeft = cur.offsetLeft - 16;
    document.title = (PAGES.find(p => p[0] === page) || [, page === 'setup' ? 'Setup' : 'Accounting'])[1] + ' · Accounting';
  }
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  // Sticky elements sit just under the header, whose height changes on small screens.
  const topH = () => document.documentElement.style.setProperty('--top-h', ($('.top') ? $('.top').offsetHeight : 61) + 'px');
  window.addEventListener('resize', topH);
  $('#year').addEventListener('change', e => { S.year = +e.target.value; save(); render(); });

  /** Start the setup wizard again from its first question. */
  function startSetup() { S.setup.step = 0; save(); go('setup'); }

  if (ACC.isNew || ACC.adopt) write();   // a new account exists as soon as it is opened
  if (!S.setup.done) history.replaceState(null, '', '#setup');   // a new account starts with the setup wizard
  window.App = { S, save, write, changeCode, deleteAccount, startSetup, flash, books, estimateBooks, scenario, effective, result, render, go, markEdited, scenarioOptions, breakdownTable, splitBar, lineValue, sourcesHtml, regimesHtml, bindRegimes, regimeDialog, BUCKETS, years };
  render();
  Reminders.start();
})();
