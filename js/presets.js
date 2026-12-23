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
    be_bill: { t: 'Chamber: income tax reform, bill and explanations (Doc. 56 1243/001: tax-free amount, minimum director pay, software copyright)', u: 'https://www.lachambre.be/FLWB/PDF/56/1243/56K1243001.pdf', k: 'official' },
    be_div: { t: 'Deg & Partners: VVPRbis at 18 % and the liquidation reserve from July 2026 (years, rates)', u: 'https://blog.degandpartners.com/fr/article/vvprbis-et-reserve-de-liquidation-le-precompte-mobilier-releve-a-18-au-1er-juillet-2026/31637', k: 'secondary' },
    be_ipp26: { t: 'OECCBB: the income tax reform published on 29 July 2026 (tax-free amount, director pay, dates)', u: 'https://blog.oeccbb.be/fr/article/la-reforme-de-limpot-des-personnes-physiques-votee-a-la-chambre-parametres-seuils-et-calendrier.-tout-ce-que-le-professionnel-doit-retenir/31747', k: 'secondary' },
    be_copy: { t: 'Deg & Partners: copyright income in 2026, open again to software (15 %, 30 % of the total, 77 220 €)', u: 'https://blog.degandpartners.com/fr/article/droits-dauteur-et-remuneration-le-regime-est-rouvert-aux-developpeurs-mais-sans-le-meme-forfait-de-frais/32623', k: 'secondary' },
    be_plci: { t: 'INASTI: free supplementary pension (PLCI), rates from 2026', u: 'https://www.inasti.be/fr/actualites/modifications-de-la-plci', k: 'official' },
    be_plci_cap: { t: 'Partners Group: PLCI ceiling for 2026 (4 251.39 €)', u: 'https://partnersgroup.be/blog/nouveautes-fiscales-2026-societes-independants', k: 'secondary' },
    be_dirpay: { t: 'OECCBB: director pay in 2026, table of the figures (benefits at most 20 %, meal vouchers, home office)', u: 'https://blog.oeccbb.be/fr/article/remuneration-du-dirigeant-2026-table-de-concordancedes-parametres-modifies-par-la-loi-programme-du-30mai-et-la-reforme-de-lipp/32165', k: 'secondary' },
    be_dir_mv: { t: 'Securex: meal vouchers for company directors', u: 'https://www.securex.be/fr/inspiration/entrepreneuriat/developper-votre-entreprise/cheques-repas-pour-dirigeants-d-entreprise', k: 'secondary' },
    be_corp: { t: 'belgium.be: corporate tax', u: 'https://www.belgium.be/fr/economie/entreprise/fiscalite_et_comptabilite/impots_des_societes', k: 'official' },
    be_car: { t: 'BDO: benefits in kind 2026 (company car formula, minimum, CO2 percentages)', u: 'https://www.bdo.be/en-gb/insights/fiches/2026/benefits-in-kind', k: 'secondary' },
    be_car_sol: { t: 'Securex: company car, the 2026 CO2 solidarity contribution', u: 'https://www.securex.be/en/lex4you/employer/news/company-car-the-solidarity-contribution-for-2026-is-now-known', k: 'secondary' },
    be_mealv: { t: 'FPS Employment: meal vouchers (employer part up to 8.91 € from 2026, worker part 1.09 €)', u: 'https://emploi.belgique.be/fr/themes/remuneration/titres-repas', k: 'official' },
    be_telework: { t: 'Securex: office allowance raised to 164.21 € from 1 September 2026', u: 'https://www.securex.be/fr/lex4you/employeur/actualites/l-indemnite-de-teletravail-portee-a-164,21-euros-a-partir-du-1er-septembre-2026', k: 'secondary' },
    be_ipt: { t: 'Law of 15 May 2014 on individual pension commitments (FSMA)', u: 'https://www.fsma.be/sites/default/files/media/files/2024-02/2014-05-15_Wet_Loi.pdf', k: 'official' },
    es_kind: { t: 'Infoautónomos: how benefits in kind are taxed (meal tickets, health insurance, company car)', u: 'https://www.infoautonomos.com/blog/como-tributan-retribuciones-especie', k: 'secondary' },
    it_buoni: { t: 'Informazione Fiscale: meal vouchers 2026, 10 € exemption for electronic vouchers', u: 'https://www.informazionefiscale.it/Buoni-pasto-novita-legge-bilancio-2026-cosa-cambia', k: 'secondary' },
    it_fringe: { t: 'Leggi oggi: fringe benefits 2026, rules and limits (1 000 € / 2 000 €)', u: 'https://www.leggioggi.it/fringe-benefitaziendali-2026-regole-di-quest-anno/', k: 'secondary' },
    it_car: { t: 'Sicurauto: fringe benefit for company cars 2026 (ACI cost tables, 10 / 20 / 50 %)', u: 'https://www.sicurauto.it/news/attualita-e-curiosita/fringe-benefit-le-nuove-tabelle-aci/', k: 'secondary' },
    be_ps: { t: 'FPS Finance: pension savings (30 % up to 1 050 €, 25 % up to 1 350 € for 2026)', u: 'https://fin.belgium.be/fr/particuliers/avantages-fiscaux/epargne-pension', k: 'official' },
    be_cgt: { t: 'CMS: Belgium, new 10 % tax on capital gains on financial assets from 2026', u: 'https://cms.law/en/int/expert-guides/cross-border-tax-forecast-2026/belgium', k: 'secondary' },
    be_children: { t: 'Ligue des familles: tax-free amount and supplements for children (assessment year 2026)', u: 'https://liguedesfamilles.be/storage/44304/20260511-etude-augmentation-quotit%C3%A9-exempt%C3%A9e-def.pdf', k: 'secondary' },
    es_pp: { t: 'VidaCaixa: pension plan reduction limits (1 500 € individual, 8 500 € employer)', u: 'https://www.vidacaixa.es/es/articulos/jubilacion-y-pensiones/desgravar-plan-pensiones', k: 'secondary' },
    it_pp: { t: 'Investire Oggi: supplementary pension deduction limit raised to 5 300 € from 2026', u: 'https://www.investireoggi.it/previdenza-complementare-dal-2026-sale-il-limite-deducibile-dei-contributi-versati/', k: 'secondary' },
    be_starter: { t: 'Securex: reduced minimum contributions for first-time starters (primostarters)', u: 'https://www.securex.be/fr/lex4you/independant/droits-et-obligations/independant-a-titre-principal/obligations-d-un-independant-a-titre-principal/payer-des-cotisations-sociales/comment-sont-calculees-les-cotisations-sociales/cotisations-minimum-reduites-(primostarters)', k: 'secondary' },
    be_side: { t: 'UCM: main or side activity (rates, contributions)', u: 'https://www.ucm.be/documents/je-demarre/note-dinfo-principal-ou-complementaire', k: 'secondary' },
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
    es_savings: { t: 'Guía Fiscal: 2026 savings scale', u: 'https://guiafiscal.es/irpf/tramos-irpf/', k: 'secondary' },
    es_lirpf: { t: 'BOE: Ley 35/2006 del IRPF (art. 19, 20 and 93, special regime for people moving to Spain)', u: 'https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764', k: 'official' },
    es_cot: { t: 'Wolters Kluwer: 2026 contribution bases and rates (employees)', u: 'https://www.wolterskluwer.com/es-es/expert-insights/bases-cotizacion-2026', k: 'secondary' },
    es_solid: { t: 'BBVA: 2026 solidarity contribution above the maximum base', u: 'https://www.bbvamijubilacion.es/blog/cuota-de-solidaridad-2026-tramos-salariales-de-cotizacion-por-encima-de-la-base-maxima-y-tipos-aplicados/', k: 'secondary' },
    be_onss: { t: 'NSSO: worker contributions, incl. the special social security contribution', u: 'https://www.socialsecurity.be/employer/instructions/dmfa/fr/latest/instructions/socialsecuritycontributions/contributions/workercontributions.html', k: 'official' },
    be_employer: { t: 'Securex: basic employer contributions', u: 'https://www.securex.be/fr/lex4you/employeur/themes/remunerer/charges-salariales-les-cotisations-de-securite-sociale-(onss)/les-cotisations-patronales-de-base', k: 'secondary' },
    be_expat_fin: { t: 'FPS Finance: inpatriate taxpayers and researchers (conditions, application forms)', u: 'https://fin.belgium.be/fr/particuliers/international/habiter-travailler-belgique-etranger/chercheurs-contribuables-impatries', k: 'official' },
    es_149: { t: 'AEAT: form 149, opting for the special regime for people moving to Spain', u: 'https://sede.agenciatributaria.gob.es/Sede/en_gb/irpf/tengo-que-presentar-declaracion/regimen-fiscal-aplicable-trabajadores-desplazados/modelo-149.html', k: 'official' },
    it_impatriati_remote: { t: 'Diritto.it: tax authority rulings on the regime when working remotely for a foreign employer', u: 'https://www.diritto.it/regime-impatriati-risposte-smart-working-estero/', k: 'secondary' },
    be_expat: { t: 'KPMG: enhanced Belgian regime for inbound taxpayers (35 %, 70 000 €)', u: 'https://kpmg.com/be/en/home/insights/2026/01/ppl-enhanced-tax-regime-for-inbound-taxpayers-and-researchers-belgium.html', k: 'secondary' },
    eor_rippling: { t: 'Rippling: pricing (employer of record is quoted per employee)', u: 'https://www.rippling.com/pricing', k: 'provider' },
    eor_price: { t: 'Atlas HXM: Rippling EOR estimated at $499–599 per employee per month', u: 'https://www.atlashxm.com/resources/Riplling-eor-pricing-vs-Atlas', k: 'secondary' },
    it_tuir: { t: 'Normattiva: TUIR, DPR 917/1986 (art. 11 scale, art. 13 tax credits, art. 77 IRES)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.del.presidente.della.repubblica:1986-12-22;917', k: 'official' },
    it_irpef: { t: 'Eutekne: 2026 budget law cuts the second IRPEF rate to 33 %', u: 'https://www.ecnews.it/lavoro/news-del-giorno/legge-bilancio-2026-revisione-aliquote-irpef/', k: 'secondary' },
    it_detr: { t: 'Informazione Fiscale: 2026 tax credits for employees', u: 'https://www.informazionefiscale.it/detrazioni-lavoro-dipendente-importo-calcolo', k: 'secondary' },
    it_cuneo: { t: 'QuiFinanza: 2026 tax wedge cut for employees (bonus up to 20 000 €, credit up to 40 000 €)', u: 'https://quifinanza.it/fisco-tasse/detrazioni-lavoro-dipendente-2026/994902/', k: 'secondary' },
    it_inps_emp: { t: 'Informazione Fiscale: 2026 INPS contributions for employees', u: 'https://www.informazionefiscale.it/contributi-INPS-2026-dipendenti-istruzioni-calcolo-importo', k: 'secondary' },
    it_gs: { t: 'INPS: Gestione Separata contribution rates for 2026 (circular 8/2026)', u: 'https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.02.gestione-separata-le-aliquote-contributive-per-il-2026.html', k: 'official' },
    it_gs_values: { t: 'Assolombarda: Gestione Separata 2026 values (maximum 122 295 €)', u: 'https://www.assolombarda.it/servizi/lavoro-e-previdenza/informazioni/gestione-separata-inps-valori-annui-2026', k: 'secondary' },
    it_forf_law: { t: 'Normattiva: Law 190/2014, art. 1 par. 54–89 (flat-rate regime)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:legge:2014-12-23;190', k: 'official' },
    it_forf: { t: 'Diritto.it: flat-rate regime 2026, limits and requirements', u: 'https://www.diritto.it/guida-regime-forfettario-2026-requisiti-limiti-novi/', k: 'secondary' },
    it_impatriati: { t: 'Normattiva: Legislative Decree 209/2023, art. 5 (people moving to Italy)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:2023-12-27;209', k: 'official' },
    it_irap: { t: 'Normattiva: Legislative Decree 446/1997 (IRAP)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:1997-12-15;446', k: 'official' },
    it_div: { t: 'Normattiva: DPR 600/1973, art. 27 (26 % withholding on dividends)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.del.presidente.della.repubblica:1973-09-29;600', k: 'official' }
  };

  // ---------- builders ----------
  const V = (key, label, value, unit) => ({ key, label, value, unit: unit == null ? '€' : unit });   // '' = a plain number (children, months)
  const yesno = (key, label, value) => ({ key, label, value: value || 0, unit: 'yesno' });
  /** An optional special regime: a yes/no value, off by default, shown with its requirements and sources. */
  const regime = (key, label, o) => Object.assign(yesno(key, label), o);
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
    V('exempt', 'Tax-free amount', 11550), V('extra_exempt', 'Extra tax-free amount (children, disability)', 0),
    V('communal', 'Municipal surcharge', 7, '%'), V('other_income', 'Other taxable income this year (salary, pension)', 0),
    ...beHousehold()
  ];
  const beHousehold = () => sect(HH, [
    V('children', 'Children in your household', 0, ''), V('child_amt_1', 'Extra tax-free amount, 1 child', 1980), V('child_amt_2', 'Extra tax-free amount, 2 children', 5110),
    V('child_amt_3', 'Extra tax-free amount, 3 children', 11440), V('child_amt_more', 'Extra tax-free amount per child beyond 3', 7070)
  ]);
  const beIncomeTax = (key, label, base, src) => sub(key, label, 'tax',
    scale(base, BE_TAX, { allowance: 'exempt + extra_exempt + if(children <= 0, 0, if(children == 1, child_amt_1, if(children == 2, child_amt_2, if(children == 3, child_amt_3, child_amt_3 + (children - 3) * child_amt_more))))', stackOn: 'other_income', surcharge: 'communal' }),
    { sources: (src || ['be_rates']).concat('be_bill', 'be_ipp26'), note: 'Art. 130–131 CIR 92. Other taxable income is added below this income, so it raises your rate.' });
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

  // Belgian employees: the expat regime and the special social security contribution
  const beExpatValues = who => [
    regime('expat_regime', 'Belgian regime for inpatriate taxpayers', {
      years: 5,
      note: 'For 5 years, renewable for 3: a tax-free cost allowance of up to 35 % of your pay; up to 30 % of the pay (at most 90 000 € a year) is also free of social contributions.',
      requires: [
        'You are recruited abroad to work in Belgium (or seconded by a foreign company of the same group). ' + who,
        'In the 60 months before you start, you were not resident in Belgium and did not live within 150 km of the Belgian border.',
        'Your gross pay is at least 70 000 € a year (no minimum for researchers).',
        'The employer applies to the FPS Finance within 3 months of your first day of work.'
      ],
      check: 'gross >= expat_min_pay', checkFail: 'Your gross pay is below the minimum of the regime, so it does not apply here.',
      sources: ['be_expat_fin', 'be_expat']
    }),
    V('expat_tax_pct', 'Expat regime: tax-free part of the pay', 35, '%'),
    V('expat_ss_pct', 'Expat regime: part free of social contributions', 30, '%'), V('expat_ss_cap', 'Expat regime: cap on the part free of social contributions', 90000),
    V('expat_min_pay', 'Expat regime: minimum gross pay', 70000)
  ];
  const beExpatLines = () => [
    info('expat_ok', 'Expat regime applies', fx('and(expat_regime, gross >= expat_min_pay)'), { display: 'yesno', hideZero: true, sources: ['be_expat'], note: 'For people recruited abroad who did not live within 150 km of Belgium in the previous five years; the employer applies within three months. Paid as a cost allowance on top of the salary.' }),
    info('ss_exempt', 'Expat allowance free of social contributions', pct('expat_ss_pct', 'if(expat_ok, gross, 0)', { cap: 'expat_ss_cap' }), { hideZero: true, sources: ['be_expat'] }),
    info('tax_exempt', 'Expat allowance free of income tax', pct('expat_tax_pct', 'if(expat_ok, gross, 0)'), { hideZero: true, sources: ['be_expat'] })
  ];
  /** Free supplementary pension for the self-employed (PLCI / VAPZ): deducted like a social contribution, up to a share of your net income and a ceiling. */
  const bePlciValues = () => sect(PEN, [
    V('plci_premium', 'Free supplementary pension (PLCI): what you pay per year', 0), V('plci_pct', 'PLCI: at most this share of your net professional income', 8.5, '%'), V('plci_cap', 'PLCI: yearly ceiling', 4251.39)
  ]);
  const bePlciLines = net => [
    info('plci_max', 'PLCI: the most you can deduct', pct('plci_pct', `if(plci_premium > 0, max(${net}, 0), 0)`, { cap: 'plci_cap' }), { hideZero: true, sources: ['be_plci', 'be_plci_cap'], note: 'The law looks at your income of three years ago; in your first years, at your current income. Shown here on this year\'s income.' }),
    sub('plci_paid', 'Free supplementary pension (PLCI)', 'retained', fx('min(plci_premium, plci_max)'), { hideZero: true, worth: 'pension', sources: ['be_plci'], note: 'Deducted from your professional income like a social contribution, so it lowers both your tax and your contributions. Paid out at retirement, and taxed lightly then. Anything above the maximum is left out.' })
  ];
  const beSpecialSoc = () => sub('special_soc', 'Special social security contribution', 'social', scale('gross - employee_soc', [[18592.02, 0], [21070.96, 9], [60181.95, 1.3], [null, 0]], { cap: 731.28 }), { sources: ['be_onss'], note: 'Withheld monthly; the scale shown is for a single person. For a couple it depends on the household\'s income.' });

  // Belgian self-employed: the same lines for the main activity and the side activity, which differ in the social contributions
  const BE_SELF_VALUES = () => [
    V('accountant', 'Accountant per year', 1500),
    yesno('use_flat_rate', 'Use the flat-rate deduction instead of real expenses'), V('flat_cap', 'Flat-rate deduction cap', 5340),
    V('soc_fund_fee', 'Social fund management fee', 4.05, '%'),
    ...bePlciValues(),
    ...extraValues('BE')
  ];
  const beSelfLines = social => [
    invoiced(),
    sub('prof_expenses', 'Professional expenses (deductible part)', 'expenses', data('expenses', 'deductible'), { sources: ['be_prof'], note: 'Real expenses, art. 49 CIR 92.' }),
    sub('accountant_fee', 'Accountant', 'fees', fixed('accountant')),
    social,
    ...bePlciLines('taxable_income + plci_paid'),
    info('flat_rate', 'Flat-rate deduction', scale('if(use_flat_rate, taxable_income, 0)', [[7720, 28.7], [15340, 10], [25530, 5], [null, 3]], { cap: 'flat_cap' }), { hideZero: true, sources: ['be_prof'], note: 'Art. 51 CIR 92. Used instead of real expenses when "use flat rate" is 1.' }),
    info('taxable_income', 'Taxable income', fx('invoiced - accountant_fee - if(use_flat_rate, flat_rate, prof_expenses) - social - plci_paid')),
    beIncomeTax('income_tax', 'Income tax', 'taxable_income + extra_taxable'),
    nondeductible(),
    ...extraLines('BE', { taxExpr: 'income_tax' }),
    keep()
  ];

  // Shared Italian rules
  const IT_IRPEF = [[28000, 23], [50000, 33], [null, 43]];
  const IT_PERSONAL = () => [
    V('regional', 'Regional surcharge (addizionale regionale)', 1.73, '%'), V('municipal', 'Municipal surcharge (addizionale comunale)', 0.8, '%'),
    V('other_income', 'Other taxable income this year', 0)
  ];
  const IT_EMPLOYEE_CREDIT = 'if(total_income <= 15000, 1955, if(total_income <= 28000, 1910 + 1190 * (28000 - total_income) / 13000, if(total_income <= 50000, 1910 * (50000 - total_income) / 22000, 0))) + if(and(total_income > 25000, total_income <= 35000), 65, 0)';
  const IT_SELF_CREDIT = 'if(total_income <= 5500, 1265, if(total_income <= 28000, 500 + 765 * (28000 - total_income) / 22500, if(total_income <= 50000, 500 * (50000 - total_income) / 22000, 0)))';
  const itImpatriati = () => [
    regime('impatriati', 'Regime for people moving to Italy (impatriati)', {
      years: 5,
      note: 'For five years, 50 % of the income from your work in Italy is exempt (60 % with a minor child, or a child born or adopted in the period), on up to 600 000 € a year.',
      requires: [
        'You were not tax-resident in Italy in the 3 years before the move: 6 years if you go on working for an employer (or its group) you already worked for abroad, 7 if you had also worked for it in Italy before. With an EOR, ask an adviser whether your earlier work for the foreign company counts.',
        'You become tax-resident in Italy and do most of your work in Italy.',
        'You stay resident in Italy for at least 4 years; if you leave earlier, the tax saved is clawed back with interest.',
        'You are highly qualified or specialised (degree-level qualification or equivalent experience).',
        'The exemption covers at most 600 000 € of this income a year. Not available with the flat-rate regime.'
      ],
      sources: ['it_impatriati', 'it_impatriati_remote']
    }),
    V('impatriati_pct', 'Part of the income exempt (60 % with a minor child)', 50, '%'), V('impatriati_cap', 'Income the exemption applies to, at most', 600000)
  ];
  const itImpatriatiLine = base => info('impatriati_exempt', 'Exempt under the regime for people moving to Italy', pct('impatriati_pct', `if(impatriati, min(max(${base}, 0), impatriati_cap), 0)`),
    { hideZero: true, sources: ['it_impatriati'], note: 'Art. 5 D.Lgs. 209/2023: for five years, if you were not resident in Italy for the previous three, are highly qualified and stay at least four years.' });
  const itIrpef = (base, credits, creditLines) => [
    info('total_income', 'Total income for IRPEF', fx(`${base} + other_income`)),
    ...creditLines,
    info('irpef_gross', 'IRPEF before tax credits', scale(base, IT_IRPEF, { stackOn: 'other_income' }), { sources: ['it_tuir', 'it_irpef'], note: 'Art. 11 TUIR: 23 % up to 28 000 €, 33 % up to 50 000 € (2026 budget law), 43 % above.' }),
    sub('irpef', 'IRPEF (income tax) after tax credits', 'tax', fx(`max(irpef_gross - (${credits}) - family_credit, 0)`), { sources: ['it_tuir'] }),
    sub('surcharges', 'Regional and municipal surcharges', 'tax', pct('regional + municipal', `if(irpef > 0, ${base}, 0)`), { hideZero: true, note: 'Your region and municipality set these rates (regions use their own brackets, about 1.23–3.33 %); edit them to match where you live.' })
  ];

  // Employed through an employer of record (EOR): a foreign company pays the EOR, the EOR's local entity employs you.
  const EOR_VALUES = () => [
    V('contract_gross', 'Gross salary in your contract (0 = work it out from your income entries)', 0),
    V('eor_fee_month', 'EOR fee per month, in € (Rippling quotes about $499–599)', 520)
  ];
  const eorBudget = extra => add('budget', 'What the company spends on you', 'income', fx(`if(contract_eur > 0, contract_eur + employer_costs + eor_fee${extra || ''}, income)`),
    { note: 'By default, your income entries: what the company would pay if you invoiced it yourself. With a contract gross salary, that salary plus the employer costs and the EOR fee.' });
  const eorFee = () => sub('eor_fee', 'EOR fee (paid by the company to Rippling)', 'fees', { type: 'fixed', amount: 'eor_fee_month', per: 'month' },
    { sources: ['eor_rippling', 'eor_price'], note: 'Billed to the US company, not taken from your pay. It is here so the scenario compares with invoicing the same budget yourself; set it to 0 to see only the payroll.' });
  const EOR_NOTE = ' The US company signs with Rippling; Rippling\'s local entity (or partner) is your legal employer, with a local contract, local payroll and local social security. Income tax is withheld each month and you file a tax return where you live. You owe no US tax on it unless you are a US citizen or green-card holder.';

  // ---------- Benefits in kind: optional blocks, every value is 0 until you fill it in ----------
  const sect = (name, list) => list.map(v => Object.assign(v, { section: name }));
  const cost = (key, label, expr, extra) => sub(key, label, 'expenses', fx(expr), Object.assign({ hideZero: true, worth: 'perk' }, extra));
  const BEN = 'Benefits in kind', COPY = 'Copyright income', PEN = 'Pension and savings', OTH = 'Other income', EQ = 'Equity pay', FXS = 'Salary in a foreign currency', HH = 'Household', ABROAD = 'Living or working abroad';
  const NOT_IN_CASH = 'Not paid to you in cash: the employer pays it, and what you keep is lower only by the tax it adds.';
  /** Private expenses the employer or your company pays for you (part of your phone, home, car...): taxed as a benefit in kind. */
  const privValues = () => [
    V('private_paid', 'Private expenses paid by the employer or company per year', 0),
    V('private_bik', 'Taxable benefit for them per year (0 = what they cost)', 0)
  ];
  const PRIV_TAXABLE = 'if(private_bik > 0, private_bik, private_paid)';
  const privCost = () => cost('private_cost', 'Private expenses paid for you', 'private_paid', { note: 'The private part of expenses such as your phone, internet, home or car, paid by the employer or company. Deductible as pay for the company, and taxed in your hands as a benefit in kind. Belgium values some of them at flat amounts set each year (PC, phone, internet, heating, electricity).' });

  // Belgium. Employees: what the employer pays comes out of the budget before your salary.
  const beCarValues = () => [
    V('car_catalog', 'Company car: catalogue value (with options and VAT)', 0), V('car_co2_pct', 'Company car: CO2 percentage of the benefit (4 % for an electric car)', 4, '%'),
    V('car_age_pct', 'Company car: age coefficient (100 % in the first year)', 100, '%'), V('car_atn_min', 'Company car: minimum benefit per year (2026)', 1690),
    V('car_cost', 'Company car: yearly cost to the employer (lease, fuel, insurance)', 0), V('car_solidarity_month', 'Company car: CO2 solidarity contribution per month', 0)
  ];
  const beCarAtn = () => info('car_atn', 'Company car: benefit in kind per year', fx('if(car_catalog > 0, max(car_catalog * 6 / 7 * car_age_pct / 100 * car_co2_pct / 100, car_atn_min), 0)'),
    { hideZero: true, sources: ['be_car'], note: 'Catalogue value × 6/7 × age coefficient × CO2 percentage, at least the yearly minimum. 4 % for an electric car; for others it depends on the CO2 emissions against the yearly reference. ' + NOT_IN_CASH });
  const beCarSolidarity = () => sub('car_solidarity', 'Company car: CO2 solidarity contribution', 'social', fx('car_solidarity_month * 12'),
    { hideZero: true, sources: ['be_car_sol'], note: 'Paid by the employer to the social security office, whatever you pay for the private use. Copy the monthly amount from your leasing company.' });
  const beBenefitValues = () => sect(BEN, [
    ...beCarValues(), V('car_own', 'Company car: what you pay yourself per year', 0),
    V('mv_days', 'Meal vouchers: days worked with a voucher', 0, ''), V('mv_face', 'Meal vouchers: face value', 10), V('mv_employee', 'Meal vouchers: your share per voucher', 1.09),
    V('ho_month', 'Home-office allowance paid per month', 0), V('ho_cap', 'Home-office allowance: tax-free ceiling per year (2026)', 1938.44),
    ...privValues()
  ]).concat(sect(PEN, [
    V('gi_premium', 'Group insurance (supplementary pension): premium paid by the employer per year', 0), V('gi_tax_pct', 'Group insurance: premium tax', 4.4, '%'), V('gi_contrib_pct', 'Group insurance: employer special contribution', 8.86, '%')
  ]));
  const beBenefitCompanyLines = () => [
    cost('mv_employer', 'Meal vouchers, paid by the employer', 'mv_days * max(mv_face - mv_employee, 0)', { sources: ['be_mealv'], note: 'Tax-free and free of social contributions up to 8.91 € for the employer and at least 1.09 € for you per voucher (2026). ' + NOT_IN_CASH }),
    cost('car_employer', 'Company car, paid by the employer (net of what you pay)', 'max(car_cost - car_own, 0)', { note: NOT_IN_CASH }),
    beCarSolidarity(),
    cost('ho_paid', 'Home-office allowance, paid by the employer', 'ho_month * 12', { sources: ['be_telework'], note: 'Tax-free up to the ceiling (157.83 € a month until February 2026, 160.99 € from March, 164.21 € from September: about 1 938 € for the year); the rest is added to your taxable pay.' }),
    privCost(),
    sub('gi_saved', 'Group insurance: premium set aside for your pension', 'retained', fx('gi_premium * (1 - gi_tax_pct / 100)'), { hideZero: true, worth: 'pension', note: 'Paid into your supplementary pension; you receive it at retirement. Premium tax and special contribution rates are the usual ones: confirm them with your insurer.' }),
    sub('gi_tax', 'Group insurance: premium tax', 'tax', pct('gi_tax_pct', 'gi_premium'), { hideZero: true }),
    sub('gi_contrib', 'Group insurance: employer special contribution', 'social', pct('gi_contrib_pct', 'gi_premium'), { hideZero: true }),
    info('benefits_total', 'Employer cost of the benefits above', fx('mv_employer + car_employer + car_solidarity + ho_paid + private_cost + gi_saved + gi_tax + gi_contrib'), { hideZero: true })
  ];
  const beBenefitPersonalLines = () => [
    cost('mv_paid', 'Meal vouchers: your share', 'mv_days * mv_employee'),
    cost('car_own_paid', 'Company car: what you pay yourself', 'car_own'),
    beCarAtn(),
    info('ho_excess', 'Home-office allowance above the tax-free ceiling', fx('max(ho_paid - ho_cap, 0)'), { hideZero: true }),
    info('benefits_taxable', 'Benefits added to your taxable pay', fx('max(car_atn - car_own, 0) + ho_excess + ' + PRIV_TAXABLE), { hideZero: true })
  ];
  const beSrlValues = () => sect(BEN, [
    ...beCarValues(), V('car_deduct_pct', 'Company car: part of the costs the company can deduct', 100, '%'),
    V('atn_max_pct', 'Flat-rate benefits (car, housing): largest share of your pay for the reduced corporate tax rate', 20, '%'),
    V('mv_days', 'Meal vouchers: days worked with a voucher', 0, ''), V('mv_face', 'Meal vouchers: face value', 10), V('mv_employee', 'Meal vouchers: your share per voucher', 1.09), V('mv_deduct', 'Meal vouchers: what the company can deduct per voucher', 4),
    V('ho_month', 'Home-office allowance paid per month', 0), V('ho_cap', 'Home-office allowance: tax-free ceiling per year (2026)', 1938.44),
    ...privValues()
  ]).concat(bePlciValues(), sect(COPY, [
    regime('copyright_regime', 'Copyright income (software, documentation)', {
      note: 'Part of what the company pays you is for the copyright on what you write. It is taxed at 15 % instead of the income tax scale, and is in principle free of social contributions. It cannot be more than 30 % of your pay and copyright income together, nor 77 220 € a year. Software is back in the regime since 1 January 2026.',
      requires: [
        'You write original work protected by copyright (code, documentation, tutorials) and own the rights to it before you transfer them.',
        'A written agreement transfers or licenses the rights to your company, separately from your services, for a price you can justify.',
        'The rights go on to a third party that communicates the work to the public or reproduces it. Code used only inside one client does not qualify.',
        'The client contract fits: a clause that makes all work the client\'s own from the start leaves you nothing to transfer.',
        'With one steady client the tax office may contest it. Ask for an advance ruling (SDA / DVB) before you rely on it.'
      ],
      sources: ['be_bill', 'be_copy']
    }),
    V('copyright_pct', 'Copyright income: share of your pay and copyright income together', 0, '%'), V('copyright_max_pct', 'Copyright income: largest share allowed', 30, '%'),
    V('copyright_cap', 'Copyright income: yearly ceiling (2026)', 77220), V('copyright_tax_pct', 'Copyright income: tax rate', 15, '%')
  ]), sect(PEN, [
    V('ipt_premium', 'Individual pension commitment (IPT): yearly contribution of the company', 0), V('ipt_tax_pct', 'IPT: premium tax', 4.4, '%'), V('ipt_cap', 'IPT: maximum contribution allowed (80 % rule, from your insurer; 0 = do not check)', 0)
  ]));
  const beSrlCompanyLines = () => [
    info('copyright_gross', 'Copyright income paid by the company', fx('if(copyright_regime, min(director_pay * min(copyright_pct, copyright_max_pct) / (100 - min(copyright_pct, copyright_max_pct)), copyright_cap), 0)'), { hideZero: true, sources: ['be_copy'] }),
    sub('copyright_out', 'Copyright income (paid to you)', 'none', fx('copyright_gross'), { hideZero: true, sources: ['be_copy'], note: 'Deductible for the company. It does not count towards the minimum director pay.' }),
    cost('mv_employer', 'Meal vouchers, paid by the company', 'mv_days * max(mv_face - mv_employee, 0)', { sources: ['be_mealv', 'be_dir_mv'], note: 'A company director can have them, also without staff, with a written agreement. ' + NOT_IN_CASH }),
    cost('ho_paid', 'Home-office allowance, paid by the company', 'ho_month * 12', { sources: ['be_telework', 'be_dirpay'], note: 'Tax-free up to the ceiling if you work from home regularly. Do not also put the same home costs through the company.' }),
    info('mv_disallowed', 'Meal vouchers: part the company cannot deduct', fx('mv_days * max(mv_face - mv_employee - mv_deduct, 0)'), { hideZero: true, sources: ['be_dirpay'], note: 'The company deducts 4 € per voucher when it pays the maximum. The rest is added back to its taxable profit.' }),
    cost('car_company', 'Company car: costs (lease, fuel, insurance)', 'car_cost', { sources: ['be_car'] }),
    beCarSolidarity(),
    privCost(),
    sub('ipt_saved', 'IPT: contribution set aside for your pension', 'retained', fx('ipt_premium * (1 - ipt_tax_pct / 100)'), { hideZero: true, worth: 'pension', sources: ['be_ipt'], note: 'Deductible for the company if it respects the 80 % rule (pension plus other pensions at most 80 % of your last normal gross pay): your insurer calculates the maximum. You receive it at retirement.' }),
    sub('ipt_tax', 'IPT: premium tax', 'tax', pct('ipt_tax_pct', 'ipt_premium'), { hideZero: true, sources: ['be_ipt'] }),
    info('ipt_ok', 'IPT: contribution within the maximum', fx('or(ipt_cap <= 0, ipt_premium <= ipt_cap)'), { display: 'yesno', hideZero: true, sources: ['be_ipt'] }),
    info('car_disallowed', 'Company car: costs the company cannot deduct', fx('car_cost * (100 - car_deduct_pct) / 100'), { hideZero: true, sources: ['be_car'], note: 'The deductible share depends on the fuel type and the date the car was ordered. Added back to the company\'s taxable profit.' })
  ];
  const beSrlPersonalLines = () => [
    cost('mv_paid', 'Meal vouchers: your share', 'mv_days * mv_employee'),
    beCarAtn(),
    info('ho_excess', 'Home-office allowance above the tax-free ceiling', fx('max(ho_paid - ho_cap, 0)'), { hideZero: true }),
    info('benefits_taxable', 'Benefits added to your taxable pay', fx('car_atn + ho_excess + ' + PRIV_TAXABLE), { hideZero: true })
  ];

  // Spain
  const esBenefitValues = () => sect(BEN, [
    V('meal_days', 'Meal tickets: days worked with a ticket', 0, ''), V('meal_face', 'Meal tickets: value per day', 11), V('meal_exempt', 'Meal tickets: tax-free amount per day', 11),
    V('health_premium', 'Health insurance paid by the employer per year', 0), V('health_exempt', 'Health insurance: tax-free amount per person', 500),
    V('car_price', 'Company car: purchase price', 0), V('car_value_pct', 'Company car: yearly value of the private use, share of the price', 20, '%'),
    V('car_cost', 'Company car: yearly cost to the employer', 0), V('car_own', 'Company car: what you pay yourself per year', 0),
    ...privValues()
  ]);
  const esBenefitCompanyLines = () => [
    cost('meal_employer', 'Meal tickets, paid by the employer', 'meal_days * meal_face', { sources: ['es_kind'], note: 'Tax-free up to 11 € per day worked, if the ticket is used on a working day. ' + NOT_IN_CASH }),
    cost('health_employer', 'Health insurance, paid by the employer', 'health_premium', { sources: ['es_kind'], note: 'Tax-free up to 500 € per person a year (1 500 € for a person with a disability).' }),
    cost('car_employer', 'Company car, paid by the employer (net of what you pay)', 'max(car_cost - car_own, 0)', { sources: ['es_kind'] }),
    privCost(),
    info('benefits_total', 'Employer cost of the benefits above', fx('meal_employer + health_employer + car_employer + private_cost'), { hideZero: true })
  ];
  const esBenefitPersonalLines = () => [
    cost('car_own_paid', 'Company car: what you pay yourself', 'car_own'),
    info('car_benefit', 'Company car: value of the private use', fx('max(car_price * car_value_pct / 100 - car_own, 0)'), { hideZero: true, sources: ['es_lirpf', 'es_kind'], note: 'Art. 43 Ley 35/2006: 20 % of the purchase price a year for a car you may also use privately. Social security contributions on the taxable part are not modelled.' }),
    info('benefits_taxable', 'Benefits added to your taxable pay', fx('meal_days * max(meal_face - meal_exempt, 0) + max(health_premium - health_exempt, 0) + car_benefit + ' + PRIV_TAXABLE), { hideZero: true })
  ];

  // Italy
  const itBenefitValues = () => sect(BEN, [
    V('buoni_days', 'Meal vouchers: days worked with a voucher', 0, ''), V('buoni_face', 'Meal vouchers: value per day', 10), V('buoni_exempt', 'Meal vouchers: tax-free amount per day (electronic; 4 € paper)', 10),
    V('fringe_amount', 'Goods, services and welfare paid by the employer per year', 0), V('fringe_limit', 'Fringe benefits: tax-free limit', 1000), V('fringe_limit_children', 'Fringe benefits: limit with dependent children', 2000), yesno('fringe_children', 'You have dependent children'),
    V('car_cost', 'Company car: yearly cost to the employer', 0), V('car_km_cost', 'Company car: ACI cost per km for your model', 0, ''), V('car_km', 'Company car: conventional km a year', 15000, ''),
    V('car_pct', 'Company car: share taxed (10 % electric, 20 % plug-in, 50 % other)', 50, '%'), V('car_own', 'Company car: what you pay yourself per year', 0),
    ...privValues()
  ]);
  const itBenefitCompanyLines = () => [
    cost('buoni_employer', 'Meal vouchers, paid by the employer', 'buoni_days * buoni_face', { sources: ['it_buoni'], note: 'Tax-free up to 10 € a day for electronic vouchers (4 € paper) from 2026; anything above is taxable pay. ' + NOT_IN_CASH }),
    cost('fringe_employer', 'Goods, services and welfare, paid by the employer', 'fringe_amount', { sources: ['it_fringe', 'it_tuir'], note: 'Art. 51 par. 3 TUIR: tax-free up to 1 000 € a year (2 000 € with dependent children); above the limit the whole amount is taxable.' }),
    cost('car_employer', 'Company car, paid by the employer (net of what you pay)', 'max(car_cost - car_own, 0)', { sources: ['it_car'] }),
    privCost(),
    info('benefits_total', 'Employer cost of the benefits above', fx('buoni_employer + fringe_employer + car_employer + private_cost'), { hideZero: true })
  ];
  const itBenefitPersonalLines = () => [
    cost('car_own_paid', 'Company car: what you pay yourself', 'car_own'),
    info('car_benefit', 'Company car: fringe benefit', fx('max(car_km_cost * car_km * car_pct / 100 - car_own, 0)'), { hideZero: true, sources: ['it_car', 'it_tuir'], note: 'Art. 51 par. 4 TUIR: a share of the ACI cost for 15 000 km, set by the type of engine (rules for cars assigned from 2025). Check the ACI table for your exact model. INPS contributions on it are not modelled.' }),
    info('fringe_taxable', 'Fringe benefits above the tax-free limit', fx('if(fringe_amount > if(fringe_children, fringe_limit_children, fringe_limit), fringe_amount, 0)'), { hideZero: true }),
    info('benefits_taxable', 'Benefits added to your taxable pay', fx('buoni_days * max(buoni_face - buoni_exempt, 0) + fringe_taxable + car_benefit + ' + PRIV_TAXABLE), { hideZero: true })
  ];

  // ---------- Other income, savings, equity pay and cross-border (optional blocks, 0 until filled in) ----------
  const ES_SAVINGS = [[6000, 19], [50000, 21], [200000, 23], [300000, 27], [null, 30]];
  /** Values shared by every country: other income received, pension saving, replacement income, tax paid abroad, months in the country. */
  const extraValues = (cc, o) => [
    ...sect(OTH, [
      V('rent_received', 'Rental income received per year (after the costs you pay)', 0), V('div_received', 'Dividends and interest received per year', 0), V('gain_realised', 'Capital gains realised per year (shares, funds, crypto)', 0),
      V('benefit_monthly', 'Sickness, unemployment or other replacement income per month', 0), V('benefit_months', 'Months you receive it', 0, ''),
      ...(cc === 'BE' ? [V('rent_taxable', 'Rental income: taxable amount (indexed cadastral income × 1.4 if let to a tenant)', 0), V('div_tax_pct', 'Dividends and interest: withholding tax', 30, '%'),
        V('gain_exempt', 'Capital gains: yearly exemption', 10000), V('gain_tax_pct', 'Capital gains: tax rate', 10, '%')] : []),
      ...(cc === 'ES' ? [V('rent_reduction_pct', 'Rental income: reduction for a home let as a main residence', 60, '%')] : []),
      ...(cc === 'IT' ? [yesno('cedolare', 'Rental income: flat tax (cedolare secca) instead of IRPEF', 1), V('cedolare_pct', 'Flat tax on rental income', 21, '%'), V('div_tax_pct', 'Dividends and interest: tax', 26, '%'),
        V('gain_tax_pct', 'Capital gains: tax rate (higher for crypto)', 26, '%')] : [])
    ]),
    ...sect(PEN, [
      V('pension_personal', 'Your own pension saving per year (' + { BE: 'pension savings', ES: 'pension plan', IT: 'supplementary pension fund' }[cc] + ')', 0),
      ...(cc === 'BE' ? [V('ps_rate1', 'Pension savings: tax reduction on the first band', 30, '%'), V('ps_cap1', 'Pension savings: first band', 1050), V('ps_rate2', 'Pension savings: tax reduction on the second band', 25, '%'), V('ps_cap2', 'Pension savings: ceiling', 1350)] : []),
      ...(cc === 'ES' ? [V('pp_cap', 'Pension plan: yearly deduction limit', 1500)] : []),
      ...(cc === 'IT' ? [V('pp_cap', 'Supplementary pension: yearly deduction limit', 5300)] : [])
    ]),
    ...(cc === 'ES' ? sect(HH, [yesno('joint_filing', 'Joint tax return (married)'), V('joint_reduction', 'Joint return: reduction of the taxable base', 3400)]) : []),
    ...(cc === 'IT' ? sect(HH, [V('family_credit', 'Tax credit for spouse and children (from your payslip or the Agenzia delle Entrate table)', 0)]) : []),
    ...sect(ABROAD, [V('foreign_tax_paid', 'Income tax already paid abroad on income in your entries', 0), V('months_here', 'Months you live in the country this year', 12, '')]),
    ...(o && o.equity ? sect(EQ, [V('rsu_vest', 'Shares or options of a foreign employer: value at vesting', 0), V('rsu_social_pct', 'Equity pay: social contributions on it', 0, '%')]) : []),
    ...(o && o.fx ? sect(FXS, [V('contract_foreign', 'Contract salary in a foreign currency (replaces the gross salary above when above 0)', 0, ''), V('contract_fx', 'Exchange rate: euros per unit of that currency', 0.86, '')]) : [])
  ];
  const extraLines = (cc, o) => {
    const tax = o.taxExpr, L = [];
    L.push(
      add('rent_in', 'Rental income received', 'income', fx('rent_received'), { hideZero: true }),
      add('div_in', 'Dividends and interest received', 'income', fx('div_received'), { hideZero: true }),
      add('gain_in', 'Capital gains realised', 'income', fx('gain_realised'), { hideZero: true }),
      add('benefit_in', 'Replacement income (sickness, unemployment)', 'income', fx('benefit_monthly * benefit_months'), { hideZero: true, note: 'Taxed with your other income. Taxes on replacement income are often withheld at source: the line below is the final tax.' })
    );
    if (o.equity) L.push(
      add('rsu_in', 'Shares or options of the foreign employer, value at vesting', 'income', fx('rsu_vest'), { hideZero: true, note: 'Taxed as employment income when they vest. If the employer sells shares to cover the withholding, that tax is already inside this amount.' }),
      sub('rsu_social', 'Social contributions on equity pay', 'social', pct('rsu_social_pct', 'rsu_vest'), { hideZero: true, note: 'Whether social contributions apply depends on who pays the equity and the country: ask your EOR.' })
    );
    if (cc === 'BE') L.push(
      sub('div_withheld', 'Withholding tax on dividends and interest', 'tax', pct('div_tax_pct', 'div_received'), { hideZero: true }),
      sub('gain_tax', 'Tax on capital gains', 'tax', pct('gain_tax_pct', 'max(gain_realised - gain_exempt, 0)'), { hideZero: true, sources: ['be_cgt'], note: 'New 10 % tax on realised gains on financial assets from 2026, with a yearly exemption: confirm the exemption and which assets are covered.' }),
      info('ps_relief_max', 'Pension savings: tax reduction', fx('if(pension_personal <= 0, 0, if(pension_personal <= ps_cap1, pension_personal * ps_rate1 / 100, min(pension_personal, ps_cap2) * ps_rate2 / 100))'), { hideZero: true, sources: ['be_ps'] }),
      add('ps_relief', 'Pension savings: tax reduction used', 'tax', fx('min(ps_relief_max, ' + tax + ')'), { hideZero: true, sources: ['be_ps'] }),
      info('other_taxable', 'Other income added to your taxable pay', fx('rent_taxable + benefit_in' + (o.equity ? ' + rsu_vest' : '')), { hideZero: true })
    );
    if (cc === 'ES') L.push(
      sub('savings_tax', 'Tax on dividends, interest and capital gains (savings scale)', 'tax', scale('div_received + gain_realised', ES_SAVINGS), { hideZero: true, sources: ['es_savings'], note: 'Art. 66 and 76 Ley 35/2006.' }),
      info('pension_deduction', 'Pension plan: deduction from your taxable base', fx('min(pension_personal, pp_cap)'), { hideZero: true, sources: ['es_pp'], note: 'Individual plans reduce the taxable base by up to 1 500 € (or 30 % of your work income if lower). Employer contributions to a company plan allow 8 500 € more: not modelled.' }),
      info('joint_red', 'Joint return: reduction of the taxable base', fx('if(joint_filing, joint_reduction, 0)'), { hideZero: true, sources: ['es_lirpf'], note: 'Art. 84 Ley 35/2006. Put your spouse\'s income under other taxable income.' }),
      info('other_taxable', 'Other income added to your taxable base', fx('rent_received * (100 - rent_reduction_pct) / 100 + benefit_in' + (o.equity ? ' + rsu_vest' : '') + ' - pension_deduction - joint_red'), { hideZero: true, sources: ['es_lirpf'], note: 'Rental of a home to a tenant: art. 23 Ley 35/2006 reduces it by 60 %.' })
    );
    if (cc === 'IT') L.push(
      sub('rent_flat', 'Flat tax on rental income (cedolare secca)', 'tax', pct('cedolare_pct', 'if(cedolare, rent_received, 0)'), { hideZero: true, sources: ['it_tuir'] }),
      sub('div_withheld', 'Tax on dividends and interest', 'tax', pct('div_tax_pct', 'div_received'), { hideZero: true, sources: ['it_div'] }),
      sub('gain_tax', 'Tax on capital gains', 'tax', pct('gain_tax_pct', 'gain_realised'), { hideZero: true, note: 'Check the rate for crypto-assets and for government bonds (12.5 %).' }),
      info('pension_deduction', 'Supplementary pension: deduction from your taxable income', fx('min(pension_personal, pp_cap)'), { hideZero: true, sources: ['it_pp'] }),
      info('other_taxable', 'Other income added to your taxable income', fx('if(cedolare, 0, rent_received) + benefit_in' + (o.equity ? ' + rsu_vest' : '') + ' - pension_deduction'), { hideZero: true })
    );
    L.push(sub('pension_paid', 'Your own pension saving', 'retained', fx('pension_personal'), { hideZero: true, worth: 'pension', note: 'Set aside for your retirement.' }));
    L.push(
      sub('foreign_tax', 'Income tax paid abroad', 'tax', fx('foreign_tax_paid'), { hideZero: true }),
      add('foreign_credit', 'Credit for the tax paid abroad', 'tax', fx('min(foreign_tax_paid, ' + tax + ')'), { hideZero: true, note: 'The tax paid abroad is credited against the tax here, up to the tax here on that income (treaty rules vary: ask an adviser for the exact method).' }),
      info('resident_ok', 'You live here at least 183 days', fx('months_here >= 6'), { display: 'yesno', hideZero: true, note: 'The usual test for tax residence. If you moved during the year, income earned before the move may belong to another country: enter only the income that is taxed here.' }),
      info('extra_taxable', 'Extra taxable pay (benefits, other income, deductions)', fx((o.benefits ? 'benefits_taxable + ' : '') + 'other_taxable'), { hideZero: true })
    );
    if (o.fx) L.push(
      info('contract_eur', 'Contract gross salary in euros', fx('if(contract_foreign > 0, contract_foreign * contract_fx, contract_gross)'), { hideZero: true, note: 'A salary in a foreign currency at the exchange rate you entered.' }),
      info('fx_exposure', 'Gross salary change for a 10 % move of the exchange rate', fx('contract_foreign * contract_fx * 0.1'), { hideZero: true })
    );
    return L;
  };
  const orderValues = list => [...list.filter(v => !v.section), ...list.filter(v => v.section)];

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
        ...BE_PERSONAL(),
        ...extraValues('BE')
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
        beIncomeTax('income_tax', 'Income tax for the year (estimate)', 'taxable - min(taxable * flat_exp_pct / 100, flat_exp_cap) + extra_taxable', ['be_rates', 'be_prof']),
        info('withholding_rate', 'Withholding rate Smart suggests', { type: 'scale', mode: 'band', base: '(taxable + other_income) / 12', brackets: [[1000, 11.11], [1200, 12], [1300, 13], [1500, 15], [1700, 17], [1900, 20], [2000, 21], [2250, 24], [3000, 29], [3500, 32], [4000, 34], [5000, 37], [6000, 40], [8000, 42], [null, 44]] }, { display: 'percent', sources: ['smart_guide'], note: 'From Smart\'s table, by average monthly taxable income from all sources. The withholding is an advance: the tax line above is what you finally owe.' }),
        info('withheld_month', 'Withheld from each monthly salary', pct('withholding_rate', 'taxable / 12')),
        sub('not_reimbursed', 'Expenses Smart does not reimburse', 'expenses', data('expenses', 'amount', ['Home office']), { hideZero: true, note: 'Paid from your net salary, with no tax saving.' }),
        sub('coop', 'Smart cooperative share', 'fees', fixed('coop_share'), { sources: ['smart_brochure'], note: '30 € a year, refunded at cost when you leave the cooperative.' }),
        ...extraLines('BE', { taxExpr: 'income_tax' }),
        keep()
      ]
    },
    {
      id: 'be-self', group: 'Belgium', name: 'Self-employed (Belgium)',
      description: 'Self-employed as a main activity (indépendant à titre principal), single person.',
      values: [
        ...BE_SELF_VALUES(),
        V('soc_min_base', 'Minimum income base for social contributions', 17374.08),
        regime('starter', 'Reduced minimum contributions for a starter (primostarter)', {
          years: 1,
          note: 'In your first four quarters of a main activity, the provisional contributions are calculated on a lower minimum income. Contributions are settled later on your real income: this only lowers the minimum.',
          requires: [
            'You start a self-employed activity as your main activity for the first time (no earlier self-employed activity as a main activity).',
            'You expect a low income in the first year; you ask your social insurance fund for the reduction.',
            'It applies to the first four quarters of the activity only; afterwards the normal minimum applies.'
          ],
          sources: ['be_inasti', 'be_starter']
        }),
        V('starter_min_base', 'Starter: minimum income base', 8972.07),
        ...BE_PERSONAL()
      ],
      lines: beSelfLines(sub('social', 'Social contributions (incl. fund fee)', 'social', scale('max(taxable_income, if(starter, starter_min_base, soc_min_base))', BE_SOC, { surcharge: 'soc_fund_fee' }), { sources: ['be_inasti'], note: '20.5 % up to the first threshold, 14.16 % up to the second, on your taxable income (Royal Decree no. 38 of 1967, art. 12).' }))
    },
    {
      id: 'be-self-side', group: 'Belgium', name: 'Self-employed, side activity (Belgium)',
      description: 'Self-employed as a side activity (indépendant à titre complémentaire): you also work as an employee or are retired. Same tax as a main activity, but lower social contributions: none below a small income threshold and no minimum base above it. Social contributions give you fewer rights than a main activity.',
      values: [
        ...BE_SELF_VALUES(),
        V('side_threshold', 'Income below which no contributions are due', 1922.16),
        V('other_income', 'Other taxable income this year (your salary or pension)', 30000),
        V('exempt', 'Tax-free amount', 11550), V('extra_exempt', 'Extra tax-free amount (children, disability)', 0),
        V('communal', 'Municipal surcharge', 7, '%'),
        ...beHousehold()
      ],
      lines: beSelfLines(sub('social', 'Social contributions (incl. fund fee)', 'social', scale('if(taxable_income >= side_threshold, taxable_income, 0)', BE_SOC, { surcharge: 'soc_fund_fee' }), { sources: ['be_inasti', 'be_side'], note: 'Side activity: nothing below the threshold, then the same rates as a main activity (20.5 % up to the first threshold), with no minimum base. If your self-employed income grows above your employment income, your fund may treat it as a main activity.' }))
    },
    {
      id: 'be-employee', group: 'Belgium', name: 'Employee (Belgium)',
      description: 'A plain salaried job in Belgium, to compare with the other options. Your income entries are what the employer spends on you each year; employer contributions come out of it, then your own contributions and tax.',
      values: [
        V('employer_rate', 'Employer social contributions (25 % base, plus sector and insurance costs)', 27, '%'),
        V('employee_soc_pct', 'Employee social contributions', 13.07, '%'),
        V('flat_exp_pct', 'Flat-rate professional expenses', 30, '%'), V('flat_exp_cap', 'Flat-rate expenses cap', 6070),
        ...beExpatValues('Your employer must be the one that recruits you and applies for you.'),
        ...beBenefitValues(),
        ...BE_PERSONAL(),
        ...extraValues('BE', { taxExpr: 'income_tax', benefits: true, equity: true })
      ],
      lines: [
        add('budget', 'What the employer spends on you', 'income', data('income')),
        ...beBenefitCompanyLines(),
        sub('employer_costs', 'Employer social contributions (paid by the employer)', 'social', pct('employer_rate', 'gross - ss_exempt'), { sources: ['be_employer'], note: 'About 25 % basic contributions on private-sector pay, plus small special contributions, workplace accident insurance and occupational health. Count the 13th month and double holiday pay in the budget.' }),
        subtotal('gross', 'Gross salary'),
        ...beExpatLines(),
        sub('employee_soc', 'Employee social contributions', 'social', pct('employee_soc_pct', 'gross - ss_exempt'), { sources: ['be_onss'] }),
        ...beBenefitPersonalLines(),
        info('taxable', 'Taxable salary', fx('gross - employee_soc - tax_exempt + extra_taxable')),
        beIncomeTax('income_tax', 'Income tax (withheld monthly, settled in your tax return)', 'taxable - min(taxable * flat_exp_pct / 100, flat_exp_cap)', ['be_rates', 'be_prof']),
        beSpecialSoc(),
        ...extraLines('BE', { taxExpr: 'income_tax', benefits: true, equity: true }),
        keep()
      ]
    },
    {
      id: 'be-srl', group: 'Belgium', name: 'Company SRL (Belgium)',
      description: 'One-person SRL that pays you a director salary and pays out the rest as dividends.',
      values: [
        V('director_pay', 'Director pay per year', 51000), V('accountant', 'Accountant per year', 3500), V('company_contribution', 'Company social contribution', 393),
        V('payout_pct', 'Profit paid out as dividends', 100, '%'), V('company_year', 'Financial year of the company', 4, ''),
        V('reduced_rate', 'Reduced corporate tax rate', 20, '%'), V('reduced_band', 'Reduced rate applies up to', 100000), V('standard_rate', 'Standard corporate tax rate', 25, '%'),
        V('min_director_pay', 'Minimum director pay for the reduced rate', 51000), V('min_pay_exempt_years', 'New company: years exempt from the minimum pay', 4, ''),
        V('div_reduced', 'Dividend withholding, reduced (VVPRbis)', 18, '%'), V('div_reduced_year', 'Reduced withholding from the profits of year', 4, ''), V('div_standard', 'Dividend withholding before that', 30, '%'),
        V('liq_levy_pct', 'Liquidation reserve: levy when set aside', 10, '%'),
        V('dir_flat_pct', 'Director flat-rate expenses', 3, '%'), V('dir_flat_cap', 'Director flat-rate cap', 3200),
        V('soc_min_base', 'Minimum income base for social contributions', 17374.08), V('soc_fund_fee', 'Social fund management fee', 4.05, '%'),
        ...beSrlValues(),
        ...BE_PERSONAL(),
        ...extraValues('BE', { taxExpr: 'director_tax', benefits: true })
      ],
      lines: [
        invoiced(),
        sub('company_expenses', 'Expenses paid by the company', 'expenses', data('expenses'), { sources: ['be_prof'], note: 'Art. 49 CIR 92.' }),
        sub('accountant_fee', 'Accountant', 'fees', fixed('accountant')),
        sub('company_contrib', 'Company social contribution', 'fees', fixed('company_contribution'), { sources: ['be_cc'] }),
        sub('director_pay_out', 'Director pay (paid to you)', 'none', fixed('director_pay'), { sources: ['be_reform'], note: 'Minimum for the reduced rate: art. 215 CIR 92.' }),
        ...beSrlCompanyLines(),
        subtotal('company_profit', 'Company profit'),
        info('exp_disallowed', 'Expenses the company cannot deduct (added back to its profit)', data('expenses', 'nondeductible'), { hideZero: true, note: 'The non-deductible part of each expense (e.g. 31 % of restaurant costs in Belgium) is paid by the company but added back to its taxable profit.' }),
        info('taxable_profit', 'Taxable profit', fx('company_profit + car_disallowed + exp_disallowed + mv_disallowed'), { hideZero: true }),
        info('reduced_ok', 'Reduced corporate tax rate applies', fx('and(or(company_year <= min_pay_exempt_years, director_pay >= min(min_director_pay, taxable_profit)), car_atn <= (director_pay + benefits_taxable) * atn_max_pct / 100)'), { display: 'yesno', sources: ['be_p215', 'be_dirpay'], note: 'The minimum pay (51 000 €, or the taxable profit if lower) is not required in the first four years of a new company, counted from the founder\'s first registration if the company continues their activity. Flat-rate benefits such as a car may be at most 20 % of your pay.' }),
        sub('corporate_tax', 'Corporate tax', 'tax', scale('max(taxable_profit, 0)', [['if(reduced_ok, reduced_band, 0)', 'reduced_rate'], [null, 'standard_rate']]), { sources: ['be_corp', 'be_p215'], note: 'Art. 215 CIR 92.' }),
        subtotal('after_tax', 'Profit after corporate tax'),
        sub('retained', 'Kept in the company', 'retained', fx('max(after_tax, 0) * (100 - payout_pct) / 100'), { hideZero: true, worth: 'company' }),
        sub('dividend_tax', 'Withholding tax on dividends', 'tax', pct('if(company_year >= div_reduced_year, div_reduced, div_standard)', 'max(after_tax, 0) * payout_pct / 100'), { sources: ['be_prog', 'be_div'], note: 'Art. 269 CIR 92. For shares paid in cash from 2026, the reduced rate starts with the profits of the third financial year after the one of the contribution: the fourth year of a new company (the Chamber\'s example: first year closed in 2024, reduced rate from the 2027 year, during it as an interim dividend). Before that it is 30 %. Profits of earlier years also get the reduced rate if they are paid out from then on.' }),
        add('director_pay_in', 'Director pay received', 'none', fixed('director_pay')),
        add('copyright_in', 'Copyright income received', 'none', fx('copyright_gross'), { hideZero: true, sources: ['be_copy'] }),
        sub('copyright_tax', 'Tax on copyright income', 'tax', pct('copyright_tax_pct * (1 + communal / 100)', 'copyright_gross'), { hideZero: true, sources: ['be_copy'], note: 'Art. 17 § 1, 5° and 171 CIR 92: 15 %, with no flat-rate expenses unless you hold an arts work certificate. It has to be declared, so the municipal surcharge is counted here to be careful.' }),
        sub('director_social', 'Your social contributions', 'social', scale('max(director_pay - director_social - plci_paid, soc_min_base)', BE_SOC, { surcharge: 'soc_fund_fee' }), { sources: ['be_inasti'] }),
        ...bePlciLines('director_pay - director_social'),
        ...beSrlPersonalLines(),
        info('director_taxable', 'Your taxable pay', fx('director_pay - director_social - plci_paid + extra_taxable')),
        beIncomeTax('director_tax', 'Your income tax', 'director_taxable - min(director_taxable * dir_flat_pct / 100, dir_flat_cap)', ['be_rates', 'be_dir']),
        ...extraLines('BE', { taxExpr: 'director_tax', benefits: true }),
        keep()
      ]
    },
    {
      id: 'eor-be', group: 'Belgium', name: 'EOR employee, e.g. Rippling (Belgium)',
      description: 'You work from Belgium for a foreign (e.g. US) company that hires you through an employer of record.' + EOR_NOTE + ' Belgian contracts usually include a 13th month and double holiday pay: count them in the gross salary.',
      values: [
        ...EOR_VALUES(),
        V('employer_rate', 'Employer social contributions (25 % base, plus sector and insurance costs)', 27, '%'),
        V('employee_soc_pct', 'Employee social contributions', 13.07, '%'),
        V('flat_exp_pct', 'Flat-rate professional expenses', 30, '%'), V('flat_exp_cap', 'Flat-rate expenses cap', 6070),
        ...beExpatValues('With an EOR, its Belgian entity is your employer and must apply for you: ask Rippling whether it does.'),
        ...beBenefitValues(),
        ...BE_PERSONAL(),
        ...extraValues('BE', { taxExpr: 'income_tax', benefits: true, equity: true, fx: true })
      ],
      lines: [
        eorBudget(' + benefits_total'),
        eorFee(),
        ...beBenefitCompanyLines(),
        sub('employer_costs', 'Employer social contributions (paid by the company)', 'social', pct('employer_rate', 'gross - ss_exempt'), { sources: ['be_employer'], note: 'About 25 % basic contributions on private-sector pay, plus small special contributions, workplace accident insurance and occupational health.' }),
        subtotal('gross', 'Gross salary'),
        ...beExpatLines(),
        sub('employee_soc', 'Employee social contributions', 'social', pct('employee_soc_pct', 'gross - ss_exempt'), { sources: ['be_onss'] }),
        ...beBenefitPersonalLines(),
        info('taxable', 'Taxable salary', fx('gross - employee_soc - tax_exempt + extra_taxable')),
        beIncomeTax('income_tax', 'Income tax (withheld monthly, settled in your tax return)', 'taxable - min(taxable * flat_exp_pct / 100, flat_exp_cap)', ['be_rates', 'be_prof']),
        beSpecialSoc(),
        ...extraLines('BE', { taxExpr: 'income_tax', benefits: true, equity: true, fx: true }),
        keep()
      ]
    },
    {
      id: 'es-autonomo', group: 'Spain', name: 'Autónomo (Spain)',
      description: 'Self-employed in Spain, simplified direct estimation (estimación directa simplificada).',
      values: [
        V('gestoria', 'Gestoría (accountant) per year', 900), V('cuota_rate', 'RETA contribution rate', 31.5, '%'), V('ss_generic_pct', 'Generic deduction for the RETA band', 7, '%'),
        regime('tarifa_plana', 'Tarifa plana for a new autónomo', {
          years: 1,
          note: 'A reduced flat monthly contribution for the first 12 months, extended by 12 more if your net income stays below the minimum wage. It replaces the income-based cuota.',
          requires: [
            'You register as an autónomo for the first time, or you were not registered in the last 2 years (3 years if you already used the tarifa plana before).',
            'You are not a company administrator or partner whose activity places you in the RETA through the company.',
            'You owe no debt to Social Security or the tax office when you apply.',
            'It lasts 12 months; the 12 months after that need an income below the minimum wage.'
          ],
          sources: ['es_orden', 'es_ss']
        }),
        V('flat_fee_monthly', 'Tarifa plana per month', 88.64),
        V('difficult_pct', 'Hard-to-justify expenses', 5, '%'), V('difficult_cap', 'Hard-to-justify cap', 2000),
        ...ES_PERSONAL(),
        ...extraValues('ES')
      ],
      lines: [
        invoiced(),
        sub('prof_expenses', 'Professional expenses (deductible part)', 'expenses', data('expenses', 'deductible'), { sources: ['es_eds'] }),
        sub('gestoria_fee', 'Gestoría (accountant)', 'fees', fixed('gestoria')),
        subtotal('before_ss', 'Before social security'),
        info('reta_base', 'RETA minimum base for your income band (monthly)', { type: 'scale', mode: 'band', base: 'max(before_ss, 0) * (1 - ss_generic_pct / 100) / 12', brackets: [[670, 653.59], [900, 718.95], [1166.70, 849.67], [1300, 950.98], [1500, 960.78], [1700, 960.78], [1850, 1143.79], [2030, 1209.15], [2330, 1274.51], [2760, 1356.21], [3190, 1437.91], [3620, 1519.61], [4050, 1601.31], [6000, 1732.03], [null, 1928.10]] }, { sources: ['es_cuota', 'es_orden'] }),
        sub('cuota', 'RETA cuota', 'social', fx('if(tarifa_plana, flat_fee_monthly * 12, reta_base * cuota_rate / 100 * 12)'), { sources: ['es_ss', 'es_orden'], note: 'Real Decreto-ley 13/2022 · Orden PJC/297/2026.' }),
        subtotal('net_yield', 'Net yield (rendimiento neto)'),
        info('hard_to_justify', 'Hard-to-justify expenses', pct('difficult_pct', 'max(net_yield, 0)', { cap: 'difficult_cap' }), { sources: ['es_eds'], note: 'Art. 30 RIRPF.' }),
        info('tax_base', 'Taxable base', fx('max(net_yield - hard_to_justify + extra_taxable, 0)')),
        esFamily(),
        ...esIrpf('tax_base'),
        nondeductible(),
        ...extraLines('ES', { taxExpr: 'irpf_state + irpf_regional' }),
        keep()
      ]
    },
    {
      id: 'es-sl', group: 'Spain', name: 'Company SL (Spain)',
      description: 'One-person SL that pays you an administrator salary plus dividends. Micro-company corporate tax scale.',
      values: [
        V('director_pay', 'Administrator salary per year', 30000), V('gestoria', 'Gestoría (accountant) per year', 1800),
        V('admin_cuota_base', 'RETA base for company administrators (monthly)', 1000), V('cuota_rate', 'RETA contribution rate', 31.5, '%'),
        yesno('company_pays_cuota', 'The company pays your RETA cuota', 1), V('work_expenses', 'Other deductible work expenses', 2000),
        V('payout_pct', 'Profit paid out as dividends', 100, '%'), V('company_year', 'Financial year of the company', 3, ''),
        V('new_company_rate', 'Corporate tax, new company', 15, '%'), V('new_company_years', 'New-company rate applies for years', 2, ''),
        ...esBenefitValues(),
        ...ES_PERSONAL(),
        ...extraValues('ES', { taxExpr: 'irpf_state + irpf_regional', benefits: true })
      ],
      lines: [
        invoiced(),
        sub('company_expenses', 'Expenses paid by the company', 'expenses', data('expenses')),
        sub('gestoria_fee', 'Gestoría (accountant)', 'fees', fixed('gestoria')),
        sub('director_pay_out', 'Administrator salary (paid to you)', 'none', fixed('director_pay')),
        info('cuota_yearly', 'RETA cuota for administrators, per year', pct('cuota_rate', 'admin_cuota_base * 12'), { sources: ['es_cuota'] }),
        sub('cuota_company', 'Your RETA cuota, paid by the company', 'social', fx('if(company_pays_cuota, cuota_yearly, 0)'), { hideZero: true }),
        ...esBenefitCompanyLines(),
        subtotal('company_profit', 'Company profit'),
        info('exp_disallowed', 'Expenses the company cannot deduct (added back to its profit)', data('expenses', 'nondeductible'), { hideZero: true, note: 'The non-deductible part of each expense (e.g. 31 % of restaurant costs in Belgium) is paid by the company but added back to its taxable profit.' }),
        sub('is_new', 'Corporate tax, new-company rate', 'tax', pct('if(company_year <= new_company_years, new_company_rate, 0)', 'max(company_profit + exp_disallowed, 0)'), { hideZero: true, sources: ['es_is'], note: 'Art. 29 Ley 27/2014 (LIS).' }),
        sub('is_scale', 'Corporate tax, micro-company scale', 'tax', scale('if(company_year <= new_company_years, 0, max(company_profit + exp_disallowed, 0))', [[50000, 19], [null, 21]]), { hideZero: true, sources: ['es_is'], note: 'Art. 29 Ley 27/2014 (LIS).' }),
        subtotal('after_tax', 'Profit after corporate tax'),
        sub('retained', 'Kept in the company', 'retained', fx('max(after_tax, 0) * (100 - payout_pct) / 100'), { hideZero: true, worth: 'company' }),
        sub('dividend_tax', 'Tax on dividends (savings scale)', 'tax', scale('max(after_tax, 0) * payout_pct / 100', [[6000, 19], [50000, 21], [200000, 23], [300000, 27], [null, 30]]), { sources: ['es_savings'], note: 'Art. 66 and 76 Ley 35/2006.' }),
        add('director_pay_in', 'Administrator salary received', 'none', fixed('director_pay')),
        sub('cuota_personal', 'Your RETA cuota', 'social', fx('if(company_pays_cuota, 0, cuota_yearly)'), { hideZero: true }),
        ...esBenefitPersonalLines(),
        esFamily(),
        info('salary_base', 'Taxable salary', fx('max(director_pay - cuota_personal - work_expenses + extra_taxable, 0)')),
        ...esIrpf('salary_base'),
        ...extraLines('ES', { taxExpr: 'irpf_state + irpf_regional', benefits: true }),
        keep()
      ]
    },
    {
      id: 'eor-es', group: 'Spain', name: 'EOR employee, e.g. Rippling (Spain)',
      description: 'You work from Spain for a foreign (e.g. US) company that hires you through an employer of record.' + EOR_NOTE + ' If you move to Spain for this job, the Beckham law can tax the salary at a flat 24 %.',
      values: [
        ...EOR_VALUES(),
        V('employer_rate', 'Employer social security (23.6 % + unemployment 5.5 % + MEI and others, incl. 1.5 % accident cover)', 32.15, '%'),
        V('employee_rate', 'Employee social security (4.7 % + unemployment 1.55 % + MEI and training)', 6.5, '%'),
        V('max_base', 'Maximum contribution base per year (5 101.20 € a month)', 61214.40),
        V('solid_1', 'Solidarity contribution, first 10 % above the maximum base', 1.15, '%'), V('solid_2', 'Solidarity contribution, 10 % to 50 % above', 1.25, '%'), V('solid_3', 'Solidarity contribution, beyond 50 % above', 1.46, '%'),
        V('solid_employer_share', 'Part of the solidarity contribution paid by the employer', 83.33, '%'),
        V('other_expenses', 'Fixed deduction for employment income', 2000),
        regime('beckham', 'Beckham law: special regime for people moving to Spain', {
          years: 6,
          note: 'The year you become resident and the next five: 24 % on employment income up to 600 000 €, 47 % above, with no personal minimum or deductions. You are taxed like a non-resident, so most foreign income other than your salary is not taxed in Spain.',
          requires: [
            'You were not tax-resident in Spain in any of the 5 years before the year you move.',
            'You move to Spain for work: an employment contract with a Spanish employer (an EOR\'s Spanish entity is one), remote work for a foreign company under the international teleworker visa, or as a director of a Spanish company.',
            'You earn no income through a permanent establishment in Spain (no self-employed activity).',
            'You opt in with form 149 within 6 months of registering with Spanish Social Security.'
          ],
          sources: ['es_lirpf', 'es_149']
        }),
        V('beckham_rate', 'Beckham law rate', 24, '%'), V('beckham_cap', 'Beckham law rate applies up to', 600000), V('beckham_top', 'Beckham law rate above that', 47, '%'),
        ...esBenefitValues(),
        ...ES_PERSONAL(),
        ...extraValues('ES', { taxExpr: 'irpf_state + irpf_regional', benefits: true, equity: true, fx: true })
      ],
      lines: [
        eorBudget(' + benefits_total'),
        eorFee(),
        ...esBenefitCompanyLines(),
        sub('employer_costs', 'Employer social security (paid by the company)', 'social', fx('min(gross, max_base) * employer_rate / 100 + solidarity * solid_employer_share / 100'), { sources: ['es_cot', 'es_orden'], note: 'On pay up to the maximum base, plus the employer\'s part of the solidarity contribution.' }),
        subtotal('gross', 'Gross salary'),
        ...esBenefitPersonalLines(),
        info('solidarity', 'Solidarity contribution on pay above the maximum base (total)', scale('gross', [['max_base', 0], ['max_base * 1.1', 'solid_1'], ['max_base * 1.5', 'solid_2'], [null, 'solid_3']]), { hideZero: true, sources: ['es_solid'] }),
        sub('employee_soc', 'Employee social security', 'social', fx('min(gross, max_base) * employee_rate / 100 + solidarity * (100 - solid_employer_share) / 100'), { sources: ['es_cot', 'es_orden'] }),
        info('work_reduction', 'Reduction for low employment income', fx('if(beckham, 0, if(gross - employee_soc <= 14852, 7302, if(gross - employee_soc <= 17673.52, 7302 - 1.75 * (gross - employee_soc - 14852), if(gross - employee_soc <= 19747.5, 2364.34 - 1.14 * (gross - employee_soc - 17673.52), 0))))'), { hideZero: true, sources: ['es_lirpf'], note: 'Art. 20 Ley 35/2006.' }),
        info('tax_base', 'Taxable base', fx('if(beckham, 0, max(gross - employee_soc - other_expenses - work_reduction + extra_taxable, 0))'), { hideZero: true, sources: ['es_lirpf'], note: 'Art. 19 Ley 35/2006: social security and a flat 2 000 € are deducted.' }),
        esFamily(),
        ...esIrpf('tax_base').map(l => Object.assign(l, { hideZero: true })),
        sub('beckham_tax', 'Tax under the Beckham law', 'tax', scale('if(beckham, gross + extra_taxable, 0)', [['beckham_cap', 'beckham_rate'], [null, 'beckham_top']]), { hideZero: true, sources: ['es_lirpf'], note: 'Art. 93 Ley 35/2006: the year you become resident and the next five, if you were not resident in Spain in the previous five years. Apply within six months of registering with Social Security. No personal minimum or deductions.' }),
        ...extraLines('ES', { taxExpr: 'irpf_state + irpf_regional', benefits: true, equity: true, fx: true }),
        keep()
      ]
    },
    {
      id: 'it-forfettario', group: 'Italy', name: 'Partita IVA, flat-rate regime (Italy)',
      description: 'Self-employed professional under the regime forfettario: no VAT charged, taxed on a fixed share of revenue at 15 % (5 % for a new activity), up to 85 000 € of revenue a year. INPS Gestione Separata.',
      values: [
        V('coefficient', 'Profitability coefficient for your ATECO code (78 % for most professionals)', 78, '%'),
        V('tax_rate', 'Substitute tax', 15, '%'),
        regime('startup', 'Start-up rate for a new activity (5 %)', {
          years: 5,
          note: 'The substitute tax is 5 % instead of 15 % for the first five years of the activity.',
          requires: [
            'You did not carry on a business, profession or craft in the 3 years before starting, even as a partner.',
            'The new activity does not simply continue a job you had before as an employee or self-employed person (a compulsory traineeship for a profession does not count).',
            'If you take over someone else\'s business, its revenue in the previous year was within the limit of the regime.'
          ],
          sources: ['it_forf_law', 'it_forf']
        }),
        V('startup_rate', 'Start-up rate', 5, '%'),
        yesno('insured_elsewhere', 'You already pay into another compulsory pension scheme (employee, pensioner)'), V('inps_rate_other', 'INPS rate if insured elsewhere', 24, '%'),
        V('inps_rate', 'INPS Gestione Separata rate', 26.07, '%'), V('inps_cap', 'INPS maximum income base', 122295),
        V('limit', 'Revenue limit for the regime', 85000),
        V('commercialista', 'Accountant (commercialista) per year', 1000), V('stamp_duty', 'Stamp duty on invoices (2 € each)', 24)
      ],
      lines: [
        invoiced(),
        info('within_limit', 'Revenue within the limit of the regime', fx('invoiced <= limit'), { display: 'yesno', sources: ['it_forf_law', 'it_forf'], note: 'Between 85 000 € and 100 000 € you leave the regime the next year; above 100 000 € you leave it at once and the year is taxed under the ordinary rules (see Partita IVA, ordinary regime).' }),
        info('flat_income', 'Taxable income: revenue × coefficient', pct('coefficient', 'invoiced'), { sources: ['it_forf_law'], note: 'Art. 1 par. 64 L. 190/2014. Real expenses are not deducted: the coefficient stands in for them.' }),
        sub('inps', 'INPS Gestione Separata', 'social', pct('if(insured_elsewhere, inps_rate_other, inps_rate)', 'flat_income', { maxBase: 'inps_cap' }), { sources: ['it_gs', 'it_gs_values'], note: 'Craftsmen and traders pay into the Gestione Artigiani e Commercianti instead (about 24 % with a fixed minimum, which flat-rate taxpayers can cut by 35 %).' }),
        sub('substitute_tax', 'Substitute tax (imposta sostitutiva)', 'tax', pct('if(startup, startup_rate, tax_rate)', 'max(flat_income - inps, 0)'), { sources: ['it_forf_law', 'it_forf'], note: 'Replaces IRPEF and the regional and municipal surcharges. The INPS contributions you pay are deducted first.' }),
        sub('real_expenses', 'Your expenses (not deductible in this regime)', 'expenses', data('expenses'), { hideZero: true }),
        sub('commercialista_fee', 'Accountant (commercialista)', 'fees', fixed('commercialista')),
        sub('stamp', 'Stamp duty on invoices', 'fees', fixed('stamp_duty'), { hideZero: true, note: '2 € on each invoice above 77.47 € without VAT.' }),
        keep()
      ]
    },
    {
      id: 'it-ordinario', group: 'Italy', name: 'Partita IVA, ordinary regime (Italy)',
      description: 'Self-employed professional under the ordinary regime: real expenses, INPS Gestione Separata, progressive IRPEF with the tax credit for the self-employed, regional and municipal surcharges. No IRAP for individuals since 2022.',
      values: [
        V('commercialista', 'Accountant (commercialista) per year', 2000),
        V('inps_rate', 'INPS Gestione Separata rate', 26.07, '%'), V('inps_cap', 'INPS maximum income base', 122295),
        ...itImpatriati(), ...IT_PERSONAL(),
        yesno('insured_elsewhere', 'You already pay into another compulsory pension scheme (employee, pensioner)'), V('inps_rate_other', 'INPS rate if insured elsewhere', 24, '%'),
        ...extraValues('IT')
      ],
      lines: [
        invoiced(),
        sub('prof_expenses', 'Professional expenses (deductible part)', 'expenses', data('expenses', 'deductible'), { sources: ['it_tuir'], note: 'Art. 54 TUIR.' }),
        sub('commercialista_fee', 'Accountant (commercialista)', 'fees', fixed('commercialista')),
        subtotal('prof_income', 'Professional income'),
        sub('inps', 'INPS Gestione Separata', 'social', pct('if(insured_elsewhere, inps_rate_other, inps_rate)', 'max(prof_income, 0)', { maxBase: 'inps_cap' }), { sources: ['it_gs', 'it_gs_values'] }),
        itImpatriatiLine('prof_income - inps'),
        info('taxable', 'Taxable income', fx('max(prof_income - inps - impatriati_exempt + extra_taxable, 0)'), { note: 'INPS contributions are deductible (art. 10 TUIR).' }),
        ...itIrpef('taxable', 'self_credit', [
          info('self_credit', 'Tax credit for the self-employed', fx(IT_SELF_CREDIT), { sources: ['it_tuir'], note: 'Art. 13 par. 5 TUIR. Clients that are businesses withhold 20 % of each invoice (ritenuta d\'acconto): an advance on this tax, not an extra cost.' })
        ]),
        nondeductible(),
        ...extraLines('IT', { taxExpr: 'irpef + surcharges' }),
        keep()
      ]
    },
    {
      id: 'it-srl', group: 'Italy', name: 'Company SRL (Italy)',
      description: 'One-person SRL that pays you a director fee and pays out the rest as dividends. IRES 24 %, IRAP 3.9 %, 26 % on dividends. If you also work in a commercial business of the company, INPS adds the Gestione Commercianti on top.',
      values: [
        V('director_pay', 'Director fee per year', 40000), V('commercialista', 'Accountant (commercialista) per year', 3500),
        V('company_fixed', 'Chamber of commerce, certified e-mail, books and other fixed costs', 800),
        V('payout_pct', 'Profit paid out as dividends', 100, '%'),
        V('ires_rate', 'Corporate tax (IRES)', 24, '%'), V('irap_rate', 'Regional tax on production (IRAP)', 3.9, '%'),
        V('gs_rate', 'INPS Gestione Separata rate for directors', 33.72, '%'), V('gs_company_share', 'Part paid by the company', 66.67, '%'), V('gs_cap', 'INPS maximum income base', 122295),
        V('div_tax', 'Tax on dividends', 26, '%'),
        ...itBenefitValues(),
        ...itImpatriati(), ...IT_PERSONAL(),
        ...extraValues('IT', { taxExpr: 'irpef + surcharges', benefits: true })
      ],
      lines: [
        invoiced(),
        sub('company_expenses', 'Expenses paid by the company', 'expenses', data('expenses')),
        sub('commercialista_fee', 'Accountant (commercialista)', 'fees', fixed('commercialista')),
        sub('company_costs', 'Fixed company costs', 'fees', fixed('company_fixed')),
        sub('director_pay_out', 'Director fee (paid to you)', 'none', fixed('director_pay')),
        sub('gs_company', 'INPS on your fee, company\'s two thirds', 'social', pct('gs_rate * gs_company_share / 100', 'min(director_pay, gs_cap)'), { sources: ['it_gs'], note: 'Directors pay into the Gestione Separata: two thirds by the company, one third by you.' }),
        ...itBenefitCompanyLines(),
        subtotal('company_profit', 'Company profit'),
        info('exp_disallowed', 'Expenses the company cannot deduct (added back to its profit)', data('expenses', 'nondeductible'), { hideZero: true, note: 'The non-deductible part of each expense (e.g. 31 % of restaurant costs in Belgium) is paid by the company but added back to its taxable profit.' }),
        sub('irap', 'IRAP', 'tax', pct('irap_rate', 'max(invoiced - company_expenses - commercialista_fee - company_costs + exp_disallowed, 0)'), { sources: ['it_irap'], note: 'D.Lgs. 446/1997. The director fee and its contributions are not deductible for IRAP. Some regions use another rate.' }),
        sub('ires', 'Corporate tax (IRES)', 'tax', pct('ires_rate', 'max(company_profit + exp_disallowed, 0)'), { sources: ['it_tuir'], note: 'Art. 77 TUIR. Ignores the small part of IRAP that is deductible.' }),
        subtotal('after_tax', 'Profit after tax'),
        sub('retained', 'Kept in the company', 'retained', fx('max(after_tax, 0) * (100 - payout_pct) / 100'), { hideZero: true, worth: 'company' }),
        sub('dividend_tax', 'Tax on dividends', 'tax', pct('div_tax', 'max(after_tax, 0) * payout_pct / 100'), { sources: ['it_div'], note: 'Art. 27 DPR 600/1973: final 26 % withholding.' }),
        add('director_pay_in', 'Director fee received', 'none', fixed('director_pay')),
        sub('gs_personal', 'INPS on your fee, your third', 'social', pct('gs_rate * (100 - gs_company_share) / 100', 'min(director_pay, gs_cap)'), { sources: ['it_gs'] }),
        ...itBenefitPersonalLines(),
        itImpatriatiLine('director_pay - gs_personal'),
        info('taxable', 'Taxable fee', fx('director_pay - gs_personal - impatriati_exempt + extra_taxable'), { note: 'Taxed like a salary (art. 50 par. 1 c-bis TUIR). Whether the regime for people moving to Italy covers a director fee depends on your case: confirm it with an adviser before ticking it.' }),
        ...itIrpef('taxable', 'work_credit', [
          info('work_credit', 'Tax credit for employment income', fx(IT_EMPLOYEE_CREDIT), { sources: ['it_tuir', 'it_detr'], note: 'Art. 13 par. 1 TUIR, which also covers director fees.' })
        ]),
        ...extraLines('IT', { taxExpr: 'irpef + surcharges', benefits: true }),
        keep()
      ]
    },
    {
      id: 'eor-it', group: 'Italy', name: 'EOR employee, e.g. Rippling (Italy)',
      description: 'You work from Italy for a foreign (e.g. US) company that hires you through an employer of record.' + EOR_NOTE + ' The gross salary (RAL) includes the 13th and, in some contracts, 14th month.',
      values: [
        ...EOR_VALUES(),
        V('employer_rate', 'Employer INPS and INAIL contributions (office job)', 30, '%'),
        V('tfr_pct', 'Severance pay set aside each year (TFR)', 6.91, '%'),
        V('employee_rate', 'Employee INPS contributions', 9.19, '%'),
        V('extra_rate', 'Extra employee contribution above the threshold', 1, '%'), V('extra_threshold', 'Threshold for the extra contribution', 56224),
        V('contrib_cap', 'Maximum contribution base (if you started working after 1995)', 122295),
        ...itBenefitValues(),
        ...itImpatriati(), ...IT_PERSONAL(),
        ...extraValues('IT', { taxExpr: 'irpef + surcharges', benefits: true, equity: true, fx: true })
      ],
      lines: [
        eorBudget(' + tfr + benefits_total'),
        eorFee(),
        ...itBenefitCompanyLines(),
        sub('employer_costs', 'Employer contributions (paid by the company)', 'social', pct('employer_rate', 'gross')),
        sub('tfr', 'Severance pay set aside (TFR), paid to you when you leave', 'retained', pct('tfr_pct', 'gross'), { worth: 'pension', note: 'Gross ÷ 13.5, less 0.5 % paid to INPS (art. 2120 Civil Code). Taxed separately when paid out.' }),
        subtotal('gross', 'Gross salary (RAL)'),
        ...itBenefitPersonalLines(),
        sub('employee_soc', 'Employee INPS contributions', 'social', scale('min(gross, contrib_cap)', [['extra_threshold', 'employee_rate'], [null, 'employee_rate + extra_rate']]), { sources: ['it_inps_emp'] }),
        info('employment_income', 'Employment income after contributions', fx('gross - employee_soc')),
        itImpatriatiLine('employment_income'),
        info('taxable', 'Taxable salary', fx('employment_income - impatriati_exempt + extra_taxable')),
        ...itIrpef('taxable', 'work_credit + cuneo_credit', [
          info('work_credit', 'Tax credit for employees', fx(IT_EMPLOYEE_CREDIT), { sources: ['it_tuir', 'it_detr'], note: 'Art. 13 par. 1 TUIR.' }),
          info('cuneo_credit', 'Extra tax credit for employees (20 000–40 000 €)', fx('if(and(total_income > 20000, total_income <= 32000), 1000, if(and(total_income > 32000, total_income < 40000), 1000 * (40000 - total_income) / 8000, 0))'), { hideZero: true, sources: ['it_cuneo'], note: 'Tax wedge cut, L. 207/2024.' })
        ]),
        add('cuneo_bonus', 'Tax-free bonus for low pay', 'tax', pct('if(total_income <= 20000, if(total_income <= 8500, 7.1, if(total_income <= 15000, 5.3, 4.8)), 0)', 'employment_income'), { hideZero: true, sources: ['it_cuneo'], note: 'Tax wedge cut, L. 207/2024: a share of the pay added to your salary, for total income up to 20 000 €.' }),
        ...extraLines('IT', { taxExpr: 'irpef + surcharges', benefits: true, equity: true, fx: true }),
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

  // ---------- what the Optimise page may change, and the conditions a result must meet ----------
  const L = (key, max, step, min) => ({ key, min: min == null ? 0 : min, max, step: step || 1 });
  const PENSION = { BE: L('pension_personal', 'ps_cap2', 50), ES: L('pension_personal', 'pp_cap', 50), IT: L('pension_personal', 'pp_cap', 50) };
  const PROFIT_OK = { expr: 'company_profit >= 0', label: 'The company earns what it pays you (its profit is not negative)' };
  const PLCI = L('plci_premium', 'plci_cap', 50);
  const BE_PERKS = [L('mv_days', 220, 1), L('ho_month', 'ho_cap / 12', 1)];
  const ES_PERKS = [L('meal_days', 220, 1), L('health_premium', 'health_exempt', 10)];
  const IT_PERKS = [L('buoni_days', 220, 1), L('fringe_amount', 'if(fringe_children, fringe_limit_children, fringe_limit)', 10)];
  const OPTIMIZE = {
    'be-smart': { levers: [PENSION.BE] },
    'be-self': { levers: [L('use_flat_rate', 1), PLCI, PENSION.BE] },
    'be-self-side': { levers: [L('use_flat_rate', 1), PLCI, PENSION.BE] },
    'be-employee': { levers: [PENSION.BE, ...BE_PERKS] },
    'be-srl': {
      levers: [L('director_pay', 'income', 500), L('payout_pct', 100, 5), L('copyright_pct', 'if(copyright_regime, copyright_max_pct, 0)', 1), PLCI, L('ipt_premium', 'ipt_cap', 100), PENSION.BE, ...BE_PERKS],
      constraints: [PROFIT_OK, { expr: 'ipt_ok', label: 'The IPT contribution stays within the 80 % maximum' }],
      // several years: what is kept waits for the reduced withholding; the rules change after the minimum-pay exemption and when the reduced rate starts
      plan: { year: 'company_year', payout: 'payout_pct', kept: 'retained', dividend: 'if(company_year >= div_reduced_year, div_reduced, div_standard)', levy: 'liq_levy_pct', turns: ['min_pay_exempt_years + 1', 'div_reduced_year'] }
    },
    'eor-be': { levers: [PENSION.BE, ...BE_PERKS] },
    'es-autonomo': { levers: [PENSION.ES] },
    'es-sl': { levers: [L('director_pay', 'income', 500), L('payout_pct', 100, 5), L('company_pays_cuota', 1), PENSION.ES, ...ES_PERKS], constraints: [PROFIT_OK] },
    'eor-es': { levers: [PENSION.ES, ...ES_PERKS] },
    'it-forfettario': { levers: [], constraints: [{ expr: 'within_limit', label: 'Revenue within the limit of the flat-rate regime' }] },
    'it-ordinario': { levers: [PENSION.IT] },
    'it-srl': { levers: [L('director_pay', 'income', 500), L('payout_pct', 100, 5), PENSION.IT, ...IT_PERKS], constraints: [PROFIT_OK] },
    'eor-it': { levers: [PENSION.IT, ...IT_PERKS] },
    'generic': { levers: [] }
  };
  PRESETS.forEach(p => { p.values = orderValues(p.values); p.optimize = OPTIMIZE[p.id] || { levers: [] }; });

  // ---------- who fills in each value ----------
  /**
   * kind 'input': a fact about you, the same in every scenario of the account (kept in the account's profile).
   * kind 'choice': a decision or figure of one way of working (director pay, a contract salary, a benefits package, a regime).
   * Anything else is a 'rule': a rate, cap or threshold set by law or by the provider, edited on the Scenarios page.
   */
  const INPUTS = ['other_income', 'extra_exempt', 'communal', 'regional', 'municipal', 'insured_elsewhere',
    'children', 'joint_filing', 'family_credit', 'fringe_children',
    'rent_received', 'div_received', 'gain_realised', 'benefit_monthly', 'benefit_months', 'rent_taxable', 'cedolare',
    'pension_personal', 'foreign_tax_paid', 'months_here'];
  const CHOICES = ['multiplier', 'accountant', 'gestoria', 'commercialista', 'company_fixed', 'use_flat_rate', 'work_expenses', 'stamp_duty', 'coefficient',
    'director_pay', 'payout_pct', 'company_year', 'company_pays_cuota', 'contract_gross', 'eor_fee_month',
    'car_catalog', 'car_co2_pct', 'car_age_pct', 'car_cost', 'car_solidarity_month', 'car_own', 'car_price', 'car_km_cost', 'car_km', 'car_pct',
    'mv_days', 'mv_face', 'ho_month', 'meal_days', 'meal_face', 'health_premium', 'buoni_days', 'buoni_face', 'fringe_amount',
    'private_paid', 'private_bik', 'gi_premium', 'ipt_premium', 'ipt_cap', 'plci_premium', 'copyright_pct', 'rsu_vest', 'rsu_social_pct', 'contract_foreign', 'contract_fx'];
  const kindOf = v => (Array.isArray(v.requires) ? 'choice' : INPUTS.includes(v.key) ? 'input' : CHOICES.includes(v.key) ? 'choice' : 'rule');
  PRESETS.forEach(p => p.values.forEach(v => { v.kind = kindOf(v); }));
  /** The questions that open an optional block in the setup wizard: a block's values stay 0 until you answer yes. */
  const SECTION_ASK = {
    [BEN]: 'Does an employer or your company give you benefits: a company car, meal vouchers, insurance, an allowance or private expenses paid for you?',
    [COPY]: 'Do you write software, documentation or other work whose copyright you could transfer to your company?',
    [OTH]: 'Do you have other income: rent, dividends, interest, capital gains, or sickness or unemployment benefits?',
    [PEN]: 'Do you save for your pension, yourself or through your employer or company?',
    [EQ]: 'Does a foreign employer give you shares or options?',
    [FXS]: 'Is your contract salary in a currency other than the euro?',
    [ABROAD]: 'Did you live abroad part of this year, or pay income tax in another country?',
    [HH]: 'Do you have children or file a joint tax return?'
  };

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
    SOURCES, INPUTS, CHOICES, SECTION_ASK,
    presets: () => clone(PRESETS).map(p => Object.assign(p, { preset: p.id, edited: false })),
    preset: id => { const p = PRESETS.find(x => x.id === id); return p ? Object.assign(clone(p), { preset: p.id, edited: false }) : null; },
    blank
  };
});
