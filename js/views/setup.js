/*
 * Setup wizard: goes through what the app needs (who you are, how you work, what you expect to earn)
 * and the optional figures (household, other income, benefits, regimes), each of which can be filled in later.
 * Opens by itself for a new account; Dashboard and Settings start it again. Progress is saved at every step.
 */
(function () {
  'use strict';
  const { esc, money } = UI;
  const COUNTRIES = [['BE', 'Belgium'], ['ES', 'Spain'], ['IT', 'Italy'], ['other', 'Another country']];
  const GROUP = { BE: 'Belgium', ES: 'Spain', IT: 'Italy' };
  const LOCALE = { BE: 'fr-BE', ES: 'es-ES', IT: 'it-IT', other: 'en-GB' };
  const LOCALES = [['fr-BE', 'Belgium (French)'], ['nl-BE', 'Belgium (Dutch)'], ['en-GB', 'English'], ['es-ES', 'Spain'], ['it-IT', 'Italy'], ['de-DE', 'Germany'], ['fr-FR', 'France']];
  const opt = (list, v) => list.map(([o, l]) => `<option value="${o}"${o === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const val = (root, id) => { const el = root.querySelector('#' + id); return el ? (el.type === 'checkbox' ? el.checked : el.value) : undefined; };
  const MAIN = ['', 'Household'];

  /** The scenarios offered for a country: its own, plus yours; every one for another country. */
  function offered(S) {
    const g = GROUP[S.settings.country];
    return S.scenarios.filter(s => !g || !s.preset || s.group === g);
  }
  /** Optional blocks: each section of the scenario apart from the household, with its inputs and figures together. */
  function blocks(scn) {
    const map = new Map();
    for (const kind of ['input', 'choice']) for (const g of Inputs.groups(scn, kind)) {
      if (MAIN.includes(g.name)) continue;
      if (!map.has(g.name)) map.set(g.name, []);
      map.get(g.name).push(...g.values);
    }
    return [...map].map(([name, values]) => ({ name, values }));
  }
  const mainChoices = scn => (Inputs.groups(scn, 'choice').find(g => !g.name) || { values: [] }).values;
  const household = scn => Inputs.groups(scn, 'input').filter(g => MAIN.includes(g.name));

  const STEPS = [
    {
      id: 'you', title: () => 'Welcome', required: true,
      body: S => {
        const st = S.settings, blank = !S.income.length && !S.expenses.length && !S.demo;
        return `<p>A few questions set the app up for you. Only the first three are needed; you can skip the others and change anything later from the dashboard (<b>Your inputs</b>).</p>
        <div class="form-grid">
          <div class="field"><label for="w-name">Your name or business name <small>(optional)</small></label><input id="w-name" value="${esc(st.name)}" autocomplete="name"></div>
          <div class="field"><label for="w-country">Where you pay tax</label><select id="w-country">${opt([['', 'Choose…'], ...COUNTRIES], st.country)}</select></div>
          <div class="field"><label for="w-locale">Number and date format</label><select id="w-locale">${opt(LOCALES, st.locale)}</select></div>
        </div>
        ${blank ? `<fieldset class="w-choice"><legend>How do you want to start?</legend>
          <label class="w-option"><input type="radio" name="w-start" value="empty" checked><span><b>With my own figures</b><small>Start empty. You can enter an estimate of your year now and add invoices later.</small></span></label>
          <label class="w-option"><input type="radio" name="w-start" value="demo"><span><b>With demo data first</b><small>A year of made-up invoices and expenses to explore the app. Clear it from the dashboard when you are ready.</small></span></label>
        </fieldset>` : ''}`;
      },
      validate: root => (val(root, 'w-country') ? '' : 'Choose the country where you pay tax.'),
      apply: (S, root) => {
        const st = S.settings;
        st.name = val(root, 'w-name').trim(); st.country = val(root, 'w-country'); st.locale = val(root, 'w-locale');
        const start = root.querySelector('[name="w-start"]:checked');
        if (start && start.value === 'demo') { Object.assign(S, Store.demo(+S.year)); S.demo = true; }
      },
      bind: root => root.querySelector('#w-country').addEventListener('change', e => { const l = LOCALE[e.target.value]; if (l) root.querySelector('#w-locale').value = l; })
    },
    {
      id: 'work', title: () => 'How you work', required: true,
      body: S => {
        const list = offered(S), active = list.some(s => s.id === S.active) ? S.active : (list[0] || {}).id;
        return `<p>Pick the situation closest to yours. It becomes the scenario on your dashboard; the Compare page shows the others next to it.</p>
        <fieldset class="w-choice w-scenarios"><legend class="sr">Your situation</legend>
          ${list.map(s => `<label class="w-option"><input type="radio" name="w-scn" value="${esc(s.id)}"${s.id === active ? ' checked' : ''}><span><b>${esc(s.name)}</b>${s.description ? `<small>${esc(s.description)}</small>` : ''}</span></label>`).join('')}
        </fieldset>`;
      },
      validate: root => (root.querySelector('[name="w-scn"]:checked') ? '' : 'Pick one.'),
      apply: (S, root) => {
        const id = root.querySelector('[name="w-scn"]:checked').value;
        if (id !== S.active) { S.active = id; S.settings.compare.picked = []; }   // Compare picks the scenario and its neighbours again
      }
    },
    {
      id: 'money', title: () => 'Your year in figures', required: true,
      body: (S, scn) => {
        const st = S.settings, salary = (scn.values || []).some(v => v.key === 'contract_gross');
        return `<p>An estimate is enough: the dashboard uses it until you book invoices and expenses${S.demo ? ' (you chose demo data, so the dashboard shows that first)' : ''}.</p>
        <div class="form-grid">
          <div class="field"><label for="w-income">What you expect to invoice this year, excl. VAT (€)</label><input id="w-income" class="num" inputmode="decimal" value="${esc(st.estimate.income || '')}" placeholder="e.g. 60000">${salary ? '<small>Through an employer of record: what the company spends on you in a year. Your contract salary comes next.</small>' : ''}</div>
          <div class="field"><label for="w-expenses">Your professional expenses for the year (€)</label><input id="w-expenses" class="num" inputmode="decimal" value="${esc(st.estimate.expenses || '')}" placeholder="e.g. 3000"></div>
          <div class="field"><label for="w-hours">Hours you work in a year</label><input id="w-hours" class="num" inputmode="decimal" value="${esc(st.compare.hours || '')}" placeholder="1600"><small>For what you keep per hour. About 1 600 h is 46 weeks of 35 h.</small></div>
          <div class="field check wide"><label><input type="checkbox" id="w-vat"${st.vatRegistered ? ' checked' : ''}> I charge VAT on my invoices</label><small>Turn off under a small-business VAT exemption or if your activity is exempt.</small></div>
          <div class="field"><label for="w-vatrate">Usual VAT rate (%)</label><input id="w-vatrate" class="num" inputmode="decimal" value="${esc(st.defaultVat)}"></div>
        </div>`;
      },
      apply: (S, root) => {
        const st = S.settings, n = id => Math.max(UI.parseNum(val(root, id)), 0);
        st.estimate = { income: n('w-income'), expenses: n('w-expenses') };
        st.compare.hours = n('w-hours');
        st.vatRegistered = val(root, 'w-vat'); st.defaultVat = n('w-vatrate');
        const booked = S.income.some(e => String(e.date).slice(0, 4) === String(S.year));
        if (st.estimate.income > 0 && !booked) S.basis = 'estimate';
      }
    },
    {
      id: 'scenario', title: (S, scn) => 'Figures for ' + scn.name,
      skip: scn => !mainChoices(scn).length,
      body: (S, scn, d) => `<p>These belong to this way of working only, such as a salary, director pay or the accountant's fee. The ready-made figures are typical; change the ones you know.</p>${Inputs.fieldsHtml(mainChoices(scn), d.value, 'w')}`
    },
    {
      id: 'household', title: () => 'About you',
      skip: scn => !household(scn).length,
      body: (S, scn, d) => `<p>Facts about you count in every scenario: your household, other taxable income and where you live.</p>${household(scn).map(g => (g.name ? `<h3 class="w-sub">${esc(g.name)}</h3>` : '') + Inputs.fieldsHtml(g.values, d.value, 'w')).join('')}`
    },
    {
      id: 'optional', title: () => 'Anything else?',
      skip: scn => !blocks(scn).length,
      body: (S, scn, d) => `<p>Answer yes only to what applies to you; the rest stays at zero and does not change your figures.</p>
        ${blocks(scn).map((b, i) => { const yes = b.values.some(v => d.changed(v)); return `<fieldset class="w-block" data-block="${i}">
          <legend>${esc(Presets.SECTION_ASK[b.name] || 'Do you want to fill in ' + b.name.toLowerCase() + '?')}</legend>
          <div class="seg-toggle" role="radiogroup" aria-label="${esc(b.name)}">
            <label><input type="radio" name="w-ask-${i}" value="no"${yes ? '' : ' checked'}> No</label>
            <label><input type="radio" name="w-ask-${i}" value="yes"${yes ? ' checked' : ''}> Yes</label>
          </div>
          <div class="w-fields"${yes ? '' : ' hidden'}>${Inputs.fieldsHtml(b.values, d.value, 'w')}</div>
        </fieldset>`; }).join('')}`,
      bind: (root, scn, d, refresh) => root.addEventListener('change', e => {
        const r = e.target; if (!r.name || !r.name.startsWith('w-ask-')) return;
        const fs = r.closest('[data-block]'), b = blocks(scn)[+fs.dataset.block], yes = r.value === 'yes';
        fs.querySelector('.w-fields').hidden = !yes;
        if (!yes) {   // no: everything in the block goes back to the ready-made figure
          for (const v of b.values) d.reset(v);
          fs.querySelector('.w-fields').innerHTML = Inputs.fieldsHtml(b.values, d.value, 'w');
          refresh();
        }
      })
    },
    {
      id: 'regimes', title: () => 'Special tax regimes',
      skip: scn => !Inputs.regimes(scn).length,
      body: (S, scn, d) => `<p>Some regimes lower your tax or contributions for a few years, for example when you move to the country or start an activity. They only apply if you meet every condition: ticking one shows them first.</p>${Inputs.fieldsHtml(Inputs.regimes(scn), d.value, 'w')}`
    },
    { id: 'done', title: () => 'All set', last: true }
  ];
  const IDS = STEPS.map(s => s.id);

  function render(root) {
    const S = App.S;
    const scn = App.scenario();
    const open = STEPS.filter(st => !(st.skip && st.skip(scn)));
    let step = STEPS[Math.min(S.setup.step, STEPS.length - 1)];
    if (!open.includes(step)) step = open.find(st => IDS.indexOf(st.id) > IDS.indexOf(step.id)) || open[open.length - 1];
    S.setup.step = IDS.indexOf(step.id);
    const k = open.indexOf(step), d = Inputs.draft(scn);
    const go = to => { S.setup.step = IDS.indexOf(to.id); App.save(); App.render(); window.scrollTo(0, 0); };

    if (step.last) {
      S.setup.done = true; App.save();
      const r = App.result(scn), owed = r.buckets.tax + r.buckets.social;
      root.innerHTML = `<div class="wizard card">
        <p class="w-progress muted">Setup complete</p>
        <h1 tabindex="-1">${esc(step.title())}</h1>
        <p>With <b>${esc(scn.name)}</b>${r.income ? ` and ${S.basis === 'estimate' ? 'your estimate' : 'your books'} (${money(r.income)} invoiced)` : ''}:</p>
        ${r.income ? `<div class="tiles">
          <div class="tile hero"><div class="label">You keep</div><div class="value">${money(r.net)}</div><div class="sub">${money(r.net / 12)} per month</div></div>
          <div class="tile"><div class="label">Taxes and social contributions</div><div class="value">${money(owed)}</div><div class="sub">${UI.percent(owed / r.income)} of income</div></div>
        </div>` : '<p class="muted">Add invoices, or an estimate of your year on the dashboard, to see what you keep.</p>'}
        <p class="muted">Change any of it later: <b>Your inputs</b> on the dashboard, the rules on the Scenarios page, and this wizard again from the dashboard or Settings.</p>
        <div class="row"><a class="btn primary" href="#dashboard">Go to the dashboard</a><a class="btn" href="#income">Add your first invoice</a><button type="button" data-w="back">Back</button></div>
      </div>`;
      root.querySelector('[data-w="back"]').addEventListener('click', () => go(open[k - 1]));
      root.querySelector('h1').focus();
      return;
    }

    root.innerHTML = `<div class="wizard card">
      <p class="w-progress muted">Step ${k + 1} of ${open.length - 1}${step.required ? '' : ' · optional'}</p>
      <div class="w-bar" aria-hidden="true"><span style="width:${(k + 1) / (open.length - 1) * 100}%"></span></div>
      <h1 tabindex="-1">${esc(step.title(S, scn))}</h1>
      <div class="w-body">${step.body(S, scn, d)}</div>
      <p class="error" role="alert" hidden></p>
      <footer class="w-foot">
        ${k >= 3 ? '<div class="form-preview" aria-live="polite"></div>' : ''}
        <span class="grow"></span>
        ${k > 0 ? '<button type="button" data-w="back">Back</button>' : ''}
        <button type="button" data-w="later">Finish later</button>
        ${step.required ? '' : '<button type="button" data-w="skip">Skip</button>'}
        <button type="button" class="primary" data-w="next">Next</button>
      </footer>
    </div>`;
    const a = App.books();
    const preview = () => {
      const p = root.querySelector('.form-preview'); if (!p) return;
      const r = Engine.run(d.scenario(), a);
      p.innerHTML = a.income ? `With ${esc(scn.name)} you keep <b>${money(r.net)}</b> a year` : 'Enter an estimate in step 3 to see what you keep.';
    };
    Inputs.bind(root, d, preview);
    if (step.bind) step.bind(root, scn, d, preview);
    preview();
    const err = t => { const e = root.querySelector('.error'); e.textContent = t; e.hidden = !t; };
    root.querySelector('.w-foot').addEventListener('click', e => {
      const b = e.target.closest('[data-w]'); if (!b) return;
      const w = b.dataset.w;
      if (w === 'back') { d.commit(); go(open[k - 1]); }
      else if (w === 'skip') go(open[k + 1]);
      else if (w === 'later') { d.commit(); App.save(); App.go('dashboard'); }
      else if (w === 'next') {
        const msg = step.validate ? step.validate(root) : '';
        if (msg) { err(msg); return; }
        if (step.apply) step.apply(S, root);
        d.commit();
        go(open[k + 1]);
      }
    });
    requestAnimationFrame(() => { const h = root.querySelector('h1'); if (h) h.focus({ preventScroll: true }); });
  }

  (window.Views = window.Views || {}).setup = { render };
})();
