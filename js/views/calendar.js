/* Calendar: tax, VAT and social contribution deadlines for the year, with estimated amounts.
 * Two views: a month or year grid (FullCalendar, vendored in js/vendor) and the list of events.
 * Clicking a deadline opens how to pay or file it: the official page where there is one, the steps otherwise,
 * and marks it paid or filed (S.calDone), which stops its reminders (js/reminders.js). */
(function () {
  'use strict';
  const { esc, money } = UI;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const TAGS = { tax: 'Tax', vat: 'VAT', social: 'Social', company: 'Company', filing: 'Filing' };
  const ACT = { pay: 'How to pay', file: 'How to file', auto: 'How it is paid' };
  let fc = null, fcState = null;   // the grid, and the month and view it showed, kept across re-renders

  const amountText = e => {
    if (e.amount == null) return e.tag === 'filing' ? '' : 'Amount unknown';
    if (Math.abs(e.amount) < 0.5) return money(0);
    return e.amount < 0 ? 'Refund ≈ ' + money(-e.amount) : '≈ ' + money(e.amount);
  };
  const longDate = s => { const d = new Date(s + 'T00:00:00Z'); return DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };

  /** Pop-up for one deadline: how to pay or file it, what it is, and its sources. */
  function eventDialog(e, Y) {
    Y = Y || +App.S.year;
    const h = e.how, dlg = document.createElement('dialog');
    dlg.className = 'modal cal-dialog';
    dlg.setAttribute('aria-labelledby', 'cal-dlg-title');
    const amount = amountText(e);
    const links = h ? h.links : [];
    dlg.innerHTML = `<form method="dialog">
      <header><h2 id="cal-dlg-title">${esc(e.title)}</h2><button type="button" class="icon" data-close aria-label="Close">✕</button></header>
      <div class="cal-dlg-meta"><span class="tag tag-${e.tag}">${TAGS[e.tag]}</span>${e.optional ? '<span class="tag tag-optional">Optional</span>' : ''}
        <b>${esc(longDate(e.date))}</b>${amount ? `<span class="num">${esc(amount)}</span>` : ''}</div>
      ${h ? `<section class="cal-how"><h3>${ACT[h.act]}</h3>
        ${links.length ? `<div class="row"><a class="btn primary" href="${esc(links[0].u)}" target="_blank" rel="noopener">${esc(links[0].t)} ↗</a></div>` : '<p class="muted">There is no official page to do this online: follow these steps.</p>'}
        <ol>${h.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
        ${links.length > 1 ? `<div class="regime-src">${links.slice(1).map(l => `<div><a href="${esc(l.u)}" target="_blank" rel="noopener"><span class="pill official">Official</span>${esc(l.t)}</a></div>`).join('')}</div>` : ''}
      </section>` : ''}
      <section><h3>What it is</h3><p>${esc(e.what)}</p>
        ${e.moved ? `<p class="muted">${esc(e.moved.replace(/\d{4}-\d\d-\d\d/g, UI.date))}</p>` : ''}
        ${e.basis === 'proxy' ? '<p class="muted">No entries for that year: estimated from your ' + Y + ' figures.</p>' : ''}</section>
      ${(e.sources || []).length ? `<section><h3>References</h3><div class="regime-src">${App.sourcesHtml({ sources: e.sources })}</div></section>` : ''}
      <footer><button type="button" data-done aria-pressed="${isDone(e)}">${isDone(e) ? '✓ Done: undo' : (h && h.act === 'file' ? 'Mark as filed' : 'Mark as paid')}</button>
        <span class="grow"></span><button type="submit" class="primary">Close</button></footer>
    </form>`;
    document.body.appendChild(dlg);
    const done = () => { dlg.close(); dlg.remove(); };
    dlg.addEventListener('cancel', ev => { ev.preventDefault(); done(); });
    dlg.querySelector('[data-close]').addEventListener('click', done);
    dlg.querySelector('[data-done]').addEventListener('click', () => { done(); setDone(e, !isDone(e)); });
    dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); done(); });
    dlg.showModal();
    dlg.querySelector('header [data-close]').focus();
  }

  /** The month (or year) grid. */
  function grid(el, dated, Y, today, next) {
    if (typeof FullCalendar === 'undefined') { el.innerHTML = '<p class="muted">The calendar could not load. Use the Events view.</p>'; return; }
    const thisYear = today.slice(0, 4) === String(Y);
    const keep = fcState && fcState.year === Y ? fcState : null;
    fc = new FullCalendar.Calendar(el, {
      initialView: keep ? keep.view : 'dayGridMonth',
      initialDate: keep ? keep.date : thisYear ? today : Y + '-01-01',
      validRange: { start: Y + '-01-01', end: (Y + 1) + '-01-01' },
      firstDay: 1, height: 'auto', eventInteractive: true,   // focusable, Enter opens the deadline
      fixedWeekCount: false, dayMaxEvents: 3,
      headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,multiMonthYear' },
      buttonText: { today: 'Today', month: 'Month', year: 'Year' },
      multiMonthMaxColumns: 3,
      events: dated.map((e, i) => ({
        id: String(i), title: e.title, start: e.date, allDay: true,
        classNames: ['ev', 'ev-' + e.tag].concat(e.date < today ? ['ev-past'] : [], e === next ? ['ev-next'] : [], e.optional ? ['ev-optional'] : [], isDone(e) ? ['ev-done'] : []),
        extendedProps: { i }
      })),
      eventContent: arg => {
        const e = dated[arg.event.extendedProps.i], a = e.amount != null && Math.abs(e.amount) >= 0.5 ? amountText(e) : '';
        return { html: `<span class="ev-title">${esc(e.title)}</span>${a ? `<span class="ev-amount">${esc(a)}</span>` : ''}` };
      },
      eventDidMount: arg => {
        const e = dated[arg.event.extendedProps.i], node = arg.el;
                node.setAttribute('aria-label', (isDone(e) ? 'Done: ' : '') + e.title + ', ' + longDate(e.date) + (amountText(e) ? ', ' + amountText(e) : '') + '. ' + (e.how ? ACT[e.how.act] : 'Details'));
        node.title = e.title + (amountText(e) ? ' (' + amountText(e) + ')' : '');
      },
      eventClick: info => { info.jsEvent.preventDefault(); eventDialog(dated[info.event.extendedProps.i], Y); },
      datesSet: info => { fcState = { year: Y, view: info.view.type, date: fc ? fc.getDate().toISOString().slice(0, 10) : info.startStr.slice(0, 10) }; }
    });
    fc.render();
  }

  /** Figures for one year: that year's books, or the selected year's when it has no entries. */
  function resolver(S, scn, proxyYear) {
    const today = UI.today(), Y = +(proxyYear || S.year);
    const entriesOf = y => S.income.filter(e => String(e.date).slice(0, 4) === String(y));
    const has = y => entriesOf(y).length || S.expenses.some(e => String(e.date).slice(0, 4) === String(y));
    return y => {
      const use = has(y) ? y : Y, proxy = use !== y;
      // the current year is projected to 12 months, so instalments based on it cover the whole year
      const a = Engine.aggregate(S, { year: use, project: use === +today.slice(0, 4), today });
      return { a, r: Engine.run(scn, a), income: entriesOf(use), proxy, from: use };
    };
  }

  /** The deadlines of `year` for a scenario (null: none), estimated from the books (years without entries use proxyYear's). */
  function deadlines(S, scn, year, proxyYear) {
    const eff = App.effective(scn), kind = Calendar.kindOf(scn);
    return kind ? Calendar.events({ kind, year, scn: eff, vat: !!S.settings.vatRegistered, res: resolver(S, eff, proxyYear) }) : [];
  }
  const isDone = e => !!App.S.calDone[e.id];
  /** Mark a deadline done (no more reminders) or not done. */
  function setDone(e, on) {
    const S = App.S;
    if (on) S.calDone[e.id] = UI.today(); else delete S.calDone[e.id];
    App.save(); App.render();
  }

  function render(root) {
    const S = App.S, scn = App.scenario(), Y = +S.year, today = UI.today();
    const eff = App.effective(scn), kind = Calendar.kindOf(scn), res = resolver(S, eff);
    const list = kind ? Calendar.events({ kind, year: Y, scn: eff, vat: !!S.settings.vatRegistered, res }) : [];
    const dated = list.filter(e => e.date), undated = list.filter(e => !e.date);
    const upcoming = dated.filter(e => e.date >= today);
    const pay = e => e.tag !== 'filing' && e.amount != null && e.amount > 0.5;
    const sum = l => l.reduce((t, e) => t + e.amount, 0);
    const open = upcoming.filter(e => !isDone(e));
    const due = open.filter(e => pay(e) && !e.optional), optional = open.filter(e => pay(e) && e.optional);
    const next = open[0];
    const mode = S.settings.calendarView === 'list' ? 'list' : 'calendar';
    if (fc) { fc.destroy(); fc = null; }

    const amountHtml = e => {
      if (e.tag === 'filing' && e.amount == null) return '<span class="muted">Filing</span>';
      if (e.amount == null) return '<span class="muted">Amount unknown</span>';
      if (Math.abs(e.amount) < 0.5) return `<span class="muted">${money(0)}</span>`;
      return e.amount < 0 ? `Refund ≈ ${money(-e.amount)}` : `≈ ${money(e.amount)}`;
    };
    const item = e => {
      const d = new Date(e.date + 'T00:00:00Z'), past = e.date < today;
      return `<li class="cal-item${past ? ' past' : ''}${e === next ? ' next' : ''}${isDone(e) ? ' done' : ''}">
        <div class="cal-date"><b>${d.getUTCDate()}</b><span>${DAYS[d.getUTCDay()]}</span></div>
        <div class="cal-body">
          <div class="cal-title"><span class="tag tag-${e.tag}">${TAGS[e.tag]}</span>${e.optional ? '<span class="tag tag-optional">Optional</span>' : ''}${e === next ? '<span class="tag tag-next">Next</span>' : ''}${isDone(e) ? '<span class="tag tag-done">✓ Done</span>' : ''}<b>${esc(e.title)}</b></div>
          <button type="button" class="small cal-open" data-ev="${dated.indexOf(e)}">${e.how ? ACT[e.how.act] : 'Details'}</button>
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
        <div class="tile hero"><div class="label">Still to pay in ${Y}</div><div class="value">${money(sum(due))}</div><div class="sub">${due.length} payment${due.length === 1 ? '' : 's'} from today not marked done, estimated${optional.length ? ', plus ' + money(sum(optional)) + ' of optional advance payments' : ''}</div></div>
        <div class="tile"><div class="label">Next deadline</div><div class="value">${next ? esc(UI.date(next.date)) : '–'}</div><div class="sub">${next ? esc(next.title) : 'Nothing left this year'}</div></div>
      </div>
      <p class="muted">Amounts are estimates from the scenario and your books (the current year projected to 12 months), so they change as you add entries. The tax office's own notice or your accountant's figure is what you pay. Dates move to the next working day when they fall on a weekend or a national holiday.</p>
      <div class="cal-switch"><div class="seg-toggle" role="group" aria-label="Show the deadlines as">
        <button type="button" data-view="calendar" aria-pressed="${mode === 'calendar'}">Calendar</button><button type="button" data-view="list" aria-pressed="${mode === 'list'}">Events</button></div>
        <span class="muted small">Click a deadline to see how to pay or file it.</span></div>
      ${mode === 'calendar' ? '<div id="calGrid" class="cal-grid"></div>' : months.map(([m, l]) => `<h2 class="section">${m}</h2><ul class="cal">${l.map(item).join('')}</ul>`).join('')}
      ${undated.length || Calendar.notes(kind).length ? `<div class="card"><h3>Also keep in mind</h3><ul class="notes">${undated.map(e => `<li><b>${esc(e.title)}.</b> ${esc(e.what)}</li>`).join('')}${Calendar.notes(kind).map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
      <p class="muted">Deadlines change: check them in the tax office's calendar. Regional taxes and holidays are not included.</p>`}`;

    root.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
      if (S.settings.calendarView === b.dataset.view) return;
      S.settings.calendarView = b.dataset.view; App.save(); App.render();
    }));
    root.querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => eventDialog(dated[+b.dataset.ev], Y)));
    const gridEl = root.querySelector('#calGrid');
    if (gridEl) grid(gridEl, dated, Y, today, next);

    root.querySelector('#calScenario').addEventListener('change', e => { S.active = e.target.value; App.save(); App.render(); });
    root.querySelector('#calKind').addEventListener('change', e => {
      const v = e.target.value;
      if (!v || (scn.preset && Calendar.PRESET_KIND[scn.preset] === v)) delete scn.calendar; else scn.calendar = v;
      App.save(); App.render();
    });
    const ics = root.querySelector('[data-act="ics"]');
    if (ics) ics.addEventListener('click', () => {
      const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
      UI.download('tax-calendar-' + Y + '.ics', Calendar.ics(upcoming.length ? upcoming : dated, { stamp, money: n => money(n), lead: S.settings.reminders.lead }), 'text/calendar');
      App.flash(upcoming.length ? 'Downloaded the ' + upcoming.length + ' deadlines still to come' : 'Downloaded');
    });
  }
  (window.Views = window.Views || {}).calendar = { render, deadlines, open: eventDialog, isDone, setDone, amountText, longDate, ACT };
})();
