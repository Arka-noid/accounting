/*
 * Calculation engine. Pure: no DOM, no storage. Runs in the browser (global `Engine`) and in Node.
 *
 * A scenario is a list of line items evaluated top to bottom on a running total:
 *   { id, name, values: [{ key, label, value, unit }], lines: [line, ...] }
 *   line = { key, label, effect, bucket, calc, hideZero, display, note, sources }
 *     effect: 'add' | 'subtract' | 'subtotal' | 'info'
 *     bucket: 'income' | 'expenses' | 'social' | 'tax' | 'fees' | 'retained' | 'none'
 *     calc:   { type: 'data', source: 'income'|'vat'|'expenses', field: 'amount'|'deductible'|'nondeductible', categories: [], exclude: false }
 *             { type: 'fixed', amount, per: 'year'|'month' }
 *             { type: 'percent', rate, base, minBase, maxBase, cap }
 *             { type: 'scale', base, brackets: [[upTo|null, value]], mode: 'progressive'|'band', allowance, stackOn, surcharge, cap }
 *             { type: 'formula', expr }
 * Every number in a calc may be a number or a formula string (see `compile`), bracket limits and rates included.
 * A line's key holds its amount (always positive for add/subtract) and can be used in formulas,
 * also by lines above it: the scenario is evaluated repeatedly until the values settle,
 * which handles circular rules such as social contributions computed on income after themselves.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- helpers ----------
  const sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);
  /** Progressive tax on x: brackets [[upTo|null, ratePct], ...]. */
  const progressive = (x, brackets) => {
    let prev = 0, t = 0;
    for (const [lim, rate] of brackets || []) {
      const top = lim == null || lim === '' ? Infinity : +lim;
      if (x > prev) t += (Math.min(x, top) - prev) * (+rate || 0) / 100;
      prev = top;
    }
    return t;
  };
  /** Rate (%) of the bracket that x falls in. */
  const bracketRate = (x, brackets) => {
    let prev = 0;
    for (const [lim, rate] of brackets || []) {
      const top = lim == null || lim === '' ? Infinity : +lim;
      if (x <= top && x > prev) return +rate || 0;
      prev = top;
    }
    return 0;
  };
  /** Value of the first band whose upper limit is >= x (the last band if none). */
  const band = (x, brackets) => {
    for (const [lim, value] of brackets || []) if (lim == null || lim === '' || x <= +lim) return +value || 0;
    return 0;
  };

  // ---------- formulas ----------
  /*
   * A small, safe expression language (no eval):
   *   numbers (1500, 6.5; a plain number may also be written 6,5), names (line and value keys, income, expenses, total, ...),
   *   + - * / ( ), comparisons < <= > >= == != (true = 1, false = 0),
   *   min(a, b, ...), max(...), round(x), abs(x), if(cond, then, else), and(...), or(...), not(x).
   */
  const FUNCS = {
    min: (...a) => Math.min(...a), max: (...a) => Math.max(...a), round: x => Math.round(x), abs: x => Math.abs(x),
    and: (...a) => (a.every(Boolean) ? 1 : 0), or: (...a) => (a.some(Boolean) ? 1 : 0), not: x => (x ? 0 : 1)
  };
  class FormulaError extends Error {}
  const cache = new Map();

  function tokenize(src) {
    const out = [], re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|!=|[-+*/(),<>]))/y;
    let i = 0;
    while (i < src.length) {
      if (/^\s*$/.test(src.slice(i))) break;
      re.lastIndex = i;
      const m = re.exec(src);
      if (!m) throw new FormulaError('Unexpected "' + src.slice(i).trim()[0] + '"');
      if (m[1] != null) out.push({ t: 'num', v: parseFloat(m[1]) });
      else if (m[2] != null) out.push({ t: 'name', v: m[2] });
      else out.push({ t: 'op', v: m[3] });
      i = re.lastIndex;
    }
    return out;
  }
  /** Parse a formula into a function (vars => number). Cached by source text. */
  function compile(src) {
    src = String(src);
    if (cache.has(src)) return cache.get(src);
    const tk = tokenize(src);
    let p = 0;
    const peek = v => tk[p] && tk[p].t === 'op' && tk[p].v === v;
    const expect = v => { if (!peek(v)) throw new FormulaError('Expected "' + v + '"'); p++; };
    function cmp() {
      let a = add();
      while (tk[p] && tk[p].t === 'op' && ['<', '<=', '>', '>=', '==', '!='].includes(tk[p].v)) {
        const op = tk[p++].v, l = a, r = add();
        a = v => { const x = l(v), y = r(v); return (op === '<' ? x < y : op === '<=' ? x <= y : op === '>' ? x > y : op === '>=' ? x >= y : op === '==' ? Math.abs(x - y) < 1e-9 : Math.abs(x - y) >= 1e-9) ? 1 : 0; };
      }
      return a;
    }
    function add() {
      let a = mul();
      while (peek('+') || peek('-')) { const op = tk[p++].v, l = a, r = mul(); a = op === '+' ? v => l(v) + r(v) : v => l(v) - r(v); }
      return a;
    }
    function mul() {
      let a = unary();
      while (peek('*') || peek('/')) { const op = tk[p++].v, l = a, r = unary(); a = op === '*' ? v => l(v) * r(v) : v => { const d = r(v); return d === 0 ? 0 : l(v) / d; }; }
      return a;
    }
    function unary() {
      if (peek('-')) { p++; const a = unary(); return v => -a(v); }
      if (peek('+')) { p++; return unary(); }
      return primary();
    }
    function primary() {
      const t = tk[p];
      if (!t) throw new FormulaError('Formula ends too early');
      if (t.t === 'num') { p++; return () => t.v; }
      if (peek('(')) { p++; const a = cmp(); expect(')'); return a; }
      if (t.t === 'name') {
        p++;
        if (peek('(')) {
          const name = t.v.toLowerCase();
          if (name === 'if') {
            p++; const c = cmp(); expect(','); const a = cmp(); expect(','); const b = cmp(); expect(')');
            return v => (c(v) ? a(v) : b(v));
          }
          const f = FUNCS[name];
          if (!f) throw new FormulaError('Unknown function "' + t.v + '"');
          p++; const args = [];
          if (!peek(')')) { args.push(cmp()); while (peek(',')) { p++; args.push(cmp()); } }
          expect(')');
          return v => f(...args.map(a => a(v)));
        }
        const name = t.v;
        return v => { if (!(name in v)) throw new FormulaError('Unknown name "' + name + '"'); return v[name]; };
      }
      throw new FormulaError('Unexpected "' + t.v + '"');
    }
    if (!tk.length) throw new FormulaError('Empty formula');
    const fn = cmp();
    if (p < tk.length) throw new FormulaError('Unexpected "' + tk[p].v + '"');
    cache.set(src, fn);
    return fn;
  }
  /** Names a formula uses (for the editor's help and validation). */
  function namesIn(src) {
    try { return [...new Set(tokenize(String(src)).filter((t, i, a) => t.t === 'name' && !(a[i + 1] && a[i + 1].v === '(')).map(t => t.v))]; } catch (e) { return []; }
  }
  /** A number or a formula; empty means `fallback`. */
  function num(x, vars, fallback) {
    if (x == null || x === '') return fallback;
    if (typeof x === 'number') return x;
    const s = String(x).trim();
    if (/^-?\d+(?:[.,]\d+)?$/.test(s)) return parseFloat(s.replace(',', '.'));
    const r = compile(s)(vars);
    return Number.isFinite(r) ? r : 0;
  }

  // ---------- bookkeeping ----------
  /**
   * Totals for one year from dated entries.
   * books = { income: [{date, amount, vat, paid}], expenses: [{date, amount, vat, category, deductiblePct}] }
   * opts  = { year, project: false, today: 'YYYY-MM-DD' } project scales the entries so far to a full year.
   */
  function aggregate(books, opts) {
    opts = opts || {};
    const inYear = e => !opts.year || String(e.date || '').slice(0, 4) === String(opts.year);
    const inc = (books.income || []).filter(inYear), exp = (books.expenses || []).filter(inYear);
    let factor = 1;
    if (opts.project && opts.today && String(opts.today).slice(0, 4) === String(opts.year)) {
      const d = new Date(opts.today + 'T12:00:00Z'), start = Date.UTC(+opts.year, 0, 1), end = Date.UTC(+opts.year + 1, 0, 1);
      const elapsed = Math.max((d - start) / (end - start), 1 / 12);
      factor = 1 / elapsed;
    }
    const month = e => Math.min(Math.max(parseInt(String(e.date).slice(5, 7), 10) || 1, 1), 12);
    const quarter = e => Math.ceil(month(e) / 3);
    const vatOf = e => (+e.amount || 0) * (+e.vat || 0) / 100;
    const ded = e => (+e.amount || 0) * (e.deductiblePct == null || e.deductiblePct === '' ? 100 : +e.deductiblePct) / 100;
    const byCategory = {};
    for (const e of exp) {
      const c = e.category || 'Other';
      byCategory[c] = byCategory[c] || { amount: 0, deductible: 0 };
      byCategory[c].amount += (+e.amount || 0) * factor; byCategory[c].deductible += ded(e) * factor;
    }
    const months = Array.from({ length: 12 }, (_, i) => ({
      income: sum(inc.filter(e => month(e) === i + 1), e => +e.amount || 0),
      expenses: sum(exp.filter(e => month(e) === i + 1), e => +e.amount || 0)
    }));
    const rule = e => (VAT_RULES[e.vatRule] ? e.vatRule : 'domestic');
    const quarters = [1, 2, 3, 4].map(q => {
      const qi = inc.filter(e => quarter(e) === q);
      const collected = sum(qi, vatOf);
      const deductible = sum(exp.filter(e => quarter(e) === q), e => vatOf(e) * (e.deductiblePct == null || e.deductiblePct === '' ? 100 : +e.deductiblePct) / 100);
      const sales = r => sum(qi.filter(e => rule(e) === r), e => +e.amount || 0);
      return { collected, deductible, due: collected - deductible, domestic: sales('domestic'), eu: sales('eu'), nonEu: sales('non_eu'), exempt: sales('exempt') };
    });
    return {
      factor,
      income: sum(inc, e => +e.amount || 0) * factor,
      vat: sum(inc, vatOf) * factor,
      unpaid: sum(inc.filter(e => !e.paid), e => (+e.amount || 0) + vatOf(e)),
      unpaidCount: inc.filter(e => !e.paid).length,
      hours: sum(inc, e => +e.hours || 0) * factor,
      expenses: sum(exp, e => +e.amount || 0) * factor,
      deductible: sum(exp, ded) * factor,
      byCategory, months, quarters,
      count: { income: inc.length, expenses: exp.length }
    };
  }

  /**
   * Books for a year from your own estimate instead of entries: { income, expenses, vatRate, hours }.
   * Spread evenly over the months; the expenses count as fully deductible, in the category 'Other'.
   */
  function estimate(e) {
    e = e || {};
    const x = Math.max(+e.income || 0, 0), y = Math.max(+e.expenses || 0, 0), vat = x * Math.max(+e.vatRate || 0, 0) / 100;
    const a = withExpense(withIncome(aggregate({ income: [], expenses: [] }, {}), x), y, 'Other', 100);
    return Object.assign(a, {
      vat, hours: Math.max(+e.hours || 0, 0), estimate: true,
      months: Array.from({ length: 12 }, () => ({ income: x / 12, expenses: y / 12 })),
      quarters: a.quarters.map(q => Object.assign({}, q, { collected: vat / 4, due: vat / 4, domestic: x / 4 }))
    });
  }

  /** How VAT applies to an invoice. Only 'domestic' charges VAT; the others carry a mention on the invoice instead. */
  const VAT_RULES = {
    domestic: { label: 'Domestic: charge VAT', short: '' },
    eu: { label: 'EU business client: reverse charge', short: 'Reverse charge', mention: 'Reverse charge: VAT to be accounted for by the customer (art. 196 of Directive 2006/112/EC).' },
    non_eu: { label: 'Client outside the EU: no EU VAT', short: 'Outside the EU', mention: 'Not subject to EU VAT: the place of supply is outside the EU (art. 44 of Directive 2006/112/EC).' },
    exempt: { label: 'Exempt or small-business scheme', short: 'Exempt', mention: 'VAT exempt (small-business scheme or exempt activity): state the article of your national VAT law.' }
  };

  // ---------- scenarios ----------
  const BUCKETS = ['expenses', 'social', 'tax', 'fees', 'retained'];

  function dataValue(c, a) {
    if (c.source === 'income') return a.income;
    if (c.source === 'vat') return a.vat;
    const cats = c.categories || [];
    const keys = Object.keys(a.byCategory).filter(k => !cats.length || (c.exclude ? !cats.includes(k) : cats.includes(k)));
    const field = c.field || 'amount';
    return sum(keys, k => field === 'deductible' ? a.byCategory[k].deductible : field === 'nondeductible' ? a.byCategory[k].amount - a.byCategory[k].deductible : a.byCategory[k].amount);
  }

  /**
   * A line's amount. `rule`, if given, receives the rate the line applied:
   * percent lines { rate, base, capped }, progressive scales { average, marginal, base, capped }.
   */
  function lineValue(line, vars, a, rule) {
    rule = rule || {};
    const c = line.calc || { type: 'fixed', amount: 0 };
    const n = (x, f) => num(x, vars, f);
    switch (c.type) {
      case 'data': return dataValue(c, a);
      case 'fixed': return n(c.amount, 0) * (c.per === 'month' ? 12 : 1);
      case 'percent': {
        let base = n(c.base, vars.total);
        if (c.minBase != null && c.minBase !== '') base = Math.max(base, n(c.minBase));
        if (c.maxBase != null && c.maxBase !== '') base = Math.min(base, n(c.maxBase));
        const rate = n(c.rate, 0);
        let v = base * rate / 100;
        if (c.cap != null && c.cap !== '' && v > n(c.cap)) { v = n(c.cap); rule.capped = true; }
        rule.rate = rate; rule.base = base;
        return v;
      }
      case 'scale': {
        const base = n(c.base, vars.total);
        // limits and rates may be formulas too: work them out first
        const brackets = (c.brackets || []).map(([lim, x]) => [lim == null || lim === '' ? null : n(lim), n(x, 0)]);
        let v;
        const sur = 1 + n(c.surcharge, 0) / 100;
        if (c.mode === 'band') v = band(base, brackets);
        else {
          const allowance = n(c.allowance, 0), other = n(c.stackOn, 0);
          const f = x => Math.max(progressive(x, brackets) - progressive(allowance, brackets), 0);
          v = f(base + other) - f(other);
          rule.base = base;
          rule.marginal = base + other > allowance ? bracketRate(base + other, brackets) * sur : 0;
        }
        v *= sur;
        if (c.cap != null && c.cap !== '' && v > n(c.cap)) { v = n(c.cap); rule.capped = true; rule.marginal = 0; }
        if (rule.base > 0) rule.average = v / rule.base * 100;
        return v;
      }
      case 'formula': return n(c.expr, 0);
      default: throw new FormulaError('Unknown line type "' + c.type + '"');
    }
  }

  /** Check keys: unique, valid names, not reserved. Returns a list of messages. */
  const RESERVED = ['total', 'income', 'vat', 'expenses', 'expenses_deductible', 'expenses_nondeductible', 'months'];
  function validate(scenario) {
    const errs = [], seen = new Set();
    for (const x of [...(scenario.values || []), ...(scenario.lines || [])]) {
      if (!x.key) continue;
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(x.key)) errs.push('"' + x.key + '" is not a valid name: use letters, digits and _ only');
      else if (RESERVED.includes(x.key) || FUNCS[x.key.toLowerCase()] || x.key.toLowerCase() === 'if') errs.push('"' + x.key + '" is a reserved name');
      else if (seen.has(x.key)) errs.push('"' + x.key + '" is used twice');
      seen.add(x.key);
    }
    return errs;
  }

  /**
   * Evaluate a scenario on aggregated books (from `aggregate`).
   * Returns { net, income, buckets, lines: [{..line, amount, value, error, rule}], errors, converged }.
   * `rule` is the rate the line applied (see `lineValue`), or null.
   */
  function run(scenario, a) {
    const values = {};
    for (const v of scenario.values || []) if (v.key) values[v.key] = +v.value || 0;
    const base = Object.assign({
      income: a.income, vat: a.vat, expenses: a.expenses, expenses_deductible: a.deductible,
      expenses_nondeductible: a.expenses - a.deductible, months: 12
    }, values);
    const lines = scenario.lines || [];
    const n = lines.length, vals = new Array(n).fill(0), errs = new Array(n).fill(null), rules = new Array(n).fill(null);
    const keys = [...new Set(lines.filter(l => l.key).map(l => l.key))];
    let converged = false, total = 0;
    // one object for the whole run: it holds each line's value from the last pass until the line is worked out again
    const vars = Object.assign({}, base), prev = new Array(keys.length).fill(0);
    for (const k of keys) vars[k] = 0;
    for (let pass = 0; pass < 200; pass++) {
      total = 0;
      for (let i = 0; i < n; i++) {
        const l = lines[i];
        vars.total = total;
        let value = 0, error = null;
        const rule = l.effect === 'subtotal' ? null : {};
        try {
          value = l.effect === 'subtotal' ? total : lineValue(l, vars, a, rule);
          if (!Number.isFinite(value)) value = 0;
        } catch (e) { error = e.message; value = 0; }
        if (l.effect === 'add') total += value;
        else if (l.effect === 'subtract') total -= value;
        if (l.key) vars[l.key] = value;
        vals[i] = value; errs[i] = error; rules[i] = rule;
      }
      let diff = 0;
      for (let i = 0; i < keys.length; i++) { const x = vars[keys[i]]; diff = Math.max(diff, Math.abs(x - prev[i])); prev[i] = x; }
      if (pass > 0 && diff < 1e-6) { converged = true; break; }
      if (!keys.length) { converged = true; break; }
    }
    const out = lines.map((l, i) => Object.assign({}, l, { value: vals[i], amount: l.effect === 'subtract' ? -vals[i] : vals[i], error: errs[i], rule: rules[i] && Object.keys(rules[i]).length ? rules[i] : null }));
    const buckets = Object.fromEntries(BUCKETS.map(b => [b, 0]));
    let income = 0;
    for (const l of out) {
      if (l.effect !== 'add' && l.effect !== 'subtract') continue;
      if (l.bucket === 'income') income += l.effect === 'add' ? l.value : -l.value;
      else if (l.bucket in buckets) buckets[l.bucket] += l.effect === 'subtract' ? l.value : -l.value;
    }
    const errors = validate(scenario).concat(out.filter(l => l.error).map(l => (l.label || l.key) + ': ' + l.error));
    if (!converged) errors.push('The lines refer to each other in a loop that does not settle. Check the formulas.');
    return { net: total, income, buckets, lines: out, errors, converged };
  }

  // ---------- comparisons ----------
  /** A copy of a scenario with some values replaced. */
  function withValues(scenario, over) {
    return Object.assign({}, scenario, { values: (scenario.values || []).map(v => v.key in over ? Object.assign({}, v, { value: over[v.key] }) : v) });
  }
  /**
   * The scenario with the account's own figures: a value of kind 'input' takes the figure in the
   * profile ({ values: { key: number } }) when there is one, so facts about you hold in every scenario.
   */
  function applyProfile(scenario, profile) {
    const p = (profile && profile.values) || {}, over = {};
    for (const v of scenario.values || []) if (v.kind === 'input' && Object.prototype.hasOwnProperty.call(p, v.key) && Number.isFinite(+p[v.key])) over[v.key] = +p[v.key];
    return Object.keys(over).length ? withValues(scenario, over) : scenario;
  }
  const hasValue = (scenario, key) => (scenario.values || []).some(v => v.key === key);
  /** Books with a different income (excl. VAT); VAT and expenses keep their proportions. */
  const withIncome = (a, x) => Object.assign({}, a, { income: x, vat: a.income ? a.vat * x / a.income : 0 });
  /**
   * Books with one more expense of `amount` in `category`, of which `dedPct` % is deductible
   * (the VAT on it is left aside). Used to try expenses that are not in the books yet.
   */
  function withExpense(a, amount, category, dedPct) {
    const x = +amount || 0;
    if (!x) return a;
    const d = x * (dedPct == null || dedPct === '' ? 100 : +dedPct) / 100, cat = category || 'Other';
    const byCategory = Object.assign({}, a.byCategory);
    const was = byCategory[cat] || { amount: 0, deductible: 0 };
    byCategory[cat] = { amount: was.amount + x, deductible: was.deductible + d };
    return Object.assign({}, a, { byCategory, expenses: a.expenses + x, deductible: a.deductible + d });
  }
  /**
   * Run the scenario at a given income. For an employer-of-record scenario with a contract
   * salary, the salary is what changes (the employer's budget follows from it).
   */
  function runAt(scenario, a, x) {
    if (hasValue(scenario, 'contract_gross') && +((scenario.values.find(v => v.key === 'contract_gross') || {}).value) > 0) return run(withValues(scenario, { contract_gross: x }), a);
    return run(scenario, withIncome(a, x));
  }
  /**
   * The income (or, for a contract salary, the gross salary) that leaves `target` net a year.
   * Bisection: taxes rise with income, so the net does too. null when out of reach.
   */
  function solveIncome(scenario, a, target) {
    const net = x => runAt(scenario, a, x).net;
    let lo = 0, hi = Math.max(10000, target * 2);
    while (net(hi) < target) { hi *= 2; if (hi > 1e8) return null; }
    for (let i = 0; i < 50 && hi - lo > 0.5; i++) { const mid = (lo + hi) / 2; if (net(mid) < target) lo = mid; else hi = mid; }
    const r = runAt(scenario, a, hi);
    return { x: hi, income: r.income, net: r.net };
  }
  /**
   * The same books over the first `n` years: a company's year counter moves on, and a
   * special regime that is ticked ends after its `years`.
   */
  function overYears(scenario, a, n) {
    const out = [];
    for (let y = 1; y <= (n || 5); y++) {
      const over = {};
      if (hasValue(scenario, 'company_year')) over.company_year = y;
      for (const v of scenario.values || []) if (v.unit === 'yesno' && v.years && +v.value && y > v.years) over[v.key] = 0;
      out.push(run(withValues(scenario, over), a));
    }
    return out;
  }

  return { VAT_RULES, run, aggregate, estimate, withValues, applyProfile, withIncome, withExpense, runAt, solveIncome, overYears, progressive, band, compile, namesIn, num, validate, FormulaError, RESERVED, BUCKETS };
});
