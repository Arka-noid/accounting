/*
 * Ready-made scenarios, written as line items for engine.js.
 * Every preset can be edited, duplicated and reset in the app. Values are for 2026 income.
 * Sources: k = 'official' (government, parliament), 'provider' (the organisation's own documents), 'secondary'.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Presets = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SOURCES = {
    smart_contrib: { t: 'Smart: how the pooled contributions are calculated', u: 'https://smartbe.be/fr/nos-services/modele-economique/quelles-sont-les-contributions-mutualisees-et-comment-sont-elles-calculees/', k: 'provider' },
    smart_example: { t: 'Smart: worked example, 1 000 € invoiced (Les chiffres 2022)', u: 'https://smartbe.be/wp-content/uploads/2023/09/20230612_SmartBE-Atelier-Chiffres.pdf', k: 'provider' },
    smart_guide: { t: 'Smart: practical guide to contracts (expenses, withholding table)', u: 'https://smartbe.be/ressources/documents/GuidePratiqueContrats_FR.pdf', k: 'provider' },
    smart_brochure: { t: 'Smart: member brochure 2024 (cooperative share)', u: 'https://smartbe.be/wp-content/uploads/2024/02/smart_brochure_utilisateurs_FR_2024_WEB.pdf', k: 'provider' },
    be_rates: { t: 'FPS Finance: tax rates', u: 'https://fin.belgium.be/fr/particuliers/declaration-impot/revenus/taux-imposition', k: 'official' },
    be_prof: { t: 'FPS Finance: professional income and expenses', u: 'https://fin.belgium.be/fr/particuliers/declaration-impot/revenus/revenus-professionnels', k: 'official' },
    be_reform: { t: 'Chamber: income tax reform (Doc. 56 1243)', u: 'https://www.dekamer.be/FLWB/PDF/56/1243/56K1243011.pdf', k: 'official' },
    be_inasti: { t: 'FPS Social Security / INASTI: 2026 contribution table', u: 'https://socialsecurity.belgium.be/sites/default/files/content/docs/fr/elaboration-politique-sociale/independants/note_de_cotisations_2026_tableau_fr.pdf', k: 'official' },
    be_prog: { t: 'Chamber: Programme Law of 30 May 2026 (Doc. 56 1378)', u: 'https://www.lachambre.be/FLWB/Pdf/56/1378/56K1378027.pdf', k: 'official' },
    be_corp: { t: 'belgium.be: corporate tax', u: 'https://www.belgium.be/fr/economie/entreprise/fiscalite_et_comptabilite/impots_des_societes', k: 'official' },
    be_p215: { t: 'Partena: art. 215 conditions', u: 'https://www.partena-professional.be/fr/node/22729', k: 'secondary' },
    be_dir: { t: 'Billy: director flat-rate expenses', u: 'https://billy.tech/guide/fiscalite/frais-professionnels/frais-forfaitaires-dirigeant/', k: 'secondary' },
    be_cc: { t: 'Partena: 2026 company contribution', u: 'https://www.partena-professional.be/fr/node/22547', k: 'secondary' },
    es_ss: { t: 'Seguridad Social: 2026 RETA quota simulator', u: 'https://portal.seg-social.gob.es/wps/portal/importass/importass/tramites/simuladorRETAPublico/inicio/', k: 'official' },
    es_orden: { t: 'BOE: Orden PJC/297/2026 (2026 contribution rules)', u: 'https://boe.es/buscar/pdf/2026/BOE-A-2026-7296-consolidado.pdf', k: 'official' },
    es_cuota: { t: 'Declarando: 2026 RETA bases and rates', u: 'https://declarando.es/tramites-autonomo/bases-cotizacion', k: 'secondary' },
    es_eds: { t: 'AEAT: estimación directa simplificada', u: 'https://sede.agenciatributaria.gob.es/Sede/Ayuda/25Presentacion/100/7_4_2.html', k: 'official' },
    es_irpf: { t: 'Wolters Kluwer: IRPF 2026 brackets', u: 'https://www.wolterskluwer.com/es-es/expert-insights/tramos-retenciones-irpf-2026-novedades', k: 'secondary' },
    es_auton: { t: 'Hacienda: regional taxation measures 2026', u: 'https://www.hacienda.gob.es/sgfal/financiacionterritorial/autonomica/capitulo-i-tributacion-autonomica-2026.pdf', k: 'official' },
    es_is: { t: 'AEAT: corporate tax rates', u: 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/manual-sociedades-2025/principales-novedades-impuesto-sobre-sociedades-2025/tipos-gravamen.html', k: 'official' },
    es_savings: { t: 'Guía Fiscal: 2026 savings scale', u: 'https://guiafiscal.es/irpf/tramos-irpf/', k: 'secondary' }
  };

  // ---------- builders ----------
  const V = (key, label, value, unit) => ({ key, label, value, unit: unit || '€' });
  const line = (effect, key, label, bucket, calc, extra) => Object.assign({ key, label, effect, bucket, calc }, extra || {});
  const add = (...a) => line('add', ...a);
  const sub = (...a) => line('subtract', ...a);
  const info = (key, label, calc, extra) => line('info', key, label, 'none', calc, extra);
  const subtotal = (key, label, extra) => line('subtotal', key, label, 'none', { type: 'subtotal' }, extra);
  const data = (source, field, categories, exclude) => ({ type: 'data', source, field: field || 'amount', categories: categories || [], exclude: !!exclude });
  const fixed = amount => ({ type: 'fixed', amount, per: 'year' });
  const pct = (rate, base, more) => Object.assign({ type: 'percent', rate, base }, more || {});
  const scale = (base, brackets, more) => Object.assign({ type: 'scale', mode: 'progressive', base, brackets }, more || {});
  const fx = expr => ({ type: 'formula', expr });
  const invoiced = () => add('invoiced', 'Invoiced (excl. VAT)', 'income', data('income'));
  const keep = () => subtotal('you_keep', 'You keep', { result: true });
  const nondeductible = () => sub('nondeductible', 'Non-deductible part of expenses', 'expenses', data('expenses', 'nondeductible'), { hideZero: true });

  // Shared Belgian and Spanish rules
  const BE_TAX = [[16720, 25], [29510, 40], [51070, 45], [null, 50]];
  const BE_SOC = [[75024.54, 20.5], [110562.42, 14.16], [null, 0]];
  const BE_PERSONAL = () => [
    V('exempt', 'Tax-free amount', 11180), V('extra_exempt', 'Extra tax-free amount (children, disability)', 0),
    V('communal', 'Municipal surcharge', 7, '%'), V('other_income', 'Other taxable income this year (salary, pension)', 0)
  ];
  const beIncomeTax = (key, label, base, src) => sub(key, label, 'tax',
    scale(base, BE_TAX, { allowance: 'exempt + extra_exempt', stackOn: 'other_income', surcharge: 'communal' }),
    { sources: src || ['be_rates'], note: 'Art. 130–131 CIR 92. Other taxable income is added below this income, so it raises your rate.' });
  const ES_STATE = [[12450, 9.5], [20200, 12], [35200, 15], [60000, 18.5], [300000, 22.5], [null, 24.5]];
  const ES_REGION = [[12450, 9.5], [20200, 12], [35200, 15], [60000, 18.5], [null, 22.5]];
  const ES_PERSONAL = () => [
    V('personal_minimum', 'Personal minimum', 5550), V('children', 'Children under 25 living with you', 0, ''),
    V('child_min_1', 'Minimum, 1st child', 2400), V('child_min_2', 'Minimum, 2nd child', 2700), V('child_min_3', 'Minimum, 3rd child', 4000), V('child_min_4', 'Minimum, 4th child and next', 4500),
    V('other_income', 'Other taxable income this year', 0)
  ];
  const esFamily = () => info('family_minimum', 'Personal and family minimum', fx('personal_minimum + child_min_1 * min(children, 1) + child_min_2 * min(max(children - 1, 0), 1) + child_min_3 * min(max(children - 2, 0), 1) + child_min_4 * max(children - 3, 0)'));
  const esIrpf = base => [
    sub('irpf_state', 'IRPF, state scale', 'tax', scale(base, ES_STATE, { allowance: 'family_minimum', stackOn: 'other_income' }), { sources: ['es_irpf'], note: 'Art. 63 Ley 35/2006' }),
    sub('irpf_regional', 'IRPF, regional scale', 'tax', scale(base, ES_REGION, { allowance: 'family_minimum', stackOn: 'other_income' }), { sources: ['es_auton'], note: 'Art. 74 Ley 35/2006. Your region sets this half: edit the brackets to match it.' })
  ];

  const PRESETS = [
    {
      id: 'be-smart', group: 'Belgium', name: 'Smart (Belgium)',
      description: 'Employee of the Smart cooperative: Smart invoices your clients and pays you a salary. Rules from Smart\'s own guide; employee contract (not artistic).',
      values: [
        V('smart_fee_pct', 'Smart fixed contribution', 6.5, '%'),
        V('multiplier', 'Salary budget ÷ gross salary (1.55 employee, 1.57 artistic, 1.09 student)', 1.55, '×'),
        V('employee_soc_pct', 'Employee social contributions', 13.07, '%'),
        V('flat_exp_pct', 'Flat-rate professional expenses', 30, '%'), V('flat_exp_cap', 'Flat-rate expenses cap', 6070),
        V('coop_share', 'Cooperative share per year (refundable)', 30),
        ...BE_PERSONAL()
      ],
      lines: [
        invoiced(),
        sub('smart_fee', 'Smart contribution on what you invoice', 'fees', pct('smart_fee_pct', 'invoiced'), { sources: ['smart_contrib'], note: 'Fixed contribution of 6.5 % of revenue excl. VAT (pillar 1).' }),
        sub('reimbursed', 'Expenses Smart reimburses', 'expenses', data('expenses', 'amount', ['Home office'], true), { sources: ['smart_guide'], note: 'Paid back from your activity budget, tax-free, on receipts or flat rates. Pick the categories Smart reimburses in this line.' }),
        subtotal('salary_budget', 'Salary budget (budget emploi)'),
        sub('employer_costs', 'Employer contributions and Smart\'s margin', 'social', fx('salary_budget - salary_budget / multiplier'), { sources: ['smart_contrib', 'smart_example'], note: 'Smart sets the salary budget at gross salary × 1.55. The difference pays employer social contributions; what is left over is pooled (pillar 2, about 8 % of revenue on average).' }),
        subtotal('gross', 'Gross salary'),
        sub('employee_soc', 'Employee social contributions', 'social', pct('employee_soc_pct', 'gross'), { sources: ['smart_example'] }),
        subtotal('taxable', 'Taxable salary'),
        beIncomeTax('income_tax', 'Income tax for the year (estimate)', 'taxable - min(taxable * flat_exp_pct / 100, flat_exp_cap)', ['be_rates', 'be_prof']),
        info('withholding_rate', 'Withholding rate Smart suggests', { type: 'scale', mode: 'band', base: '(taxable + other_income) / 12', brackets: [[1000, 11.11], [1200, 12], [1300, 13], [1500, 15], [1700, 17], [1900, 20], [2000, 21], [2250, 24], [3000, 29], [3500, 32], [4000, 34], [5000, 37], [6000, 40], [8000, 42], [null, 44]] }, { display: 'percent', sources: ['smart_guide'], note: 'From Smart\'s table, by average monthly taxable income from all sources. The withholding is an advance: the tax line above is what you finally owe.' }),
        info('withheld_month', 'Withheld from each monthly salary', fx('taxable / 12 * withholding_rate / 100')),
        sub('not_reimbursed', 'Expenses Smart does not reimburse', 'expenses', data('expenses', 'amount', ['Home office']), { hideZero: true, note: 'Paid from your net salary, with no tax saving.' }),
        sub('coop', 'Smart cooperative share', 'fees', fixed('coop_share'), { sources: ['smart_brochure'], note: '30 € a year, refunded at cost when you leave the cooperative.' }),
        keep()
      ]
    },
    {
      id: 'be-self', group: 'Belgium', name: 'Self-employed (Belgium)',
      description: 'Self-employed as a main activity (indépendant à titre principal), single person.',
      values: [
        V('accountant', 'Accountant per year', 1500),
        V('use_flat_rate', 'Use the flat-rate deduction instead of real expenses (1 = yes)', 0, ''), V('flat_cap', 'Flat-rate deduction cap', 5340),
        V('soc_min_base', 'Minimum income base for social contributions', 17374.08), V('soc_fund_fee', 'Social fund management fee', 4.05, '%'),
        ...BE_PERSONAL()
      ],
      lines: [
        invoiced(),
        sub('prof_expenses', 'Professional expenses (deductible part)', 'expenses', data('expenses', 'deductible'), { sources: ['be_prof'], note: 'Real expenses, art. 49 CIR 92.' }),
        sub('accountant_fee', 'Accountant', 'fees', fixed('accountant')),
        sub('social', 'Social contributions (incl. fund fee)', 'social', scale('max(taxable_income, soc_min_base)', BE_SOC, { surcharge: 'soc_fund_fee' }), { sources: ['be_inasti'], note: '20.5 % up to the first threshold, 14.16 % up to the second, on your taxable income (Royal Decree no. 38 of 1967, art. 12).' }),
        info('flat_rate', 'Flat-rate deduction', scale('if(use_flat_rate, taxable_income, 0)', [[7720, 28.7], [15340, 10], [25530, 5], [null, 3]], { cap: 'flat_cap' }), { hideZero: true, sources: ['be_prof'], note: 'Art. 51 CIR 92. Used instead of real expenses when "use flat rate" is 1.' }),
        info('taxable_income', 'Taxable income', fx('invoiced - accountant_fee - if(use_flat_rate, flat_rate, prof_expenses) - social')),
        beIncomeTax('income_tax', 'Income tax', 'taxable_income'),
        nondeductible(),
        keep()
      ]
    },
    {
      id: 'be-srl', group: 'Belgium', name: 'Company SRL (Belgium)',
      description: 'One-person SRL that pays you a director salary and pays out the rest as dividends.',
      values: [
        V('director_pay', 'Director pay per year', 51000), V('accountant', 'Accountant per year', 3500), V('company_contribution', 'Company social contribution', 393),
        V('payout_pct', 'Profit paid out as dividends', 100, '%'), V('company_year', 'Financial year of the company', 3, ''),
        V('reduced_rate', 'Reduced corporate tax rate', 20, '%'), V('reduced_band', 'Reduced rate applies up to', 100000), V('standard_rate', 'Standard corporate tax rate', 25, '%'),
        V('min_director_pay', 'Minimum director pay for the reduced rate', 51000), V('min_pay_exempt_years', 'New company: years exempt from the minimum pay', 4, ''),
        V('div_reduced', 'Dividend withholding from year 3 (VVPRbis)', 18, '%'), V('div_standard', 'Dividend withholding, years 1–2', 30, '%'),
        V('dir_flat_pct', 'Director flat-rate expenses', 3, '%'), V('dir_flat_cap', 'Director flat-rate cap', 3200),
        V('soc_min_base', 'Minimum income base for social contributions', 17374.08), V('soc_fund_fee', 'Social fund management fee', 4.05, '%'),
        ...BE_PERSONAL()
      ],
      lines: [
        invoiced(),
        sub('company_expenses', 'Expenses paid by the company', 'expenses', data('expenses'), { sources: ['be_prof'], note: 'Art. 49 CIR 92.' }),
        sub('accountant_fee', 'Accountant', 'fees', fixed('accountant')),
        sub('company_contrib', 'Company social contribution', 'fees', fixed('company_contribution'), { sources: ['be_cc'] }),
        sub('director_pay_out', 'Director pay (paid to you)', 'none', fixed('director_pay'), { sources: ['be_reform'], note: 'Minimum for the reduced rate: art. 215 CIR 92.' }),
        subtotal('company_profit', 'Company profit'),
        info('reduced_ok', 'Reduced corporate tax rate applies', fx('or(company_year <= min_pay_exempt_years, director_pay >= min(min_director_pay, company_profit))'), { display: 'yesno', sources: ['be_p215'] }),
        sub('corporate_tax', 'Corporate tax', 'tax', fx('if(company_profit <= 0, 0, if(reduced_ok, min(company_profit, reduced_band) * reduced_rate / 100 + max(company_profit - reduced_band, 0) * standard_rate / 100, company_profit * standard_rate / 100))'), { sources: ['be_corp', 'be_p215'], note: 'Art. 215 CIR 92.' }),
        subtotal('after_tax', 'Profit after corporate tax'),
        sub('retained', 'Kept in the company', 'retained', fx('max(after_tax, 0) * (100 - payout_pct) / 100'), { hideZero: true }),
        sub('dividend_tax', 'Withholding tax on dividends', 'tax', fx('max(after_tax, 0) * payout_pct / 100 * if(company_year >= 3, div_reduced, div_standard) / 100'), { sources: ['be_prog'], note: 'Art. 269 CIR 92.' }),
        add('director_pay_in', 'Director pay received', 'none', fixed('director_pay')),
        sub('director_social', 'Your social contributions', 'social', scale('max(director_pay - director_social, soc_min_base)', BE_SOC, { surcharge: 'soc_fund_fee' }), { sources: ['be_inasti'] }),
        info('director_taxable', 'Your taxable pay', fx('director_pay - director_social')),
        beIncomeTax('director_tax', 'Your income tax', 'director_taxable - min(director_taxable * dir_flat_pct / 100, dir_flat_cap)', ['be_rates', 'be_dir']),
        keep()
      ]
    },
    {
      id: 'es-autonomo', group: 'Spain', name: 'Autónomo (Spain)',
      description: 'Self-employed in Spain, simplified direct estimation (estimación directa simplificada).',
      values: [
        V('gestoria', 'Gestoría (accountant) per year', 900), V('cuota_rate', 'RETA contribution rate', 31.5, '%'), V('ss_generic_pct', 'Generic deduction for the RETA band', 7, '%'),
        V('tarifa_plana', 'Tarifa plana, new autónomo (1 = yes)', 0, ''), V('flat_fee_monthly', 'Tarifa plana per month', 88.64),
        V('difficult_pct', 'Hard-to-justify expenses', 5, '%'), V('difficult_cap', 'Hard-to-justify cap', 2000),
        ...ES_PERSONAL()
      ],
      lines: [
        invoiced(),
        sub('prof_expenses', 'Professional expenses (deductible part)', 'expenses', data('expenses', 'deductible'), { sources: ['es_eds'] }),
        sub('gestoria_fee', 'Gestoría (accountant)', 'fees', fixed('gestoria')),
        subtotal('before_ss', 'Before social security'),
        info('reta_base', 'RETA minimum base for your income band (monthly)', { type: 'scale', mode: 'band', base: 'max(before_ss, 0) * (1 - ss_generic_pct / 100) / 12', brackets: [[670, 653.59], [900, 718.95], [1166.70, 849.67], [1300, 950.98], [1500, 960.78], [1700, 960.78], [1850, 1143.79], [2030, 1209.15], [2330, 1274.51], [2760, 1356.21], [3190, 1437.91], [3620, 1519.61], [4050, 1601.31], [6000, 1732.03], [null, 1928.10]] }, { sources: ['es_cuota', 'es_orden'] }),
        sub('cuota', 'RETA cuota', 'social', fx('if(tarifa_plana, flat_fee_monthly * 12, reta_base * cuota_rate / 100 * 12)'), { sources: ['es_ss', 'es_orden'], note: 'Real Decreto-ley 13/2022 · Orden PJC/297/2026.' }),
        subtotal('net_yield', 'Net yield (rendimiento neto)'),
        info('hard_to_justify', 'Hard-to-justify expenses', fx('min(max(net_yield, 0) * difficult_pct / 100, difficult_cap)'), { sources: ['es_eds'], note: 'Art. 30 RIRPF.' }),
        info('tax_base', 'Taxable base', fx('max(net_yield - hard_to_justify, 0)')),
        esFamily(),
        ...esIrpf('tax_base'),
        nondeductible(),
        keep()
      ]
    },
    {
      id: 'es-sl', group: 'Spain', name: 'Company SL (Spain)',
      description: 'One-person SL that pays you an administrator salary plus dividends. Micro-company corporate tax scale.',
      values: [
        V('director_pay', 'Administrator salary per year', 30000), V('gestoria', 'Gestoría (accountant) per year', 1800),
        V('admin_cuota_base', 'RETA base for company administrators (monthly)', 1000), V('cuota_rate', 'RETA contribution rate', 31.5, '%'),
        V('company_pays_cuota', 'The company pays your RETA cuota (1 = yes)', 1, ''), V('work_expenses', 'Other deductible work expenses', 2000),
        V('payout_pct', 'Profit paid out as dividends', 100, '%'), V('company_year', 'Financial year of the company', 3, ''),
        V('new_company_rate', 'Corporate tax, new company', 15, '%'), V('new_company_years', 'New-company rate applies for years', 2, ''),
        ...ES_PERSONAL()
      ],
      lines: [
        invoiced(),
        sub('company_expenses', 'Expenses paid by the company', 'expenses', data('expenses')),
        sub('gestoria_fee', 'Gestoría (accountant)', 'fees', fixed('gestoria')),
        sub('director_pay_out', 'Administrator salary (paid to you)', 'none', fixed('director_pay')),
        info('cuota_yearly', 'RETA cuota for administrators, per year', fx('admin_cuota_base * cuota_rate / 100 * 12'), { sources: ['es_cuota'] }),
        sub('cuota_company', 'Your RETA cuota, paid by the company', 'social', fx('if(company_pays_cuota, cuota_yearly, 0)'), { hideZero: true }),
        subtotal('company_profit', 'Company profit'),
        sub('is_new', 'Corporate tax, new-company rate', 'tax', pct('if(company_year <= new_company_years, new_company_rate, 0)', 'max(company_profit, 0)'), { hideZero: true, sources: ['es_is'], note: 'Art. 29 Ley 27/2014 (LIS).' }),
        sub('is_scale', 'Corporate tax, micro-company scale', 'tax', scale('if(company_year <= new_company_years, 0, max(company_profit, 0))', [[50000, 19], [null, 21]]), { hideZero: true, sources: ['es_is'], note: 'Art. 29 Ley 27/2014 (LIS).' }),
        subtotal('after_tax', 'Profit after corporate tax'),
        sub('retained', 'Kept in the company', 'retained', fx('max(after_tax, 0) * (100 - payout_pct) / 100'), { hideZero: true }),
        sub('dividend_tax', 'Tax on dividends (savings scale)', 'tax', scale('max(after_tax, 0) * payout_pct / 100', [[6000, 19], [50000, 21], [200000, 23], [300000, 27], [null, 30]]), { sources: ['es_savings'], note: 'Art. 66 and 76 Ley 35/2006.' }),
        add('director_pay_in', 'Administrator salary received', 'none', fixed('director_pay')),
        sub('cuota_personal', 'Your RETA cuota', 'social', fx('if(company_pays_cuota, 0, cuota_yearly)'), { hideZero: true }),
        esFamily(),
        info('salary_base', 'Taxable salary', fx('max(director_pay - cuota_personal - work_expenses, 0)')),
        ...esIrpf('salary_base'),
        keep()
      ]
    },
    {
      id: 'generic', group: 'Other', name: 'Any country (generic)',
      description: 'A simple model for any country: social contributions as a percentage, an income tax scale and a tax-free allowance. The values are examples: replace them with your country\'s rules.',
      values: [
        V('accountant', 'Accountant per year', 1000), V('soc_rate', 'Social contributions', 20, '%'), V('soc_fixed', 'Fixed social contribution per year', 0),
        V('soc_min_base', 'Minimum base for social contributions', 0), V('soc_max_base', 'Maximum base for social contributions', 100000),
        V('flat_pct', 'Flat-rate expense deduction', 0, '%'), V('flat_cap', 'Flat-rate deduction cap', 0),
        V('allowance', 'Tax-free allowance', 10000), V('surcharge', 'Local surcharge on income tax', 0, '%'), V('other_income', 'Other taxable income this year', 0)
      ],
      lines: [
        invoiced(),
        sub('prof_expenses', 'Expenses (deductible part)', 'expenses', data('expenses', 'deductible')),
        sub('accountant_fee', 'Accountant', 'fees', fixed('accountant')),
        sub('social', 'Social contributions', 'social', pct('soc_rate', 'taxable_income', { minBase: 'soc_min_base', maxBase: 'soc_max_base' })),
        sub('social_fixed', 'Fixed social contribution', 'social', fixed('soc_fixed'), { hideZero: true }),
        subtotal('taxable_income', 'Taxable income'),
        sub('income_tax', 'Income tax', 'tax', scale('max(taxable_income - min(taxable_income * flat_pct / 100, flat_cap) - allowance, 0)', [[20000, 20], [50000, 35], [null, 45]], { stackOn: 'other_income', surcharge: 'surcharge' })),
        nondeductible(),
        keep()
      ]
    }
  ];

  /** A new scenario to build from scratch. */
  const blank = () => ({
    name: 'My scenario', group: 'My scenarios', description: '',
    values: [V('tax_rate', 'Tax rate', 25, '%')],
    lines: [
      invoiced(),
      sub('expenses_paid', 'Expenses', 'expenses', data('expenses')),
      subtotal('profit', 'Profit'),
      sub('income_tax', 'Tax', 'tax', pct('tax_rate', 'profit')),
      keep()
    ]
  });

  const clone = o => JSON.parse(JSON.stringify(o));
  return {
    SOURCES,
    presets: () => clone(PRESETS).map(p => Object.assign(p, { preset: p.id, edited: false })),
    preset: id => { const p = PRESETS.find(x => x.id === id); return p ? Object.assign(clone(p), { preset: p.id, edited: false }) : null; },
    blank
  };
});
