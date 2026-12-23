/* Scenarios page: pick, create, and edit scenarios made of values and line items. */
(function () {
  'use strict';
  const { $, $$, esc, money } = UI;

  const TYPES = [['data', 'From your books'], ['fixed', 'Fixed amount'], ['percent', 'Percentage of an amount'], ['scale', 'Tax scale (brackets)'], ['band', 'Lookup table (bands)'], ['formula', 'Formula']];
  const EFFECTS = [['add', 'Adds to the total'], ['subtract', 'Subtracts from the total'], ['subtotal', 'Subtotal (shows the total so far)'], ['info', 'Information only']];
  const KINDS = [['rule', 'The rules (here)'], ['input', 'You, for every scenario'], ['choice', 'You, for this scenario']];
  const UNITS = [['€', 'Amount'], ['%', '%'], ['×', '×'], ['', 'Number'], ['yesno', 'Yes / no']];
  const typeOf = l => (l.calc && l.calc.type === 'scale' && l.calc.mode === 'band' ? 'band' : (l.calc && l.calc.type) || 'fixed');
  const newCalc = (type, old) => {
    const base = old && old.base;
    switch (type) {
      case 'data': return { type: 'data', source: 'expenses', field: 'amount', categories: [], exclude: false };
      case 'percent': return { type: 'percent', rate: 10, base: base || '' };
      case 'scale': return { type: 'scale', mode: 'progressive', base: base || '', brackets: [[10000, 0], [40000, 25], [null, 45]] };
      case 'band': return { type: 'scale', mode: 'band', base: base || '', brackets: [[1000, 0], [null, 0]] };
      case 'formula': return { type: 'formula', expr: '0' };
      default: return { type: 'fixed', amount: 0, per: 'year' };
    }
  };
  /** Numbers stay numbers; anything else is kept as a formula string. */
  const coerce = v => { const s = String(v).trim(); return /^-?\d+(?:[.,]\d+)?$/.test(s) ? parseFloat(s.replace(',', '.')) : s; };
  const setPath = (obj, path, value) => {
    const ks = path.split('.'); let o = obj;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = value;
  };
  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  function uniqueKey(scn, wanted) {
    const used = new Set([...(scn.values || []), ...(scn.lines || [])].map(x => x.key).concat(Engine.RESERVED));
    let k = wanted, i = 2;
    while (used.has(k)) k = wanted + '_' + i++;
    return k;
  }
  /** Rename a value or line key everywhere it is used in the scenario's formulas. */
  function renameKey(scn, from, to) {
    const re = new RegExp('\\b' + from + '\\b', 'g');
    const walk = o => { for (const k of Object.keys(o)) { if (typeof o[k] === 'string' && k !== 'label' && k !== 'note' && k !== 'key') o[k] = o[k].replace(re, to); else if (o[k] && typeof o[k] === 'object') walk(o[k]); } };
    for (const l of scn.lines) if (l.calc) walk(l.calc);
  }

  // ---------- pieces ----------
  const field = (label, ctl, cls) => `<div class="field${cls ? ' ' + cls : ''}"><label>${label}${ctl}</label></div>`;
  /** A field that takes a number or a formula: a one-line textarea that grows, so long formulas are never cut. */
  const text = (path, v, ph, cls) => `<textarea rows="1" class="auto${cls ? ' ' + cls : ''}" data-path="${path}"${ph ? ` placeholder="${esc(ph)}"` : ''} spellcheck="false" autocapitalize="off">${esc(v ?? '')}</textarea>`;
  const label = (path, v, aria) => `<textarea rows="1" class="auto" data-path="${path}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(v ?? '')}</textarea>`;
  const select = (path, opts, v) => `<select data-path="${path}" data-structural>${opts.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;

  /** A bracket cell: a number or a formula (e.g. reduced_band), so it grows like the other formula fields. */
  const cell = (path, v, aria, ph) => `<textarea rows="1" class="auto mono" data-path="${path}" aria-label="${esc(aria)}"${ph ? ` placeholder="${esc(ph)}"` : ''} spellcheck="false" autocapitalize="off">${esc(v ?? '')}</textarea>`;
  function brackets(i, c, valueLabel) {
    return `<div class="brackets wide"><table><thead><tr><th>Up to (empty = no limit)</th><th>${valueLabel}</th><th><span class="sr">Remove</span></th></tr></thead><tbody>
      ${(c.brackets || []).map((b, j) => `<tr><td>${cell(`lines.${i}.calc.brackets.${j}.0`, b[0], 'Up to', 'no limit')}</td>
        <td>${cell(`lines.${i}.calc.brackets.${j}.1`, b[1], valueLabel)}</td>
        <td><button type="button" class="icon" data-br-del="${i}.${j}" aria-label="Remove row">✕</button></td></tr>`).join('')}
      </tbody></table><button type="button" class="small" data-br-add="${i}">Add row</button></div>`;
  }

  function lineBody(l, i, S) {
    const c = l.calc || {}, p = `lines.${i}.calc.`, t = typeOf(l);
    if (l.effect === 'subtotal') return '';
    let fields = field('Calculated as', `<select data-type="${i}">${TYPES.map(([o, lab]) => `<option value="${o}"${o === t ? ' selected' : ''}>${lab}</option>`).join('')}</select>`);
    if (t === 'data') {
      fields += field('Source', select(p + 'source', [['income', 'Income excl. VAT'], ['vat', 'VAT collected'], ['expenses', 'Expenses']], c.source));
      if (c.source === 'expenses') {
        fields += field('Which part', select(p + 'field', [['amount', 'Whole amount'], ['deductible', 'Deductible part'], ['nondeductible', 'Non-deductible part']], c.field));
        fields += `<div class="field wide"><fieldset class="cats"><legend>Categories <small>(none ticked = all)</small></legend>
          ${select(p + 'exclude', [['false', 'Only the ticked ones'], ['true', 'All except the ticked ones']], String(!!c.exclude))}
          <div class="chips">${S.settings.categories.map(cat => `<label class="chip"><input type="checkbox" data-cat="${i}" value="${esc(cat)}"${(c.categories || []).includes(cat) ? ' checked' : ''}> ${esc(cat)}</label>`).join('')}</div></fieldset></div>`;
      }
    } else if (t === 'fixed') {
      fields += field('Amount', text(p + 'amount', c.amount)) + field('Per', select(p + 'per', [['year', 'Year'], ['month', 'Month (× 12)']], c.per || 'year'));
    } else if (t === 'percent') {
      fields += field('Rate (%)', text(p + 'rate', c.rate)) + field('Of', text(p + 'base', c.base, 'the total so far'), 'span2');
    } else if (t === 'scale') {
      fields += field('Applied to', text(p + 'base', c.base, 'the total so far'), 'span2') + brackets(i, c, 'Rate (%)');
    } else if (t === 'band') {
      fields += field('Look up', text(p + 'base', c.base, 'the total so far'), 'span2') + brackets(i, c, 'Value');
    } else if (t === 'formula') {
      fields += field('Formula', text(p + 'expr', c.expr, 'e.g. max(profit, 0) * tax_rate / 100', 'mono'), 'wide');
    }
    if (l.effect !== 'info') fields += field('Category', select(`lines.${i}.bucket`, Object.entries(App.BUCKETS), l.bucket || 'none'));
    return `<div class="li-body">${fields}</div>`;
  }

  function lineMore(l, i) {
    const c = l.calc || {}, p = `lines.${i}.calc.`, t = typeOf(l);
    let f = field('Name in formulas', `<input type="text" class="mono" data-line-key="${i}" value="${esc(l.key || '')}" spellcheck="false">`);
    if (t === 'percent') f += field('Minimum base', text(p + 'minBase', c.minBase)) + field('Maximum base', text(p + 'maxBase', c.maxBase)) + field('Cap on the result', text(p + 'cap', c.cap));
    if (t === 'scale') f += field('Tax-free allowance', text(p + 'allowance', c.allowance)) + field('Taxed on top of', text(p + 'stackOn', c.stackOn, 'e.g. other_income')) + field('Surcharge (%)', text(p + 'surcharge', c.surcharge)) + field('Cap on the result', text(p + 'cap', c.cap));
    if (l.effect === 'info') f += field('Show as', select(`lines.${i}.display`, [['money', 'Amount'], ['percent', 'Percentage'], ['number', 'Number'], ['yesno', 'Yes / No']], l.display || 'money'));
    if (l.effect === 'subtract') f += field('Worth to you (Optimise page)', select(`lines.${i}.worth`, [['', 'Nothing: a cost, tax or contribution'], ['pension', 'Pension saving'], ['company', 'Kept in the company'], ['perk', 'A benefit you would buy anyway']], l.worth || ''), 'span2');
    f += `<div class="field check"><label><input type="checkbox" data-path="lines.${i}.hideZero" data-bool${l.hideZero ? ' checked' : ''}> Hide in the breakdown when zero</label></div>`;
    f += field('Note (shown in the breakdown)', `<textarea class="auto" data-path="lines.${i}.note" rows="2">${esc(l.note || '')}</textarea>`, 'wide');
    return `<details class="li-more"${openMore.has(i) ? ' open' : ''} data-more="${i}"><summary>More options</summary><div class="li-body">${f}</div></details>`;
  }

  const openMore = new Set();

  const openGroups = new Map();
  /** The values table: values without a section first, then one collapsible group per section. A group is open when something in it differs from the ready-made default, unless you opened or closed it. */
  function valuesHtml(scn) {
    const vals = scn.values || [], custom = !scn.preset;
    if (!vals.length) return '';
    // a ready-made scenario shows its rules only; your own shows every value, with who fills it in
    const shown = j => custom || !vals[j].kind || vals[j].kind === 'rule';
    const kindSel = (v, j) => `<select data-path="values.${j}.kind" data-structural aria-label="Filled in by">${KINDS.map(([o, l]) => `<option value="${o}"${o === (v.kind || 'rule') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const orig = scn.preset && Presets.preset(scn.preset);
    const changedValue = v => { const d = orig && orig.values.find(x => x.key === v.key); return (+v.value || 0) !== (d ? +d.value || 0 : 0); };
    const rowOf = (v, j) => `<tr>
            <td data-label="Value">${label(`values.${j}.label`, v.label, 'Label')}</td>
            <td data-label="Amount">${custom && v.kind && v.kind !== 'rule' ? '<span class="muted">In your inputs</span>' : v.unit === 'yesno' ? `<input type="checkbox" ${Array.isArray(v.requires) ? `data-regime="${j}"` : `data-yesno="values.${j}.value"`}${+v.value ? ' checked' : ''} aria-label="${esc(v.label)}">` : `<input type="text" inputmode="decimal" class="num" data-path="values.${j}.value" data-num value="${esc(v.value)}" aria-label="${esc(v.label)}">`}</td>
            <td data-label="Unit"><select data-path="values.${j}.unit" data-structural aria-label="Unit">${UNITS.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(v.unit == null ? '€' : v.unit) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></td>
            <td data-label="Name in formulas"><input type="text" class="mono" data-key="values.${j}" value="${esc(v.key)}" spellcheck="false" aria-label="Name in formulas"></td>
            ${custom ? `<td data-label="Filled in by">${kindSel(v, j)}</td>` : ''}
            <td class="row-end"><button type="button" class="icon" data-val-del="${j}" aria-label="Remove ${esc(v.label)}">✕</button></td></tr>`;
    const head = `<thead><tr><th>Value</th><th class="num">Amount</th><th>Unit</th><th>Name in formulas</th>${custom ? '<th>Filled in by</th>' : ''}<th><span class="sr">Remove</span></th></tr></thead>`;
    const plain = [], groups = new Map();
    vals.forEach((v, j) => { if (!shown(j)) return; if (v.section) { if (!groups.has(v.section)) groups.set(v.section, []); groups.get(v.section).push(j); } else plain.push(j); });
    const table = (idx, withHead) => `<div class="table-wrap"><table class="values-table">${withHead ? head : ''}<tbody>${idx.map(j => rowOf(vals[j], j)).join('')}</tbody></table></div>`;
    return (plain.length ? table(plain, true) : '') + [...groups].map(([name, idx]) => {
      const key = scn.id + ':' + name, n = idx.filter(j => changedValue(vals[j])).length;
      const open = openGroups.has(key) ? openGroups.get(key) : n > 0;
      return `<details class="vgroup"${open ? ' open' : ''} data-vgroup="${esc(key)}"><summary><span>${esc(name)}</span><span class="vcount">${n ? n + ' filled in' : idx.length + ' values'}</span></summary>${table(idx, false)}</details>`;
    }).join('');
  }
  function render(root) {
    const S = App.S, scn = App.scenario(), r = App.result(scn);
    const names = [...(scn.values || []).map(v => [v.key, v.label]), ...scn.lines.filter(l => l.key).map(l => [l.key, l.label]),
      ['total', 'Total so far'], ['income', 'Income excl. VAT'], ['expenses', 'All expenses'], ['expenses_deductible', 'Deductible expenses'], ['vat', 'VAT collected']];
    root.innerHTML = `
      <div class="page-head"><h1>Scenarios</h1><div class="actions">
        <button type="button" class="primary" data-act="new">New scenario</button>
        <button type="button" data-act="import">Import</button></div></div>
      <p class="muted">A scenario turns your books into what you keep: a list of lines that add or subtract from a running total. Start from a ready-made one or from scratch, then change any value or line. Changes save automatically.</p>
      <div class="scenario-pick"><label for="pick"><b>Editing</b></label><select id="pick">${App.scenarioOptions(scn.id)}</select>
        <span class="grow"></span>
        <button type="button" data-act="dup">Duplicate</button>
        ${scn.preset ? `<button type="button" data-act="reset"${scn.edited ? '' : ' disabled'}>Reset to the original</button>` : '<button type="button" class="danger" data-act="delete">Delete</button>'}
        <button type="button" data-act="export">Export</button></div>
      <div class="result-bar" aria-live="polite"><span>You keep <b id="r-net">${money(r.net)}</b></span><span>Taxes and contributions <b id="r-owed">${money(r.buckets.tax + r.buckets.social)}</b></span><a href="#dashboard">See the breakdown</a></div>
      <div id="r-errors">${errorsHtml(r)}</div>

      <section class="card"><h2>About</h2><div class="form-grid">
        ${field('Name', `<input type="text" data-path="name" value="${esc(scn.name)}">`, 'wide')}
        ${field('Description', `<textarea data-path="description" rows="2">${esc(scn.description || '')}</textarea>`, 'wide')}
      </div></section>

      <section class="card inputs-summary"><h2>Your inputs</h2>
        <p class="muted">Your own figures (household, other income, pay, benefits) and the special tax regimes are filled in from the dashboard, so this page only holds the rules. ${(() => { const l = Inputs.summary(scn); return l.length ? 'This scenario uses:' : 'Nothing filled in yet for this scenario.'; })()}</p>
        ${(() => { const l = Inputs.summary(scn); return l.length ? `<ul class="in-list">${l.slice(0, 10).map(x => `<li>${x}</li>`).join('')}${l.length > 10 ? `<li class="muted">and ${l.length - 10} more</li>` : ''}</ul>` : ''; })()}
        <button type="button" class="primary" data-act="inputs">Edit your inputs</button>
      </section>

      <section class="card"><h2>${scn.preset ? 'Rules and rates' : 'Values'}</h2>
        <p class="muted">${scn.preset ? 'Rates, caps and thresholds set by law or by the provider, for 2026. Change them if they differ for you. Lines use them by their name.' : 'Numbers the lines use by their name. A value filled in by you is asked in Your inputs on the dashboard: for every scenario (a fact about you, such as children) or for this scenario only (such as a salary).'}</p>
        ${valuesHtml(scn)}
        <button type="button" data-act="add-value">Add value</button>
      </section>

      <section class="card"><h2>Line items</h2>
        <p class="muted">Lines run from top to bottom. A line can use any value or other line by name, even one further down.</p>
        <ol class="lines">${scn.lines.map((l, i) => `<li class="li ${l.effect}" data-i="${i}">
          <div class="li-head">
            ${field('Line', label(`lines.${i}.label`, l.label), 'grow')}
            ${field('What it does', `<select data-path="lines.${i}.effect" data-structural>${EFFECTS.map(([o, lab]) => `<option value="${o}"${o === l.effect ? ' selected' : ''}>${lab}</option>`).join('')}</select>`)}
            <output class="li-amt" data-amt="${i}">${amountHtml(r.lines[i])}</output>
            <div class="li-tools">
              <button type="button" class="icon" data-move="${i}:-1" aria-label="Move up"${i ? '' : ' disabled'}>↑</button>
              <button type="button" class="icon" data-move="${i}:1" aria-label="Move down"${i < scn.lines.length - 1 ? '' : ' disabled'}>↓</button>
              <button type="button" class="icon" data-line-dup="${i}" aria-label="Duplicate line">⧉</button>
              <button type="button" class="icon" data-line-del="${i}" aria-label="Delete line">✕</button></div>
          </div>
          ${lineBody(l, i, S)}
          ${lineMore(l, i)}
          <p class="error" data-err="${i}"${r.lines[i] && r.lines[i].error ? '' : ' hidden'}>${esc(r.lines[i] && r.lines[i].error)}</p>
        </li>`).join('')}</ol>
        <div class="row"><button type="button" data-act="add-line">Add line</button><button type="button" data-act="add-subtotal">Add subtotal</button></div>
        <details class="help"><summary>How formulas work</summary>
          <p>Wherever a field accepts a number you can also write a formula: <code>director_pay * 12</code>, <code>max(profit, 0) * 25 / 100</code>, <code>if(company_year >= 3, 18, 30)</code>.</p>
          <p>Use <code>+ - * /</code>, brackets, comparisons (<code>&lt; &lt;= &gt; &gt;= == !=</code>, which give 1 or 0) and <code>min</code>, <code>max</code>, <code>round</code>, <code>abs</code>, <code>if(condition, then, else)</code>, <code>and</code>, <code>or</code>, <code>not</code>.</p>
          <p>Names you can use here: ${names.map(([k, l]) => `<code title="${esc(l)}">${esc(k)}</code>`).join(' ')}</p>
        </details>
      </section>
      `;
    bind(root, scn);
    requestAnimationFrame(() => autosizeAll(root));
  }

  const autosize = el => { if (!el.offsetParent) return; el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; };
  const autosizeAll = root => $$('textarea.auto', root).forEach(autosize);

  function amountHtml(l) {
    if (!l) return '';
    if (l.effect === 'subtotal' || l.effect === 'info') return `<span class="${l.effect}">${App.lineValue(l)}</span>`;
    return App.lineValue(l);
  }
  const errorsHtml = r => {
    const top = r.errors.filter(e => !/: /.test(e) || /used twice|not a valid name|reserved/.test(e));
    return top.length ? `<div class="banner bad"><p>${top.map(esc).join('<br>')}</p></div>` : '';
  };

  function refresh(root, scn) {
    const r = App.result(scn);
    $('#r-net', root).textContent = money(r.net);
    $('#r-owed', root).textContent = money(r.buckets.tax + r.buckets.social);
    $('#r-errors', root).innerHTML = errorsHtml(r);
    r.lines.forEach((l, i) => {
      const a = $(`[data-amt="${i}"]`, root); if (a) a.innerHTML = amountHtml(l);
      const e = $(`[data-err="${i}"]`, root); if (e) { e.textContent = l.error || ''; e.hidden = !l.error; }
    });
  }

  function bind(root, scn) {
    const S = App.S;
    const changed = (structural) => { App.markEdited(scn); App.save(); if (structural) App.render(); else refresh(root, scn); };
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('textarea.auto')) { e.preventDefault(); e.target.blur(); } });
    root.addEventListener('input', e => {
      const el = e.target;
      if (el.matches('textarea.auto')) { if (/\n/.test(el.value)) el.value = el.value.replace(/\s*\n\s*/g, ' '); autosize(el); }
      if (el.dataset.path && !('structural' in el.dataset) && el.type !== 'checkbox') {
        const v = 'num' in el.dataset ? UI.parseNum(el.value) : 'numOrNull' in el.dataset ? (el.value.trim() === '' ? null : UI.parseNum(el.value))
          : /\.brackets\.\d+\.0$/.test(el.dataset.path) && el.value.trim() === '' ? null   // an empty limit: no limit
          : /\.(calc)\./.test(el.dataset.path) ? coerce(el.value) : el.value;
        setPath(scn, el.dataset.path, v); changed(false);
      }
    });
    root.addEventListener('change', e => {
      const el = e.target;
      if (el.id === 'pick') { S.active = el.value; App.save(); App.render(); return; }
      if ('yesno' in el.dataset) { setPath(scn, el.dataset.yesno, el.checked ? 1 : 0); changed(true); return; }
      if (el.dataset.key) {           // rename a value: update every formula that uses it
        const v = getPath(scn, el.dataset.key), want = UI.slug(el.value);
        if (want !== v.key) { const k = uniqueKey(scn, want); renameKey(scn, v.key, k); v.key = k; }
        changed(true); return;
      }
      if (el.dataset.lineKey) {      // rename a line: same
        const l = scn.lines[+el.dataset.lineKey], want = UI.slug(el.value);
        if (want !== l.key) { const k = uniqueKey(scn, want); if (l.key) renameKey(scn, l.key, k); l.key = k; }
        changed(true); return;
      }
      if (el.dataset.type) { const l = scn.lines[+el.dataset.type]; l.calc = newCalc(el.value, l.calc); changed(true); return; }
      if (el.dataset.cat) {
        const c = scn.lines[+el.dataset.cat].calc;
        c.categories = $$(`[data-cat="${el.dataset.cat}"]`, root).filter(x => x.checked).map(x => x.value);
        changed(false); return;
      }
      if ('bool' in el.dataset) { setPath(scn, el.dataset.path, el.checked); changed(false); return; }
      if ('structural' in el.dataset) {
        const v = el.dataset.path.endsWith('.exclude') ? el.value === 'true' : el.value;
        setPath(scn, el.dataset.path, v);
        if (el.dataset.path.endsWith('.effect') && v === 'subtotal') { const l = getPath(scn, el.dataset.path.replace(/\.effect$/, '')); l.calc = { type: 'subtotal' }; l.bucket = 'none'; }
        else if (el.dataset.path.endsWith('.effect')) { const l = getPath(scn, el.dataset.path.replace(/\.effect$/, '')); if (!l.calc || l.calc.type === 'subtotal') l.calc = newCalc('fixed'); if (v === 'info') l.bucket = 'none'; }
        changed(true);
      }
    });
    root.addEventListener('toggle', e => { const g = e.target.closest && e.target.closest('[data-vgroup]'); if (g) openGroups.set(g.dataset.vgroup, g.open); const d = e.target.closest && e.target.closest('[data-more]'); if (d) { const i = +d.dataset.more; d.open ? openMore.add(i) : openMore.delete(i); autosizeAll(d); } }, true);
    root.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.move) { const [i, dir] = d.move.split(':').map(Number), j = i + dir; [scn.lines[i], scn.lines[j]] = [scn.lines[j], scn.lines[i]]; openMore.clear(); changed(true); }
      else if (d.lineDel) { const l = scn.lines[+d.lineDel]; if (confirm(`Delete the line "${l.label}"?`)) { scn.lines.splice(+d.lineDel, 1); openMore.clear(); changed(true); } }
      else if (d.lineDup) { const l = JSON.parse(JSON.stringify(scn.lines[+d.lineDup])); l.key = uniqueKey(scn, l.key || 'line'); l.label += ' (copy)'; scn.lines.splice(+d.lineDup + 1, 0, l); openMore.clear(); changed(true); }
      else if (d.valDel) { scn.values.splice(+d.valDel, 1); changed(true); }
      else if (d.brAdd) { const c = scn.lines[+d.brAdd].calc; c.brackets = c.brackets || []; const last = c.brackets[c.brackets.length - 1]; c.brackets.splice(Math.max(c.brackets.length - 1, 0), 0, [0, last ? last[1] : 0]); changed(true); }
      else if (d.brDel) { const [i, j] = d.brDel.split('.').map(Number); scn.lines[i].calc.brackets.splice(j, 1); changed(true); }
      else if (d.act === 'add-value') { scn.values = scn.values || []; scn.values.push({ key: uniqueKey(scn, 'value'), label: 'New value', value: 0, unit: '€' }); changed(true); }
      else if (d.act === 'add-line' || d.act === 'add-subtotal') {
        const sub = d.act === 'add-subtotal';
        const l = sub ? { key: uniqueKey(scn, 'subtotal'), label: 'Subtotal', effect: 'subtotal', bucket: 'none', calc: { type: 'subtotal' } }
          : { key: uniqueKey(scn, 'line'), label: 'New line', effect: 'subtract', bucket: 'expenses', calc: newCalc('fixed') };
        const last = scn.lines.length - 1, at = last >= 0 && scn.lines[last].result ? last : scn.lines.length;
        scn.lines.splice(at, 0, l); openMore.clear(); changed(true);
        const input = $(`[data-path="lines.${at}.label"]`); if (input) { input.scrollIntoView({ block: 'center' }); input.select(); }
      }
      else if (d.act === 'new') newScenario();
      else if (d.act === 'dup') { const c = copyOf(scn, scn.name + ' (copy)'); S.scenarios.push(c); S.active = c.id; App.save(); App.render(); }
      else if (d.act === 'reset' && confirm('Undo all your changes to this scenario?')) { const i = S.scenarios.indexOf(scn); S.scenarios[i] = Presets.preset(scn.preset); App.save(); App.render(); }
      else if (d.act === 'delete' && confirm(`Delete the scenario "${scn.name}"?`)) { S.scenarios.splice(S.scenarios.indexOf(scn), 1); S.active = S.scenarios[0].id; App.save(); App.render(); }
      else if (d.act === 'export') UI.download(UI.slug(scn.name) + '.scenario.json', JSON.stringify(scn, null, 2));
      else if (d.act === 'import') importScenario();
      else if (d.act === 'inputs') Inputs.dialog(scn);
    });
  }

  function copyOf(scn, name) {
    const c = JSON.parse(JSON.stringify(scn));
    delete c.preset; delete c.edited;
    return Object.assign(c, { id: 'my-' + Store.uid(), name, group: 'My scenarios' });
  }
  async function newScenario() {
    const S = App.S;
    const out = await UI.form('New scenario', [
      { key: 'name', label: 'Name', required: true, wide: true },
      { key: 'from', label: 'Start from', type: 'select', wide: true, options: [['', 'Blank: income, expenses and one tax line'], ...S.scenarios.map(s => [s.id, 'A copy of ' + s.name])] }
    ], { name: 'My scenario', from: '' }, { submit: 'Create' });
    if (!out) return;
    const base = out.from ? S.scenarios.find(s => s.id === out.from) : Presets.blank();
    const c = copyOf(base, out.name);
    S.scenarios.push(c); S.active = c.id; App.save(); App.render();
  }
  async function importScenario() {
    const txt = await UI.pickFile(); if (!txt) return;
    try {
      const x = JSON.parse(txt);
      if (!Array.isArray(x.lines)) throw new Error('this is not a scenario file');
      const c = copyOf(x, x.name || 'Imported scenario');
      App.S.scenarios.push(c); App.S.active = c.id; App.save(); App.render();
    } catch (err) { alert('Could not import: ' + err.message); }
  }

  (window.Views = window.Views || {}).scenarios = { render };
})();
