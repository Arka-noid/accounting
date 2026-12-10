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
    const y = a.quarters.reduce((t, q) => ({ collected: t.collected + q.collected, deductible: t.deductible + q.deductible, due: t.due + q.due }), { collected: 0, deductible: 0, due: 0 });
    const row = (label, q, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td>${label}</td><td class="num">${money(q.collected, true)}</td><td class="num">${money(q.deductible, true)}</td><td class="num">${q.due < 0 ? 'Refund ' + money(-q.due, true) : money(q.due, true)}</td></tr>`;
    root.innerHTML = `<div class="page-head"><h1>VAT ${S.year}</h1></div>
      <p class="muted">VAT you charged on your invoices, minus the deductible VAT on your expenses (their deductible share). Due dates and forms depend on your country and on how often you declare: check with your VAT office or accountant.</p>
      <div class="table-wrap"><table class="vat">
        <thead><tr><th>Quarter</th><th class="num">VAT collected</th><th class="num">VAT on expenses</th><th class="num">To pay</th></tr></thead>
        <tbody>${a.quarters.map((q, i) => row('Q' + (i + 1) + ' · ' + ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'][i], q)).join('')}</tbody>
        <tfoot>${row('Year', y, 'total')}</tfoot>
      </table></div>`;
  }
  (window.Views = window.Views || {}).vat = { render };
})();
