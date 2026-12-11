/* Shared UI helpers: escaping, number formats, dialog forms, downloads. */
(function () {
  'use strict';
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => new Date().toISOString().slice(0, 10);

  let fmt = { locale: 'fr-BE', currency: 'EUR' };
  const setFormat = (locale, currency) => { fmt = { locale: locale || 'fr-BE', currency: currency || 'EUR' }; };
  /** An amount in a given currency (invoices in USD, ...). All calculations stay in EUR. */
  const moneyIn = (n, currency, decimals) => {
    const v = +n || 0;
    try { return new Intl.NumberFormat(fmt.locale, { style: 'currency', currency: currency || 'EUR', minimumFractionDigits: decimals === false ? 0 : 2, maximumFractionDigits: decimals === false ? 0 : 2 }).format(v); }
    catch (e) { return v.toFixed(2) + ' ' + (currency || ''); }
  };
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
   * A modal form. fields: [{ key, label, type: text|number|date|select|checkbox|textarea, options: [[value, label]], help, wide, step, required, inputmode }]
   * Resolves with the values, or null when cancelled. opts.onDelete adds a Delete button.
   * opts.live(api, changedKey) runs when the form opens and on every edit: api.get(key), api.set(key, value),
   * api.show(key, visible), api.lock(key, locked), api.label(key, text), api.preview(html).
   */
  function form(title, fields, values, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const dlg = document.createElement('dialog');
      dlg.className = 'modal';
      const input = f => {
        const v = values[f.key] ?? '';
        const id = 'f-' + f.key;
        const lab = `<label for="${id}" data-label>${esc(f.label)}</label>`;
        const help = f.help ? `<small>${esc(f.help)}</small>` : '';
        let ctl;
        if (f.type === 'select') ctl = `<select id="${id}" name="${f.key}">${f.options.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
        else if (f.type === 'checkbox') return `<div class="field check${f.wide ? ' wide' : ''}" data-field="${f.key}"><label><input type="checkbox" id="${id}" name="${f.key}"${v ? ' checked' : ''}> <span data-label>${esc(f.label)}</span></label>${help}</div>`;
        else if (f.type === 'textarea') ctl = `<textarea id="${id}" name="${f.key}" rows="3">${esc(v)}</textarea>`;
        else ctl = `<input id="${id}" name="${f.key}" type="${f.type === 'number' ? 'text' : f.type || 'text'}"${f.type === 'number' ? ' inputmode="decimal"' : f.inputmode ? ` inputmode="${f.inputmode}" autocomplete="off"` : ''} value="${esc(f.type === 'number' ? (v === '' ? '' : String(v)) : v)}"${f.required ? ' required' : ''}${f.list ? ` list="${f.list}"` : ''}>`;
        return `<div class="field${f.wide ? ' wide' : ''}" data-field="${f.key}">${lab}${ctl}${help}</div>`;
      };
      dlg.innerHTML = `<form method="dialog" novalidate>
        <header><h2>${esc(title)}</h2><button type="button" class="icon" data-close aria-label="Close">✕</button></header>
        <div class="form-grid">${fields.map(input).join('')}</div>
        ${opts.live ? '<div class="form-preview" aria-live="polite"></div>' : ''}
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
      if (opts.live) {
        const el = k => dlg.querySelector(`[name="${k}"]`), wrap = k => dlg.querySelector(`[data-field="${k}"]`);
        const typeOf = k => (fields.find(f => f.key === k) || {}).type;
        const api = {
          get: k => { const e = el(k); if (!e) return undefined; return e.type === 'checkbox' ? e.checked : typeOf(k) === 'number' ? parseNum(e.value) : e.value.trim(); },
          set: (k, v) => { const e = el(k); if (!e) return; if (e.type === 'checkbox') e.checked = !!v; else e.value = v == null ? '' : String(v); },
          show: (k, on) => { const w = wrap(k); if (w) w.hidden = !on; },
          lock: (k, on) => { const e = el(k); if (e) { e.readOnly = !!on; e.classList.toggle('locked', !!on); } },
          label: (k, t) => { const w = wrap(k); const l = w && w.querySelector('[data-label]'); if (l) l.textContent = t; },
          preview: html => { $('.form-preview', dlg).innerHTML = html; }
        };
        const run = key => { try { opts.live(api, key); } catch (err) { console.error(err); } };
        dlg.addEventListener('input', e => { if (e.target.name) run(e.target.name); });
        dlg.addEventListener('change', e => { if (e.target.name && e.target.tagName === 'SELECT') run(e.target.name); });
        run(null);
      }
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

  window.UI = { $, $$, esc, today, setFormat, money, moneyIn, number, percent, date, parseNum, form, download, csv, pickFile, slug };
})();
