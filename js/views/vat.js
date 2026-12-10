/* VAT page: collected vs deductible, per quarter. */
(function () {
  'use strict';
  const { money } = UI;
  function render(root) {
    const S = App.S, a = App.books({ project: false });
    if (!S.settings.vatRegistered) {
      root.innerHTML = `<div class="page-head"><h1>VAT ${S.year}</h1></div>
        <div class="empty"><h2>You are not VAT-registered</h2><p>Your invoices carry no VAT, so there is nothing to declare. If that changes, turn on VAT in <a href="#settings">Settings</a>.</p></div>`;
      return;
    }
    const keys = ['collected', 'deductible', 'due', 'eu', 'nonEu', 'exempt'];
    const y = a.quarters.reduce((t, q) => Object.fromEntries(keys.map(k => [k, t[k] + (q[k] || 0)])), Object.fromEntries(keys.map(k => [k, 0])));
    const showEu = y.eu > 0, showNonEu = y.nonEu > 0, showExempt = y.exempt > 0;
    const row = (label, q, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td data-label="Quarter">${label}</td><td class="num" data-label="VAT collected">${money(q.collected, true)}</td><td class="num" data-label="VAT on expenses">${money(q.deductible, true)}</td><td class="num" data-label="To pay">${q.due < 0 ? 'Refund ' + money(-q.due, true) : money(q.due, true)}</td>`
      + (showEu ? `<td class="num" data-label="EU sales, reverse charge">${money(q.eu, true)}</td>` : '') + (showNonEu ? `<td class="num" data-label="Sales outside the EU">${money(q.nonEu, true)}</td>` : '') + (showExempt ? `<td class="num" data-label="Exempt sales">${money(q.exempt, true)}</td>` : '') + '</tr>';
    root.innerHTML = `<div class="page-head"><h1>VAT ${S.year}</h1></div>
      <p class="muted">VAT you charged on your invoices, minus the deductible VAT on your expenses (their deductible share). Due dates and forms depend on your country and on how often you declare: check with your VAT office or accountant.</p>
      <div class="table-wrap"><table class="vat">
        <thead><tr><th>Quarter</th><th class="num">VAT collected</th><th class="num">VAT on expenses</th><th class="num">To pay</th>${showEu ? '<th class="num">EU sales, reverse charge</th>' : ''}${showNonEu ? '<th class="num">Sales outside the EU</th>' : ''}${showExempt ? '<th class="num">Exempt sales</th>' : ''}</tr></thead>
        <tbody>${a.quarters.map((q, i) => row('Q' + (i + 1) + ' · ' + ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'][i], q)).join('')}</tbody>
        <tfoot>${row('Year', y, 'total')}</tfoot>
      </table></div>
      ${showEu ? '<p class="muted">Sales to EU business clients under reverse charge are reported in your VAT return, and in most countries also in a recapitulative statement (EC Sales List), in the same period.</p>' : ''}
      ${showNonEu ? '<p class="muted">Services to business clients outside the EU are not subject to EU VAT, but most VAT returns still ask for their total.</p>' : ''}`;
  }
  (window.Views = window.Views || {}).vat = { render };
})();
