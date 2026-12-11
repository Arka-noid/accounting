/* Settings: you, VAT, reminders, expense categories, backups. */
(function () {
  'use strict';
  const { esc } = UI;
  const LOCALES = [['fr-BE', 'Belgium (French)'], ['nl-BE', 'Belgium (Dutch)'], ['en-GB', 'English'], ['es-ES', 'Spain'], ['it-IT', 'Italy'], ['de-DE', 'Germany'], ['fr-FR', 'France']];
  const opt = (list, v) => list.map(([o, l]) => `<option value="${o}"${o === v ? ' selected' : ''}>${esc(l)}</option>`).join('');

  function render(root) {
    const S = App.S, st = S.settings;
    const used = c => S.expenses.filter(e => e.category === c).length;
    const rm = st.reminders, perm = Reminders.permission();
    const LEAD = { 30: '30 days before', 14: '14 days before', 7: '7 days before', 3: '3 days before', 1: 'The day before', 0: 'On the day' };
    const notifyHtml = perm === 'unsupported'
      ? '<p class="muted">This browser cannot show notifications from a web page. Use the bell, or add the deadlines to your calendar app.</p>'
      : perm === 'denied'
        ? '<p class="muted">Notifications are blocked for this site. Allow them in the browser\'s site settings (the icon left of the address), then come back here.</p>'
        : rm.notify && perm === 'granted'
          ? '<p><b>Notifications are on in this browser.</b></p><div class="row"><button type="button" data-act="notify-test">Send a test notification</button><button type="button" data-act="notify-off">Turn off notifications</button></div>'
          : '<div class="row"><button type="button" class="primary" data-act="notify-on">Turn on notifications</button></div>';
    root.innerHTML = `<div class="page-head"><h1>Settings</h1></div>
      <section class="card"><h2>You</h2><div class="form-grid">
        <div class="field"><label for="s-name">Your name or business name</label><input id="s-name" data-s="name" value="${esc(st.name)}"></div>
        <div class="field"><label for="s-locale">Number and date format</label><select id="s-locale" data-s="locale">${opt(LOCALES, st.locale)}</select></div>
        <div class="field"><label>Currency</label><p class="muted">All figures are in euros. An invoice or expense in another currency keeps its own amount and is converted at the rate you enter on it.</p></div>
      </div></section>

      <section class="card"><h2>VAT</h2><div class="form-grid">
        <div class="field check wide"><label><input type="checkbox" data-s="vatRegistered"${st.vatRegistered ? ' checked' : ''}> I charge VAT on my invoices</label><small>Turn off under a small-business VAT exemption (franchise) or if your activity is exempt.</small></div>
        <div class="field"><label for="s-vat">Default VAT rate for new entries (%)</label><input id="s-vat" data-s="defaultVat" inputmode="decimal" value="${esc(st.defaultVat)}"></div>
      </div></section>

      <section class="card" id="reminders"><h2>Reminders</h2>
        <div class="form-grid">
          <div class="field check wide"><label><input type="checkbox" data-r="on"${rm.on ? ' checked' : ''}> Remind me of tax deadlines</label><small>The bell at the top shows what is due soon or late for the active scenario (“${esc(App.scenario().name)}”). Mark a deadline paid or filed to stop its reminders.</small></div>
          <fieldset class="field wide lead-pick"${rm.on ? '' : ' disabled'}><legend>When</legend>
            <div class="row">${Store.LEADS.map(n => `<label class="chip"><input type="checkbox" data-lead="${n}"${rm.lead.includes(n) ? ' checked' : ''}> ${LEAD[n]}</label>`).join('')}</div></fieldset>
          <div class="field check wide"><label><input type="checkbox" data-r="auto"${rm.auto ? ' checked' : ''}${rm.on ? '' : ' disabled'}> Also automatic direct debits</label><small>Such as the Spanish self-employed contribution, which is charged without you doing anything.</small></div>
        </div>
        <h3>Notifications</h3>
        ${rm.on ? notifyHtml : '<p class="muted">Turn reminders on first.</p>'}
        <p class="muted">The app has no server: notifications come from this app while it is open in a tab and signed in, even in the background. For reminders when it is closed, add the deadlines to your calendar app with <a href="#calendar">Add to my calendar (.ics)</a> on the Calendar page: its alarms follow the times chosen here. Notifications show the deadline but not the amount, since they can appear on a locked screen.</p>
      </section>

      <section class="card"><h2>Expense categories</h2>
        <p class="muted">Renaming a category updates your expenses and the scenario lines that use it.</p>
        <ul class="cat-list">${st.categories.map((c, i) => `<li><span>${esc(c)}</span><span class="muted">${used(c)} expense${used(c) === 1 ? '' : 's'}</span>
          <button type="button" data-rename="${i}">Rename</button><button type="button" class="icon" data-remove="${i}" aria-label="Remove ${esc(c)}"${used(c) ? ' disabled title="In use"' : ''}>✕</button></li>`).join('')}</ul>
        <button type="button" data-act="add-cat">Add category</button>
      </section>

      <section class="card"><h2>Your data</h2>
        <p class="muted">Everything is stored in this browser only. Download a backup regularly, and to move to another device.</p>
        <div class="row">
          <button type="button" class="primary" data-act="backup">Download a backup</button>
          <button type="button" data-act="restore">Restore a backup</button>
          <button type="button" data-act="csv">Export all entries (CSV)</button>
          ${S.demo ? '<button type="button" data-act="clear-demo">Clear demo data</button>' : ''}
          <button type="button" class="danger" data-act="reset">Erase everything</button>
        </div>
      </section>

      <section class="card"><h2>Setup wizard</h2>
        <p class="muted">Go through the questions again: your country, how you work, an estimate of your year, your household and the optional figures. Your entries are not touched.</p>
        <button type="button" data-act="setup">Start the setup wizard</button>
      </section>

      <section class="card"><h2>Account</h2>
        <p class="muted">${S.accountHint ? `This account opens with the code ending in <b>${esc(S.accountHint)}</b>. ` : ''}Its data is encrypted in this browser with that code. Nobody can recover a lost code: keep a backup.</p>
        <div class="row">
          <button type="button" data-act="change-code">Change the code</button>
          <button type="button" data-act="signout">Sign out</button>
          <button type="button" class="danger" data-act="delete-account">Delete this account</button>
        </div>
        ${Account.legacyCopy(localStorage) ? `<p class="muted">An unencrypted copy of the data saved before accounts existed is still in this browser. It has been moved into an account; you can remove the copy.</p>
        <div class="row"><button type="button" data-act="remove-legacy">Remove the unencrypted copy</button></div>` : ''}
      </section>`;

    root.addEventListener('change', e => {
      const el = e.target;
      if (el.dataset.r) { rm[el.dataset.r] = el.checked; App.save(); App.render(); return; }
      if (el.dataset.lead) {
        const n = +el.dataset.lead;
        rm.lead = Store.LEADS.filter(x => (x === n ? el.checked : rm.lead.includes(x)));
        App.save(); App.render(); return;
      }
      const k = el.dataset.s; if (!k) return;
      st[k] = el.type === 'checkbox' ? el.checked : k === 'defaultVat' ? UI.parseNum(el.value) : el.value;
      App.save(); App.render();
    });
    root.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.rename) {
        const old = st.categories[+d.rename];
        const out = await UI.form('Rename category', [{ key: 'name', label: 'Name', required: true, wide: true }], { name: old }, { validate: o => (o.name !== old && st.categories.includes(o.name) ? 'That category already exists.' : '') });
        if (!out || out.name === old) return;
        st.categories[+d.rename] = out.name;
        for (const x of S.expenses) if (x.category === old) x.category = out.name;
        for (const s of S.scenarios) for (const l of s.lines) if (l.calc && Array.isArray(l.calc.categories)) l.calc.categories = l.calc.categories.map(c => (c === old ? out.name : c));
        App.save(); App.render();
      } else if (d.remove) { st.categories.splice(+d.remove, 1); App.save(); App.render(); }
      else if (d.act === 'add-cat') {
        const out = await UI.form('New category', [{ key: 'name', label: 'Name', required: true, wide: true }], { name: '' }, { validate: o => (st.categories.includes(o.name) ? 'That category already exists.' : '') });
        if (out) { st.categories.push(out.name); App.save(); App.render(); }
      } else if (d.act === 'change-code') {
        const out = await UI.form('Change the account code', [
          { key: 'code', label: 'New code (4 to 8 digits)', required: true, wide: true, inputmode: 'numeric' },
          { key: 'again', label: 'The new code again', required: true, wide: true, inputmode: 'numeric' }
        ], { code: '', again: '' }, { submit: 'Change', validate: o => (!Account.valid(o.code) ? 'A code is 4 to 8 digits.' : o.code !== o.again ? 'The two codes are not the same.' : '') });
        if (!out) return;
        try { await App.changeCode(out.code); App.render(); alert('Done. From now on, open this account with the new code.'); }
        catch (err) { alert('Could not change the code: ' + err.message); }
      } else if (d.act === 'notify-on') {
        const p = await Reminders.enable();
        if (p !== 'granted') App.flash('Not allowed', true);
      } else if (d.act === 'notify-off') Reminders.disable();
      else if (d.act === 'notify-test') { if (!(await Reminders.test())) App.flash('Notifications are not allowed', true); }
      else if (d.act === 'signout') Account.signOut();
      else if (d.act === 'setup') App.startSetup();
      else if (d.act === 'delete-account') {
        if (!confirm('Delete this account and all its invoices, expenses, scenarios and settings from this browser? Download a backup first if you may need them.')) return;
        if (prompt('Type DELETE to confirm.') !== 'DELETE') return;
        App.deleteAccount();
      } else if (d.act === 'remove-legacy' && confirm('Remove the unencrypted copy of the data from before accounts? Your account keeps its own copy.')) { Account.removeLegacyCopy(localStorage); App.render(); }
      else if (d.act === 'backup') UI.download(`accounting-backup-${UI.today()}.json`, JSON.stringify(S, null, 2));
      else if (d.act === 'restore') {
        const txt = await UI.pickFile(); if (!txt) return;
        try {
          const x = JSON.parse(txt);
          if (!x || !Array.isArray(x.income) || !Array.isArray(x.expenses)) throw new Error('this is not a backup of this app');
          if (!confirm('Replace all your current data with this backup?')) return;
          const fresh = Store.repair(x, UI.today());
          for (const k of Object.keys(S)) delete S[k];
          Object.assign(S, fresh); App.save(); App.render();
        } catch (err) { alert('Could not restore: ' + err.message); }
      } else if (d.act === 'csv') {
        const cur = x => x.currency || 'EUR', inCur = x => (cur(x) === 'EUR' ? x.amount : x.amountCur);
        const rows = [['type', 'date', 'party', 'description', 'category', 'amount_excl_vat_eur', 'vat_treatment', 'vat_rate', 'deductible_pct', 'paid', 'currency', 'amount_in_currency', 'eur_per_unit', 'hours', 'rate_per_hour'],
          ...S.income.map(x => ['income', x.date, x.client, x.description, '', x.amount, x.vatRule || 'domestic', x.vat, '', x.paid ? 'yes' : 'no', cur(x), inCur(x), x.fx || 1, x.hours || '', x.hourlyRate || '']),
          ...S.expenses.map(x => ['expense', x.date, x.supplier, x.description, x.category, x.amount, '', x.vat, x.deductiblePct, '', cur(x), inCur(x), x.fx || 1, '', ''])];
        UI.download(`accounting-${UI.today()}.csv`, UI.csv(rows), 'text/csv');
      } else if (d.act === 'clear-demo' && confirm('Remove all demo invoices and expenses?')) { S.income = []; S.expenses = []; S.demo = false; App.save(); App.render(); }
      else if (d.act === 'reset' && confirm('Erase all invoices, expenses, scenarios and settings in this browser? Download a backup first if you may need them.')) {
        const fresh = Store.fresh(UI.today(), { empty: true }); fresh.accountHint = S.accountHint;
        for (const k of Object.keys(S)) delete S[k];
        Object.assign(S, fresh); App.save(); App.render();
      }
    });
  }
  (window.Views = window.Views || {}).settings = { render };
})();
