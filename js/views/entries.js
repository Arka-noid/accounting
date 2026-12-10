/* Income and Expenses pages: one list view, configured twice. Entries are edited in a dialog. */
(function () {
  'use strict';
  const { esc, money, number } = UI;

  const vatOf = e => (+e.amount || 0) * (+e.vat || 0) / 100;
  const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY', 'SEK', 'DKK', 'NOK', 'PLN', 'CZK', 'HUF', 'RON'];
  const RULES = Engine.VAT_RULES;
  const round2 = n => Math.round((+n || 0) * 100) / 100;
  const curOf = e => e.currency || 'EUR';
  /** The amount in the entry's own currency (old entries are in EUR). */
  const amountCurOf = e => (curOf(e) === 'EUR' ? +e.amount || 0 : +e.amountCur || 0);
  /** Excl. VAT in EUR, with the original amount underneath when the entry is in another currency. */
  const amountCell = e => money(e.amount, true) + (curOf(e) !== 'EUR' ? `<div class="sub">${UI.moneyIn(amountCurOf(e), curOf(e))} × ${number(e.fx, 6)}</div>` : '')
    + (+e.hours ? `<div class="sub">${number(e.hours, 2)} h × ${UI.moneyIn(e.hourlyRate, curOf(e))}</div>` : '');
  const vatCell = e => (e.vatRule && e.vatRule !== 'domestic' && RULES[e.vatRule] ? `<span class="muted">${esc(RULES[e.vatRule].short)}</span>` : money(vatOf(e), true));

  /** Last exchange rate used for a currency, so a new entry starts from it. */
  const lastFx = (S, cur) => (S.settings.fx && S.settings.fx[cur]) || '';
  /** Live part of the entry form: currency, rate, hours × hourly rate, VAT treatment, and an EUR preview. */
  function liveEntry(S, kind, isNew) {
    return (f, changed) => {
      const cur = f.get('currency') || 'EUR', foreign = cur !== 'EUR';
      if (changed === 'currency' && foreign && !f.get('fx')) f.set('fx', lastFx(S, cur));
      if (changed === 'client' && isNew) {          // a known client: start from its last invoice
        const last = S.income.filter(x => x.client === f.get('client')).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
        if (last) {
          f.set('currency', curOf(last)); f.set('vatRule', last.vatRule || 'domestic'); f.set('vat', last.vat);
          if (+last.hourlyRate) f.set('hourlyRate', last.hourlyRate);
          if (curOf(last) !== 'EUR') f.set('fx', lastFx(S, curOf(last)) || last.fx);
          return liveEntry(S, kind, isNew)(f, 'restored');
        }
      }
      f.show('fx', foreign);
      f.label('fx', `Exchange rate: 1 ${cur} in €`);
      f.label('amountCur', `Amount excl. VAT (${cur})`);
      if (kind === 'income') {
        f.label('hourlyRate', `Rate per hour (${cur})`);
        const h = f.get('hours'), r = f.get('hourlyRate'), byHour = h > 0 && r > 0;
        if (byHour) f.set('amountCur', round2(h * r));
        f.lock('amountCur', byHour);
        const rule = f.get('vatRule') || 'domestic';
        f.show('vat', rule === 'domestic');
        if (rule !== 'domestic') f.set('vat', 0);
      }
      const eur = round2(f.get('amountCur') * (foreign ? f.get('fx') : 1)), vat = round2(eur * f.get('vat') / 100);
      const rule = kind === 'income' && RULES[f.get('vatRule')] && f.get('vatRule') !== 'domestic' ? RULES[f.get('vatRule')] : null;
      f.preview(`<b>${money(eur, true)}</b> excl. VAT${foreign ? ` <span class="muted">(${UI.moneyIn(f.get('amountCur'), cur)} at ${number(f.get('fx'), 6)})</span>` : ''}`
        + (rule ? `<div class="muted">No VAT. Mention on the invoice: ${esc(rule.mention)}</div>` : ` · VAT ${money(vat, true)} · total ${money(eur + vat, true)}`)
        + (foreign && !(f.get('fx') > 0) ? '<div class="error">Enter the exchange rate.</div>' : ''));
    };
  }
  const currencyField = { key: 'currency', label: 'Currency', type: 'select', options: CURRENCIES.map(c => [c, c]) };
  const fxField = { key: 'fx', label: 'Exchange rate', type: 'number', help: 'Euros for one unit, on the invoice date (ECB reference rate) or what your bank credited. Calculations use the amount in euros.' };
  const CONFIG = {
    income: {
      title: 'Income', noun: 'invoice', list: S => S.income,
      blank: S => ({ date: UI.today(), number: nextNumber(S), client: '', description: '', currency: 'EUR', fx: 1, hours: '', hourlyRate: '', amountCur: 0, vatRule: S.settings.vatRegistered ? 'domestic' : 'exempt', vat: S.settings.vatRegistered ? S.settings.defaultVat : 0, paid: false }),
      fields: S => [
        { key: 'date', label: 'Date', type: 'date', required: true },
        { key: 'number', label: 'Invoice number' },
        { key: 'client', label: 'Client', list: 'clients', required: true },
        { key: 'description', label: 'Description', wide: true },
        currencyField, fxField,
        { key: 'hours', label: 'Hours (optional)', type: 'number', help: 'With a rate per hour, the amount is hours × rate.' },
        { key: 'hourlyRate', label: 'Rate per hour', type: 'number' },
        { key: 'amountCur', label: 'Amount excl. VAT', type: 'number' },
        { key: 'vatRule', label: 'VAT', type: 'select', options: Object.entries(RULES).map(([k, r]) => [k, r.label]), help: 'A business client in another EU country: reverse charge. A client outside the EU, such as a US company: usually no EU VAT on services.' },
        { key: 'vat', label: 'VAT rate (%)', type: 'number', help: S.settings.vatRegistered ? '' : 'You are not VAT-registered (Settings): usually 0.' },
        { key: 'paid', label: 'Paid', type: 'checkbox' }
      ],
      cols: [
        ['Date', e => UI.date(e.date)], ['No.', e => esc(e.number)], ['Client', e => esc(e.client)], ['Description', e => esc(e.description)],
        ['Excl. VAT', amountCell, 'num'], ['VAT', vatCell, 'num'], ['Total', e => money(+e.amount + vatOf(e), true), 'num'],
        ['Status', e => `<button type="button" class="status ${e.paid ? 'ok' : 'warn'}" data-toggle="${esc(e.id)}" title="Click to mark as ${e.paid ? 'unpaid' : 'paid'}">${e.paid ? 'Paid' : 'Unpaid'}</button>`]
      ],
      filters: [['all', 'All'], ['unpaid', 'Unpaid'], ['paid', 'Paid']],
      filter: (e, f) => f === 'all' || (f === 'paid') === !!e.paid,
      text: e => [e.number, e.client, e.description].join(' '),
      csv: e => [e.date, e.number, e.client, e.description, e.amount, e.vatRule || 'domestic', e.vat, vatOf(e).toFixed(2), curOf(e), amountCurOf(e), e.fx || 1, e.hours || '', e.hourlyRate || '', e.paid ? 'paid' : 'unpaid'],
      csvHead: ['date', 'number', 'client', 'description', 'amount_excl_vat_eur', 'vat_treatment', 'vat_rate', 'vat_eur', 'currency', 'amount_in_currency', 'eur_per_unit', 'hours', 'rate_per_hour', 'status']
    },
    expenses: {
      title: 'Expenses', noun: 'expense', list: S => S.expenses,
      blank: S => ({ date: UI.today(), supplier: '', description: '', category: S.settings.categories[0], currency: 'EUR', fx: 1, amountCur: 0, vat: S.settings.vatRegistered ? S.settings.defaultVat : 0, deductiblePct: 100 }),
      fields: S => [
        { key: 'date', label: 'Date', type: 'date', required: true },
        { key: 'supplier', label: 'Supplier', list: 'suppliers' },
        { key: 'description', label: 'Description', wide: true, required: true },
        { key: 'category', label: 'Category', type: 'select', options: S.settings.categories.map(c => [c, c]) },
        currencyField, fxField,
        { key: 'amountCur', label: 'Amount excl. VAT', type: 'number' },
        { key: 'vat', label: 'VAT rate (%)', type: 'number' },
        { key: 'deductiblePct', label: 'Deductible (%)', type: 'number', help: 'The professional share, e.g. 75 % for a phone also used privately.' }
      ],
      cols: [
        ['Date', e => UI.date(e.date)], ['Supplier', e => esc(e.supplier)], ['Description', e => esc(e.description)], ['Category', e => esc(e.category)],
        ['Excl. VAT', amountCell, 'num'], ['VAT', e => money(vatOf(e), true), 'num'],
        ['Deductible', e => number(e.deductiblePct == null ? 100 : e.deductiblePct, 0) + ' %', 'num'], ['Total', e => money(+e.amount + vatOf(e), true), 'num']
      ],
      filters: null,
      text: e => [e.supplier, e.description, e.category].join(' '),
      csv: e => [e.date, e.supplier, e.description, e.category, e.amount, e.vat, vatOf(e).toFixed(2), e.deductiblePct, curOf(e), amountCurOf(e), e.fx || 1],
      csvHead: ['date', 'supplier', 'description', 'category', 'amount_excl_vat_eur', 'vat_rate', 'vat_eur', 'deductible_pct', 'currency', 'amount_in_currency', 'eur_per_unit']
    }
  };

  function nextNumber(S) {
    const y = String(S.year), nums = S.income.map(e => String(e.number || '')).filter(n => n.startsWith(y)).map(n => parseInt(n.slice(y.length).replace(/\D/g, ''), 10) || 0);
    return y + '-' + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0');
  }

  function view(kind) {
    const C = CONFIG[kind];
    const state = { q: '', f: 'all', cat: '' };
    function edit(entry) {
      const S = App.S, isNew = !entry, values = entry ? Object.assign({ currency: curOf(entry), amountCur: amountCurOf(entry), fx: entry.fx || 1, vatRule: entry.vatRule || 'domestic' }, entry) : C.blank(S);
      return UI.form(isNew ? 'New ' + C.noun : 'Edit ' + C.noun, C.fields(S), values, {
        onDelete: isNew ? null : () => { const list = C.list(S); list.splice(list.indexOf(entry), 1); App.save(); App.render(); },
        live: liveEntry(S, kind, isNew),
        validate: o => (o.currency !== 'EUR' && !(o.fx > 0) ? 'Enter the exchange rate: how many euros one ' + o.currency + ' is worth.' : '')
      }).then(out => {
        if (!out) return;
        Store.finishEntry(out, kind);
        if (out.currency !== 'EUR') S.settings.fx = Object.assign({}, S.settings.fx, { [out.currency]: out.fx });
        if (isNew) { C.list(S).push(Object.assign({ id: Store.uid() }, out)); S.demo = false; }
        else Object.assign(entry, out);
        if (out.date && +out.date.slice(0, 4) !== +S.year) S.year = +out.date.slice(0, 4);
        App.save(); App.render();
      });
    }
    function render(root) {
      const S = App.S, y = String(S.year);
      const all = C.list(S).filter(e => String(e.date).startsWith(y)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const q = state.q.toLowerCase();
      const shown = all.filter(e => (!q || C.text(e).toLowerCase().includes(q)) && (!C.filter || C.filter(e, state.f)) && (!state.cat || e.category === state.cat));
      const tot = shown.reduce((t, e) => ({ amount: t.amount + (+e.amount || 0), vat: t.vat + vatOf(e) }), { amount: 0, vat: 0 });
      const names = [...new Set(C.list(S).map(e => kind === 'income' ? e.client : e.supplier).filter(Boolean))];
      const byCat = kind === 'expenses' ? S.settings.categories.map(c => [c, all.filter(e => e.category === c).reduce((t, e) => t + (+e.amount || 0), 0)]).filter(x => x[1]) : [];
      root.innerHTML = `
        <div class="page-head"><h1>${C.title} ${S.year}</h1><div class="actions">
          <button type="button" class="primary" data-act="add">Add ${C.noun}</button>
          <button type="button" data-act="csv">Export CSV</button></div></div>
        <div class="toolbar">
          <div class="field"><label for="q">Search</label><input id="q" type="search" value="${esc(state.q)}" placeholder="${kind === 'income' ? 'Client, number, description' : 'Supplier, description, category'}"></div>
          ${C.filters ? `<div class="field"><label for="f">Show</label><select id="f">${C.filters.map(([v, l]) => `<option value="${v}"${state.f === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
          ${kind === 'expenses' ? `<div class="field"><label for="cat">Category</label><select id="cat"><option value="">All categories</option>${S.settings.categories.map(c => `<option${state.cat === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div>` : ''}
        </div>
        <datalist id="${kind === 'income' ? 'clients' : 'suppliers'}">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        ${shown.length ? `<div class="table-wrap"><table class="entries">
          <thead><tr>${C.cols.map(([h, , c]) => `<th${c ? ` class="${c}"` : ''}>${h}</th>`).join('')}<th><span class="sr">Edit</span></th></tr></thead>
          <tbody>${shown.map(e => `<tr data-id="${esc(e.id)}">${C.cols.map(([h, f, c]) => `<td data-label="${h}"${c ? ` class="${c}"` : ''}>${f(e)}</td>`).join('')}<td class="row-end"><button type="button" data-edit="${esc(e.id)}">Edit</button></td></tr>`).join('')}</tbody>
          <tfoot><tr><td colspan="${C.cols.findIndex(c => c[0] === 'Excl. VAT')}">${shown.length} ${C.noun}${shown.length === 1 ? '' : 's'}${kind === 'income' && shown.some(e => +e.hours) ? ' · ' + number(shown.reduce((t, e) => t + (+e.hours || 0), 0), 2) + ' hours' : ''}</td><td class="num">${money(tot.amount, true)}</td><td class="num">${money(tot.vat, true)}</td><td colspan="${C.cols.length - C.cols.findIndex(c => c[0] === 'Excl. VAT') - 1}"></td></tr></tfoot>
        </table></div>` : `<div class="empty"><h2>No ${C.noun}s ${all.length ? 'match' : 'in ' + S.year}</h2><p><button type="button" class="primary" data-act="add">Add ${C.noun}</button></p></div>`}
        ${byCat.length ? `<div class="card"><h3>By category</h3><div class="table-wrap"><table><tbody>${byCat.map(([c, v]) => `<tr><td>${esc(c)}</td><td class="num">${money(v, true)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`;

      root.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const find = id => C.list(S).find(x => x.id === id);
        if (b.dataset.act === 'add') edit(null);
        else if (b.dataset.edit) edit(find(b.dataset.edit));
        else if (b.dataset.toggle) { const x = find(b.dataset.toggle); x.paid = !x.paid; App.save(); App.render(); }
        else if (b.dataset.act === 'csv') UI.download(`${kind}-${S.year}.csv`, UI.csv([C.csvHead, ...all.map(C.csv)]), 'text/csv');
      });
      root.addEventListener('dblclick', e => { const tr = e.target.closest('tr[data-id]'); if (tr && !e.target.closest('button')) edit(C.list(S).find(x => x.id === tr.dataset.id)); });
      const q$ = root.querySelector('#q');
      q$.addEventListener('input', () => { state.q = q$.value; const pos = q$.selectionStart; App.render(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); });
      for (const id of ['f', 'cat']) { const s = root.querySelector('#' + id); if (s) s.addEventListener('change', () => { state[id] = s.value; App.render(); }); }
    }
    return { render };
  }

  window.Views = window.Views || {};
  Views.income = view('income');
  Views.expenses = view('expenses');
})();
