/*
 * App state: shape, demo data, migration from the first version, and repair on load.
 * Pure functions (no localStorage here) so they run in Node tests. app.js loads and saves.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./presets.js'));
  else root.Store = factory(root.Presets);
})(typeof self !== 'undefined' ? self : this, function (Presets) {
  'use strict';
  const KEY = 'accounting-app-v2';
  const OLD_KEY = 'accounting-app-v1';
  const CATEGORIES = ['Home office', 'Office & fixed costs', 'Software & equipment', 'Travel', 'Project costs', 'Subcontracting', 'Training', 'Insurance', 'Other'];
  const uid = () => Math.random().toString(36).slice(2, 10);
  const pad = n => String(n).padStart(2, '0');

  const settings = () => ({ name: '', country: '', locale: 'fr-BE', currency: 'EUR', vatRegistered: true, defaultVat: 21, categories: CATEGORIES.slice(), estimate: { income: 0, expenses: 0 }, calendarView: 'calendar', reminders: reminderSettings() });
  /** Reminders of deadlines: on (the bell), lead times in days before (0 = on the day), automatic debits too, browser notifications. */
  const LEADS = [30, 14, 7, 3, 1, 0];
  function reminderSettings(r) {
    r = r && typeof r === 'object' ? r : {};
    const lead = Array.isArray(r.lead) ? [...new Set(r.lead.map(Number).filter(n => LEADS.includes(n)))].sort((a, b) => b - a) : [7, 1, 0];
    return { on: r.on !== false, lead, auto: !!r.auto, notify: !!r.notify };
  }

  /** Demo year: 12 invoices of 8 800 € (two not paid yet) and 5 400 € of expenses. */
  function demo(year) {
    const income = Array.from({ length: 12 }, (_, i) => ({
      id: uid(), date: `${year}-${pad(i + 1)}-15`, number: `${year}-${pad(i + 1)}`, client: i % 3 === 2 ? 'Client B' : 'Client A',
      description: 'Monthly services', amount: 8800, vat: 21, paid: i < 10
    }));
    const e = (m, d, supplier, description, category, amount, vat) => ({ id: uid(), date: `${year}-${pad(m)}-${pad(d)}`, supplier, description, category, amount, vat, deductiblePct: 100 });
    const expenses = [
      ...Array.from({ length: 12 }, (_, i) => e(i + 1, 1, 'Landlord', 'Rent share for the home office', 'Home office', 300, 0)),
      ...Array.from({ length: 12 }, (_, i) => e(i + 1, 5, 'Telecom provider', 'Internet and phone', 'Office & fixed costs', 50, 21)),
      e(1, 10, 'Software vendor', 'Yearly software subscriptions', 'Software & equipment', 600, 21),
      e(3, 12, 'Rail company', 'Train tickets to client', 'Travel', 100, 0), e(6, 12, 'Rail company', 'Train tickets to client', 'Travel', 100, 0),
      e(9, 12, 'Rail company', 'Train tickets to client', 'Travel', 100, 0), e(11, 12, 'Rail company', 'Train tickets to client', 'Travel', 100, 0),
      e(5, 20, 'Supplier', 'Materials for a project', 'Project costs', 200, 21)
    ];
    return { income, expenses };
  }

  /** A new state. With opts.empty: no demo entries (a new account, which the setup wizard fills in). */
  function fresh(today, opts) {
    const year = +String(today).slice(0, 4), empty = !!(opts && opts.empty);
    return Object.assign({ version: 2, settings: settings(), year, basis: 'entries', scenarios: Presets.presets(), active: 'be-smart', demo: !empty, notice: null, page: 'dashboard', setup: { done: false, step: 0 }, profile: { values: {} } },
      empty ? { income: [], expenses: [] } : demo(year));
  }

  /** Convert a first-version state (yearly totals, model templates) into a v2 state. */
  function migrate(old, today) {
    const s = fresh(today), year = s.year;
    const inputs = old.inputs || {};
    s.income = (inputs.invoices || []).map((x, i) => ({
      id: uid(), date: `${year}-${pad(Math.min(Math.max(+x.month || 1, 1), 12))}-15`, number: '', client: x.client || '', description: '',
      amount: +x.amount || 0, vat: x.vat == null ? 21 : +x.vat, paid: true, _order: i
    })).map(({ _order, ...x }) => x);
    s.expenses = (inputs.expenses || []).map(x => ({
      id: uid(), date: `${year}-01-01`, supplier: '', description: x.label || '',
      category: x.smartReimbursed === false ? 'Home office' : x.category === 'direct' ? 'Project costs' : 'Office & fixed costs',
      amount: +x.amount || 0, vat: 0, deductiblePct: x.deductiblePct == null ? 100 : +x.deductiblePct
    }));
    s.demo = false;
    s.setup = { done: true, step: 0 };   // an existing user: no setup wizard
    const custom = (old.templates || []).filter(t => !t.builtin || t.modified);
    s.notice = 'Your invoices and expenses were moved to the new version (each yearly expense is dated 1 January). Scenarios are now built from line items, so ' +
      (custom.length ? custom.length + ' edited or custom template(s) from the old version could not be carried over; they are still saved in this browser.' : 'the old templates were replaced by the new presets.');
    return s;
  }

  /**
   * Turn an entry form's values into a stored entry. `amount` is always in EUR and is what every calculation uses;
   * the amount in the entry's own currency (`amountCur`), the rate (`fx`, EUR per unit) and hours × rate per hour are kept.
   */
  function finishEntry(e, kind) {
    const r2 = n => Math.round((+n || 0) * 100) / 100;
    e.currency = e.currency || 'EUR';
    e.fx = e.currency === 'EUR' ? 1 : +e.fx || 0;
    if (kind === 'income' && +e.hours > 0 && +e.hourlyRate > 0) e.amountCur = r2(e.hours * e.hourlyRate);
    e.amountCur = r2(e.amountCur);
    e.amount = r2(e.amountCur * e.fx);
    if (kind === 'income') {
      if (!e.vatRule) e.vatRule = 'domestic';
      if (e.vatRule !== 'domestic') e.vat = 0;
    }
    return e;
  }

  /**
   * An edited Belgian preset keeps its own figures, so two rules that were out of date are corrected where they
   * were left untouched: the 2026 tax-free amount (law of 15 July 2026) and the year the reduced dividend rate starts.
   */
  function belgium2026(mine, p) {
    if (p.group !== 'Belgium') return;
    const value = k => (mine.values || []).find(v => v.key === k), exempt = value('exempt');
    if (exempt && +exempt.value === 11180) exempt.value = 11550;
    const line = (mine.lines || []).find(l => l.key === 'dividend_tax');
    if (line && line.calc && line.calc.rate === 'if(company_year >= 3, div_reduced, div_standard)') {
      for (const k of ['div_reduced_year', 'liq_levy_pct']) if (!value(k)) mine.values.push(Object.assign({}, p.values.find(v => v.key === k)));
      line.calc.rate = 'if(company_year >= div_reduced_year, div_reduced, div_standard)';
      line.note = p.lines.find(l => l.key === 'dividend_tax').note;
      for (const [k, was] of [['div_reduced', 'Dividend withholding from year 3 (VVPRbis)'], ['div_standard', 'Dividend withholding, years 1–2']]) if (value(k) && value(k).label === was) value(k).label = p.values.find(v => v.key === k).label;
    }
  }

  /** Settings of the Optimise page, with anything missing or wrong put back to its default. */
  function optimizeSettings(o, compare) {
    o = o && typeof o === 'object' ? o : {};
    const pct = (x, d) => (Number.isFinite(+x) && x !== '' && x != null ? Math.min(Math.max(+x, 0), 100) : d);
    const w = o.weights && typeof o.weights === 'object' ? o.weights : {};
    const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    return {
      mode: o.mode === 'min' ? 'min' : 'max',
      invoice: +o.invoice > 0 ? +o.invoice : 0,
      target: +o.target > 0 ? +o.target : (compare && +compare.target > 0 ? +compare.target : 3000),
      weights: { pension: pct(w.pension, 80), company: pct(w.company, 70), perk: pct(w.perk, 100) },
      need: +o.need > 0 ? +o.need : 0,                                        // the least cash a month the result must leave
      years: Math.min(Math.max(Math.round(+o.years) || 5, 2), 10), from: Math.min(Math.max(Math.round(+o.from) || 1, 1), 10),   // the plan over several years
      items: obj(o.items),
      levers: obj(o.levers),
      curve: typeof o.curve === 'string' ? o.curve : ''
    };
  }

  /** The input values (kind 'input') you had changed from the ready-made figures, active scenario first. */
  function seedProfile(s) {
    const values = {}, list = [...s.scenarios.filter(x => x.id === s.active), ...s.scenarios.filter(x => x.id !== s.active)];
    for (const scn of list) {
      const orig = scn.preset && Presets.preset(scn.preset);
      if (!orig) continue;
      for (const v of scn.values || []) {
        if (v.kind !== 'input' || v.key in values) continue;
        const d = orig.values.find(x => x.key === v.key);
        if (d && (+v.value || 0) !== (+d.value || 0)) values[v.key] = +v.value || 0;
      }
    }
    return values;
  }

  /** Fill in anything missing (new presets, settings, categories). Never drops user data. */
  function repair(s, today) {
    const base = fresh(today);
    s.settings = Object.assign(settings(), s.settings || {});
    s.settings.currency = 'EUR';                       // every calculation is in euros; entries carry their own currency
    if (!s.settings.fx || typeof s.settings.fx !== 'object') s.settings.fx = {};
    const c = s.settings.compare && typeof s.settings.compare === 'object' ? s.settings.compare : {};
    s.settings.compare = { hours: +c.hours > 0 ? +c.hours : 0, target: +c.target > 0 ? +c.target : 3000, picked: Array.isArray(c.picked) ? c.picked.filter(x => typeof x === 'string').slice(0, 6) : [], colors: c.colors && typeof c.colors === 'object' ? c.colors : {} };
    s.settings.optimize = optimizeSettings(s.settings.optimize, s.settings.compare);
    const est = s.settings.estimate && typeof s.settings.estimate === 'object' ? s.settings.estimate : {};
    s.settings.estimate = { income: Math.max(+est.income || 0, 0), expenses: Math.max(+est.expenses || 0, 0) };   // your own yearly figures, for the 'estimate' basis
    if (!['', 'BE', 'ES', 'IT', 'other'].includes(s.settings.country)) s.settings.country = '';
    if (!['calendar', 'list'].includes(s.settings.calendarView)) s.settings.calendarView = 'calendar';   // the Calendar page shows a grid or the list of events
    s.settings.reminders = reminderSettings(s.settings.reminders);
    for (const k of ['calDone', 'calNotified']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};   // deadlines marked done, notifications sent
    if (!Array.isArray(s.settings.categories) || !s.settings.categories.length) s.settings.categories = CATEGORIES.slice();
    for (const k of ['income', 'expenses', 'scenarios']) if (!Array.isArray(s[k])) s[k] = base[k];
    for (const p of Presets.presets()) {
      const mine = s.scenarios.find(x => x.id === p.id);
      if (!mine) s.scenarios.push(p);
      else if (mine.preset === p.id && !mine.edited) Object.assign(mine, p);   // never edited: follow the updated preset (new regimes, fixed figures)
      else if (mine.preset === p.id) {
        belgium2026(mine, p);
        mine.group = p.group;   // the drop-down group is not editable: follow the preset's
        mine.optimize = p.optimize;   // what the Optimise page may change follows the preset
        // what a line is worth to you (pension, kept in the company, benefit), unless you set it yourself
        for (const pl of p.lines) {
          const l = pl.worth && (mine.lines || []).find(x => x.key === pl.key);
          if (l && !('worth' in l)) l.worth = pl.worth;
        }
        // who fills a value in (you, the scenario, or the rules) follows the preset
        for (const pv of p.values) {
          const v = (mine.values || []).find(x => x.key === pv.key);
          if (v) v.kind = pv.kind;
          if (v && pv.unit === '' && v.unit === '€') v.unit = '';   // counts (children, months) were once saved as amounts
        }
        // a special regime's conditions, notes and sources follow the preset; whether it is ticked stays yours
        for (const pv of p.values) {
          const v = pv.requires && (mine.values || []).find(x => x.key === pv.key);
          if (v) for (const k of ['label', 'unit', 'requires', 'note', 'sources', 'check', 'checkFail', 'years']) { if (k in pv) v[k] = pv[k]; else delete v[k]; }
        }
      }
    }
    for (const list of [s.income, s.expenses]) for (const e of list) if (!e.id) e.id = uid();
    if (!s.scenarios.some(x => x.id === s.active)) s.active = s.scenarios[0].id;
    // facts about you, shared by every scenario: seeded from the figures you had changed in your scenarios (the active one first)
    if (!s.profile || typeof s.profile !== 'object') s.profile = { values: seedProfile(s) };
    const pv = s.profile.values && typeof s.profile.values === 'object' && !Array.isArray(s.profile.values) ? s.profile.values : {};
    s.profile.values = {};
    for (const k of Object.keys(pv)) if (Number.isFinite(+pv[k]) && pv[k] !== '' && pv[k] !== null) s.profile.values[k] = +pv[k];
    if (!s.year) s.year = base.year;
    if (!['entries', 'projection', 'estimate'].includes(s.basis)) s.basis = 'entries';
    // a state saved before the setup wizard existed belongs to someone already set up
    if (!s.setup || typeof s.setup !== 'object') s.setup = { done: true, step: 0 };
    s.setup = { done: !!s.setup.done, step: Math.max(0, Math.floor(+s.setup.step || 0)) };
    s.version = 2;
    return s;
  }

  /** Load from a storage object (localStorage in the browser). */
  function load(storage, today) {
    let s = null;
    try { s = JSON.parse(storage.getItem(KEY)); } catch (e) { s = null; }
    if (!s) {
      let old = null;
      try { old = JSON.parse(storage.getItem(OLD_KEY)); } catch (e) { old = null; }
      s = old && old.inputs ? migrate(old, today) : fresh(today);
    }
    return repair(s, today);
  }

  /**
   * The state of an account just opened (see account.js): its saved data, or for a new account
   * either the data saved in this browser before accounts existed (adopt) or an empty state.
   */
  function forAccount(acc, storage, today) {
    if (acc && acc.state) return repair(acc.state, today);
    if (acc && acc.adopt) return load(storage, today);
    return repair(fresh(today, { empty: true }), today);
  }

  return { forAccount, KEY, OLD_KEY, CATEGORIES, uid, fresh, demo, migrate, repair, load, finishEntry, optimizeSettings, reminderSettings, LEADS };
});
