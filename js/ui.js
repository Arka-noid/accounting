/* Shared UI helpers: escaping, number formats, dialog forms, downloads. */
(function () {
  'use strict';
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => new Date().toISOString().slice(0, 10);

  let fmt = { locale: 'fr-BE', currency: 'EUR' };
  const setFormat = (locale, currency) => { fmt = { locale: locale || 'fr-BE', currency: currency || 'EUR' }; };
  const money = (n, decimals) => {
    const v = Math.round((+n || 0) * (decimals ? 100 : 1)) / (decimals ? 100 : 1) || 0;
    try { return new Intl.NumberFormat(fmt.locale, { style: 'currency', currency: fmt.currency, minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: decimals ? 2 : 0 }).format(v); }
    catch (e) { return v.toFixed(decimals ? 2 : 0) + ' ' + fmt.currency; }
  };
  const number = (n, max) => (+n || 0).toLocaleString(fmt.locale, { maximumFractionDigits: max == null ? 2 : max });
  const percent = n => (Number.isFinite(n) ? (n * 100).toLocaleString(fmt.locale, { maximumFractionDigits: 1 }) + ' %' : '–');
  const date = d => { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${dd}/${m}/${y}`; };
  const parseNum = v => { if (v === '' || v == null) return 0; const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

  /**
   * A modal form. fields: [{ key, label, type: text|number|date|select|checkbox|textarea, options: [[value, label]], help, wide, step, required }]
   * Resolves with the values, or null when cancelled. opts.onDelete adds a Delete button.
   */
  function form(title, fields, values, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const dlg = document.createElement('dialog');
      dlg.className = 'modal';
      const input = f => {
        const v = values[f.key] ?? '';
        const id = 'f-' + f.key;
        const lab = `<label for="${id}">${esc(f.label)}</label>`;
        const help = f.help ? `<small>${esc(f.help)}</small>` : '';
        let ctl;
        if (f.type === 'select') ctl = `<select id="${id}" name="${f.key}">${f.options.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
        else if (f.type === 'checkbox') return `<div class="field check${f.wide ? ' wide' : ''}"><label><input type="checkbox" id="${id}" name="${f.key}"${v ? ' checked' : ''}> ${esc(f.label)}</label>${help}</div>`;
        else if (f.type === 'textarea') ctl = `<textarea id="${id}" name="${f.key}" rows="3">${esc(v)}</textarea>`;
        else ctl = `<input id="${id}" name="${f.key}" type="${f.type === 'number' ? 'text' : f.type || 'text'}"${f.type === 'number' ? ' inputmode="decimal"' : ''} value="${esc(f.type === 'number' ? (v === '' ? '' : String(v)) : v)}"${f.required ? ' required' : ''}${f.list ? ` list="${f.list}"` : ''}>`;
        return `<div class="field${f.wide ? ' wide' : ''}">${lab}${ctl}${help}</div>`;
      };
      dlg.innerHTML = `<form method="dialog" novalidate>
        <header><h2>${esc(title)}</h2><button type="button" class="icon" data-close aria-label="Close">✕</button></header>
        <div class="form-grid">${fields.map(input).join('')}</div>
        <p class="error" role="alert" hidden></p>
        <footer>${opts.onDelete ? '<button type="button" class="danger" data-delete>Delete</button>' : ''}<span class="grow"></span>
          <button type="button" data-close>Cancel</button><button type="submit" class="primary">${esc(opts.submit || 'Save')}</button></footer>
      </form>`;
      document.body.appendChild(dlg);
      const done = r => { dlg.close(); dlg.remove(); resolve(r); };
      dlg.addEventListener('cancel', e => { e.preventDefault(); done(null); });
      $$('[data-close]', dlg).forEach(b => b.addEventListener('click', () => done(null)));
      const del = $('[data-delete]', dlg);
      if (del) del.addEventListener('click', () => { if (confirm('Delete this entry?')) { opts.onDelete(); done(null); } });
      $('form', dlg).addEventListener('submit', e => {
        e.preventDefault();
        const out = {};
        for (const f of fields) {
          const el = dlg.querySelector(`[name="${f.key}"]`);
          out[f.key] = f.type === 'checkbox' ? el.checked : f.type === 'number' ? parseNum(el.value) : el.value.trim();
          if (f.required && out[f.key] === '') { const err = $('.error', dlg); err.textContent = f.label + ' is required.'; err.hidden = false; el.focus(); return; }
        }
        if (opts.validate) { const msg = opts.validate(out); if (msg) { const err = $('.error', dlg); err.textContent = msg; err.hidden = false; return; } }
        done(out);
      });
      dlg.showModal();
      const first = $('input:not([type=checkbox]), select, textarea', dlg);
      if (first) first.focus();
    });
  }

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const csv = rows => rows.map(r => r.map(c => { const s = String(c ?? ''); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n');
  function pickFile(accept) {
    return new Promise(resolve => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || 'application/json';
      i.addEventListener('change', async () => resolve(i.files[0] ? await i.files[0].text() : null));
      i.click();
    });
  }
  /** Turn a label into a formula name: "Tax rate (%)" → tax_rate */
  const slug = s => (String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'n_$1') || 'item').slice(0, 40);

  window.UI = { $, $$, esc, today, setFormat, money, number, percent, date, parseNum, form, download, csv, pickFile, slug };
})();
