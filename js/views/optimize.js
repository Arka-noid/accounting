/* Optimise: the values of a scenario that give the most for what you invoice, the least to invoice for a target,
 * what the next euro is worth, one lever across its range, and every structure of a country at its best. */
(function () {
  'use strict';
  const { esc, money, number, percent } = UI;
  const memo = { key: null, out: null, bestKey: null, best: null, planKey: null, plan: null };

  const fmtVal = (l, v) => (l.yesno ? (v ? 'Yes' : 'No') : l.unit === '€' ? money(v) : l.unit === '%' ? number(v, 2) + ' %' : number(v, 2) + (l.unit && l.unit !== '' ? ' ' + l.unit : ''));
  const delta = (v, cls) => `<span class="delta ${v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : ''}${cls ? ' ' + cls : ''}">${v > 0.5 ? '+' : v < -0.5 ? '−' : ''}${money(Math.abs(v))}</span>`;

  /** The options of a search for one scenario, from the saved settings. */
  function optsFor(scn, o, income) {
    return { income, weights: o.weights, levers: o.levers[scn.id] || {}, items: Optimize.items(scn, o.items), minCash: o.need * 12 };
  }

  /** The sums shown for a result: from evaluate(). */
  function sums(e) {
    return { income: e.r.income, cash: e.w.cash, privateSpend: e.w.privateSpend, pension: e.w.pension, company: e.w.company, perk: e.w.perk, owed: e.r.buckets.tax + e.r.buckets.social, total: e.score };
  }

  function resultTable(res, o) {
    const b = sums(res.base), a = sums(res.best);
    const row = (label, k, sub, neg) => `<tr><td data-label="">${label}${sub ? `<div class="sub">${sub}</div>` : ''}</td><td class="num" data-label="Now">${neg ? '− ' : ''}${money(b[k])}</td><td class="num" data-label="Best mix">${neg ? '− ' : ''}${money(a[k])}</td><td class="num" data-label="Difference">${delta((a[k] - b[k]) * (neg ? -1 : 1))}</td></tr>`;
    const W = o.weights;
    return `<div class="table-wrap"><table class="entries opt-result">
      <thead><tr><th>What you get</th><th class="num">Now</th><th class="num">Best mix</th><th class="num">Difference</th></tr></thead>
      <tbody>
        ${row('Invoiced (excl. VAT)', 'income')}
        ${row('You keep in cash', 'cash', money(a.cash / 12) + ' a month with the best mix')}
        ${b.privateSpend || a.privateSpend ? row('Mixed-use expenses you pay yourself', 'privateSpend', 'The part not paid by your activity or company', true) : ''}
        ${b.pension || a.pension ? row('Pension saving', 'pension', 'Counted at ' + number(W.pension) + ' %') : ''}
        ${b.company || a.company ? row('Kept in the company', 'company', 'Counted at ' + number(W.company) + ' %') : ''}
        ${b.perk || a.perk ? row('Benefits you would buy anyway', 'perk', 'Counted at ' + number(W.perk) + ' %') : ''}
        ${row('Taxes and social contributions', 'owed', '', true)}
      </tbody>
      <tfoot><tr><td data-label="">Total value to you</td><td class="num" data-label="Now">${money(b.total)}</td><td class="num" data-label="Best mix">${money(a.total)}</td><td class="num" data-label="Difference">${delta(a.total - b.total)}</td></tr></tfoot>
    </table></div>`;
  }

  function changesHtml(res) {
    if (!res.changes.length && !res.through.length) return `<p>${res.base.feasible ? 'Your current values are already the best mix the optimiser can find.' : 'No combination of the values you allow meets the scenario\'s conditions.'}</p>`;
    return `<ul class="opt-changes">${res.changes.map(c => `<li><b>${esc(c.label)}</b>: ${esc(fmtVal(c, c.from))} → <b>${esc(fmtVal(c, c.to))}</b></li>`).join('')}
      ${res.through.map(it => `<li><b>${esc(it.label)}</b>: ${money(it.amount * it.share / 100)} through your activity (${number(it.share)} % of ${money(it.amount)})${it.mode === 'company' && res.ctx.hasPriv && it.share < 100 ? `, the private ${money(it.amount * (100 - it.share) / 100)} paid by the company as a benefit in kind` : ''}</li>`).join('')}</ul>`;
  }

  function marginalHtml(res) {
    const m = Optimize.marginal(res), step = money(1000);
    const li = [];
    li.push(`Of the next ${step} you invoice, you keep <b>${money(m.invoice.cash)}</b> in cash${Math.abs(m.invoice.value - m.invoice.cash) > 1 ? ` (${money(m.invoice.value)} counting what is set aside)` : ''}: a marginal rate of <b>${percent(1 - m.invoice.value / 1000)}</b>.`);
    li.push(`${step} more of deductible expenses costs you <b>${money(m.expense.value)}</b>: the rest, ${money(1000 - m.expense.value)}, is tax and contributions you no longer pay.${m.expense.value > 995 ? ' Here an expense saves nothing: it is not deducted in this scenario.' : ''}`);
    if (m.pension) li.push(`${step} more pension saving costs you <b>${money(m.pension.cash)}</b> in cash today${m.pension.value < 0 ? ', and adds value to you at the weight you gave it' : ', more than it adds at the weight you gave it'}.`);
    return `<ul class="notes">${li.map(x => `<li>${x}</li>`).join('')}</ul><p class="muted">With the values of the best mix held where they are.</p>`;
  }

  function curveHtml(res, key) {
    const pts = Optimize.curve(res, key, 48), l = res.ctx.levers.find(x => x.key === key);
    if (!pts.length) return '';
    const W = 720, H = 260, L = 64, R = 12, T = 12, B = 30, pw = W - L - R, ph = H - T - B;
    const ys = pts.filter(p => p.feasible).flatMap(p => [p.score, p.cash]);
    if (!ys.length) return '<p class="muted">No value in this range meets the scenario\'s conditions.</p>';
    const nice = span => { const p = Math.pow(10, Math.floor(Math.log10(span / 4 || 1))), f = span / 4 / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (hi - lo < 100) { lo -= 50; hi += 50; }
    const step = nice(hi - lo), top = Math.ceil(hi / step) * step, bot = Math.floor(lo / step) * step;
    const X = v => L + (v - l.min) / (l.max - l.min) * pw, Y = v => T + ph - (v - bot) / (top - bot) * ph;
    const gridY = Array.from({ length: Math.round((top - bot) / step) + 1 }, (_, i) => bot + i * step);
    const xStep = nice(l.max - l.min), gridX = Array.from({ length: Math.floor((l.max - l.min) / xStep) + 1 }, (_, i) => Math.ceil(l.min / xStep) * xStep + i * xStep).filter(v => v <= l.max);
    const path = k => pts.map((p, i) => (!p.feasible ? '' : (i && pts[i - 1].feasible ? 'L' : 'M') + X(p.x).toFixed(1) + ',' + Y(p[k]).toFixed(1))).join('');
    const xl = v => (l.unit === '€' ? money(v) : number(v, 0) + (l.unit === '%' ? ' %' : ''));
    const now = res.best.point.vals[key];
    return `<div class="chart-wrap"><svg class="chart cmp-chart opt-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Value to you against ${esc(l.label)}">
        ${gridY.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${esc(money(v))}</text>`).join('')}
        ${gridX.map(v => `<text class="axis" x="${X(v)}" y="${H - 8}" text-anchor="${X(v) > W - R - 30 ? 'end' : X(v) < L + 30 ? 'start' : 'middle'}">${esc(xl(v))}</text>`).join('')}
        <line class="mark" x1="${X(now)}" x2="${X(now)}" y1="${T}" y2="${T + ph}"/><text class="axis mark-label" x="${Math.min(X(now) + 6, W - R - 70)}" y="${T + 12}">Best mix</text>
        <path class="series c1" d="${path('score')}"/><path class="series c2" d="${path('cash')}"/>
        <line class="cross" x1="0" x2="0" y1="${T}" y2="${T + ph}" style="display:none"/>
        <rect class="hit-area" x="${L}" y="${T}" width="${pw}" height="${ph}"/>
      </svg><div class="cmp-tip" hidden></div></div>
      <ul class="legend"><li><i class="c1"></i>Total value to you</li><li><i class="c2"></i>Cash you keep</li></ul>
      <details class="as-table"><summary>Show as a table</summary><div class="table-wrap"><table>
        <thead><tr><th class="num">${esc(l.label)}</th><th class="num">Total value</th><th class="num">Cash</th></tr></thead>
        <tbody>${pts.filter((_, i) => i % 4 === 0).map(p => `<tr><td class="num">${esc(xl(p.x))}</td><td class="num">${p.feasible ? money(p.score) : '<span class="muted">Not allowed</span>'}</td><td class="num">${p.feasible ? money(p.cash) : ''}</td></tr>`).join('')}</tbody>
      </table></div></details>`;
    // the pointer handlers are bound in bindCurve, with the same points
  }
  function bindCurve(root, res, key) {
    const svg = root.querySelector('.opt-chart'); if (!svg) return;
    const pts = Optimize.curve(res, key, 48), l = res.ctx.levers.find(x => x.key === key);
    const W = 720, L = 64, R = 12, pw = W - L - R, tip = root.querySelector('.opt-curve .cmp-tip'), cross = svg.querySelector('.cross');
    const xl = v => (l.unit === '€' ? money(v) : number(v, 0) + (l.unit === '%' ? ' %' : ''));
    const move = e => {
      const box = svg.getBoundingClientRect(), vx = (e.clientX - box.left) / box.width * W;
      const i = Math.max(0, Math.min(pts.length - 1, Math.round((vx - L) / pw * (pts.length - 1)))), p = pts[i], x = L + i / (pts.length - 1) * pw;
      cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.style.display = '';
      tip.innerHTML = `<b>${esc(l.label)}: ${esc(xl(p.x))}</b>` + (p.feasible ? `<div><i class="c1"></i>Total value <b>${esc(money(p.score))}</b></div><div><i class="c2"></i>Cash <b>${esc(money(p.cash))}</b></div>` : '<div>Not allowed by the scenario\'s conditions</div>');
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(x / W * box.width - tip.offsetWidth / 2, 0), box.width - tip.offsetWidth) + 'px';
    };
    const hide = () => { cross.style.display = 'none'; tip.hidden = true; };
    const hit = svg.querySelector('.hit-area');
    hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move); hit.addEventListener('pointerleave', hide);
  }

  function leversHtml(scn, list, o, a) {
    const over = o.levers[scn.id] || {};
    const numeric = (scn.values || []).filter(v => v.key && !list.some(l => l.key === v.key) && !v.requires);
    const rows = list.map(l => `<tr>
      <td data-label="Vary" class="pick"><input type="checkbox" data-lever-on="${esc(l.key)}" aria-label="Let the optimiser change ${esc(l.label)}"${l.on ? ' checked' : ''}></td>
      <td data-label="Value" class="opt-label">${esc(l.label)}${l.added ? ` <button type="button" class="small" data-lever-del="${esc(l.key)}">Remove</button>` : ''}</td>
      <td class="num" data-label="Now">${esc(fmtVal(l, l.from))}</td>
      ${l.yesno ? '<td data-label="From" class="num muted">No</td><td data-label="To" class="num muted">Yes</td>' : `
      <td data-label="From"><input inputmode="decimal" data-lever-min="${esc(l.key)}" aria-label="${esc(l.label)}: lowest" value="${esc(over[l.key] && over[l.key].min != null && over[l.key].min !== '' ? number(over[l.key].min) : '')}" placeholder="${esc(number(l.min))}"></td>
      <td data-label="To"><input inputmode="decimal" data-lever-max="${esc(l.key)}" aria-label="${esc(l.label)}: highest" value="${esc(over[l.key] && over[l.key].max != null && over[l.key].max !== '' ? number(over[l.key].max) : '')}" placeholder="${esc(number(l.max))}"></td>`}
    </tr>`).join('');
    return `<div class="card"><h3>What the optimiser may change</h3>
      <p class="muted">Ranges come from the scenario's rules (caps, tax-free ceilings, what the company earns); type your own to narrow them. Special tax regimes stay as you ticked them.</p>
      ${list.length ? `<div class="table-wrap"><table class="entries opt-levers"><thead><tr><th>Vary</th><th>Value</th><th class="num">Now</th><th>From</th><th>To</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p>This scenario has no values to vary yet: add one below, or use the mixed-use expenses.</p>'}
      ${numeric.length ? `<div class="field opt-add"><label>Add a value to vary<select id="optAdd"><option value="">Choose a value…</option>${numeric.map(v => `<option value="${esc(v.key)}">${esc(v.label)}</option>`).join('')}</select></label></div>` : ''}
    </div>`;
  }

  function itemsHtml(scn, o) {
    const list = Optimize.items(scn, o.items), priv = (scn.values || []).some(v => v.key === 'private_paid');
    return `<div class="card"><h3>Mixed-use expenses</h3>
      <p class="muted">Things you pay for anyway that are partly for your work. Only enter what is <b>not</b> in your expenses yet. The optimiser runs the business share through your activity${priv ? ' or company' : ''} when that pays. The share must be one you can justify and document (a logbook for the car, a plan of the home office, invoices in the activity's name): a private expense is not deductible.${priv ? ' The company can also pay the private part: it is then taxed in your hands as a benefit in kind.' : ''}</p>
      <div class="table-wrap"><table class="entries opt-items">
        <thead><tr><th>Expense</th><th>Per year</th><th>Business share</th><th>Deductible</th>${priv ? '<th>Private part</th>' : ''}</tr></thead>
        <tbody>${list.map(it => `<tr>
          <td data-label="Expense" class="opt-label">${esc(it.label)}<div class="sub">${esc(it.note)}</div></td>
          <td data-label="Per year"><input inputmode="decimal" data-item="${it.id}" data-field="amount" aria-label="${esc(it.label)}: amount per year" value="${it.amount ? esc(number(it.amount)) : ''}" placeholder="0"></td>
          <td data-label="Business share (%)"><input inputmode="decimal" data-item="${it.id}" data-field="share" aria-label="${esc(it.label)}: business share in %" value="${esc(number(it.share))}"></td>
          <td data-label="Deductible (%)"><input inputmode="decimal" data-item="${it.id}" data-field="ded" aria-label="${esc(it.label)}: deductible share in %" value="${esc(number(it.ded))}"></td>
          ${priv ? `<td data-label="Private part"><select data-item="${it.id}" data-field="mode" aria-label="${esc(it.label)}: who pays the private part"><option value="you"${it.mode === 'you' ? ' selected' : ''}>You pay it</option><option value="company"${it.mode === 'company' ? ' selected' : ''}>Company (benefit)</option></select></td>` : ''}
        </tr>`).join('')}</tbody></table></div>
      ${priv ? '<p class="muted">A benefit in kind is taxed at what it costs unless you set a lower flat value in the scenario (Belgium uses yearly flat amounts for a PC, phone, internet, heating and electricity).</p>' : ''}
    </div>`;
  }

  function render(root) {
    const S = App.S, o = S.settings.optimize, cmp = S.settings.compare, scn = App.scenario(), eff = App.effective(scn), a = App.books();
    const income = o.invoice > 0 ? o.invoice : a.income, hours = cmp.hours || Math.round(a.hours || 0) || 1600;
    const opts = optsFor(scn, o, income);
    const list = Optimize.levers(Engine.withValues(eff, {}), Engine.withIncome(a, income), opts.levers);
    const key = JSON.stringify([S.year, S.basis, scn.id, eff.values, scn.lines.length, Object.assign({}, o, { curve: null }), income, hours, a.income, a.expenses]);
    const out = memo.key === key ? memo.out : null;
    const group = scn.preset ? scn.group : null;
    const peers = S.scenarios.filter(s => group ? s.preset && s.group === group : s.id === scn.id);
    const bestKey = JSON.stringify([key, peers.map(s => s.id)]);

    root.innerHTML = `<div class="page-head"><h1>Optimise ${S.year}</h1></div>
      <p class="muted">Finds the values of a scenario (director pay and dividends, pension saving, benefits, mixed-use expenses) that leave you the most. It only moves the values you allow, within the rules the scenario models: estimates for planning, to check with an accountant before you act.</p>
      <div class="scenario-pick"><h2 class="section"><label for="optScenario">Scenario</label></h2><select id="optScenario">${App.scenarioOptions(scn.id)}</select></div>

      <div class="card"><h3>Goal</h3>
        <div class="opt-goal" role="radiogroup" aria-label="Goal">
          <label class="opt-radio"><input type="radio" name="optMode" value="max"${o.mode === 'max' ? ' checked' : ''}><span><b>The most from what you invoice</b><small>The best mix for a given invoice total.</small></span></label>
          <label class="opt-radio"><input type="radio" name="optMode" value="min"${o.mode === 'min' ? ' checked' : ''}><span><b>The least to invoice for what you want</b><small>The smallest invoice total, and hourly rate, that reaches your target.</small></span></label>
        </div>
        <div class="form-grid">
          ${o.mode === 'max' ? `<div class="field"><label for="optInvoice">Invoiced in the year (excl. VAT)</label><input id="optInvoice" inputmode="decimal" value="${o.invoice ? esc(number(o.invoice)) : ''}" placeholder="${esc(number(Math.round(a.income)))}">
            <small>Empty: your books${S.basis === 'projection' ? ', projected' : S.basis === 'estimate' ? ' (your estimate)' : ''} (${money(a.income)}). For an employer of record, what the company spends on you.</small></div>`
          : `<div class="field"><label for="optTarget">You want, per month</label><input id="optTarget" inputmode="decimal" value="${esc(number(o.target))}"><small>Total value to you, as counted below: ${money(o.target * 12)} a year.</small></div>
            <div class="field"><label for="optHours">Hours you work in a year</label><input id="optHours" inputmode="decimal" value="${esc(number(hours))}"><small>Shared with Compare. About 1 600 h is 46 weeks of 35 h.</small></div>`}
          <div class="field"><label for="optNeed">Cash you need, per month</label><input id="optNeed" inputmode="decimal" value="${o.need ? esc(number(o.need)) : ''}" placeholder="0"><small>The result must leave at least this in your account. Empty: no minimum.</small></div>
        </div>
      </div>

      <div class="card"><h3>What money set aside is worth to you</h3>
        <p class="muted">Cash counts in full. Money you cannot spend today counts for the share you give it: pension saving is locked until retirement and taxed when paid out; profit kept in the company is taxed again when you take it out.</p>
        <div class="form-grid">
          <div class="field"><label for="optWp">Pension saving (%)</label><input id="optWp" inputmode="decimal" data-weight="pension" value="${esc(number(o.weights.pension))}"></div>
          <div class="field"><label for="optWc">Kept in the company (%)</label><input id="optWc" inputmode="decimal" data-weight="company" value="${esc(number(o.weights.company))}"></div>
          <div class="field"><label for="optWk">Benefits you would buy anyway (%)</label><input id="optWk" inputmode="decimal" data-weight="perk" value="${esc(number(o.weights.perk))}"><small>Meal vouchers, home-office allowance, health insurance…</small></div>
        </div>
      </div>

      ${leversHtml(eff, list, o, a)}
      ${itemsHtml(scn, o)}

      <div class="actions opt-run"><button type="button" class="primary" id="optRun">${o.mode === 'max' ? 'Find the best mix' : 'Find the least to invoice'}</button><span class="muted" id="optStatus" role="status" aria-live="polite"></span></div>
      <div id="optOut">${out ? outHtml(out, o, hours, scn) : ''}</div>

      ${(eff.optimize || {}).plan ? `<h2 class="section">Plan over several years</h2>
      <div class="card"><p class="muted">Profit you leave in the company can come out later at a lower dividend rate. This works out each year at its best and compares the ways of paying yourself, at the same invoice total (${money(income)}).</p>
        <div class="form-grid">
          <div class="field"><label for="optFrom">Start from company year</label><input id="optFrom" inputmode="numeric" value="${o.from}"><small>1 for a company you are about to open.</small></div>
          <div class="field"><label for="optYears">Number of years</label><input id="optYears" inputmode="numeric" value="${o.years}"><small>From 2 to 10.</small></div>
        </div>
        <div class="actions"><button type="button" id="optPlan">Work out the plan</button><span class="muted" id="optPlanStatus" role="status" aria-live="polite"></span></div>
        <div id="optPlanOut">${memo.planKey === key ? planHtml(memo.plan, o) : ''}</div></div>` : ''}

      <h2 class="section">Best structure</h2>
      <p class="muted">${group ? `Every ${esc(group)} scenario at its own best mix, at the same invoice total (${money(income)}), with the same weights and mixed-use expenses.` : 'Pick a ready-made scenario to rank the structures of its country.'}</p>
      ${group ? `<div class="actions"><button type="button" id="optBest">Rank every ${esc(group)} scenario</button><span class="muted" id="optBestStatus" role="status" aria-live="polite"></span></div>
      <div id="optBestOut">${memo.bestKey === bestKey && memo.best ? bestHtml(memo.best, scn) : ''}</div>` : ''}`;

    if (out && out.res) bindCurve(root, out.res, curveKey(out.res, o));

    // ---------- events ----------
    const save = () => { App.save(); App.render(); };
    const run = (status, fn) => {
      const st = root.querySelector(status); st.textContent = 'Working…';
      root.querySelectorAll('button').forEach(b => { b.disabled = true; });
      setTimeout(() => { fn(); App.render(); }, 30);   // let "Working…" paint first
    };
    root.querySelector('#optRun').addEventListener('click', () => run('#optStatus', () => {
      memo.key = key;
      if (o.mode === 'max') memo.out = { mode: 'max', res: Optimize.maximize(eff, a, opts) };
      else {
        const m = Optimize.minIncome(eff, a, o.target * 12, Object.assign({}, opts, { income: 0 }));
        memo.out = { mode: 'min', min: m, res: m.res };
      }
    }));
    const planBtn = root.querySelector('#optPlan');
    if (planBtn) planBtn.addEventListener('click', () => run('#optPlanStatus', () => {
      memo.planKey = key;
      memo.plan = Optimize.plan(eff, a, Object.assign({}, opts, { years: o.years, from: o.from }));
    }));
    const bestBtn = root.querySelector('#optBest');
    if (bestBtn) bestBtn.addEventListener('click', () => run('#optBestStatus', () => {
      memo.bestKey = bestKey;
      memo.best = Optimize.best(peers.map(App.effective), a, s => optsFor(s, o, income));
    }));
    root.addEventListener('change', e => {
      const el = e.target, d = el.dataset || {};
      if (el.id === 'optScenario') { S.active = el.value; return save(); }
      if (el.name === 'optMode') { o.mode = el.value; return save(); }
      if (el.id === 'optInvoice') { o.invoice = Math.max(UI.parseNum(el.value), 0); return save(); }
      if (el.id === 'optTarget') { const v = UI.parseNum(el.value); if (v > 0) o.target = v; return save(); }
      if (el.id === 'optHours') { const v = UI.parseNum(el.value); cmp.hours = v > 0 ? v : 0; return save(); }
      if (el.id === 'optNeed') { o.need = Math.max(UI.parseNum(el.value) || 0, 0); return save(); }
      if (el.id === 'optYears') { o.years = Math.min(Math.max(Math.round(UI.parseNum(el.value)) || 5, 2), 10); return save(); }
      if (el.id === 'optFrom') { o.from = Math.min(Math.max(Math.round(UI.parseNum(el.value)) || 1, 1), 10); return save(); }
      if (d.weight) { o.weights[d.weight] = Math.min(Math.max(UI.parseNum(el.value), 0), 100); return save(); }
      if (el.id === 'optCurve') { o.curve = el.value; return save(); }
      if (el.id === 'optAdd' && el.value) { const m = (o.levers[scn.id] = o.levers[scn.id] || {}); m[el.value] = { on: true, added: true }; return save(); }
      const lever = k => { const m = (o.levers[scn.id] = o.levers[scn.id] || {}); return (m[k] = m[k] || {}); };
      if (d.leverOn) { lever(d.leverOn).on = el.checked; return save(); }
      if (d.leverMin || d.leverMax) { const v = el.value.trim(); lever(d.leverMin || d.leverMax)[d.leverMin ? 'min' : 'max'] = v === '' ? '' : UI.parseNum(v); return save(); }
      if (d.item) {
        const it = (o.items[d.item] = o.items[d.item] || {});
        if (d.field === 'mode') it.mode = el.value;
        else { const v = el.value.trim(); it[d.field] = v === '' ? '' : Math.max(UI.parseNum(v), 0); }
        return save();
      }
    });
    root.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.dataset.leverDel) { delete (o.levers[scn.id] || {})[b.dataset.leverDel]; save(); }
      else if (b.dataset.apply != null && out && out.res) apply(scn, out.res, false);
      else if (b.dataset.saveNew != null && out && out.res) apply(scn, out.res, true);
      else if (b.dataset.open) { S.active = b.dataset.open; memo.key = null; window.scrollTo(0, 0); save(); }
    });
  }

  const curveKey = (res, o) => {
    const cont = res.ctx.levers.filter(l => !l.yesno && l.max > l.min);
    return (cont.find(l => l.key === o.curve) || cont[0] || {}).key;
  };

  function outHtml(out, o, hours, scn) {
    const res = out.res;
    let head = '';
    if (out.mode === 'min') {
      const m = out.min;
      if (!m.income) return `<div class="card"><h3>Out of reach</h3><p>No invoice total up to 20 million € leaves ${money(o.target)} a month in this scenario${scn.optimize && (scn.optimize.constraints || []).length ? ', within its limits (' + esc(scn.optimize.constraints.map(c => c.label.toLowerCase()).join('; ')) + ')' : ''}. Lower the target or try another scenario.</p></div>`;
      head = `<div class="tiles">
        <div class="tile hero"><div class="label">Invoice at least</div><div class="value">${money(m.income)}</div><div class="sub">a year, excl. VAT: ${money(m.income / 12)} a month</div></div>
        <div class="tile"><div class="label">Per hour worked</div><div class="value">${money(m.income / hours)}</div><div class="sub">for ${number(hours)} h a year</div></div>
        <div class="tile"><div class="label">Per 8-hour day</div><div class="value">${money(m.income / hours * 8)}</div><div class="sub">${number(hours / 8, 0)} days a year</div></div>
        <div class="tile"><div class="label">Without optimising</div><div class="value">${m.plain ? money(m.plain) : '–'}</div><div class="sub">${m.plain ? 'With the scenario as it is: ' + money(m.plain - m.income) + ' more to invoice' : 'Out of reach as it is'}</div></div>
      </div>`;
    }
    const failed = res.best.failed;
    const cont = res.ctx.levers.filter(l => !l.yesno && l.max > l.min), ck = curveKey(res, o);
    return `${head}
      <div class="card"><h3>${out.mode === 'min' ? 'The mix at that invoice total' : 'The best mix'}</h3>
        ${changesHtml(res)}
        ${failed.length ? `<p class="regime-warn" role="status">Not met: ${esc(failed.join('; '))}.</p>` : ''}
        ${resultTable(res, o)}
        ${res.changes.length ? `<div class="actions"><button type="button" class="primary" data-apply>Apply to this scenario</button><button type="button" data-save-new>Save as a new scenario</button></div>
          <p class="muted">Applying changes the values only${res.through.length ? '. The mixed-use expenses are not added to your books: enter them as expenses when you pay them' : ''}.</p>` : ''}
        <details><summary>Show the breakdown of the best mix</summary>${App.breakdownTable(res.best.r)}</details>
      </div>
      <div class="card"><h3>Your next euro</h3>${marginalHtml(res)}</div>
      ${cont.length ? `<div class="card opt-curve"><h3>One value across its range</h3>
        <div class="field"><label>Value<select id="optCurve">${cont.map(l => `<option value="${esc(l.key)}"${l.key === ck ? ' selected' : ''}>${esc(l.label)}</option>`).join('')}</select></label></div>
        <p class="muted">The other values stay at the best mix. A gap is where the scenario's conditions are not met; a jump is a threshold in the rules.</p>
        ${curveHtml(res, ck)}</div>` : ''}`;
  }

  function bestHtml(list, active) {
    return `<div class="table-wrap"><table class="entries cmp">
      <thead><tr><th>Scenario</th><th class="num">Total value</th><th class="num">Cash a month</th><th class="num">Set aside</th><th>Main changes</th><th><span class="sr">Open</span></th></tr></thead>
      <tbody>${list.map(({ scn, res }) => {
        const b = res.best, aside = b.w.pension + b.w.company;
        return `<tr${scn.id === active.id ? ' class="current"' : ''}>
          <td data-label="Scenario" class="row-end"><b>${esc(scn.name)}</b></td>
          <td class="num" data-label="Total value">${b.feasible ? money(b.score) : '<span class="muted">Not allowed</span>'}<div class="sub">${b.feasible ? delta(b.score - res.base.score) + ' vs as it is' : esc(b.failed.join('; '))}</div></td>
          <td class="num" data-label="Cash a month">${b.feasible ? money(b.w.cash / 12) : ''}</td>
          <td class="num" data-label="Set aside">${b.feasible && aside ? money(aside) : ''}</td>
          <td data-label="Main changes" class="prot">${res.changes.length ? esc(res.changes.slice(0, 3).map(c => c.label.split(':')[0] + ' ' + fmtVal(c, c.to)).join(' · ')) : '<span class="muted">As it is</span>'}</td>
          <td data-label="" class="row-end"><button type="button" class="small" data-open="${esc(scn.id)}">Optimise this one</button></td>
        </tr>`; }).join('')}</tbody></table></div>`;
  }

  /** The plan over several years: the ways of paying yourself, and the best one year by year. */
  function planHtml(ways, o) {
    if (!ways) return '<p>This edited scenario no longer has the values the plan needs. Restore the ready-made one to use it.</p>';
    const top = ways[0], out = ways.find(w => w.id === 'out'), pay = y => y.vals.director_pay || 0;
    const some = k => top.years.some(y => (y.vals[k] || 0) > 0);
    const extra = [['copyright_pct', 'Copyright share', v => number(v, 0) + ' %'], ['plci_premium', 'PLCI', money], ['ipt_premium', 'IPT', money]].filter(([k]) => some(k));
    return `<div class="tiles">
        <div class="tile hero"><div class="label">Best way</div><div class="value">${money(top.value)}</div><div class="sub">${esc(top.label)}</div></div>
        <div class="tile"><div class="label">Cash over ${top.years.length} years</div><div class="value">${money(top.cash)}</div><div class="sub">${money(top.cash / top.years.length / 12)} a month on average</div></div>
        ${top.id !== 'out' && out ? `<div class="tile"><div class="label">Gain over paying all out each year</div><div class="value">${money(top.value - out.value)}</div><div class="sub">${money((top.value - out.value) / top.years.length)} a year</div></div>` : ''}
      </div>
      ${top.feasible ? '' : `<p class="regime-warn" role="status">Not met: ${esc([...new Set(top.years.flatMap(y => y.failed))].join('; '))}.</p>`}
      <div class="table-wrap"><table class="entries opt-result">
        <thead><tr><th>Way of paying yourself</th><th class="num">Total value</th><th class="num">Cash</th><th class="num">Pension saving</th><th class="num">Still in the company</th></tr></thead>
        <tbody>${ways.map(w => `<tr${w === top ? ' class="current"' : ''}><td data-label="" class="opt-label"><b>${esc(w.label)}</b>${w.feasible ? '' : '<div class="sub">Leaves less cash than you need, or breaks another condition</div>'}</td>
          <td class="num" data-label="Total value">${money(w.value)}</td><td class="num" data-label="Cash">${money(w.cash)}</td><td class="num" data-label="Pension saving">${money(w.pension)}</td><td class="num" data-label="Still in the company">${money(w.reserve)}</td></tr>`).join('')}</tbody></table></div>
      <h4>${esc(top.label)}, year by year</h4>
      <div class="table-wrap"><table class="entries">
        <thead><tr><th>Company year</th><th class="num">Director pay</th>${extra.map(([, l]) => `<th class="num">${l}</th>`).join('')}<th class="num">Profit paid out</th><th class="num">Dividend tax</th><th class="num">Cash to you</th><th class="num">Kept so far</th></tr></thead>
        <tbody>${top.years.map(y => `<tr><td data-label="Company year"><b>Year ${y.year}</b></td><td class="num" data-label="Director pay">${money(pay(y))}</td>
          ${extra.map(([k, l, f]) => `<td class="num" data-label="${l}">${f(y.vals[k] || 0)}</td>`).join('')}
          <td class="num" data-label="Profit paid out">${number(y.vals.payout_pct, 0)} %${y.fromReserve ? `<div class="sub">+ ${money(y.fromReserve)} from earlier years</div>` : ''}</td>
          <td class="num" data-label="Dividend tax">${number(y.rate, 1)} %</td><td class="num" data-label="Cash to you">${money(y.cash)}</td><td class="num" data-label="Kept so far">${money(y.reserve)}</td></tr>`).join('')}</tbody></table></div>
      <ul class="notes">
        <li>Same income and expenses every year, today's rates, no interest. A dividend is normally decided at the general meeting after the year ends, so the cash arrives a few months later, unless the articles allow an interim dividend.</li>
        <li>A liquidation reserve left for three years ends up at about the same tax as the reduced dividend rate. It wins only if you close the company, and the tax office can tax it again if you restart the same activity within three years.</li>
      </ul>`;
  }

  function apply(scn, res, asNew) {
    const S = App.S, vals = res.values;
    let target = scn;
    if (asNew) {
      target = JSON.parse(JSON.stringify(scn));
      Object.assign(target, { id: Store.uid(), name: scn.name + ' (optimised)', group: 'My scenarios' });
      delete target.preset; delete target.edited;
      S.scenarios.push(target); S.active = target.id;
      const lv = S.settings.optimize.levers;
      if (lv[scn.id]) lv[target.id] = JSON.parse(JSON.stringify(lv[scn.id]));
    }
    for (const c of res.changes) {
      const v = target.values.find(x => x.key === c.key), x = Math.round(vals[c.key] * 100) / 100;
      if (v && v.kind === 'input') S.profile.values[c.key] = x;   // a fact about you (e.g. your pension saving) holds in every scenario
      else if (v) v.value = x;
    }
    if (!asNew) App.markEdited(target);
    memo.key = null;
    App.save(); App.render();
    App.flash(asNew ? 'Saved as a new scenario' : 'Applied');
  }

  (window.Views = window.Views || {}).optimize = { render };
})();
