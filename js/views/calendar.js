/* Calendar: tax, VAT and social contribution deadlines for the year, with estimated amounts. */
(function () {
  'use strict';
  const { esc, money } = UI;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const TAGS = { tax: 'Tax', vat: 'VAT', social: 'Social', company: 'Company', filing: 'Filing' };

  /** Figures for one year: that year's books, or the selected year's when it has no entries. */
  function resolver(S, scn) {
    const today = UI.today(), Y = +S.year;
    const entriesOf = y => S.income.filter(e => String(e.date).slice(0, 4) === String(y));
    const has = y => entriesOf(y).length || S.expenses.some(e => String(e.date).slice(0, 4) === String(y));
    return y => {
      const use = has(y) ? y : Y, proxy = use !== y;
      // the current year is projected to 12 months, so instalments based on it cover the whole year
      const a = Engine.aggregate(S, { year: use, project: use === +today.slice(0, 4), today });
      return { a, r: Engine.run(scn, a), income: entriesOf(use), proxy, from: use };
    };
  }

  function render(root) {
    const S = App.S, scn = App.scenario(), Y = +S.year, today = UI.today();
    const eff = App.effective(scn), kind = Calendar.kindOf(scn), res = resolver(S, eff);
    const list = kind ? Calendar.events({ kind, year: Y, scn: eff, vat: !!S.settings.vatRegistered, res }) : [];
    const dated = list.filter(e => e.date), undated = list.filter(e => !e.date);
    const upcoming = dated.filter(e => e.date >= today);
    const pay = e => e.tag !== 'filing' && e.amount != null && e.amount > 0.5;
    const sum = l => l.reduce((t, e) => t + e.amount, 0);
    const due = upcoming.filter(e => pay(e) && !e.optional), optional = upcoming.filter(e => pay(e) && e.optional);
    const next = upcoming[0];

    const amountHtml = e => {
      if (e.tag === 'filing' && e.amount == null) return '<span class="muted">Filing</span>';
      if (e.amount == null) return '<span class="muted">Amount unknown</span>';
      if (Math.abs(e.amount) < 0.5) return `<span class="muted">${money(0)}</span>`;
      return e.amount < 0 ? `Refund ≈ ${money(-e.amount)}` : `≈ ${money(e.amount)}`;
    };
    const item = e => {
      const d = new Date(e.date + 'T00:00:00Z'), past = e.date < today;
      return `<li class="cal-item${past ? ' past' : ''}${e === next ? ' next' : ''}">
        <div class="cal-date"><b>${d.getUTCDate()}</b><span>${DAYS[d.getUTCDay()]}</span></div>
        <div class="cal-body">
          <div class="cal-title"><span class="tag tag-${e.tag}">${TAGS[e.tag]}</span>${e.optional ? '<span class="tag tag-optional">Optional</span>' : ''}${e === next ? '<span class="tag tag-next">Next</span>' : ''}<b>${esc(e.title)}</b></div>
          <details><summary>Details and sources</summary>
            <p>${esc(e.what)}</p>
            ${e.moved ? `<p class="muted">${esc(e.moved.replace(/\d{4}-\d\d-\d\d/g, UI.date))}</p>` : ''}
            ${e.basis === 'proxy' ? '<p class="muted">No entries for that year: estimated from your ' + Y + ' figures.</p>' : ''}
            ${(e.sources || []).length ? `<div class="src">${App.sourcesHtml({ sources: e.sources })}</div>` : ''}
          </details>
        </div>
        <div class="cal-amount num">${amountHtml(e)}</div>
      </li>`;
    };
    const months = MONTHS.map((m, i) => [m, dated.filter(e => +e.date.slice(5, 7) === i + 1)]).filter(([, l]) => l.length);
    const kindOptions = Object.entries(Calendar.KINDS).map(([k, v]) => `<option value="${k}"${k === kind ? ' selected' : ''}>${esc(v.label)}</option>`).join('');

    root.innerHTML = `<div class="page-head"><h1>Tax calendar ${Y}</h1>
        ${dated.length ? '<button type="button" data-act="ics">Add to my calendar (.ics)</button>' : ''}</div>
      <div class="scenario-pick">
        <h2 class="section"><label for="calScenario">For the scenario</label></h2>
        <select id="calScenario">${App.scenarioOptions(scn.id)}</select>
      </div>
      <div class="field cal-kind"><label for="calKind">Deadlines of</label>
        <select id="calKind"><option value=""${kind ? '' : ' selected'}>Choose a country and status</option>${kindOptions}</select>
        ${scn.preset && !scn.calendar ? '<small>Chosen from the scenario. Change it if your situation differs.</small>' : ''}</div>
      ${!kind ? `<div class="empty"><h2>Which deadlines apply?</h2><p>This scenario is not tied to a country. Choose the country and status above to see the due dates.</p></div>` : `
      <div class="tiles">
        <div class="tile hero"><div class="label">Still to pay in ${Y}</div><div class="value">${money(sum(due))}</div><div class="sub">${due.length} payment${due.length === 1 ? '' : 's'} from today, estimated${optional.length ? ', plus ' + money(sum(optional)) + ' of optional advance payments' : ''}</div></div>
        <div class="tile"><div class="label">Next deadline</div><div class="value">${next ? esc(UI.date(next.date)) : '–'}</div><div class="sub">${next ? esc(next.title) : 'Nothing left this year'}</div></div>
      </div>
      <p class="muted">Amounts are estimates from the scenario and your books (the current year projected to 12 months), so they change as you add entries. The tax office's own notice or your accountant's figure is what you pay. Dates move to the next working day when they fall on a weekend or a national holiday.</p>
      ${months.map(([m, l]) => `<h2 class="section">${m}</h2><ul class="cal">${l.map(item).join('')}</ul>`).join('')}
      ${undated.length || Calendar.notes(kind).length ? `<div class="card"><h3>Also keep in mind</h3><ul class="notes">${undated.map(e => `<li><b>${esc(e.title)}.</b> ${esc(e.what)}</li>`).join('')}${Calendar.notes(kind).map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
      <p class="muted">Deadlines change: check them in the tax office's calendar. Regional taxes and holidays are not included.</p>`}`;

    root.querySelector('#calScenario').addEventListener('change', e => { S.active = e.target.value; App.save(); App.render(); });
    root.querySelector('#calKind').addEventListener('change', e => {
      const v = e.target.value;
      if (!v || (scn.preset && Calendar.PRESET_KIND[scn.preset] === v)) delete scn.calendar; else scn.calendar = v;
      App.save(); App.render();
    });
    const ics = root.querySelector('[data-act="ics"]');
    if (ics) ics.addEventListener('click', () => {
      const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
      UI.download('tax-calendar-' + Y + '.ics', Calendar.ics(upcoming.length ? upcoming : dated, { stamp, money: n => money(n) }), 'text/calendar');
      App.flash(upcoming.length ? 'Downloaded the ' + upcoming.length + ' deadlines still to come' : 'Downloaded');
    });
  }
  (window.Views = window.Views || {}).calendar = { render };
})();
