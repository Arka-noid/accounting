/* App core: state, saving, navigation, shared pieces. Views live in js/views/*.js. */
(function () {
  'use strict';
  const { $, esc, money, number } = UI;
  const S = Store.load(localStorage, UI.today());

  const BUCKETS = { income: 'Income', expenses: 'Expenses', social: 'Social contributions', tax: 'Taxes', fees: 'Fees', retained: 'Kept in the company or set aside', none: 'Neither (moves money)' };
  const PAGES = [['dashboard', 'Dashboard'], ['income', 'Income'], ['expenses', 'Expenses'], ['vat', 'VAT'], ['scenarios', 'Scenarios'], ['settings', 'Settings']];

  // ---------- saving ----------
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(Store.KEY, JSON.stringify(S)); flash('Saved'); }
      catch (e) { flash('Could not save: storage is full or blocked', true); }
    }, 250);
  }
  function flash(text, bad) {
    const el = $('#saved'); if (!el) return;
    el.textContent = text; el.classList.toggle('bad', !!bad); el.classList.add('on');
    clearTimeout(flash.t); flash.t = setTimeout(() => el.classList.remove('on'), 1600);
  }

  // ---------- data ----------
  const books = (opts) => Engine.aggregate(S, Object.assign({ year: S.year, project: S.basis === 'projection', today: UI.today() }, opts || {}));
  const scenario = id => S.scenarios.find(x => x.id === (id || S.active)) || S.scenarios[0];
  const result = (scn, a) => Engine.run(scn, a || books());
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
    const order = ['My scenarios', 'Belgium', 'Spain', 'Italy', 'Employer of record', 'Other'];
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
      <p class="muted">Not applied unless you tick them. Each one only applies if you meet all its conditions: check them with an adviser before relying on it.</p>
      ${list.map(v => { const on = !!+v.value; return `<div class="regime${on ? ' on' : ''}">
        <label class="regime-toggle"><input type="checkbox" data-regime="${v.j}"${on ? ' checked' : ''}><span><b>${esc(v.label)}</b> <span class="muted">${on ? 'applied' : 'not applied'}</span></span></label>
        ${v.note ? `<p>${esc(v.note)}</p>` : ''}
        ${on && v.check && fails(v) ? `<p class="regime-warn" role="status">${esc(v.checkFail || 'A condition of this regime is not met.')}</p>` : ''}
        <h4>Requirements</h4><ul>${v.requires.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        ${(v.sources || []).length ? `<h4>References</h4><div class="regime-src">${sourcesHtml({ sources: v.sources })}</div>` : ''}
      </div>`; }).join('')}</section>`;
  }
  function bindRegimes(root, scn) {
    root.addEventListener('change', e => {
      const el = e.target;
      if (!el.dataset || el.dataset.regime == null) return;
      scn.values[+el.dataset.regime].value = el.checked ? 1 : 0;
      markEdited(scn); save(); render();
    });
  }
  const visibleLines = r => r.lines.filter(l => !(l.hideZero && Math.abs(l.value) < 0.005));
  function breakdownTable(r) {
    return `<div class="table-wrap"><table class="breakdown">
      <thead><tr><th>Line</th><th class="num">Per year</th><th class="src">Rule and source</th></tr></thead>
      <tbody>${visibleLines(r).map(l => `<tr class="${l.effect}${l.result ? ' result' : ''}${l.error ? ' has-error' : ''}">
        <td>${esc(l.label)}${l.error ? `<div class="error">${esc(l.error)}</div>` : ''}</td>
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

  // ---------- tooltip (charts and bars) ----------
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; document.body.appendChild(tip);
  document.addEventListener('pointermove', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) { tip.hidden = true; return; }
    tip.textContent = t.dataset.tip; tip.hidden = false;
    const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), y = e.clientY - tip.offsetHeight - 12;
    tip.style.left = x + 'px'; tip.style.top = (y < 8 ? e.clientY + 18 : y) + 'px';
  });

  // ---------- navigation ----------
  function go(page) { if (!Views[page]) page = 'dashboard'; if (location.hash !== '#' + page) location.hash = page; else render(); }
  function render() {
    let page = location.hash.slice(1);
    if (!Views[page]) page = 'dashboard';
    S.page = page;
    UI.setFormat(S.settings.locale, S.settings.currency);
    $('#nav').innerHTML = PAGES.map(([id, label]) => `<a href="#${id}"${id === page ? ' aria-current="page"' : ''}>${label}</a>`).join('');
    $('#year').innerHTML = years().map(y => `<option${y === +S.year ? ' selected' : ''}>${y}</option>`).join('');
    const root = document.createElement('div');   // fresh element: no listeners left over from the last page
    root.className = 'view view-' + page;
    $('#page').replaceChildren(root);
    Views[page].render(root);
    topH();
    const cur = $('#nav [aria-current]'); if (cur && $('#nav').scrollWidth > $('#nav').clientWidth) $('#nav').scrollLeft = cur.offsetLeft - 16;
    document.title = (PAGES.find(p => p[0] === page) || [, 'Accounting'])[1] + ' · Accounting';
  }
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  // Sticky elements sit just under the header, whose height changes on small screens.
  const topH = () => document.documentElement.style.setProperty('--top-h', ($('.top') ? $('.top').offsetHeight : 61) + 'px');
  window.addEventListener('resize', topH);
  $('#year').addEventListener('change', e => { S.year = +e.target.value; save(); render(); });

  window.App = { S, save, flash, books, scenario, result, render, go, markEdited, scenarioOptions, breakdownTable, splitBar, lineValue, regimesHtml, bindRegimes, BUCKETS, years };
  render();
})();
