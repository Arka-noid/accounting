/*
 * Default templates. Each template = a model (the calculation logic in engine.js)
 * + editable parameters. Users can edit, duplicate, export and import templates in the app.
 * Rates are percentages. Brackets: [[upperLimit|null, ratePct], ...].
 * Values valid for income year 2026 unless stated otherwise. Check before relying on them.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Templates = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Sources shown next to calculation lines. o = official source. */
  const SOURCES = {
    smart: { t: 'Your Smart simulation (10 Dec 2026)', u: null, o: false },
    be_rates: { t: 'FPS Finance: tax rates', u: 'https://fin.belgium.be/fr/particuliers/declaration-impot/revenus/taux-imposition', o: true },
    be_prof: { t: 'FPS Finance: professional income and expenses', u: 'https://fin.belgium.be/fr/particuliers/declaration-impot/revenus/revenus-professionnels', o: true },
    be_reform: { t: 'Chamber: income tax reform (Doc. 56 1243)', u: 'https://www.dekamer.be/FLWB/PDF/56/1243/56K1243011.pdf', o: true },
    be_inasti: { t: 'FPS Social Security / INASTI: 2026 contribution table', u: 'https://socialsecurity.belgium.be/sites/default/files/content/docs/fr/elaboration-politique-sociale/independants/note_de_cotisations_2026_tableau_fr.pdf', o: true },
    be_prog: { t: 'Chamber: Programme Law of 30 May 2026 (Doc. 56 1378)', u: 'https://www.lachambre.be/FLWB/Pdf/56/1378/56K1378027.pdf', o: true },
    be_corp: { t: 'belgium.be: corporate tax', u: 'https://www.belgium.be/fr/economie/entreprise/fiscalite_et_comptabilite/impots_des_societes', o: true },
    be_p215: { t: 'Partena: art. 215 conditions', u: 'https://www.partena-professional.be/fr/node/22729', o: false },
    be_dir: { t: 'Billy: director flat-rate expenses', u: 'https://billy.tech/guide/fiscalite/frais-professionnels/frais-forfaitaires-dirigeant/', o: false },
    be_cc: { t: 'Partena: 2026 company contribution', u: 'https://www.partena-professional.be/fr/node/22547', o: false },
    be_cgt: { t: 'FPS Finance: capital gains tax', u: 'https://fin.belgium.be/fr/particuliers/declaration-impot/revenus/taxe-plus-values', o: true },
    be_tob_rates: { t: 'Wikifin (FSMA): TOB rates', u: 'https://www.wikifin.be/fr/thematiques/epargner-et-investir/questions-cles/la-fiscalite-de-lepargne-et-des-placements', o: true },
    be_tob_foreign: { t: 'FPS Finance: TOB with a foreign broker', u: 'https://fin.belgium.be/fr/particuliers/international/revenus-comptes-etrangers/taxe-operations-bourse', o: true },
    be_cpc: { t: 'National Bank: declaring foreign accounts', u: 'https://www.nbb.be/en/central-credit-registers/central-point-contact-accounts-and-financial-contracts-cpc/submission-0', o: true },
    be_rdt: { t: 'KBC: investing through your company', u: 'https://www.kbc.be/private-banking/fr/entreprendre/DBI-bevek.html', o: false },
    es_ss: { t: 'Seguridad Social: 2026 RETA quota simulator', u: 'https://portal.seg-social.gob.es/wps/portal/importass/importass/tramites/simuladorRETAPublico/inicio/', o: true },
    es_orden: { t: 'BOE: Orden PJC/297/2026 (2026 contribution rules)', u: 'https://boe.es/buscar/pdf/2026/BOE-A-2026-7296-consolidado.pdf', o: true },
    es_cuota: { t: 'Declarando: 2026 RETA bases and rates', u: 'https://declarando.es/tramites-autonomo/bases-cotizacion', o: false },
    es_eds: { t: 'AEAT: estimación directa simplificada', u: 'https://sede.agenciatributaria.gob.es/Sede/Ayuda/25Presentacion/100/7_4_2.html', o: true },
    es_irpf: { t: 'Wolters Kluwer: IRPF 2026 brackets', u: 'https://www.wolterskluwer.com/es-es/expert-insights/tramos-retenciones-irpf-2026-novedades', o: false },
    es_auton: { t: 'Hacienda: regional taxation measures 2026', u: 'https://www.hacienda.gob.es/sgfal/financiacionterritorial/autonomica/capitulo-i-tributacion-autonomica-2026.pdf', o: true },
    es_is: { t: 'AEAT: corporate tax rates', u: 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/manual-sociedades-2025/principales-novedades-impuesto-sobre-sociedades-2025/tipos-gravamen.html', o: true },
    es_is2: { t: 'administracion.gob.es: corporate tax', u: 'https://administracion.gob.es/ca/tu-espacio-europeo/derechos-obligaciones/empresas/impuestos/sociedades/info-general', o: true },
    es_savings: { t: 'Guía Fiscal: 2026 savings scale', u: 'https://guiafiscal.es/irpf/tramos-irpf/', o: false }
  };

  /** Field definitions per model, used to draw the template editor. */
  const F = (key, label, type, help) => ({ key, label, type: type || 'num', help });
  const BE_TAX = [
    F('brackets', 'Income tax brackets (€, %)', 'brackets', 'Art. 130 CIR 92'),
    F('exempt', 'Tax-free amount (€)', 'eur', 'Art. 131 CIR 92: 11.180 € current law, 11.550 € with the reform')
  ];
  const BE_SOC = [
    F('socRate1', 'Social contributions, first band (%)', 'pct'), F('socLimit1', 'First band up to (€)', 'eur'),
    F('socRate2', 'Social contributions, second band (%)', 'pct'), F('socLimit2', 'Second band up to (€)', 'eur'),
    F('socMinBase', 'Minimum income base (€)', 'eur'), F('socFundFee', 'Social fund management fee (%)', 'pct')
  ];
  const ES_TAX = [
    F('stateBrackets', 'IRPF state scale (€, %)', 'brackets'), F('regionalBrackets', 'IRPF regional scale (€, %)', 'brackets', 'Set to your region'),
    F('personalMinimum', 'Personal minimum (€)', 'eur'), F('descendantMinimum', 'Minimum per child: 1st, 2nd, 3rd, 4th+ (€)', 'list')
  ];
  const SCHEMAS = {
    be_smart: [F('smartFee', 'Smart fee (% of invoiced)', 'pct'), F('employerPct', 'Employer contributions (% of budget)', 'pct'), F('holidayPct', 'Holiday pay reserve (% of budget)', 'pct'), F('insurancePct', 'Insurance (% of budget)', 'pct'), F('employmentPct', 'Employment contribution (% of budget)', 'pct'), F('employeeSocPct', 'Employee social contributions (% of gross)', 'pct'), F('flatExpPct', 'Employee flat-rate expenses (%)', 'pct'), F('flatExpCap', 'Flat-rate expenses cap (€)', 'eur'), F('withholding', 'Monthly withholding tax (%)', 'pct'), ...BE_TAX],
    be_selfemployed: [F('accountant', 'Accountant per year (€)', 'eur'), F('useFlatRate', 'Use the flat-rate deduction instead of real expenses', 'bool'), F('flatBrackets', 'Flat-rate deduction scale (€, %)', 'brackets'), F('flatCap', 'Flat-rate deduction cap (€)', 'eur'), ...BE_SOC, ...BE_TAX],
    be_company: [F('directorPay', 'Director pay per year (€)', 'eur'), F('accountant', 'Accountant per year (€)', 'eur'), F('companyContribution', 'Company social contribution (€)', 'eur'), F('payoutPct', 'Profit paid out as dividends (%)', 'pct'), F('reducedRate', 'Reduced corporate tax rate (%)', 'pct'), F('reducedBand', 'Reduced rate applies up to (€)', 'eur'), F('standardRate', 'Standard corporate tax rate (%)', 'pct'), F('minDirectorPay', 'Minimum director pay for reduced rate (€)', 'eur'), F('minPayExemptYears', 'New company: years exempt from minimum pay', 'num'), F('divReduced', 'Dividend withholding, VVPRbis from year 3 (%)', 'pct'), F('divStandard', 'Dividend withholding, years 1–2 (%)', 'pct'), F('dirFlatPct', 'Director flat-rate expenses (%)', 'pct'), F('dirFlatCap', 'Director flat-rate cap (€)', 'eur'), ...BE_SOC, ...BE_TAX],
    es_autonomo: [F('gestoria', 'Gestoría (accountant) per year (€)', 'eur'), F('cuotaRate', 'RETA contribution rate (%)', 'pct'), F('cuotaTable', 'RETA bands: monthly net up to (€) → minimum base (€)', 'table'), F('ssGenericPct', 'Generic deduction for the RETA band (%)', 'pct'), F('flatFeeMonthly', 'Tarifa plana per month (€)', 'eur'), F('difficultPct', 'Hard-to-justify expenses (%)', 'pct'), F('difficultCap', 'Hard-to-justify cap (€)', 'eur'), ...ES_TAX],
    es_sl: [F('directorPay', 'Administrator salary per year (€)', 'eur'), F('gestoria', 'Gestoría (accountant) per year (€)', 'eur'), F('adminCuotaBase', 'RETA base for company administrators, monthly (€)', 'eur'), F('cuotaRate', 'RETA contribution rate (%)', 'pct'), F('companyPaysCuota', 'The company pays your RETA cuota', 'bool'), F('workExpenses', 'Other deductible work expenses (€)', 'eur'), F('payoutPct', 'Profit paid out as dividends (%)', 'pct'), F('isBrackets', 'Corporate tax, micro-company scale (€, %)', 'brackets'), F('newCompanyRate', 'Corporate tax, new company (%)', 'pct'), F('newCompanyYears', 'New-company rate applies for years', 'num'), F('savingsBrackets', 'Savings scale for dividends (€, %)', 'brackets'), ...ES_TAX],
    generic: [F('accountant', 'Accountant per year (€)', 'eur'), F('socRate', 'Social contributions (% of net income)', 'pct'), F('socFixed', 'Fixed social contribution per year (€)', 'eur'), F('socMinBase', 'Minimum social base (€)', 'eur'), F('socMaxBase', 'Maximum social base (€)', 'eur'), F('socDeductible', 'Social contributions are tax-deductible', 'bool'), F('flatDeductPct', 'Flat-rate expense deduction (%)', 'pct'), F('flatDeductCap', 'Flat-rate deduction cap (€)', 'eur'), F('allowance', 'Tax-free allowance (€)', 'eur'), F('brackets', 'Income tax brackets (€, %)', 'brackets'), F('surchargePct', 'Local surcharge on income tax (%)', 'pct')]
  };

  const BE_TAX_P = { brackets: [[16720, 25], [29510, 40], [51070, 45], [null, 50]], exempt: 11180 };
  const BE_SOC_P = { socRate1: 20.5, socLimit1: 75024.54, socRate2: 14.16, socLimit2: 110562.42, socMinBase: 17374.08, socFundFee: 4.05 };
  const ES_TAX_P = {
    stateBrackets: [[12450, 9.5], [20200, 12], [35200, 15], [60000, 18.5], [300000, 22.5], [null, 24.5]],
    regionalBrackets: [[12450, 9.5], [20200, 12], [35200, 15], [60000, 18.5], [null, 22.5]],
    personalMinimum: 5550, descendantMinimum: [2400, 2700, 4000, 4500]
  };

  const DEFAULTS = [
    { id: 'be-smart', name: 'Smart (Belgium)', country: 'BE', model: 'be_smart',
      description: 'Employee status through the Smart cooperative. Ratios taken from a Smart simulation for a non-artistic contract.',
      params: Object.assign({ smartFee: 6.5, employerPct: 18.8527, holidayPct: 9.8968, insurancePct: 1.4957, employmentPct: 5.2387, employeeSocPct: 12.9715, flatExpPct: 30, flatExpCap: 6070, withholding: 35 }, BE_TAX_P) },
    { id: 'be-self', name: 'Self-employed (Belgium)', country: 'BE', model: 'be_selfemployed',
      description: 'Self-employed as a main activity (indépendant à titre principal), single person.',
      params: Object.assign({ accountant: 1500, useFlatRate: false, flatBrackets: [[7720, 28.7], [15340, 10], [25530, 5], [null, 3]], flatCap: 5340 }, BE_SOC_P, BE_TAX_P) },
    { id: 'be-srl', name: 'Company SRL (Belgium)', country: 'BE', model: 'be_company',
      description: 'One-person SRL paying you a director salary plus dividends.',
      params: Object.assign({ directorPay: 51000, accountant: 3500, companyContribution: 393, payoutPct: 100, reducedRate: 20, reducedBand: 100000, standardRate: 25, minDirectorPay: 51000, minPayExemptYears: 4, divReduced: 18, divStandard: 30, dirFlatPct: 3, dirFlatCap: 3200 }, BE_SOC_P, BE_TAX_P) },
    { id: 'es-autonomo', name: 'Autónomo (Spain)', country: 'ES', model: 'es_autonomo',
      description: 'Self-employed in Spain, simplified direct estimation (estimación directa simplificada). Regional scale defaults to the generic one.',
      params: Object.assign({ gestoria: 900, cuotaRate: 31.5, ssGenericPct: 7, flatFeeMonthly: 88.64, difficultPct: 5, difficultCap: 2000,
        cuotaTable: [[670, 653.59], [900, 718.95], [1166.70, 849.67], [1300, 950.98], [1500, 960.78], [1700, 960.78], [1850, 1143.79], [2030, 1209.15], [2330, 1274.51], [2760, 1356.21], [3190, 1437.91], [3620, 1519.61], [4050, 1601.31], [6000, 1732.03], [null, 1928.10]] }, ES_TAX_P) },
    { id: 'es-sl', name: 'Company SL (Spain)', country: 'ES', model: 'es_sl',
      description: 'One-person SL that pays you an administrator salary plus dividends. Micro-company corporate tax scale for 2026.',
      params: Object.assign({ directorPay: 30000, gestoria: 1800, adminCuotaBase: 1000, cuotaRate: 31.5, companyPaysCuota: true, workExpenses: 2000, payoutPct: 100,
        isBrackets: [[50000, 19], [null, 21]], newCompanyRate: 15, newCompanyYears: 2,
        savingsBrackets: [[6000, 19], [50000, 21], [200000, 23], [300000, 27], [null, 30]] }, ES_TAX_P) },
    { id: 'generic', name: 'Any country (generic)', country: '—', model: 'generic',
      description: 'A blank model for other countries. The values are examples only: replace them with your country\'s rules.',
      params: { accountant: 1000, socRate: 20, socFixed: 0, socMinBase: 0, socMaxBase: 100000, socDeductible: true, flatDeductPct: 0, flatDeductCap: 0, allowance: 10000, brackets: [[20000, 20], [50000, 35], [null, 45]], surchargePct: 0 } }
  ];

  const clone = o => JSON.parse(JSON.stringify(o));
  return { SOURCES, SCHEMAS, defaults: () => clone(DEFAULTS).map(t => Object.assign(t, { builtin: true })) };
});
