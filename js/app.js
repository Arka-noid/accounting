/* UI for the accounting app. Plain JavaScript, no build step. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = n => (Math.round(n) || 0).toLocaleString('fr-BE') + ' €';
  const pct = n => (n * 100).toLocaleString('fr-BE', { maximumFractionDigits: 1 }) + ' %';
  const KEY = 'accounting-app-v1';
  const uid = () => Math.random().toString(36).slice(2, 9);

  // ---------- state ----------
  const sample = () => ({
    invoices: Array.from({ length: 12 }, (_, i) => ({ id: uid(), client: 'Main client', month: i + 1, amount: 8800, vat: 21 })),
    expenses: [
      { id: uid(), label: 'Rent share (home office)', amount: 3600, category: 'structural', deductiblePct: 100, smartReimbursed: false },
      { id: uid(), label: 'Internet and phone', amount: 600, category: 'structural', deductiblePct: 100, smartReimbursed: true },
      { id: uid(), label: 'Software and subscriptions', amount: 600, category: 'structural', deductiblePct: 100, smartReimbursed: true },
      { id: uid(), label: 'Travel to clients', amount: 400, category: 'direct', deductiblePct: 100, smartReimbursed: true },
      { id: uid(), label: 'Materials', amount: 200, category: 'direct', deductiblePct: 100, smartReimbursed: true }
    ]
  });
  const freshState = () => ({
    inputs: sample(),
    situation: { communal: 7, otherIncome: 0, extraExempt: 0, descendants: 0, companyYear: 3, esStarter: false, months: 12 },
    templates: Templates.defaults(),
    selected: 'be-smart',
    tab: 'invoices'
  });
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || freshState(); } catch (e) { S = freshState(); }
  const investDefaults = () => ({ country: 'BE', years: 15, perYear: 10000, returnPct: 6, divYieldPct: 0, terPct: 0.2, brokerFeeYear: 0, tobPct: 0.12, personalDivTaxPct: 30, gainsTaxPct: 10, gainsExemption: 10000, corpRatePct: 20, extractRatePct: 18 });
  S.invest = Object.assign(investDefaults(), S.invest || {});
  // Add any built-in template that a saved state does not have yet.
  for (const d of Templates.defaults()) if (!S.templates.some(t => t.id === d.id)) S.templates.push(d);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable */ } };
  const current = () => S.templates.find(t => t.id === S.selected) || S.templates[0];

  // ---------- inputs ----------
  function drawInputs() {
    for (const b of $('inputTabs').children) b.setAttribute('aria-selected', b.dataset.tab === S.tab);
    const p = $('inputPanel');
    if (S.tab === 'invoices') {
      const rows = S.inputs.invoices.map(i => `<tr data-id="${i.id}" data-list="invoices">
        <td><input data-f="client" value="${esc(i.client)}" aria-label="Client"></td>
        <td style="width:70px"><input data-f="month" type="number" min="1" max="12" value="${esc(i.month)}" aria-label="Month"></td>
        <td style="width:120px"><input data-f="amount" type="number" step="100" value="${esc(i.amount)}" aria-label="Amount excl. VAT"></td>
        <td style="width:70px"><input data-f="vat" type="number" step="1" value="${esc(i.vat)}" aria-label="VAT %"></td>
        <td style="width:44px"><button class="x" type="button" data-del aria-label="Delete invoice">✕</button></td></tr>`).join('');
      p.innerHTML = `<table class="entries"><thead><tr><th>Client</th><th>Month</th><th class="num">Excl. VAT €</th><th>VAT %</th><th></th></tr></thead><tbody>${rows}</tbody></table>
        <div class="row" style="margin-top:10px"><button type="button" data-add="invoices">Add invoice</button>
        <button type="button" class="ghost" id="fill">Fill 12 months with…</button><input id="fillAmount" type="number" value="8800" style="width:110px" aria-label="Monthly amount"></div>
        <div class="totals" id="invTotals"></div>`;
    } else if (S.tab === 'expenses') {
      const rows = S.inputs.expenses.map(x => `<tr data-id="${x.id}" data-list="expenses">
        <td><input data-f="label" value="${esc(x.label)}" aria-label="Description"></td>
        <td style="width:110px"><input data-f="amount" type="number" step="50" value="${esc(x.amount)}" aria-label="Amount per year"></td>
        <td style="width:120px"><select data-f="category" aria-label="Type"><option value="structural"${x.category !== 'direct' ? ' selected' : ''}>Structural</option><option value="direct"${x.category === 'direct' ? ' selected' : ''}>Direct</option></select></td>
        <td style="width:70px"><input data-f="deductiblePct" type="number" min="0" max="100" value="${esc(x.deductiblePct ?? 100)}" aria-label="Deductible %"></td>
        <td style="width:50px;text-align:center"><input data-f="smartReimbursed" type="checkbox"${x.smartReimbursed !== false ? ' checked' : ''} aria-label="Smart reimburses"></td>
        <td style="width:44px"><button class="x" type="button" data-del aria-label="Delete expense">✕</button></td></tr>`).join('');
      p.innerHTML = `<p class="small mute" style="margin-top:0"><b>Structural</b>: fixed costs of running your activity (rent share, internet, software). <b>Direct</b>: costs of a specific project (travel, materials, subcontracting). Amounts per year.</p>
        <table class="entries"><thead><tr><th>Expense</th><th class="num">€ / year</th><th>Type</th><th>Deduct. %</th><th>Smart</th><th></th></tr></thead><tbody>${rows}</tbody></table>
        <div class="row" style="margin-top:10px"><button type="button" data-add="expenses">Add expense</button></div>
        <div class="totals" id="expTotals"></div>`;
    } else if (S.tab === 'invest') {
      const v = S.invest, be = v.country !== 'ES';
      const f = (k, label, help, attrs) => `<label class="field"><span>${label}${help ? `<small>${help}</small>` : ''}</span><input data-inv="${k}" type="number" step="any" value="${esc(v[k])}" ${attrs || ''}></label>`;
      p.innerHTML = `<p class="small mute" style="margin-top:0">Compares investing the same yearly profit in ETFs <b>personally</b> (the company pays it out as a dividend first, then you invest) or <b>through your company</b> (the company invests it and pays it out at the end). Returns are assumptions, not forecasts.</p>
        <label class="field"><span>Tax country</span><select data-inv="country"><option value="BE"${be ? ' selected' : ''}>Belgium</option><option value="ES"${be ? '' : ' selected'}>Spain</option></select></label>
        ${f('perYear', 'Company profit set aside per year, after corporate tax (€)')}
        ${f('years', 'Years invested', '', 'min="1" max="50" step="1"')}
        ${f('returnPct', 'Expected return per year (%)', 'Before fund costs. A world equity ETF has averaged more over long periods, with large swings.')}
        ${f('divYieldPct', 'Dividend yield paid out (%)', '0 for an accumulating ETF, about 1.5–2 for a distributing one')}
        ${f('terPct', 'Fund cost, TER (%)')}
        ${f('brokerFeeYear', 'Broker fees per year (€)', 'Interactive Brokers: low per-trade fees, no custody fee')}
        <h3>Taxes</h3>
        ${be ? f('tobPct', 'Stock exchange tax, TOB (%)', '0,12 % most EEA-registered ETFs · 0,35 % non-EEA · 1,32 % Belgian-registered accumulating. Charged on buy and sell.') : ''}
        ${be ? f('extractRatePct', 'Dividend withholding when the company pays out (%)', '18 % VVPRbis from year 3, 30 % before') : ''}
        ${be ? f('personalDivTaxPct', 'Withholding on ETF dividends you receive (%)') : ''}
        ${be ? f('gainsTaxPct', 'Personal capital gains tax (%)') : ''}
        ${be ? f('gainsExemption', 'Yearly capital gains exemption (€)', 'Up to 15.000 € if unused in earlier years') : ''}
        ${f('corpRatePct', 'Corporate tax on gains and dividends in the company (%)', be ? '20 % on the first 100.000 € of profit, 25 % above' : '19 % / 21 % micro-company scale in 2026')}
        ${be ? '' : '<p class="small mute">Spain: dividends and gains are taxed on the savings scale (19–30 %) set in the "Company SL (Spain)" template.</p>'}
        <div id="invResult"></div>`;
      drawInvest();
      return;
    } else {
      const s = S.situation;
      const f = (k, label, help, attrs) => `<label class="field"><span>${label}${help ? `<small>${help}</small>` : ''}</span><input data-s="${k}" type="number" value="${esc(s[k])}" ${attrs || ''}></label>`;
      p.innerHTML = `<p class="small mute" style="margin-top:0">These change the calculation without being invoices or expenses.</p>
        ${f('otherIncome', 'Other taxable income this year (€)', 'A salary or pension on top of this activity. Raises your tax rate.')}
        ${f('companyYear', 'Company financial year', 'Year 1–2: dividends at 30 % (BE); new-company rates; minimum-pay exemption', 'min="1" max="30"')}
        ${f('months', 'Months for monthly figures', '', 'min="1" max="12"')}
        <h3>Belgium</h3>
        ${f('communal', 'Municipal surcharge (%)', 'Your municipality: usually 0–9 %', 'step="0.1"')}
        ${f('extraExempt', 'Extra tax-free amount (€)', 'For dependent children or a disability. Check the amount for your situation.')}
        <h3>Spain</h3>
        ${f('descendants', 'Children under 25 living with you', 'Raises the personal and family minimum', 'min="0" max="10"')}
        <label class="field"><span>Tarifa plana (new autónomo)<small>Reduced flat cuota for the first 12 months</small></span><input data-s="esStarter" type="checkbox"${s.esStarter ? ' checked' : ''}></label>
        <h3>Other inputs worth adding</h3>
        <ul class="suggest mute">
          <li>Pension saving (PLCI in Belgium, plan de pensiones in Spain): lowers taxable income.</li>
          <li>Company car or other benefits in kind: taxed separately, can cost the Belgian reduced corporate rate.</li>
          <li>VAT regime: franchise (no VAT) below the small-business threshold.</li>
          <li>Partner's income and joint taxation, which changes the tax brackets.</li>
          <li>Unpaid invoices and payment delays, which change your cash flow.</li>
          <li>Starting year: provisional social contributions in Belgium and a catch-up bill later.</li>
        </ul>`;
    }
    drawTotals();
  }
  function drawInvest() {
    const el = $('invResult'); if (!el) return;
    const sl = S.templates.find(t => t.model === 'es_sl') || Templates.defaults().find(t => t.model === 'es_sl');
    const cfg = Object.assign({}, S.invest, { savingsBrackets: sl.params.savingsBrackets });
    const r = Engine.investProjection(cfg), P = r.personal, C = r.company;
    const win = P.final >= C.final ? 'personal' : 'company', diff = Math.abs(P.final - C.final);
    const W = 400, H = 150, max = Math.max(...P.series, ...C.series, 1), n = P.series.length;
    const path = s => s.map((v, i) => `${i ? 'L' : 'M'}${(n > 1 ? i / (n - 1) : 0) * W},${H - v / max * (H - 10)}`).join('');
    const be = cfg.country !== 'ES';
    const src = (k) => { const s = Templates.SOURCES[k]; return `<a href="${s.u}" target="_blank" rel="noopener"><span class="pill${s.o ? '' : ' n'}">${s.o ? 'Official' : 'Secondary'}</span>${esc(s.t)}</a>`; };
    el.innerHTML = `<h3>After ${cfg.years} years, in your pocket</h3>
      <div class="cards">
        <div class="card${win === 'personal' ? ' best' : ''}" style="cursor:default"><div class="small" style="font-weight:700">Invest personally</div><div class="big">${eur(P.final)}</div><div class="small ${win === 'personal' ? '' : 'mute'}">Taxes ${eur(P.taxes)} · costs ${eur(P.costs)}</div></div>
        <div class="card${win === 'company' ? ' best' : ''}" style="cursor:default"><div class="small" style="font-weight:700">Invest through the company</div><div class="big">${eur(C.final)}</div><div class="small ${win === 'company' ? '' : 'mute'}">Taxes ${eur(C.taxes)} · costs ${eur(C.costs)}</div></div>
      </div>
      <p class="small">${win === 'personal' ? 'Investing personally' : 'Investing through the company'} leaves you <b>${eur(diff)}</b> more, from ${eur(r.paidIn)} of company profit set aside.</p>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Portfolio value over time" style="background:var(--bg);border-radius:8px">
        <path d="${path(P.series)}" fill="none" stroke="var(--ink)" stroke-width="2.5"/><path d="${path(C.series)}" fill="none" stroke="var(--soc)" stroke-width="2.5" stroke-dasharray="6 4"/>
      </svg>
      <div class="legend"><span><i style="background:var(--ink)"></i>Personal portfolio value</span><span><i style="background:var(--soc)"></i>Company portfolio value (before exit taxes)</span></div>
      <table class="breakdown" style="margin-top:12px"><tbody>
        <tr class="g"><td colspan="3">Personal route</td></tr>
        <tr><td>Tax when the company pays you the money</td><td class="num">− ${eur(r.paidIn - P.contributed)}</td><td class="src">${be ? 'Art. 269 CIR 92<br>' + src('be_prog') : 'Savings scale<br>' + src('es_savings')}</td></tr>
        <tr><td>Tax on the gain when you sell</td><td class="num">− ${eur(P.gainTax)}</td><td class="src">${be ? '10 % above the yearly exemption<br>' + src('be_cgt') : 'Savings scale<br>' + src('es_savings')}</td></tr>
        <tr class="g"><td colspan="3">Company route</td></tr>
        <tr><td>Corporate tax on the gain when the company sells</td><td class="num">− ${eur(C.gainTax)}</td><td class="src">${be ? 'Art. 215 CIR 92 · no RDT exemption for most ETFs<br>' + src('be_corp') + '<br>' + src('be_rdt') : 'Art. 29 LIS<br>' + src('es_is')}</td></tr>
        <tr><td>Tax when the company pays it out to you</td><td class="num">− ${eur(C.extractTax)}</td><td class="src">${be ? 'Art. 269 CIR 92<br>' + src('be_prog') : 'Savings scale<br>' + src('es_savings')}</td></tr>
        ${be ? `<tr class="g"><td colspan="3">Both routes</td></tr><tr><td>Stock exchange tax (TOB) on buys and sells</td><td class="num">${cfg.tobPct} %</td><td class="src">${src('be_tob_rates')}</td></tr>` : ''}
      </tbody></table>
      <h3>Using Interactive Brokers${be ? ' from Belgium' : ' from Spain'}</h3>
      <ul class="notes">${be ? `
        <li>It's a foreign broker: report the account once to the National Bank's Central Point of Contact, and tick the foreign-account box on your tax return every year. ${src('be_cpc')}</li>
        <li>If the broker doesn't withhold the Belgian TOB, you declare and pay it yourself, by the end of the month after the trade. ${src('be_tob_foreign')}</li>
        <li>Dividend withholding and the new capital gains tax are your job too when the broker doesn't handle them: declare them on your tax return.</li>
        <li>For the company route, the company opens its own account and pays its own TOB.</li>` : `
        <li>Holding more than 50.000 € abroad usually means filing the foreign-assets return (Modelo 720). Check with your gestor.</li>
        <li>Spanish tax isn't withheld by a foreign broker: declare dividends and gains in your IRPF return.</li>`}
        <li>Simplified model: one sale at the end, no currency risk, fixed return. In Belgium bond ETFs also pay the 30 % Reynders tax, not modelled here.</li>
      </ul>`;
  }
  function drawTotals() {
    const a = Engine.aggregate(S.inputs);
    if ($('invTotals')) $('invTotals').innerHTML = `<span>Total excl. VAT: <b>${eur(a.income)}</b></span><span>VAT collected: <b>${eur(a.vat)}</b></span>`;
    if ($('expTotals')) $('expTotals').innerHTML = `<span>Structural: <b>${eur(a.structural.spent)}</b></span><span>Direct: <b>${eur(a.direct.spent)}</b></span><span>Not reimbursed by Smart: <b>${eur(a.smartNotReimbursed)}</b></span>`;
  }

  // ---------- results ----------
  function results() {
    return S.templates.map(t => {
      try { return { t, r: Engine.run(t, S.inputs, S.situation) }; }
      catch (e) { return { t, err: e.message }; }
    });
  }
  const COUNTRIES = { BE: 'Belgium', ES: 'Spain' };
  const SEG = [['net', '--net', 'You keep'], ['soc', '--soc', 'Social contributions'], ['tax', '--tax', 'Taxes'], ['fees', '--fee', 'Fees'], ['exp', '--exp', 'Expenses'], ['retained', '--ret', 'Kept in company']];
  const barHtml = (t, r) => {
    const b = Object.assign({ net: r.net }, r.buckets), total = r.income || 1;
    return `<div class="bar"><div class="lab"><span>${esc(t.name)}</span><span class="mute">${eur(r.net)}</span></div><div class="track">${SEG.map(([k, c, label]) => `<div title="${label}: ${eur(b[k])}" style="width:${Math.max(b[k], 0) / total * 100}%;background:var(${c})"></div>`).join('')}</div></div>`;
  };
  /** The scenario drop-down, grouped by country; edited or custom templates are marked. */
  function drawScenarioSelect() {
    const groups = new Map();
    for (const t of S.templates) {
      const g = t.builtin ? (COUNTRIES[t.country] || 'Other') : 'Your scenarios';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(t);
    }
    $('scenario').innerHTML = [...groups].map(([g, ts]) => `<optgroup label="${esc(g)}">${ts.map(t =>
      `<option value="${esc(t.id)}"${t.id === S.selected ? ' selected' : ''}>${esc(t.name)}${t.builtin && t.modified ? ' (edited)' : ''}</option>`).join('')}</optgroup>`).join('');
  }
  function drawResults() {
    if (!S.templates.some(t => t.id === S.selected)) S.selected = S.templates[0].id;
    const all = results(), ok = all.filter(x => x.r);
    const best = ok.reduce((a, b) => (!a || b.r.net > a.r.net ? b : a), null);
    const m = S.situation.months || 12;
    drawScenarioSelect();
    $('cards').innerHTML = all.map(({ t, r, err }) => `<button type="button" class="card${best && best.t.id === t.id ? ' best' : ''}" data-select="${esc(t.id)}" aria-pressed="${t.id === S.selected}">
      <div class="small" style="font-weight:700">${esc(t.name)}${t.builtin && !t.modified ? '' : '<span class="tag">' + (t.builtin ? 'edited' : 'custom') + '</span>'}</div>
      ${err ? `<div class="small">Error: ${esc(err)}</div>` : `<div class="big">${eur(r.net)}</div><div class="small mute">${eur(r.net / m)} / month · ${r.income ? pct(r.net / r.income) : '–'} kept</div>`}
    </button>`).join('');
    $('bars').innerHTML = ok.map(({ t, r }) => barHtml(t, r)).join('');
    drawDetail(all.find(x => x.t.id === S.selected) || all[0], m);
  }
  function srcHtml(line) {
    const links = (line.src || []).map(k => {
      const s = Templates.SOURCES[k]; if (!s) return '';
      const pill = `<span class="pill${s.o ? '' : ' n'}">${s.o ? 'Official' : 'Secondary'}</span>`;
      return s.u ? `<a href="${s.u}" target="_blank" rel="noopener">${pill}${esc(s.t)}</a>` : `${pill}${esc(s.t)}`;
    }).filter(Boolean).join('<br>');
    return (line.basis ? `<div>${esc(line.basis)}</div>` : '') + links;
  }
  function drawDetail(x, m) {
    const t = x.t;
    $('detailDesc').textContent = t.description || '';
    $('delBtn').hidden = !!t.builtin;
    $('resetBtn').hidden = !t.builtin;
    if (x.err) {
      $('summary').innerHTML = ''; $('scenarioBar').innerHTML = '';
      $('breakdown').innerHTML = `<tr><td>${esc(x.err)}</td></tr>`; $('notes').innerHTML = ''; return;
    }
    const r = x.r, b = r.buckets;
    const tile = (label, value, sub, cls) => `<div class="card${cls ? ' ' + cls : ''}" style="cursor:default"><div class="small" style="font-weight:700">${label}</div><div class="big">${value}</div>${sub ? `<div class="small mute">${sub}</div>` : ''}</div>`;
    $('summary').innerHTML = tile('You keep per year', eur(r.net), (r.income ? pct(r.net / r.income) : '–') + ' of what you invoiced', 'best')
      + tile('Per month', eur(r.net / m), 'over ' + m + ' months')
      + tile('Taxes and social contributions', eur(b.tax + b.soc), r.income ? pct((b.tax + b.soc) / r.income) + ' of invoiced' : '')
      + tile('Invoiced (excl. VAT)', eur(r.income), 'Expenses ' + eur(r.spent) + (b.retained > 0 ? ' · kept in company ' + eur(b.retained) : ''));
    $('scenarioBar').innerHTML = barHtml(t, r);
    $('breakdown').innerHTML = `<thead><tr><th>Line</th><th class="num">Per year</th><th>Rule and source</th></tr></thead><tbody>${r.lines.map(l =>
      l.kind === 'group' ? `<tr class="g"><td colspan="3">${esc(l.label)}</td></tr>`
        : `<tr${l.kind === 'total' ? ' class="t"' : ''}><td>${esc(l.label)}</td><td class="num">${l.amount < 0 ? '− ' + eur(-l.amount) : eur(l.amount)}</td><td class="src">${srcHtml(l)}</td></tr>`).join('')}</tbody>`;
    $('notes').innerHTML = (r.notes || []).map(n => `<li>${esc(n)}</li>`).join('');
  }

  // ---------- template editor ----------
  function drawEditor() {
    const t = current(), schema = Templates.SCHEMAS[t.model] || [];
    const field = f => {
      const v = t.params[f.key];
      if (f.type === 'bool') return `<label class="field"><span>${esc(f.label)}</span><input type="checkbox" data-p="${f.key}"${v ? ' checked' : ''}></label>`;
      if (f.type === 'brackets' || f.type === 'table') {
        const cols = f.type === 'table' ? ['Monthly net up to', 'Minimum base €'] : ['Up to €', 'Rate %'];
        return `<div style="margin:10px 0"><div class="small" style="font-weight:700;margin-bottom:4px">${esc(f.label)}</div>${f.help ? `<div class="small mute">${esc(f.help)}</div>` : ''}
          <div class="br small mute"><span>${cols[0]} (empty = no limit)</span><span>${cols[1]}</span><span></span></div>
          ${v.map((row, i) => `<div class="br"><input type="number" data-b="${f.key}" data-i="${i}" data-j="0" value="${row[0] ?? ''}" aria-label="${cols[0]}"><input type="number" step="0.01" data-b="${f.key}" data-i="${i}" data-j="1" value="${row[1]}" aria-label="${cols[1]}"><button class="x" type="button" data-brdel="${f.key}" data-i="${i}" aria-label="Remove row">✕</button></div>`).join('')}
          <button type="button" class="x" data-bradd="${f.key}">Add row</button></div>`;
      }
      if (f.type === 'list') return `<label class="field"><span>${esc(f.label)}</span><input data-list-p="${f.key}" value="${esc(v.join(', '))}"></label>`;
      return `<label class="field"><span>${esc(f.label)}${f.help ? `<small>${esc(f.help)}</small>` : ''}</span><input type="number" step="any" data-p="${f.key}" value="${esc(v)}"></label>`;
    };
    $('editorBody').innerHTML = `<label class="field"><span>Scenario name</span><input data-name value="${esc(t.name)}"></label>
      <label class="field"><span>Description</span><input data-desc value="${esc(t.description || '')}"></label>
      ${schema.map(field).join('')}
      <div class="row" style="margin-top:10px"><button type="button" class="ghost" id="exportTpl">Export this scenario</button></div>`;
  }
  const touch = t => { if (t.builtin) t.modified = true; };

  // ---------- events ----------
  $('inputTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; S.tab = b.dataset.tab; save(); drawInputs(); });
  $('inputPanel').addEventListener('input', e => {
    const el = e.target, tr = el.closest('tr[data-id]');
    if (tr && el.dataset.f) {
      const item = S.inputs[tr.dataset.list].find(x => x.id === tr.dataset.id), f = el.dataset.f;
      item[f] = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? parseFloat(el.value) || 0 : el.value);
    } else if (el.dataset.s) {
      S.situation[el.dataset.s] = el.type === 'checkbox' ? el.checked : parseFloat(el.value) || 0;
    } else if (el.dataset.inv) {
      const k = el.dataset.inv;
      S.invest[k] = k === 'country' ? el.value : parseFloat(el.value) || 0;
      if (k === 'country') { S.invest.corpRatePct = el.value === 'ES' ? 19 : 20; save(); drawInputs(); return; }
      save(); drawInvest(); return;
    } else return;
    save(); drawTotals(); drawResults();
  });
  $('inputPanel').addEventListener('change', e => { if (e.target.tagName === 'SELECT' || e.target.type === 'checkbox') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  $('inputPanel').addEventListener('click', e => {
    const add = e.target.closest('[data-add]'), del = e.target.closest('[data-del]');
    if (add) {
      const list = add.dataset.add;
      S.inputs[list].push(list === 'invoices' ? { id: uid(), client: '', month: 1, amount: 0, vat: 21 } : { id: uid(), label: '', amount: 0, category: 'structural', deductiblePct: 100, smartReimbursed: true });
    } else if (del) {
      const tr = del.closest('tr'); S.inputs[tr.dataset.list] = S.inputs[tr.dataset.list].filter(x => x.id !== tr.dataset.id);
    } else if (e.target.id === 'fill') {
      const amt = parseFloat($('fillAmount').value) || 0;
      S.inputs.invoices = Array.from({ length: 12 }, (_, i) => ({ id: uid(), client: 'Main client', month: i + 1, amount: amt, vat: 21 }));
    } else return;
    save(); drawInputs(); drawResults();
  });
  const select = id => { S.selected = id; save(); drawResults(); drawEditor(); };
  $('scenario').addEventListener('change', e => select(e.target.value));
  $('cards').addEventListener('click', e => { const c = e.target.closest('[data-select]'); if (!c) return; select(c.dataset.select); $('scenario').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('editorBody').addEventListener('input', e => {
    const el = e.target, t = current();
    if (el.dataset.p) t.params[el.dataset.p] = el.type === 'checkbox' ? el.checked : parseFloat(el.value) || 0;
    else if (el.dataset.b) { const v = el.value === '' ? null : parseFloat(el.value); t.params[el.dataset.b][+el.dataset.i][+el.dataset.j] = el.dataset.j === '1' ? (v || 0) : v; }
    else if (el.dataset.listP) t.params[el.dataset.listP] = el.value.split(',').map(s => parseFloat(s) || 0);
    else if ('name' in el.dataset) t.name = el.value;
    else if ('desc' in el.dataset) t.description = el.value;
    else return;
    touch(t); save(); drawResults();
  });
  $('editorBody').addEventListener('change', e => { if (e.target.type === 'checkbox') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  $('editorBody').addEventListener('click', e => {
    const t = current(), add = e.target.dataset.bradd, del = e.target.dataset.brdel;
    if (add) { const rows = t.params[add]; rows.splice(Math.max(rows.length - 1, 0), 0, [0, rows.length ? rows[rows.length - 1][1] : 0]); }
    else if (del) { t.params[del].splice(+e.target.dataset.i, 1); }
    else if (e.target.id === 'exportTpl') { download(t.id + '.json', t); return; }
    else return;
    touch(t); save(); drawEditor(); drawResults();
  });
  $('dupBtn').addEventListener('click', () => {
    const t = JSON.parse(JSON.stringify(current()));
    Object.assign(t, { id: t.id + '-' + uid(), name: t.name + ' (copy)', builtin: false, modified: false });
    S.templates.push(t); S.selected = t.id; save(); drawResults(); drawEditor(); $('editor').open = true;
  });
  $('resetBtn').addEventListener('click', () => {
    const d = Templates.defaults().find(x => x.id === S.selected); if (!d) return;
    S.templates = S.templates.map(t => (t.id === d.id ? d : t)); save(); drawResults(); drawEditor();
  });
  $('delBtn').addEventListener('click', () => {
    const t = current(); if (t.builtin) return;
    S.templates = S.templates.filter(x => x.id !== t.id); S.selected = S.templates[0].id; save(); drawResults(); drawEditor();
  });
  function download(name, data) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  $('exportBtn').addEventListener('click', () => download('accounting-data.json', { inputs: S.inputs, situation: S.situation, templates: S.templates }));
  $('importFile').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.model && data.params) { // a single template
        data.id = (data.id || 'imported') + '-' + uid(); data.builtin = false; S.templates.push(data); S.selected = data.id;
      } else {
        if (data.inputs) S.inputs = data.inputs;
        if (data.situation) S.situation = data.situation;
        if (Array.isArray(data.templates)) S.templates = data.templates;
      }
      save(); drawInputs(); drawResults(); drawEditor();
    } catch (err) { alert('Could not read this file: ' + err.message); }
    e.target.value = '';
  });

  drawInputs(); drawResults(); drawEditor();
})();
