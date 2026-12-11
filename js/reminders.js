/* Reminders of tax deadlines: the bell in the header (count and pop-up) and browser notifications.
 *
 * The app has no server, so a notification can only come from an open tab of the app, signed in (it may be in
 * the background). Each deadline notifies once per stage (7 days before, the day before, ...; S.calNotified).
 * For reminders while the app is closed, the .ics file on the Calendar page carries the same lead times as alarms.
 * Deadlines follow the active scenario; a deadline marked paid or filed (S.calDone) is not reminded. */
(function () {
  'use strict';
  const { $, esc } = UI;
  const CHECK_EVERY = 10 * 60 * 1000;
  let timer = null, sw = null;

  const supported = () => 'Notification' in window;
  const permission = () => (supported() ? Notification.permission : 'unsupported');

  /** Deadlines to remind of today: last year's late ones, this year's and next January's. */
  function list() {
    const S = App.S, st = S.settings.reminders, scn = App.scenario();
    if (!st.on || !Calendar.kindOf(scn)) return [];
    const today = UI.today(), Y = +today.slice(0, 4);
    const all = [Y - 1, Y, Y + 1].flatMap(y => Views.calendar.deadlines(S, scn, y, Y));
    return Calendar.reminders(all, { today, lead: st.lead, done: S.calDone, auto: st.auto, late: 7 });
  }

  // ---------- the bell ----------
  let cache = null;
  /** Count on the bell; recomputed on every render (state may have changed) and when the date changes. */
  function refresh() {
    const bell = $('#bell'); if (!bell) return;
    cache = list();
    const n = cache.length, late = cache.some(r => r.days < 0);
    bell.hidden = !App.S.settings.reminders.on;
    const badge = bell.querySelector('.badge');
    badge.textContent = n > 9 ? '9+' : String(n);
    badge.hidden = !n;
    bell.classList.toggle('late', late);
    bell.setAttribute('aria-label', n ? 'Reminders: ' + n + ' deadline' + (n === 1 ? '' : 's') + (late ? ', some late' : '') : 'Reminders: nothing due');
    bell.title = bell.getAttribute('aria-label');
  }

  const rowHtml = (r, i) => {
    const e = r.e, amount = Views.calendar.amountText(e);
    return `<li class="rem${r.days < 0 ? ' late' : r.days === 0 ? ' today' : ''}">
      <div class="rem-when">${esc(Calendar.when(r.days))}</div>
      <div class="rem-body"><b>${esc(e.title)}</b><span class="muted">${esc(Views.calendar.longDate(e.date))}${amount ? ' · ' + esc(amount) : ''}</span></div>
      <div class="rem-act"><button type="button" class="small" data-how="${i}">${e.how ? Views.calendar.ACT[e.how.act] : 'Details'}</button>
        <button type="button" class="small" data-done="${i}">${e.how && e.how.act === 'file' ? 'Filed' : 'Paid'}</button></div>
    </li>`;
  };
  /** Pop-up with the deadlines to remind of, to open one or mark it done. */
  function dialog() {
    const dlg = document.createElement('dialog');
    dlg.className = 'modal rem-dialog';
    dlg.setAttribute('aria-labelledby', 'rem-title');
    const fill = () => {
      const rems = list(), st = App.S.settings.reminders, perm = permission();
      const lead = st.lead.filter(n => n > 0);
      dlg.innerHTML = `<form method="dialog">
        <header><h2 id="rem-title">Reminders</h2><button type="button" class="icon" data-close aria-label="Close">✕</button></header>
        ${rems.length ? `<ul class="rems">${rems.map(rowHtml).join('')}</ul>`
          : `<p class="muted">Nothing due${lead.length ? ' in the next ' + Math.max(...lead) + ' days' : ' today'} for “${esc(App.scenario().name)}”.</p>`}
        <p class="muted small">For the scenario “${esc(App.scenario().name)}”. Marking a deadline paid or filed stops its reminders.
          ${st.notify && perm === 'granted' ? 'Notifications are on in this browser.' : ''}</p>
        <footer><button type="button" data-go="settings">Reminder settings</button>
          ${!st.notify && perm !== 'unsupported' && perm !== 'denied' ? '<button type="button" data-enable>Turn on notifications</button>' : ''}
          <span class="grow"></span><button type="submit" class="primary">Close</button></footer>
      </form>`;
      dlg.querySelector('[data-close]').addEventListener('click', done);
      dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); done(); });
      dlg.querySelectorAll('[data-how]').forEach(b => b.addEventListener('click', () => Views.calendar.open(rems[+b.dataset.how].e)));
      dlg.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', () => { Views.calendar.setDone(rems[+b.dataset.done].e, true); fill(); dlg.querySelector('[data-close]').focus(); }));
      dlg.querySelector('[data-go]').addEventListener('click', () => { done(); App.go('settings'); });
      const en = dlg.querySelector('[data-enable]');
      if (en) en.addEventListener('click', async () => { await enable(); fill(); });
    };
    const done = () => { dlg.close(); dlg.remove(); };
    dlg.addEventListener('cancel', ev => { ev.preventDefault(); done(); });
    document.body.appendChild(dlg);
    fill();
    dlg.showModal();
    dlg.querySelector('[data-close]').focus();
  }

  // ---------- notifications ----------
  /** The service worker only routes a click on a notification back to the app (no caching, no push). */
  async function worker() {
    if (sw || !('serviceWorker' in navigator)) return sw;
    try { sw = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; } catch (e) { sw = null; }
    return sw;
  }
  async function show(title, body, id) {
    const opts = { body, tag: id || 'reminders', data: { id: id || null }, lang: 'en' };
    const reg = await worker();
    if (reg && reg.showNotification) { await reg.showNotification(title, opts); return; }
    const n = new Notification(title, opts);   // desktop browsers without a service worker
    n.onclick = () => { window.focus(); n.close(); openFromNotification(id); };
  }
  /** Ask for permission and turn notifications on. Resolves with the permission. */
  async function enable() {
    if (!supported()) return 'unsupported';
    const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    App.S.settings.reminders.notify = p === 'granted';
    App.save();
    if (p === 'granted') { await worker(); check(); }
    App.render();
    return p;
  }
  function disable() { App.S.settings.reminders.notify = false; App.save(); App.render(); }
  async function test() {
    if (permission() !== 'granted') return false;
    await show('Reminders are on', 'This is how a deadline reminder will look.', null);
    return true;
  }
  /** Send the notifications that are due and not sent yet. Amounts are left out: notifications show on a locked screen. */
  async function check() {
    refresh();
    const S = App.S, st = S.settings.reminders;
    if (!st.on || !st.notify || permission() !== 'granted') return;
    const today = UI.today(), todo = Calendar.toNotify(cache || list(), st.lead, S.calNotified);
    // forget notifications of deadlines long past (the id ends with the date)
    for (const k of Object.keys(S.calNotified)) { const d = (k.match(/(\d{4}-\d\d-\d\d)@/) || [])[1]; if (d && Calendar.dayDiff(d, today) > 60) delete S.calNotified[k]; }
    if (!todo.length) return;
    try {
      if (todo.length > 3) await show(todo.length + ' tax deadlines need attention', todo.slice(0, 4).map(r => r.e.title + ' (' + Calendar.when(r.days) + ')').join('\n') + (todo.length > 4 ? '\n…' : ''), null);
      else for (const r of todo) await show(r.e.title, 'Due ' + Calendar.when(r.days) + ', ' + Views.calendar.longDate(r.e.date) + '. Open the app to see how to ' + (r.e.how && r.e.how.act === 'file' ? 'file it.' : 'pay it.'), r.e.id);
      for (const r of todo) S.calNotified[r.key] = today;
      App.save();
    } catch (e) { /* blocked or closed: try again at the next check */ }
  }
  /** A click on a notification: show the deadline, or the reminders. */
  function openFromNotification(id) {
    const r = id && list().find(x => x.e.id === id);
    if (r) Views.calendar.open(r.e); else dialog();
  }

  /** Called once the app has rendered after sign-in. */
  function start() {
    const bell = $('#bell');
    if (bell) bell.addEventListener('click', dialog);
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', ev => { if (ev.data && ev.data.type === 'open-deadline') openFromNotification(ev.data.id); });
    const id = new URLSearchParams(location.search).get('deadline');
    if (id) { history.replaceState(null, '', location.pathname + location.hash); setTimeout(() => openFromNotification(id), 0); }
    if (App.S.settings.reminders.notify && permission() === 'granted') worker();
    check();
    clearInterval(timer); timer = setInterval(check, CHECK_EVERY);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  }

  window.Reminders = { list, refresh, dialog, start, enable, disable, test, check, supported, permission };
})();
