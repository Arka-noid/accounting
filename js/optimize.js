/*
 * Optimiser: which values of a scenario (director pay, dividends, pension saving, benefits,
 * expenses through the activity...) give the most value for an invoice total, and the least
 * to invoice for a target. Pure: runs in Node (module.exports) and in the browser (global Optimize).
 *
 * "Value" is what you keep in cash, plus money set aside, weighted by what it is worth to you today:
 * lines tagged `worth: 'pension' | 'company' | 'perk'` in the presets.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.Optimize = factory(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (Engine) {
  'use strict';

  /** What 1 € set aside is worth to you today, in %. */
  const WEIGHTS = { pension: 80, company: 70, perk: 100 };
  const WORTH = { pension: 'Pension saving', company: 'Kept in the company', perk: 'Benefits you would buy anyway' };

  /**
   * Expenses that are partly private and partly for your work. Each one can go through your activity
   * or company for its business share; what is deductible of that share depends on the country.
   */
  const ITEMS = [
    { id: 'home', label: 'Home office: share of rent, energy and home insurance', category: 'Home office', share: 20,
      note: 'The share is the surface used only for work over the surface of the home. Keep a plan of the rooms.' },
    { id: 'car', label: 'Car: lease or depreciation, fuel, insurance, upkeep', category: 'Travel', share: 50,
      note: 'Keep a logbook of business trips. Commuting is private. In Belgium the deductible part also depends on the fuel and the date the car was ordered.' },
    { id: 'phone', label: 'Phone and internet', category: 'Office & fixed costs', share: 50, note: 'The business share of the subscription and the device.' },
    { id: 'equipment', label: 'Laptop, screens and other equipment', category: 'Software & equipment', share: 80, note: 'Large purchases are usually depreciated over several years: here the yearly amount.' },
    { id: 'training', label: 'Training, books and conferences for your work', category: 'Training', share: 100, note: 'Linked to your current activity.' },
    { id: 'meals', label: 'Restaurant and client meals', category: 'Other', share: 100, ded: { BE: 69, IT: 75 },
      note: 'Belgium deducts 69 % of restaurant costs (art. 53, 10° CIR 92); Italy 75 %, within 2 % of revenue (art. 54 TUIR). Keep who you met and why.' },
    { id: 'travel', label: 'Travel for work (train, plane, hotel)', category: 'Travel', share: 100, note: 'Trips for clients or work events.' }
  ];
  const COUNTRY = { Belgium: 'BE', Spain: 'ES', Italy: 'IT' };
  const countryOf = scn => COUNTRY[scn.group] || ({ be: 'BE', es: 'ES', it: 'IT' })[String(scn.preset || scn.id || '').slice(0, 2)] || '';

  /** The mixed-use expenses with the user's figures over the defaults. saved = { [id]: { amount, share, ded, mode, bik } } */
  function items(scn, saved) {
    const cc = countryOf(scn);
    return ITEMS.map(d => {
      const s = (saved || {})[d.id] || {};
      const pick = (k, def) => (s[k] == null || s[k] === '' || !Number.isFinite(+s[k]) ? def : +s[k]);
      return {
        id: d.id, label: d.label, note: d.note, category: d.category,
        amount: Math.max(pick('amount', 0), 0), share: Math.min(Math.max(pick('share', d.share), 0), 100),
        ded: Math.min(Math.max(pick('ded', (d.ded || {})[cc] ?? 100), 0), 100),
        mode: s.mode === 'company' ? 'company' : 'you', bik: Math.max(pick('bik', 0), 0)
      };
    });
  }

  const valueMap = scn => { const o = {}; for (const v of scn.values || []) if (v.key) o[v.key] = +v.value || 0; return o; };
  const baseVars = a => ({ income: a.income, vat: a.vat, expenses: a.expenses, expenses_deductible: a.deductible, expenses_nondeductible: a.expenses - a.deductible, months: 12 });

  /** Cash you keep plus what is set aside, by kind; total weights each kind. */
  function worth(r, weights) {
    const W = Object.assign({}, WEIGHTS, weights || {});
    const o = { cash: r.net, pension: 0, company: 0, perk: 0 };
    for (const l of r.lines) if (l.effect === 'subtract' && (l.worth === 'pension' || l.worth === 'company' || l.worth === 'perk')) o[l.worth] += l.value;
    o.total = o.cash + o.pension * W.pension / 100 + o.company * W.company / 100 + o.perk * W.perk / 100;
    return o;
  }

  /**
   * The values the optimiser may change: the scenario's own list (`optimize.levers`) and any value the user
   * added, with the user's on/off and range. Ranges may be formulas, worked out on the values and the books.
   */
  function levers(scn, a, over) {
    over = over || {};
    const vals = valueMap(scn), vars = Object.assign(baseVars(a), vals);
    const defs = ((scn.optimize || {}).levers || []).map(d => Object.assign({ preset: true }, d));
    for (const k of Object.keys(over)) {
      if (defs.some(d => d.key === k) || !(k in vals) || !over[k] || !over[k].added) continue;
      const v = scn.values.find(x => x.key === k);
      defs.push({ key: k, min: 0, max: Math.max(vals[k] * 2, v.unit === '%' ? 100 : 1000), step: v.unit === '€' ? 10 : 1, added: true });
    }
    return defs.filter(d => d.key in vals).map(d => {
      const v = scn.values.find(x => x.key === d.key), o = over[d.key] || {}, yesno = v.unit === 'yesno';
      const num = x => { try { return Engine.num(x, vars, 0); } catch (e) { return 0; } };
      let min = yesno ? 0 : o.min != null && o.min !== '' && Number.isFinite(+o.min) ? +o.min : num(d.min);
      let max = yesno ? 1 : o.max != null && o.max !== '' && Number.isFinite(+o.max) ? +o.max : num(d.max);
      if (!(max >= min)) max = min;
      return { key: d.key, label: v.label, unit: v.unit, yesno, min, max, step: yesno ? 1 : +d.step || 1, from: vals[d.key], on: o.on == null ? true : !!o.on, added: !!d.added, auto: { min: d.min, max: d.max } };
    });
  }

  /** Everything a search needs, worked out once. opts: { income, weights, levers (overrides), items, minCash, start } */
  function context(scn, a, opts) {
    opts = opts || {};
    const fixed = {};
    // an employer-of-record scenario: the invoice total is what the company spends on you
    for (const k of ['contract_gross', 'contract_foreign']) if ((scn.values || []).some(v => v.key === k)) fixed[k] = 0;
    const s = Engine.withValues(scn, fixed);
    const books = opts.income > 0 ? Engine.withIncome(a, opts.income) : a;
    const base = valueMap(s);
    return {
      scn: s, a: books, base, weights: Object.assign({}, WEIGHTS, opts.weights || {}),
      levers: levers(s, books, opts.levers).filter(l => l.on),
      items: (opts.items || []).filter(it => it.amount > 0),
      hasPriv: 'private_paid' in base,
      constraints: ((s.optimize || {}).constraints || []).slice(),
      regimes: (s.values || []).filter(v => v.unit === 'yesno' && v.check),
      minCash: +opts.minCash > 0 ? +opts.minCash : 0,   // the least cash a year the result must leave you
      evals: 0
    };
  }

  /** Run one combination: point = { vals: { key: value }, items: { id: 0 | 1 } }. */
  function evaluate(ctx, point, books) {
    ctx.evals++;
    let a = books || ctx.a, privPaid = 0, privTaxed = 0, privateSpend = 0;
    for (const it of ctx.items) {
      if (!point.items[it.id]) { privateSpend += it.amount; continue; }
      const biz = it.amount * it.share / 100, priv = it.amount - biz;
      a = Engine.withExpense(a, biz, it.category, it.ded);
      if (it.mode === 'company' && ctx.hasPriv) { privPaid += priv; privTaxed += it.bik > 0 ? it.bik : priv; }
      else privateSpend += priv;
    }
    const over = Object.assign({}, point.vals);
    if (privPaid > 0) {
      over.private_paid = ctx.base.private_paid + privPaid;
      over.private_bik = (ctx.base.private_bik > 0 ? ctx.base.private_bik : ctx.base.private_paid) + privTaxed;
    }
    const s = Engine.withValues(ctx.scn, over), r = Engine.run(s, a), w = worth(r, ctx.weights);
    // the mixed-use expenses are bought either way: only what they cost you counts
    w.privateSpend = privateSpend; w.perk -= privPaid;
    const score = w.total - privateSpend - privPaid * ctx.weights.perk / 100;
    w.total = score;
    const vars = valueMap(s);
    for (const l of r.lines) if (l.key) vars[l.key] = l.value;
    const holds = expr => { try { return !!Engine.compile(expr)(vars); } catch (e) { return false; } };
    const failed = [];
    if (!r.converged) failed.push('The formulas do not settle');
    // a condition that names something the scenario no longer has (a renamed line) is left out
    for (const c of ctx.constraints) if (Engine.namesIn(c.expr).every(k => k in vars) && !holds(c.expr)) failed.push(c.label);
    for (const v of ctx.regimes) if (vars[v.key] && !holds(v.check)) failed.push(v.checkFail || v.label);
    const short = Math.max(ctx.minCash - (w.cash - privateSpend), 0);
    if (short > 0.5) failed.push('Leaves less cash than you need');
    return { point, r, w, score, short, feasible: !failed.length, failed, values: over, books: a };
  }

  /** Is x a better result than y? A result that meets every condition first, then the fewest broken, then the least cash missing, then the value. */
  function better(x, y, eps) {
    if (x.feasible !== y.feasible) return x.feasible;
    if (!x.feasible) {
      if (x.failed.length !== y.failed.length) return x.failed.length < y.failed.length;
      if (Math.abs(x.short - y.short) > 0.5) return x.short < y.short;
    }
    return x.score > y.score + (eps == null ? 0.01 : eps);
  }
  const copy = p => ({ vals: Object.assign({}, p.vals), items: Object.assign({}, p.items) });
  function snap(l, x) {
    if (x <= l.min) return l.min;
    if (x >= l.max) return l.max;
    return Math.min(Math.max(Math.round(x / l.step) * l.step, l.min), l.max);
  }
  function grid(l, n) {
    const out = new Set([l.min, l.max]);
    for (let i = 1; i < n - 1; i++) out.add(snap(l, l.min + (l.max - l.min) * i / (n - 1)));
    return [...out];
  }

  /** One lever at a time: a grid over its range, then a pattern search that halves its step (so it finds thresholds such as a minimum pay). */
  function sweep(ctx, best, n, skip) {
    for (const it of ctx.items) {
      const p = copy(best.point); p.items[it.id] = p.items[it.id] ? 0 : 1;
      const e = evaluate(ctx, p);
      if (better(e, best)) best = e;
    }
    for (const l of ctx.levers) {
      if (!(l.max > l.min) || l.key === skip) continue;
      const from = best, at = x => { const p = copy(from.point); p.vals[l.key] = x; return evaluate(ctx, p); };
      if (l.yesno) { const e = at(from.point.vals[l.key] ? 0 : 1); if (better(e, best)) best = e; continue; }
      const xs = grid(l, n), now = from.point.vals[l.key];
      if (!xs.includes(now)) xs.push(now);
      xs.sort((p, q) => p - q);
      const pts = xs.map(x => (x === now ? from : at(x)));
      // refine from the best few local peaks, so a threshold between two grid points is not missed
      const peaks = pts.filter((e, i) => (!pts[i - 1] || !better(pts[i - 1], e)) && (!pts[i + 1] || !better(pts[i + 1], e)))
        .sort((p, q) => (better(p, q) ? -1 : better(q, p) ? 1 : 0)).slice(0, 3);
      const spacing = (l.max - l.min) / (n - 1);
      for (const pk of peaks) {
        let e = pk, step = spacing;
        while (step >= l.step) {
          const x = e.point.vals[l.key];
          let moved = false;
          for (const d of [-1, 1]) {
            const y = snap(l, x + d * step);
            if (y === x) continue;
            const f = at(y);
            if (better(f, e)) { e = f; moved = true; break; }
          }
          if (!moved) step /= 2;
        }
        if (better(e, best)) best = e;
      }
    }
    return best;
  }

  /** Two levers at a time: when they share a limit (pay and vouchers out of the same profit), neither can improve alone. */
  function pairs(ctx, best, scales) {
    const ls = ctx.levers.filter(l => !l.yesno && l.max > l.min);
    for (const f of scales) for (let i = 0; i < ls.length; i++) for (let j = 0; j < ls.length; j++) {
      if (i === j) continue;
      const li = ls[i], lj = ls[j], si = Math.max((li.max - li.min) * f, li.step);
      for (const di of [-1, 1]) for (const sj of [(lj.max - lj.min) * f * 4, (lj.max - lj.min)]) for (const dj of [-1, 1]) {
        for (let k = 0; k < 8; k++) {
          const p = copy(best.point);
          p.vals[li.key] = snap(li, p.vals[li.key] + di * si); p.vals[lj.key] = snap(lj, p.vals[lj.key] + dj * sj);
          if (p.vals[li.key] === best.point.vals[li.key] || p.vals[lj.key] === best.point.vals[lj.key]) break;
          const e = evaluate(ctx, p);
          if (!better(e, best)) break;
          best = e;
        }
      }
    }
    return best;
  }

  /**
   * The combination of levers and mixed-use expenses with the most value: one lever at a time until nothing
   * improves; then the lever with the widest range (usually the pay) is held at several places while the others
   * adapt to it, to get out of a local best; then two levers at a time. `coarse` does less of each, for the
   * searches that run many times.
   */
  function maximize(scn, a, opts) {
    opts = opts || {};
    const ctx = context(scn, a, opts);
    const start = { vals: {}, items: {} };
    for (const l of ctx.levers) start.vals[l.key] = l.from;
    for (const it of ctx.items) start.items[it.id] = 0;
    const base = evaluate(ctx, start);
    let best = base;
    if (opts.start) {
      const p = copy(start);
      for (const l of ctx.levers) if (l.key in opts.start.vals) p.vals[l.key] = snap(l, opts.start.vals[l.key]);
      for (const it of ctx.items) if (it.id in opts.start.items) p.items[it.id] = opts.start.items[it.id];
      const e = evaluate(ctx, p);
      if (better(e, best)) best = e;
    }
    const n = opts.coarse ? 9 : 25;
    const settle = (e, times) => { for (let i = 0; i < times; i++) { const f = sweep(ctx, e, n); if (!better(f, e)) break; e = f; } return e; };
    best = settle(best, opts.coarse ? 2 : 4);
    const wide = ctx.levers.filter(l => !l.yesno && l.unit === '€' && l.max > l.min).sort((x, y) => (y.max - y.min) - (x.max - x.min))[0];
    if (wide && ctx.levers.length > 1) {
      const held = grid(wide, opts.coarse ? 5 : 9).map(x => {
        const p = copy(best.point); p.vals[wide.key] = x;
        return sweep(ctx, evaluate(ctx, p), 5, wide.key);
      }).sort((x, y) => (better(x, y) ? -1 : better(y, x) ? 1 : 0)).slice(0, opts.coarse ? 1 : 2);
      for (const h of held) { const e = settle(h, 2); if (better(e, best)) best = e; }
    }
    for (let i = 0; i < (opts.coarse ? 1 : 3); i++) {
      const e = pairs(ctx, best, opts.coarse ? [1 / 32] : [1 / 16, 1 / 64, 1 / 256]);
      if (!better(e, best)) break;
      best = settle(e, 1);
    }
    // a change must gain at least 1 € to be worth making
    if (base.feasible && !better(best, base, 1)) best = base;
    const changes = ctx.levers.filter(l => Math.abs(best.point.vals[l.key] - l.from) > 1e-9)
      .map(l => ({ key: l.key, label: l.label, unit: l.unit, yesno: l.yesno, from: l.from, to: best.point.vals[l.key] }));
    const through = ctx.items.filter(it => best.point.items[it.id]);
    return { ctx, base, best, values: best.point.vals, changes, through, evals: ctx.evals };
  }

  /**
   * The least income (excl. VAT) whose best combination is worth at least `target` a year.
   * Bisection on the income, each step starting from the last optimum. Also the same without optimising.
   * null when out of reach, or when the scenario's own limits block it (e.g. a flat-rate regime's ceiling).
   */
  function minIncome(scn, a, target, opts) {
    opts = opts || {};
    const solve = ok => {
      let lo = 0, hi = Math.max(10000, target * 1.5), r = ok(hi);
      while (!r.ok) {
        if (!r.feasible) {
          // over one of the scenario's limits: look for an allowed income between lo and hi that is enough
          let x = lo, y = hi, hit = null;
          while (y - x > 50) {
            const m = (x + y) / 2, rm = ok(m);
            if (rm.ok) { hit = m; break; }
            if (rm.feasible) x = m; else y = m;
          }
          if (hit == null) return null;
          lo = x; hi = hit; break;
        }
        lo = hi; hi *= 2;
        if (hi > 2e7) return null;
        r = ok(hi);
      }
      while (hi - lo > 50) { const mid = (lo + hi) / 2; if (ok(mid).ok) hi = mid; else lo = mid; }
      return { income: hi };
    };
    let warm = null;
    const optimised = solve(x => {
      const res = maximize(scn, a, Object.assign({}, opts, { income: x, start: warm }));
      const ok = res.best.feasible && res.best.score >= target;
      if (ok) warm = res.best.point;
      return { ok, feasible: res.best.feasible };
    });
    const plain = solve(x => {
      const ctx = context(scn, a, Object.assign({}, opts, { income: x }));
      const p = { vals: {}, items: {} };
      for (const it of ctx.items) p.items[it.id] = 0;
      const e = evaluate(ctx, p);
      return { ok: e.feasible && e.score >= target, feasible: e.feasible };
    });
    if (!optimised) return { target, income: null, plain: plain && plain.income };
    const res = maximize(scn, a, Object.assign({}, opts, { income: optimised.income, start: warm }));
    return { target, income: optimised.income, res, plain: plain && plain.income };
  }

  /**
   * At a result, with its values held: what you keep of 1 000 € more invoiced, what 1 000 € more of
   * deductible expense really costs you, and what 1 000 € more pension saving costs in cash today.
   */
  function marginal(res, step) {
    const d = step || 1000, ctx = res.ctx, p = res.best.point, at = res.best;
    const out = {};
    const inc = evaluate(ctx, p, Engine.withIncome(ctx.a, ctx.a.income + d));
    out.invoice = { step: d, value: inc.score - at.score, cash: inc.w.cash - at.w.cash };
    const exp = evaluate(ctx, p, Engine.withExpense(ctx.a, d, 'Software & equipment', 100));
    out.expense = { step: d, value: at.score - exp.score, cash: at.w.cash - exp.w.cash };
    if ('pension_personal' in ctx.base) {
      const q = copy(p); q.vals.pension_personal = (q.vals.pension_personal ?? ctx.base.pension_personal) + d;
      const pen = evaluate(ctx, q);
      out.pension = { step: d, cash: at.w.cash - pen.w.cash, value: at.score - pen.score };
    }
    return out;
  }

  /** The value across one lever's range, the others held at the result. */
  function curve(res, key, n) {
    const l = res.ctx.levers.find(x => x.key === key);
    if (!l || l.yesno || !(l.max > l.min)) return [];
    const N = n || 40;
    return Array.from({ length: N + 1 }, (_, i) => {
      const x = l.min + (l.max - l.min) * i / N, p = copy(res.best.point);
      p.vals[key] = x;
      const e = evaluate(res.ctx, p);
      return { x, score: e.score, cash: e.w.cash, feasible: e.feasible };
    });
  }

  /**
   * Several years of a company, for a scenario with `optimize.plan`:
   *   { year, payout, kept, dividend, levy, turns }: the keys of the company's year, of the share paid out and of the
   *   line kept in the company; the withholding on dividends and the liquidation reserve levy (formulas, in %);
   *   and the years in which the rules change (formulas), so equal years are worked out once.
   * Each year is optimised with what is kept valued at what it will really leave you: the lowest withholding
   * still to come. Profit kept is paid out in the first year with that rate. Same books every year; no interest.
   * opts: as for maximize, plus { years, from } (the company's first year in the plan).
   * Returns the ways of paying yourself, best first: { id, label, years, cash, reserve, value, feasible }, or null.
   */
  function plan(scn, a, opts) {
    opts = opts || {};
    const P = (scn.optimize || {}).plan;
    if (!P || ![P.year, P.payout].every(k => (scn.values || []).some(v => v.key === k))) return null;
    // an edited scenario may no longer have a value the plan's formulas name
    const known = Object.assign(baseVars(a), valueMap(scn));
    if ([P.dividend, P.levy, ...(P.turns || [])].some(x => x && !Engine.namesIn(String(x)).every(k => k in known))) return null;
    const from = Math.max(Math.round(opts.from || 1), 1), count = Math.min(Math.max(Math.round(opts.years || 5), 1), 10);
    const last = from + count - 1, W = Object.assign({}, WEIGHTS, opts.weights || {});
    const base = valueMap(scn), at = (expr, y) => Engine.num(expr, Object.assign(baseVars(a), base, { [P.year]: y }), 0);
    const regimes = (scn.values || []).filter(v => v.unit === 'yesno' && v.years && +v.value);
    const list = [];
    for (let y = from; y <= last; y++) list.push(y);
    const rate = y => at(P.dividend, y);
    const lowest = y => Math.min(...list.filter(t => t >= y).map(rate));
    const turns = [...(P.turns || []).map(t => at(t, from)), ...regimes.map(v => v.years + 1)];
    const levy = P.levy ? at(P.levy, from) : null;
    const cache = new Map();

    const yearOf = (y, mode) => {
      const company = mode === 'close' ? 10000 / (100 + levy) : Math.max(W.company, 100 - lowest(y));
      const over = { [P.year]: y };
      for (const v of regimes) if (y > v.years) over[v.key] = 0;
      const span = turns.filter(t => t <= y).length, key = [mode, span, company].join('|');
      if (cache.has(key)) return cache.get(key);
      const lv = Object.assign({}, opts.levers || {});
      // everything out when that is the choice, or when no later year is cheaper
      const all = mode === 'out' || (mode === 'keep' && rate(y) <= lowest(y) && 100 - rate(y) >= W.company);
      if (mode === 'close') lv[P.payout] = { on: true, min: 0, max: opts.minCash > 0 ? 100 : 0 };
      else lv[P.payout] = { on: true, min: all ? 100 : 0, max: 100 };
      const s = Engine.withValues(scn, all ? Object.assign(over, { [P.payout]: 100 }) : over);
      const o = Object.assign({}, opts, { levers: lv, weights: Object.assign({}, W, { company }), coarse: opts.coarse !== false });
      let e;
      if (mode === 'now') {
        const ctx = context(s, a, o), p = { vals: {}, items: {} };
        for (const it of ctx.items) p.items[it.id] = 0;
        e = evaluate(ctx, p);
      } else e = maximize(s, a, o).best;
      cache.set(key, e);
      return e;
    };

    const way = (mode, label) => {
      let reserve = 0;
      const years = list.map(y => {
        const e = yearOf(y, mode), kept = (e.r.lines.find(l => l.key === P.kept) || {}).value || 0;
        reserve += kept;
        const pay = mode !== 'close' && reserve > 0.5 && rate(y) <= lowest(y) && 100 - rate(y) >= W.company;
        const fromReserve = pay ? reserve : 0, tax = fromReserve * rate(y) / 100;
        reserve -= fromReserve;
        return { year: y, vals: Object.assign({}, base, e.point.vals), items: e.point.items, cash: e.w.cash - e.w.privateSpend + fromReserve - tax,
          fromReserve, reserveTax: tax, kept, reserve, rate: rate(y), pension: e.w.pension, perk: e.w.perk, feasible: e.feasible, failed: e.failed };
      });
      let closing = 0;
      if (mode === 'close') { closing = reserve * 100 / (100 + levy); reserve = 0; }
      const sum = k => years.reduce((t, y) => t + y[k], 0);
      const cash = sum('cash') + closing;
      return { id: mode, label, years, cash, closing, reserve, pension: sum('pension'), feasible: years.every(y => y.feasible),
        value: cash + sum('pension') * W.pension / 100 + sum('perk') * W.perk / 100 + reserve * W.company / 100 };
    };
    const ways = [way('keep', 'Keep profit until the dividend rate drops, then pay it out'), way('out', 'Pay all profit out every year'), way('now', 'Your current values, every year')];
    if (levy != null) ways.push(way('close', 'Put profit in a liquidation reserve and close the company at the end'));
    // closing the company is not a way to run one: always listed after the others
    return ways.sort((x, y) => (x.id === 'close') - (y.id === 'close') || (x.feasible !== y.feasible ? (x.feasible ? -1 : 1) : y.value - x.value));
  }

  /** Every scenario at its own best combination, at the same invoice total, best first. optsFor(scn) gives each one's options. */
  function best(scenarios, a, optsFor) {
    return scenarios.map(scn => ({ scn, res: maximize(scn, a, optsFor(scn)) }))
      .sort((x, y) => (x.res.best.feasible !== y.res.best.feasible ? (x.res.best.feasible ? -1 : 1) : y.res.best.score - x.res.best.score));
  }

  return { WEIGHTS, WORTH, ITEMS, countryOf, items, worth, levers, context, evaluate, maximize, minIncome, marginal, curve, plan, best };
});
