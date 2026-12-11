/*
 * Your inputs: the figures you fill in, apart from a scenario's rules.
 * - kind 'input': facts about you, kept once in the account's profile (S.profile.values) and used by every scenario;
 * - kind 'choice': figures of one scenario (director pay, contract salary, benefits, special regimes), kept in the scenario.
 * The dashboard's "Your inputs" pop-up and the setup wizard both use these pieces.
 */
(function () {
  'use strict';
  const { $, $$, esc, money } = UI;
  const ORDER = ['', 'Household', 'Other income', 'Pension and savings', 'Living or working abroad', 'Benefits in kind', 'Equity pay', 'Salary in a foreign currency'];
  const isRegime = v => v.unit === 'yesno' && Array.isArray(v.requires);

  /** The values of a scenario of one kind, grouped by section (no section first). Regimes are left out. */
  function groups(scn, kind) {
    const map = new Map();
    (scn.values || []).forEach(v => {
      if (v.kind !== kind || isRegime(v) || !v.key) return;
      const g = v.section || '';
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(v);
    });
    return [...map].sort((a, b) => ((ORDER.indexOf(a[0]) + 99) % 99) - ((ORDER.indexOf(b[0]) + 99) % 99)).map(([name, values]) => ({ name, values }));
  }
  const regimes = scn => (scn.values || []).filter(isRegime);

  /** The figure a value has for you: the profile's for an input you filled in, else the scenario's own. */
  function current(scn, profile, v) {
    const p = (profile && profile.values) || {};
    return v.kind === 'input' && Object.prototype.hasOwnProperty.call(p, v.key) ? +p[v.key] : +v.value || 0;
  }

  const unitText = u => (u === '%' ? ' (%)' : u === '€' || u == null ? ' (€)' : '');
  /** One field: a checkbox for a yes/no value, else a number. data-in holds the value's key, data-kind its kind. */
  function fieldHtml(v, value, prefix) {
    const id = (prefix || 'in') + '-' + v.key;
    if (v.unit === 'yesno') return `<div class="field check wide"><label><input type="checkbox" id="${id}" data-in="${esc(v.key)}" data-kind="${esc(v.kind)}"${isRegime(v) ? ' data-regime-key' : ''}${value ? ' checked' : ''}> <span>${esc(v.label)}</span></label></div>`;
    return `<div class="field"><label for="${id}">${esc(v.label)}${unitText(v.unit)}</label><input id="${id}" type="text" inputmode="decimal" class="num" data-in="${esc(v.key)}" data-kind="${esc(v.kind)}" value="${esc(String(value))}" autocomplete="off"></div>`;
  }
  const fieldsHtml = (values, get, prefix) => `<div class="form-grid">${values.map(v => fieldHtml(v, get(v), prefix)).join('')}</div>`;
  const readField = el => (el.type === 'checkbox' ? (el.checked ? 1 : 0) : UI.parseNum(el.value));

  /**
   * A draft of your inputs while a form is open: nothing changes until commit().
   * Only the inputs you touch go into the profile, so a ready-made figure you never looked at keeps following the preset.
   */
  function draft(scn) {
    const S = App.S, profile = Object.assign({}, S.profile.values), choices = {}, touched = new Set();
    const d = {
      scn, profile, choices, touched,
      value: v => (v.kind === 'input' ? (v.key in profile ? +profile[v.key] : +v.value || 0) : (v.key in choices ? choices[v.key] : +v.value || 0)),
      set(key, kind, value) { if (kind === 'input') { profile[key] = value; touched.add(key); } else choices[key] = value; },
      /** Back to the ready-made figure: an input leaves the profile, a figure of the scenario takes the preset's (or stays, in your own scenario). */
      reset(v) {
        if (v.kind === 'input') { delete profile[v.key]; touched.add(v.key); return; }
        const orig = scn.preset && Presets.preset(scn.preset), o = orig && orig.values.find(x => x.key === v.key);
        if (o) choices[v.key] = +o.value || 0;
      },
      /** Whether a figure differs from the ready-made one. */
      changed(v) {
        if (v.kind === 'input') return v.key in profile && +profile[v.key] !== (+v.value || 0);
        const orig = scn.preset && Presets.preset(scn.preset), o = orig && orig.values.find(x => x.key === v.key);
        return d.value(v) !== (o ? +o.value || 0 : 0);
      },
      /** The scenario as it would be with this draft. */
      scenario: () => Engine.applyProfile(Engine.withValues(scn, choices), { values: profile }),
      commit() {
        let edited = false;
        for (const k of touched) { if (k in profile) S.profile.values[k] = profile[k]; else delete S.profile.values[k]; }
        for (const [k, x] of Object.entries(choices)) {
          const v = scn.values.find(y => y.key === k);
          if (v && +v.value !== +x) { v.value = x; edited = true; }
        }
        if (edited) App.markEdited(scn);
      }
    };
    return d;
  }

  /** Handle edits in `root` for a draft: numbers, checkboxes, and regimes that must be confirmed first. */
  function bind(root, d, onChange) {
    root.addEventListener('input', e => {
      const el = e.target; if (!el.dataset || !el.dataset.in || el.type === 'checkbox') return;
      d.set(el.dataset.in, el.dataset.kind, readField(el)); if (onChange) onChange();
    });
    root.addEventListener('change', async e => {
      const el = e.target; if (!el.dataset || !el.dataset.in || el.type !== 'checkbox') return;
      if ('regimeKey' in el.dataset && el.checked) {
        el.checked = false;   // stays off until its requirements are confirmed
        const v = d.scn.values.find(x => x.key === el.dataset.in);
        if (!(await App.regimeDialog(v, true))) return;
        el.checked = true;
      }
      d.set(el.dataset.in, el.dataset.kind, readField(el)); if (onChange) onChange();
    });
  }

  /** Collapsible groups of fields. A group opens when one of its figures is filled in (or `open` says so). */
  function groupsHtml(list, d, prefix, open) {
    return list.map(g => {
      const filled = g.values.filter(v => d.value(v)).length;
      if (!g.name) return fieldsHtml(g.values, d.value, prefix);
      return `<details class="vgroup"${open || filled ? ' open' : ''}><summary><span>${esc(g.name)}</span><span class="vcount">${filled ? filled + ' filled in' : g.values.length + (g.values.length === 1 ? ' figure' : ' figures')}</span></summary>${fieldsHtml(g.values, d.value, prefix)}</details>`;
    }).join('');
  }

  /** The dashboard pop-up. Resolves true when saved. */
  function dialog(scn) {
    return new Promise(resolve => {
      const d = draft(scn), a = App.books(), before = App.result(scn, a);
      const mine = groups(scn, 'input'), theirs = groups(scn, 'choice'), regs = regimes(scn);
      const dlg = document.createElement('dialog');
      dlg.className = 'modal inputs-dialog';
      dlg.setAttribute('aria-labelledby', 'inputs-title');
      dlg.innerHTML = `<form method="dialog" novalidate>
        <header><h2 id="inputs-title">Your inputs</h2><button type="button" class="icon" data-close aria-label="Close">✕</button></header>
        <p class="muted">Facts about you apply to every scenario. The figures under <i>This scenario</i> belong to ${esc(scn.name)} only. Rates and rules are on the Scenarios page.</p>
        ${mine.length ? `<section class="in-section"><h3>About you</h3>${groupsHtml(mine, d, 'in')}</section>` : ''}
        ${theirs.length ? `<section class="in-section"><h3>This scenario: ${esc(scn.name)}</h3>${groupsHtml(theirs, d, 'in')}</section>` : ''}
        ${regs.length ? `<section class="in-section"><h3>Special tax regimes</h3><p class="muted">Off unless you meet every condition. Ticking one shows its requirements first.</p>${fieldsHtml(regs, d.value, 'in')}</section>` : ''}
        ${!mine.length && !theirs.length && !regs.length ? '<p>This scenario has no inputs. On the Scenarios page you can mark a value as one of your inputs.</p>' : ''}
        <footer><div class="form-preview" aria-live="polite"></div><span class="grow"></span><button type="button" data-close>Cancel</button><button type="submit" class="primary">Save</button></footer>
      </form>`;
      document.body.appendChild(dlg);
      const preview = () => {
        const r = Engine.run(d.scenario(), a), diff = r.net - before.net;
        $('.form-preview', dlg).innerHTML = `You keep <b>${money(r.net)}</b> a year` + (Math.abs(diff) >= 1 ? ` <span class="${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '+' : '−'}${money(Math.abs(diff))}</span>` : '');
      };
      bind(dlg, d, preview);
      preview();
      const done = ok => { dlg.close(); dlg.remove(); resolve(ok); };
      dlg.addEventListener('cancel', e => { e.preventDefault(); done(false); });
      $$('[data-close]', dlg).forEach(b => b.addEventListener('click', () => done(false)));
      $('form', dlg).addEventListener('submit', e => { e.preventDefault(); d.commit(); App.save(); App.render(); done(true); });
      dlg.showModal();
      $('header [data-close]', dlg).focus();
    });
  }

  /** A short line per filled-in figure, for the Scenarios page. */
  function summary(scn) {
    const S = App.S, out = [];
    for (const v of scn.values || []) {
      if (v.kind !== 'input' && v.kind !== 'choice') continue;
      const x = current(scn, S.profile, v);
      if (!x) continue;
      out.push(`${esc(v.label)}: <b>${v.unit === 'yesno' ? 'yes' : v.unit === '%' ? UI.number(x) + ' %' : v.unit === '€' || v.unit == null ? money(x) : UI.number(x)}</b>`);
    }
    return out;
  }

  window.Inputs = { groups, regimes, current, fieldHtml, fieldsHtml, groupsHtml, readField, draft, bind, dialog, summary, isRegime };
})();
