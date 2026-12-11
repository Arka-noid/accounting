/* Dashboard: the year at a glance, with the chosen scenario's breakdown. */
(function () {
  'use strict';
  const { esc, money, percent } = UI;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function chart(a) {
    const W = 720, H = 220, padL = 56, padB = 26, padT = 10, plotW = W - padL - 8, plotH = H - padB - padT;
    const max = Math.max(1, ...a.months.map(m => Math.max(m.income, m.expenses)));
    const step = Math.pow(10, Math.floor(Math.log10(max))), nice = Math.ceil(max / step) * step;
    const y = v => padT + plotH - v / nice * plotH, gw = plotW / 12, bw = Math.min(16, (gw - 10) / 2);
    const grid = [0, 0.5, 1].map(f => `<line class="grid" x1="${padL}" x2="${W - 8}" y1="${y(nice * f)}" y2="${y(nice * f)}"/><text class="axis" x="${padL - 8}" y="${y(nice * f) + 4}" text-anchor="end">${esc(money(nice * f))}</text>`).join('');
    const bar = (v, x, cls, label) => {
      const h = Math.max(v / nice * plotH, v > 0 ? 2 : 0), top = padT + plotH - h, r = Math.min(4, bw / 2, h);
      const d = h ? `M${x},${padT + plotH}V${top + r}q0,-${r} ${r},-${r}h${bw - 2 * r}q${r},0 ${r},${r}V${padT + plotH}Z` : '';
      return `<path class="${cls}" d="${d}"/><rect class="hit" x="${x - 3}" y="${padT}" width="${bw + 6}" height="${plotH}" data-tip="${esc(label + ': ' + money(v))}"/>`;
    };
    const bars = a.months.map((m, i) => {
      const x0 = padL + i * gw + (gw - 2 * bw - 2) / 2;
      return bar(m.income, x0, 'b-income', MONTHS[i] + ' income') + bar(m.expenses, x0 + bw + 2, 'b-expenses', MONTHS[i] + ' expenses')
        + `<text class="axis" x="${padL + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle">${MONTHS[i]}</text>`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Income and expenses per month">${grid}${bars}</svg>
      <ul class="legend"><li><i class="b-income"></i>Income (excl. VAT)</li><li><i class="b-expenses"></i>Expenses</li></ul>
      <details class="as-table"><summary>Show as a table</summary><div class="table-wrap"><table>
        <thead><tr><th>Month</th><th class="num">Income</th><th class="num">Expenses</th><th class="num">Profit</th></tr></thead>
        <tbody>${a.months.map((m, i) => `<tr><td>${MONTHS[i]}</td><td class="num">${money(m.income)}</td><td class="num">${money(m.expenses)}</td><td class="num">${money(m.income - m.expenses)}</td></tr>`).join('')}</tbody>
      </table></div></details>`;
  }

  function render(root) {
    const S = App.S, scn = App.scenario(), a = App.books(), r = App.result(scn, a);
    const actual = App.books({ project: false });
    const owed = r.buckets.tax + r.buckets.social;
    const q = Math.ceil((new Date().getMonth() + 1) / 3), thisYear = +UI.today().slice(0, 4) === +S.year;
    const vat = actual.quarters[(thisYear ? q : 4) - 1];
    const tile = (label, value, sub, cls) => `<div class="tile${cls ? ' ' + cls : ''}"><div class="label">${label}</div><div class="value">${value}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
    const empty = !actual.count.income && !actual.count.expenses;
    root.innerHTML = `
      ${S.notice ? `<div class="banner"><p>${esc(S.notice)}</p><button type="button" data-act="dismiss">OK</button></div>` : ''}
      ${!S.setup.done ? `<div class="banner"><p>Your setup is not finished: a few questions fill in what the scenarios need. You can change everything later.</p><button type="button" class="primary" data-act="setup">Continue the setup</button></div>` : ''}
      ${S.demo ? `<div class="banner"><p>You are looking at <b>demo data</b>. Replace it with your own invoices and expenses, or clear it to start empty.</p><button type="button" data-act="clear-demo">Clear demo data</button></div>` : ''}
      <div class="page-head"><h1>${esc(S.settings.name ? S.settings.name + ' · ' : '')}${S.year}</h1>
        <div class="seg-toggle" role="group" aria-label="Figures based on">
          <button type="button" data-basis="entries" aria-pressed="${S.basis === 'entries'}">Entries so far</button>
          <button type="button" data-basis="projection" aria-pressed="${S.basis === 'projection'}">Projected full year</button>
          <button type="button" data-basis="estimate" aria-pressed="${S.basis === 'estimate'}">Your estimate</button>
        </div></div>
      ${empty && S.basis !== 'estimate' ? `<div class="empty"><h2>Nothing booked in ${S.year} yet</h2><p>Add your first invoice or expense to see your year here.</p><p><a class="btn primary" href="#income">Add an invoice</a> <a class="btn" href="#expenses">Add an expense</a> <button type="button" data-act="estimate">Use an estimate instead</button></p></div>` : ''}
      <h2 class="section">Your books${S.basis === 'projection' && a.factor !== 1 ? ' <span class="muted">(projected to 12 months)</span>' : ''}${a.estimate ? ' <span class="muted">(your estimate)</span> <button type="button" class="small" data-act="estimate">Change the estimate</button>' : ''}</h2>
      <div class="tiles">
        ${tile('Income (excl. VAT)', money(a.income), a.estimate ? 'your estimate for the year' : actual.count.income + ' invoice' + (actual.count.income === 1 ? '' : 's'))}
        ${tile('Expenses', money(a.expenses), a.estimate ? 'your estimate for the year' : actual.count.expenses + ' entr' + (actual.count.expenses === 1 ? 'y' : 'ies'))}
        ${tile('Profit before tax', money(a.income - a.expenses), a.income ? percent((a.income - a.expenses) / a.income) + ' of income' : '')}
        ${tile('Unpaid invoices', money(actual.unpaid), actual.unpaidCount ? `<a href="#income">${actual.unpaidCount} waiting</a>` : 'All paid', actual.unpaidCount ? 'warn' : '')}
      </div>
      <div class="card"><h3>Income and expenses per month</h3>${chart(actual)}</div>

      <div class="scenario-pick">
        <h2 class="section"><label for="dashScenario">With the scenario</label></h2>
        <select id="dashScenario">${App.scenarioOptions(scn.id)}</select>
        <button type="button" class="primary" data-act="inputs">Your inputs</button>
        <a class="btn" href="#scenarios">Scenario rules</a>
        <button type="button" data-act="setup">Setup wizard</button>
      </div>
      ${scn.description ? `<p class="muted">${esc(scn.description)}</p>` : ''}
      ${App.regimesHtml(scn, r)}
      ${r.errors.length ? `<div class="banner bad"><p>${r.errors.map(esc).join('<br>')}</p></div>` : ''}
      <div class="tiles">
        ${tile('You keep', money(r.net), money(r.net / 12) + ' per month · ' + (r.income ? percent(r.net / r.income) : '–') + ' of income', 'hero')}
        ${tile('Taxes and social contributions', money(owed), r.income ? percent(owed / r.income) + ' of income' : '')}
        ${tile('Set aside from every invoice', r.income ? percent(owed / r.income) : '–', 'about ' + money(owed / 12) + ' a month for tax and contributions')}
        ${S.settings.vatRegistered ? tile('VAT to pay, Q' + (thisYear ? q : 4), money(vat.due), 'collected ' + money(vat.collected) + ' · on expenses ' + money(vat.deductible)) : tile('VAT', 'Not registered', 'No VAT on your invoices')}
      </div>
      <div class="card"><h3>Where each ${esc(S.settings.currency === 'EUR' ? 'euro' : 'unit')} of income goes</h3>${App.splitBar(r)}</div>
      <h2 class="section">Breakdown</h2>
      ${App.breakdownTable(r)}
      <details class="card compare"><summary><h3>Compare all scenarios</h3></summary>
        <p class="muted">Same books, every scenario. Click one to use it. <a href="#compare">Compare per hour, by income and over five years</a>.</p>
        <div class="table-wrap"><table><thead><tr><th>Scenario</th><th class="num">You keep</th><th class="num">Per month</th><th class="num">Taxes and contributions</th><th class="num">Kept</th></tr></thead>
        <tbody>${S.scenarios.map(s => { const x = App.result(s, a); return `<tr class="click${s.id === scn.id ? ' current' : ''}" data-pick="${esc(s.id)}"><td>${esc(s.name)}</td><td class="num">${money(x.net)}</td><td class="num">${money(x.net / 12)}</td><td class="num">${money(x.buckets.tax + x.buckets.social)}</td><td class="num">${x.income ? percent(x.net / x.income) : '–'}</td></tr>`; }).join('')}</tbody></table></div>
      </details>`;

    root.addEventListener('click', e => {
      const b = e.target.closest('button, tr[data-pick]'); if (!b) return;
      if (b.dataset.basis === 'estimate' && !S.settings.estimate.income) estimateForm();
      else if (b.dataset.basis) { S.basis = b.dataset.basis; App.save(); App.render(); }
      else if (b.dataset.act === 'estimate') estimateForm();
      else if (b.dataset.act === 'setup') App.startSetup();
      else if (b.dataset.pick) { S.active = b.dataset.pick; App.save(); App.render(); }
      else if (b.dataset.act === 'inputs') Inputs.dialog(scn);
      else if (b.dataset.act === 'dismiss') { S.notice = null; App.save(); App.render(); }
      else if (b.dataset.act === 'clear-demo' && confirm('Remove all demo invoices and expenses?')) { S.income = []; S.expenses = []; S.demo = false; App.save(); App.render(); }
    });
    App.bindRegimes(root, scn);
    root.querySelector('#dashScenario').addEventListener('change', e => { S.active = e.target.value; App.save(); App.render(); });
  }

  /** Your own figures for the year, used when there are no entries yet (or to plan ahead). */
  async function estimateForm() {
    const S = App.S, e = S.settings.estimate;
    const out = await UI.form('Your estimate for the year', [
      { key: 'income', label: 'What you expect to invoice this year, excl. VAT (€)', type: 'number', wide: true, help: 'For an employer of record: what the company spends on you in a year.' },
      { key: 'expenses', label: 'Your expected professional expenses for the year (€)', type: 'number', wide: true }
    ], { income: e.income || '', expenses: e.expenses || '' }, { submit: 'Use this estimate' });
    if (!out) return;
    S.settings.estimate = { income: Math.max(out.income, 0), expenses: Math.max(out.expenses, 0) };
    S.basis = 'estimate'; App.save(); App.render();
  }

  (window.Views = window.Views || {}).dashboard = { render };
})();
