/* Compare: every scenario on the same books, per hour worked, the income needed for a target,
 * net against income (break-even), and the first five years. */
(function () {
  'use strict';
  const { esc, money, percent, number } = UI;
  const MAX = 6;
  const PROTECTION = {
    employee: 'Employee: paid leave and public holidays, sick pay, unemployment benefits and an employee pension.',
    smart: 'Employee status on the days you invoice: sick pay and unemployment rights. Time off is unpaid unless you invoice it.',
    self: 'Self-employed: weeks off are unpaid, sick pay starts after a waiting period, usually no unemployment benefit, smaller pension.',
    company: 'Company director: like the self-employed for leave, sickness and pension; the company can pay into a supplementary pension.'
  };
  function statusOf(scn) {
    if (scn.preset === 'be-smart') return 'smart';
    const k = Calendar.kindOf(scn) || '';
    return /employee$/.test(k) ? 'employee' : /-(srl|sl)$/.test(k) ? 'company' : 'self';
  }
  const salaryOf = scn => +((scn.values || []).find(v => v.key === 'contract_gross') || {}).value || 0;

  /** A colour slot per scenario that stays while it is picked, so removing one never repaints the others. */
  function slots(c) {
    for (const id of Object.keys(c.colors)) if (!c.picked.includes(id)) delete c.colors[id];
    for (const id of c.picked) if (!(id in c.colors)) {
      const used = new Set(Object.values(c.colors));
      c.colors[id] = [1, 2, 3, 4, 5, 6, 7, 8].find(n => !used.has(n)) || 1;
    }
    return c.colors;
  }

  function chart(list, a, colors) {
    const W = 720, H = 280, L = 64, R = 12, T = 12, B = 30, pw = W - L - R, ph = H - T - B;
    const maxX = Math.max(200000, Math.ceil(a.income * 1.5 / 50000) * 50000), N = 40;
    const minX = 20000, xs = Array.from({ length: N + 1 }, (_, i) => Math.round(minX + (maxX - minX) * i / N));
    // the axis is what the client pays: a contract salary is set to follow it
    // a point outside the scenario's own limit (e.g. Italy's flat-rate regime) is left out
    const allowed = r => { const l = r.lines.find(l => l.key === 'within_limit'); return !l || l.value !== 0; };
    const series = list.map(s => ({ s, ys: xs.map(x => { const r = Engine.run(Engine.withValues(s, { contract_gross: 0 }), Engine.withIncome(a, x)); return allowed(r) ? r.net : null; }) }));
    const all = series.flatMap(x => x.ys).filter(v => v != null), lo = Math.min(0, ...all), hi = Math.max(1, ...all);
    const nice = span => { const p = Math.pow(10, Math.floor(Math.log10(span / 4 || 1))), f = span / 4 / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
    const step = nice(hi - lo), top = Math.ceil(hi / step) * step, bot = Math.floor(lo / step) * step;
    const X = v => L + (v - minX) / (maxX - minX) * pw, Y = v => T + ph - (v - bot) / (top - bot) * ph;
    const gridY = Array.from({ length: Math.round((top - bot) / step) + 1 }, (_, i) => bot + i * step);
    const xStep = nice(maxX - minX), gridX = Array.from({ length: Math.floor(maxX / xStep) + 1 }, (_, i) => i * xStep).filter(v => v >= minX);
    const path = ys => ys.map((y, i) => y == null ? '' : (i && ys[i - 1] != null ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(y).toFixed(1)).join('');
    const cell = v => v == null ? '<span class="muted">Over its limit</span>' : money(v);
    const svg = `<svg class="chart cmp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="You keep per year against income, for ${esc(list.map(s => s.name).join(', '))}">
      ${gridY.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${esc(money(v))}</text>`).join('')}
      ${gridX.map(v => `<text class="axis" x="${X(v)}" y="${H - 8}" text-anchor="${X(v) > W - R - 30 ? 'end' : 'middle'}">${esc(money(v))}</text>`).join('')}
      ${a.income > 0 ? `<line class="mark" x1="${X(a.income)}" x2="${X(a.income)}" y1="${T}" y2="${T + ph}"/><text class="axis mark-label" x="${X(a.income) + 6}" y="${T + 12}">Your income</text>` : ''}
      ${series.map(x => `<path class="series c${colors[x.s.id]}" d="${path(x.ys)}"/>`).join('')}
      <line class="cross" x1="0" x2="0" y1="${T}" y2="${T + ph}" style="display:none"/>
      ${series.map(x => `<circle class="dot c${colors[x.s.id]}" r="5" style="display:none"/>`).join('')}
      <rect class="hit-area" x="${L}" y="${T}" width="${pw}" height="${ph}"/>
    </svg>`;
    return {
      html: `<div class="chart-wrap">${svg}<div class="cmp-tip" hidden></div></div>
        <ul class="legend">${list.map(s => `<li><i class="c${colors[s.id]}"></i>${esc(s.name)}</li>`).join('')}</ul>
        <details class="as-table"><summary>Show as a table</summary><div class="table-wrap"><table>
          <thead><tr><th class="num">Income</th>${list.map(s => `<th class="num">${esc(s.name)}</th>`).join('')}</tr></thead>
          <tbody>${xs.filter((_, i) => i % 4 === 0).map((x, j) => `<tr><td class="num">${money(x)}</td>${series.map(s => `<td class="num">${cell(s.ys[j * 4])}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div></details>`,
      bind(root) {
        const svgEl = root.querySelector('.cmp-chart'), tip = root.querySelector('.cmp-tip'), cross = svgEl.querySelector('.cross'), dots = [...svgEl.querySelectorAll('.dot')];
        const move = e => {
          const box = svgEl.getBoundingClientRect(), vx = (e.clientX - box.left) / box.width * W;
          const i = Math.max(0, Math.min(N, Math.round((vx - L) / pw * N)));
          cross.setAttribute('x1', X(xs[i])); cross.setAttribute('x2', X(xs[i])); cross.style.display = '';
          dots.forEach((d, k) => { const v = series[k].ys[i]; d.style.display = v == null ? 'none' : ''; if (v != null) { d.setAttribute('cx', X(xs[i])); d.setAttribute('cy', Y(v)); } });
          tip.innerHTML = `<b>Income ${esc(money(xs[i]))}</b>` + series.map(x => `<div><i class="c${colors[x.s.id]}"></i>${esc(x.s.name)} <b>${x.ys[i] == null ? 'over its limit' : esc(money(x.ys[i]))}</b></div>`).join('');
          tip.hidden = false;
          const left = X(xs[i]) / W * box.width;
          tip.style.left = Math.min(Math.max(left - tip.offsetWidth / 2, 0), box.width - tip.offsetWidth) + 'px';
        };
        const hide = () => { cross.style.display = 'none'; tip.hidden = true; dots.forEach(d => { d.style.display = 'none'; }); };
        const hit = svgEl.querySelector('.hit-area');
        hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move); hit.addEventListener('pointerleave', hide);
      }
    };
  }

  function render(root) {
    const S = App.S, c = S.settings.compare, a = App.books(), active = App.scenario();
    const booked = Math.round(a.hours || 0), hours = c.hours || booked || 1600;
    if (!c.picked.length || !c.picked.some(id => S.scenarios.some(s => s.id === id))) {
      const group = active.preset ? active.group : null;
      c.picked = [active.id, ...S.scenarios.filter(s => s.id !== active.id && group && s.group === group).map(s => s.id)].slice(0, 4);
    }
    c.picked = c.picked.filter(id => S.scenarios.some(s => s.id === id));
    const colors = slots(c);
    const rows = S.scenarios.map(s => {
      const r = App.result(s, a), need = Engine.solveIncome(App.effective(s), a, c.target * 12);
      return { s, r, need, salary: salaryOf(s) > 0, status: statusOf(s) };
    }).sort((x, y) => y.r.net - x.r.net);
    const picked = c.picked.map(id => S.scenarios.find(s => s.id === id));
    const ch = picked.length ? chart(picked.map(App.effective), a, colors) : null;
    const years = picked.map(s => ({ s, ys: Engine.overYears(App.effective(s), a, 5) }));

    const needHtml = x => {
      if (!x.need) return '<span class="muted">Out of reach</span>';
      if (x.salary) return `${money(x.need.x)} gross salary<div class="sub">the client pays ${money(x.need.income)}</div>`;
      return `${money(x.need.income)} a year<div class="sub">${money(x.need.income / hours)} per hour</div>`;
    };
    root.innerHTML = `<div class="page-head"><h1>Compare ${S.year}</h1></div>
      <p class="muted">Every scenario on the same books${S.basis === 'projection' ? ', projected to the full year' : S.basis === 'estimate' ? ' (your estimate)' : ''}: income ${money(a.income)}, expenses ${money(a.expenses)}. An employer-of-record scenario uses the income as the client's budget unless it has a contract salary.</p>
      <div class="card"><div class="form-grid">
        <div class="field"><label for="cmpHours">Hours you work in a year</label><input id="cmpHours" inputmode="decimal" value="${esc(number(hours))}">
          <small>${booked ? `Your invoices${S.basis === 'projection' ? ', projected,' : ''} have ${number(booked)} h.` : 'About 1 600 h is 46 weeks of 35 h.'} Count the hours actually worked: an employee's paid leave and holidays are not hours worked.</small></div>
        <div class="field"><label for="cmpTarget">You want to keep, per month</label><input id="cmpTarget" inputmode="decimal" value="${esc(number(c.target))}">
          <small>After tax and contributions: ${money(c.target * 12)} a year.</small></div>
      </div></div>

      <h2 class="section">Side by side</h2>
      <div class="table-wrap"><table class="entries cmp">
        <thead><tr><th>Show</th><th>Scenario</th><th class="num">You keep</th><th class="num">Per month</th><th class="num">Per hour worked</th><th class="num">To keep ${money(c.target)} a month</th><th>Leave, sickness, pension</th></tr></thead>
        <tbody>${rows.map(x => `<tr${x.s.id === active.id ? ' class="current"' : ''}>
          <td data-label="Show in the chart" class="pick"><input type="checkbox" data-pick="${esc(x.s.id)}" aria-label="Show ${esc(x.s.name)} in the chart"${c.picked.includes(x.s.id) ? ' checked' : ''}${!c.picked.includes(x.s.id) && c.picked.length >= MAX ? ' disabled' : ''}>${c.picked.includes(x.s.id) ? `<i class="swatch c${colors[x.s.id]}" aria-hidden="true"></i>` : ''}</td>
          <td data-label="Scenario" class="row-end"><b>${esc(x.s.name)}</b>${x.s.preset ? ` <span class="muted">· ${esc(x.s.group)}</span>` : ''}</td>
          <td class="num" data-label="You keep">${money(x.r.net)}<div class="sub">${x.r.income ? percent(x.r.net / x.r.income) + ' of income' : ''}</div></td>
          <td class="num" data-label="Per month">${money(x.r.net / 12)}</td>
          <td class="num" data-label="Per hour worked">${money(x.r.net / hours)}</td>
          <td class="num" data-label="To keep ${esc(money(c.target))} a month">${needHtml(x)}</td>
          <td data-label="Leave, sickness, pension" class="row-end prot">${esc(PROTECTION[x.status])}</td>
        </tr>`).join('')}</tbody></table></div>
      <p class="muted">Pick up to ${MAX} scenarios for the chart and the five-year view.</p>

      ${ch ? `<div class="card"><h3>You keep per year, by income</h3><p class="muted">Where two lines cross, the other scenario starts to pay off. The dashed line is your income. A line stops where its scenario's own limit ends it (Italy's flat-rate regime: 85 000 €).</p>${ch.html}</div>
      <h2 class="section">The first five years</h2>
      <p class="muted">The same books every year. A company's year counter moves on (some rates depend on it), and a special regime you ticked ends after its legal duration.</p>
      <div class="table-wrap"><table class="entries cmp-years">
        <thead><tr><th>Scenario</th>${[1, 2, 3, 4, 5].map(y => `<th class="num">Year ${y}</th>`).join('')}<th class="num">Total</th></tr></thead>
        <tbody>${years.map(x => `<tr><td data-label="Scenario" class="row-end"><i class="swatch c${colors[x.s.id]}" aria-hidden="true"></i><b>${esc(x.s.name)}</b></td>${x.ys.map((r, i) => `<td class="num" data-label="Year ${i + 1}">${money(r.net)}</td>`).join('')}<td class="num" data-label="Total"><b>${money(x.ys.reduce((t, r) => t + r.net, 0))}</b></td></tr>`).join('')}</tbody>
      </table></div>` : ''}`;

    if (ch) ch.bind(root);
    const num = (el, key, min) => el.addEventListener('change', () => {
      const v = UI.parseNum(el.value);
      c[key] = Number.isFinite(v) && v >= min ? v : key === 'hours' ? 0 : c[key];
      App.save(); App.render();
    });
    num(root.querySelector('#cmpHours'), 'hours', 1);
    num(root.querySelector('#cmpTarget'), 'target', 1);
    root.addEventListener('change', e => {
      const id = e.target.dataset && e.target.dataset.pick; if (!id) return;
      c.picked = e.target.checked ? c.picked.concat(id).slice(0, MAX) : c.picked.filter(x => x !== id);
      if (!c.picked.length) c.picked = [id];   // keep one line in the chart
      App.save(); App.render();
    });
  }
  (window.Views = window.Views || {}).compare = { render };
})();
