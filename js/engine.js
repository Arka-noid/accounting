/*
 * Calculation engine.
 * Every model receives (params, inputs, situation) and returns
 *   { net, buckets: {soc, tax, fees, exp, retained}, lines: [...], notes: [...] }
 * Lines: { label, amount, kind: 'total'|'group'|undefined, src: [sourceKey], basis: 'text' }
 * All rates in params are percentages (20.5 means 20,5 %).
 * Brackets are arrays of [upperLimit|null, ratePct]; null means "no upper limit".
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- helpers ----------
  const progressive = (x, brackets) => {
    let prev = 0, t = 0;
    for (const [lim, rate] of brackets) {
      const top = lim == null ? Infinity : lim;
      if (x > prev) t += (Math.min(x, top) - prev) * rate / 100;
      prev = top;
    }
    return t;
  };
  const sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);
  const solve = (fn, start) => { let x = start; for (let i = 0; i < 300; i++) x = fn(x); return x; };
  const L = (label, amount, extra) => Object.assign({ label, amount }, extra || {});
  const T = (label, amount) => ({ label, amount, kind: 'total' });
  const G = (label) => ({ label, kind: 'group' });

  /** Aggregate the user's invoices and expenses for one year. */
  function aggregate(inputs) {
    const inv = inputs.invoices || [];
    const exp = inputs.expenses || [];
    const income = sum(inv, i => +i.amount || 0);
    const vat = sum(inv, i => (+i.amount || 0) * (+i.vat || 0) / 100);
    const e = exp.map(x => ({
      amount: +x.amount || 0,
      deductible: (+x.amount || 0) * (x.deductiblePct == null ? 100 : +x.deductiblePct) / 100,
      category: x.category === 'direct' ? 'direct' : 'structural',
      smart: x.smartReimbursed !== false
    }));
    const by = (f) => ({ spent: sum(e.filter(f), x => x.amount), deductible: sum(e.filter(f), x => x.deductible) });
    return {
      income, vat,
      spent: sum(e, x => x.amount),
      deductible: sum(e, x => x.deductible),
      structural: by(x => x.category === 'structural'),
      direct: by(x => x.category === 'direct'),
      smartReimbursable: sum(e.filter(x => x.smart), x => x.amount),
      smartNotReimbursed: sum(e.filter(x => !x.smart), x => x.amount)
    };
  }

  // ---------- Belgium ----------
  /** Belgian personal income tax on `base`, given other taxable income already taxed. */
  function beIncomeTax(base, p, s) {
    const exempt = p.exempt + (s.extraExempt || 0);
    const f = b => Math.max(progressive(b, p.brackets) - progressive(exempt, p.brackets), 0);
    const other = s.otherIncome || 0;
    return (f(base + other) - f(other)) * (1 + (s.communal ?? 7) / 100);
  }
  /** Belgian self-employed social contributions on net professional income R. */
  function beSocial(R, p) {
    const b = Math.max(R, p.socMinBase);
    const c = p.socRate1 / 100 * Math.min(b, p.socLimit1) + p.socRate2 / 100 * Math.max(0, Math.min(b, p.socLimit2) - p.socLimit1);
    return c * (1 + p.socFundFee / 100);
  }

  function be_smart(p, a, s) {
    const fee = a.income * p.smartFee / 100;
    const B = a.income - fee - a.smartReimbursable;
    const emp = B * p.employerPct / 100, hol = B * p.holidayPct / 100, ins = B * p.insurancePct / 100, cme = B * p.employmentPct / 100;
    const gross = B - emp - hol - ins - cme, brut = gross + hol, onss = brut * p.employeeSocPct / 100, imp = brut - onss;
    const tax = beIncomeTax(imp - Math.min(imp * p.flatExpPct / 100, p.flatExpCap), p, s);
    const net = imp - tax - a.smartNotReimbursed;
    return {
      net, buckets: { soc: emp + onss, tax, fees: fee + ins + cme, exp: a.spent, retained: 0 },
      lines: [
        T('Invoiced (excl. VAT)', a.income),
        G('Smart'), L('Smart fee (' + p.smartFee + ' %)', -fee, { src: ['smart'] }),
        G('Expenses reimbursed by Smart'), L('Reimbursable expenses (direct and structural)', -a.smartReimbursable, { src: ['smart'] }),
        T('Salary budget', B),
        G('Employer costs'),
        L('Employer social contributions', -emp, { src: ['smart'] }), L('Holiday pay reserve', -hol, { src: ['smart'] }),
        L('Insurance', -ins, { src: ['smart'] }), L('Employment contribution', -cme, { src: ['smart'] }),
        T('Gross salary', gross),
        G('Your pay'), L('Holiday pay, paid in advance', hol, { src: ['smart'] }), L('Employee social contributions', -onss, { src: ['smart'] }),
        T('Taxable', imp),
        L('Income tax, final estimate', -tax, { src: ['be_rates', 'be_prof'], basis: 'Art. 51 and 130–131 CIR 92' }),
        G('Expenses Smart does not reimburse'), L('Paid from your net, no tax saving', -a.smartNotReimbursed),
        T('You keep', net)
      ],
      notes: ['Monthly pay with ' + p.withholding + ' % withheld: ' + Math.round(imp * (1 - p.withholding / 100) / (s.months || 12)) + ' €']
    };
  }

  function be_selfemployed(p, a, s) {
    const flatLib = R => Math.min(progressive(R, p.flatBrackets), p.flatCap);
    const R = solve(R => a.income - p.accountant - (p.useFlatRate ? flatLib(R) : a.deductible) - beSocial(R, p), a.income);
    const soc = beSocial(R, p), tax = beIncomeTax(R, p, s);
    const net = a.income - p.accountant - a.spent - soc - tax;
    const expSrc = { src: ['be_prof'], basis: p.useFlatRate ? 'Flat-rate deduction used instead (art. 51 CIR 92)' : 'Real expenses, art. 49 CIR 92' };
    return {
      net, buckets: { soc, tax, fees: p.accountant, exp: a.spent, retained: 0 },
      lines: [
        T('Invoiced (excl. VAT)', a.income),
        G('Direct expenses'), L('Project costs', -a.direct.spent, expSrc),
        G('Structural expenses'), L('Fixed costs', -a.structural.spent, expSrc), L('Accountant', -p.accountant),
        G('Social security'), L('Social contributions incl. ' + p.socFundFee + ' % fund fee', -soc, { src: ['be_inasti'], basis: 'Royal Decree no. 38 of 1967, art. 12' }),
        T('Taxable income', R),
        G('Tax'), L('Income tax', -tax, { src: ['be_rates'], basis: 'Art. 130–131 CIR 92' }),
        T('You keep', net)
      ],
      notes: []
    };
  }

  function be_company(p, a, s) {
    const G_ = p.directorPay, year = s.companyYear || 3;
    const profit = a.income - a.spent - p.accountant - p.companyContribution - G_;
    const starter = year <= p.minPayExemptYears;
    const low = starter || G_ >= Math.min(p.minDirectorPay, profit);
    const isoc = profit <= 0 ? 0 : (low ? Math.min(profit, p.reducedBand) * p.reducedRate / 100 + Math.max(0, profit - p.reducedBand) * p.standardRate / 100 : profit * p.standardRate / 100);
    const after = Math.max(profit - isoc, 0), paid = after * p.payoutPct / 100, retained = after - paid;
    const divRate = year >= 3 ? p.divReduced : p.divStandard;
    const divTax = paid * divRate / 100, divNet = paid - divTax;
    const R = solve(R => G_ - beSocial(R, p), G_);
    const soc = beSocial(R, p), tax = beIncomeTax(R - Math.min(R * p.dirFlatPct / 100, p.dirFlatCap), p, s);
    const net = G_ - soc - tax + divNet;
    return {
      net, buckets: { soc, tax: tax + isoc + divTax, fees: p.accountant + p.companyContribution, exp: a.spent, retained },
      lines: [
        T('Invoiced (excl. VAT)', a.income),
        G('Expenses, paid by the company'), L('Direct', -a.direct.spent, { src: ['be_prof'], basis: 'Art. 49 CIR 92' }), L('Structural', -a.structural.spent, { src: ['be_prof'], basis: 'Art. 49 CIR 92' }),
        L('Accountant', -p.accountant), L('Company social contribution', -p.companyContribution, { src: ['be_cc'] }),
        G('Your pay'), L('Director pay', -G_, { src: ['be_reform'], basis: 'Minimum for the reduced rate: art. 215 CIR 92' }),
        T('Company profit', profit),
        L('Corporate tax (' + (low ? p.reducedRate + ' % on first ' + p.reducedBand + ' €' : p.standardRate + ' %') + ')', -isoc, { src: ['be_corp', 'be_p215'], basis: 'Art. 215 CIR 92' + (starter ? ' · starter exemption from minimum pay' : '') }),
        T('Profit after tax', after),
        L('Kept in the company (' + (100 - p.payoutPct) + ' %)', -retained),
        L('Dividend withholding (' + divRate + ' %, year ' + year + ')', -divTax, { src: ['be_prog'], basis: 'Art. 269 CIR 92' }),
        G('What reaches you'), L('Director pay', G_), L('Your social contributions', -soc, { src: ['be_inasti'] }),
        L('Your income tax', -tax, { src: ['be_rates', 'be_dir'], basis: 'Art. 51 and 130–131 CIR 92' }), L('Dividend received', divNet),
        T('You keep', net)
      ],
      notes: retained > 0 ? ['Kept in the company: ' + Math.round(retained) + ' € (not in "You keep")'] : []
    };
  }

  // ---------- Spain ----------
  function esIncomeTax(base, p, s) {
    const minimum = p.personalMinimum + esDescendants(s.descendants || 0, p);
    const scale = b => progressive(b, p.stateBrackets) + progressive(b, p.regionalBrackets);
    const f = b => Math.max(scale(b) - scale(minimum), 0);
    const other = s.otherIncome || 0;
    return f(base + other) - f(other);
  }
  function esDescendants(n, p) { let m = 0; for (let i = 0; i < n; i++) m += p.descendantMinimum[Math.min(i, p.descendantMinimum.length - 1)]; return m; }
  function esCuota(monthlyNet, p) {
    for (const [lim, base] of p.cuotaTable) if (lim == null || monthlyNet <= lim) return base * p.cuotaRate / 100 * 12;
    return 0;
  }

  function es_autonomo(p, a, s) {
    const pre = a.income - a.deductible - p.gestoria;
    const cuota = s.esStarter ? p.flatFeeMonthly * 12 : esCuota(Math.max(pre, 0) * (1 - p.ssGenericPct / 100) / 12, p);
    const rn = pre - cuota;
    const gdj = Math.min(Math.max(rn, 0) * p.difficultPct / 100, p.difficultCap);
    const base = Math.max(rn - gdj, 0);
    const tax = esIncomeTax(base, p, s);
    const net = a.income - a.spent - p.gestoria - cuota - tax;
    return {
      net, buckets: { soc: cuota, tax, fees: p.gestoria, exp: a.spent, retained: 0 },
      lines: [
        T('Invoiced (excl. IVA)', a.income),
        G('Direct expenses'), L('Project costs', -a.direct.spent, { src: ['es_eds'], basis: 'Deductible if linked to the activity' }),
        G('Structural expenses'), L('Fixed costs', -a.structural.spent, { src: ['es_eds'] }), L('Gestoría (accountant)', -p.gestoria),
        G('Social security (RETA)'),
        L(s.esStarter ? 'Cuota: tarifa plana' : 'Cuota by income band (' + p.cuotaRate + ' %)', -cuota, { src: ['es_ss', 'es_orden', 'es_cuota'], basis: 'Real Decreto-ley 13/2022 · Orden PJC/297/2026' }),
        T('Net yield (rendimiento neto)', rn),
        L('Hard-to-justify expenses (' + p.difficultPct + ' %, max. ' + p.difficultCap + ' €)', -gdj, { src: ['es_eds'], basis: 'Art. 30 RIRPF' }),
        T('Taxable base', base),
        G('Tax'), L('IRPF, state + regional scale', -tax, { src: ['es_irpf', 'es_auton'], basis: 'Art. 63 and 74 Ley 35/2006' }),
        T('You keep', net)
      ],
      notes: ['Your region sets half of the IRPF scale: edit "Regional scale" to match it.']
    };
  }

  function es_sl(p, a, s) {
    const G_ = p.directorPay, year = s.companyYear || 3;
    const cuota = p.adminCuotaBase * p.cuotaRate / 100 * 12;
    const profit = a.income - a.spent - p.gestoria - G_ - (p.companyPaysCuota ? cuota : 0);
    const isRate = year <= p.newCompanyYears;
    const is = profit <= 0 ? 0 : (isRate ? profit * p.newCompanyRate / 100 : progressive(profit, p.isBrackets));
    const after = Math.max(profit - is, 0), paid = after * p.payoutPct / 100, retained = after - paid;
    const divTax = progressive(paid, p.savingsBrackets), divNet = paid - divTax;
    // If the company pays the cuota it counts as salary in kind and is then deductible, so it cancels out.
    const work = Math.max(G_ - (p.companyPaysCuota ? 0 : cuota) - p.workExpenses, 0);
    const tax = esIncomeTax(work, p, s);
    const net = G_ - tax - (p.companyPaysCuota ? 0 : cuota) + divNet;
    return {
      net, buckets: { soc: cuota, tax: tax + is + divTax, fees: p.gestoria, exp: a.spent, retained },
      lines: [
        T('Invoiced (excl. IVA)', a.income),
        G('Expenses, paid by the company'), L('Direct', -a.direct.spent), L('Structural', -a.structural.spent), L('Gestoría (accountant)', -p.gestoria),
        G('Your pay'), L('Administrator salary', -G_),
        p.companyPaysCuota ? L('Your RETA cuota, paid by the company', -cuota, { src: ['es_cuota'] }) : null,
        T('Company profit', profit),
        L('Corporate tax (' + (isRate ? p.newCompanyRate + ' % new company' : 'micro-company scale') + ')', -is, { src: ['es_is', 'es_is2'], basis: 'Art. 29 Ley 27/2014 (LIS)' }),
        T('Profit after tax', after),
        L('Kept in the company (' + (100 - p.payoutPct) + ' %)', -retained),
        L('Tax on dividends (savings scale)', -divTax, { src: ['es_savings'], basis: 'Art. 66 and 76 Ley 35/2006' }),
        G('What reaches you'), L('Administrator salary', G_),
        p.companyPaysCuota ? null : L('Your RETA cuota (societario)', -cuota, { src: ['es_cuota'] }),
        L('IRPF on salary', -tax, { src: ['es_irpf'], basis: 'Art. 63 and 74 Ley 35/2006' }), L('Dividend received', divNet),
        T('You keep', net)
      ].filter(Boolean),
      notes: retained > 0 ? ['Kept in the company: ' + Math.round(retained) + ' € (not in "You keep")'] : []
    };
  }

  // ---------- Generic (any country) ----------
  function generic(p, a, s) {
    const flat = x => Math.min(x * p.flatDeductPct / 100, p.flatDeductCap);
    const pre = a.income - a.deductible - p.accountant;
    const socOf = R => Math.min(Math.max(R, p.socMinBase), p.socMaxBase) * p.socRate / 100 + p.socFixed;
    const R = p.socDeductible ? solve(R => pre - socOf(R), pre) : pre;
    const soc = socOf(R);
    const base = Math.max(R - flat(R) - p.allowance - (s.extraExempt || 0), 0);
    const other = s.otherIncome || 0;
    const tax = (progressive(base + other, p.brackets) - progressive(other, p.brackets)) * (1 + p.surchargePct / 100);
    const net = a.income - a.spent - p.accountant - soc - tax;
    return {
      net, buckets: { soc, tax, fees: p.accountant, exp: a.spent, retained: 0 },
      lines: [
        T('Invoiced (excl. VAT)', a.income),
        G('Expenses'), L('Direct', -a.direct.spent), L('Structural', -a.structural.spent), L('Accountant', -p.accountant),
        G('Social security'), L('Social contributions (' + p.socRate + ' %)', -soc),
        T('Taxable base', base),
        G('Tax'), L('Income tax', -tax),
        T('You keep', net)
      ],
      notes: ['Generic model: set the rates of your country in the template editor.']
    };
  }

  const MODELS = { be_smart, be_selfemployed, be_company, es_autonomo, es_sl, generic };

  // ---------- ETF investing: personal vs company ----------
  /**
   * Compares investing the same yearly company profit (after corporate tax) in ETFs
   *  - personally: the profit is paid out as a dividend first, then invested;
   *  - through the company: the company invests it, and pays it out at the end.
   * cfg: { country:'BE'|'ES', years, perYear, returnPct, divYieldPct, terPct, brokerFeeYear,
   *        tobPct, personalDivTaxPct, gainsTaxPct, gainsExemption, corpRatePct, extractRatePct, savingsBrackets }
   */
  function investProjection(cfg) {
    const es = cfg.country === 'ES';
    const tob = es ? 0 : cfg.tobPct / 100;
    const r = cfg.returnPct / 100, ter = cfg.terPct / 100, dy = cfg.divYieldPct / 100;
    const extract = amt => es ? progressive(amt, cfg.savingsBrackets) : amt * cfg.extractRatePct / 100;
    const sim = (company) => {
      let value = 0, basis = 0, taxes = 0, costs = 0, contributed = 0;
      const series = [];
      for (let y = 1; y <= cfg.years; y++) {
        let c = cfg.perYear;
        if (!company) { const t = extract(c); taxes += t; c -= t; }        // dividend taxed before you can invest it
        contributed += c;
        const buyTob = c * tob; costs += buyTob; value += c - buyTob; basis += c - buyTob;
        const div = value * dy;
        const divTax = company ? div * cfg.corpRatePct / 100 : (es ? progressive(div, cfg.savingsBrackets) : div * cfg.personalDivTaxPct / 100);
        taxes += divTax;
        value = value * (1 + r - ter - dy) + div - divTax; basis += div - divTax;
        costs += value * ter + cfg.brokerFeeYear; value -= cfg.brokerFeeYear;
        series.push(Math.max(value, 0));
      }
      const sellTob = value * tob; costs += sellTob;
      const sale = value - sellTob, gain = sale - basis;
      let gainTax;
      if (company) gainTax = Math.max(gain, 0) * cfg.corpRatePct / 100;
      else gainTax = es ? progressive(Math.max(gain, 0), cfg.savingsBrackets) : Math.max(gain - cfg.gainsExemption, 0) * cfg.gainsTaxPct / 100;
      let final = sale - gainTax, extractTax = 0;
      if (company) { extractTax = extract(final); final -= extractTax; }
      taxes += gainTax + extractTax;
      return { series, valueBeforeSale: value, gain, gainTax, extractTax, taxes, costs, contributed, final };
    };
    return { personal: sim(false), company: sim(true), paidIn: cfg.perYear * cfg.years };
  }

  /** Run one template on the inputs. */
  function run(template, inputs, situation) {
    const model = MODELS[template.model];
    if (!model) throw new Error('Unknown model: ' + template.model);
    const a = aggregate(inputs);
    const r = model(template.params, a, situation || {});
    r.income = a.income; r.vat = a.vat; r.spent = a.spent;
    return r;
  }

  return { run, aggregate, progressive, beIncomeTax, beSocial, esIncomeTax, esCuota, investProjection, MODELS };
});
