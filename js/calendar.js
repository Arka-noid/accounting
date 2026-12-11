/* Tax and payment calendar: due dates per country and status, with amounts
 * estimated from a scenario. Pure: runs in Node (module.exports) and in the browser (Calendar).
 *
 * Dates follow the legal rule (e.g. "the 20th of the month after the quarter"), moved to the
 * next working day when the rule says so, with per-year overrides where the government moved a
 * deadline. Amounts come from res(year): { r: Engine.run result, a: Engine.aggregate result,
 * income: that year's invoices, proxy: true when that year has no entries and the current year's figures stand in }. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Calendar = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const S = {
    be_va: { t: 'Securex: advance tax payments, 2026 dates', u: 'https://www.securex.be/fr/lex4you/independant/actualites/pensez-a-vos-versements-anticipes-pour-le-quatrieme-trimestre-94a8a204f31e78b09ae2b1aad888c568', k: 'secondary' },
    be_va_reform: { t: 'Deg & Partners: no surcharge for self-employed from income 2026, a 5th period until February', u: 'https://blog.degandpartners.com/fr/article/5e-versement-anticipe-pour-2026-ce-qui-change-pour-les-independants-et-dirigeants-dentreprise/33128', k: 'secondary' },
    be_reform_self: { t: 'Partena: 2026 tax reform, 4 changes for the self-employed', u: 'https://www.partena-professional.be/fr/node/22564', k: 'secondary' },
    be_vat_chain: { t: 'FPS Finance: new VAT chain, quarterly VAT due on the 25th', u: 'https://finanzen.belgium.be/sites/default/files/downloads/nouvelle-chaine-tva-20250131.pdf', k: 'official' },
    be_vat_summer: { t: 'Deloitte: summer holiday VAT deadline removed', u: 'https://www.deloitte.com/be/en/services/tax/blogs/importantes-nouveaut-s-tva-estivales.html', k: 'secondary' },
    be_news: { t: 'FPS Finance: news (deadline extensions)', u: 'https://fin.belgium.be/fr/news', k: 'official' },
    be_return_dates: { t: 'Econostrum: 2026 tax return deadlines moved after the outage', u: 'https://econostrum.info/belgique/declaration-fiscale-calendrier-bouleverse/', k: 'secondary' },
    be_social_pay: { t: 'Xerius: social contributions, paid each quarter', u: 'https://www.xerius.be/fr-be/independants/securite-sociale/cotisations-sociales', k: 'secondary' },
    be_inasti: { t: 'FPS Social Security / INASTI: 2026 contribution table', u: 'https://socialsecurity.belgium.be/sites/default/files/content/docs/fr/elaboration-politique-sociale/independants/note_de_cotisations_2026_tableau_fr.pdf', k: 'official' },
    be_cc: { t: 'Partena: 2026 company contribution', u: 'https://www.partena-professional.be/fr/node/22547', k: 'secondary' },
    es_cal: { t: 'AEAT: taxpayer calendar 2026 (self-assessment deadlines)', u: 'https://sede.agenciatributaria.gob.es/Sede/ayuda/calendario-contribuyente/calendario-contribuyente-2026/plazos-presentacion-autoliquidaciones-domiciliacion-bancaria.html', k: 'official' },
    es_cal_irpf: { t: 'AEAT: taxpayer calendar 2026, income tax return (Renta 2025)', u: 'https://sede.agenciatributaria.gob.es/Sede/ayuda/calendario-contribuyente/calendario-contribuyente-2026/informacion-sobre-presentacion-modelos-no-periodicos/impuesto-sobre-renta-personas-fisicas.html', k: 'official' },
    es_lirpf: { t: 'BOE: Ley 35/2006 del IRPF (art. 93, special regime for people moving to Spain)', u: 'https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764', k: 'official' },
    es_ss: { t: 'Seguridad Social: RETA (self-employed contributions, paid each month)', u: 'https://portal.seg-social.gob.es/wps/portal/importass/importass/tramites/simuladorRETAPublico/inicio/', k: 'official' },
    it_dl89: { t: 'Edotto: 2026 payments moved to 20 July for ISA subjects and flat-rate taxpayers (DL 89/2026)', u: 'https://edotto.com/articolo/dichiarativi-2026-versamenti-con-proroga-al-20-luglio-per-isa-e-forfetari', k: 'secondary' },
    it_dl89b: { t: 'Fiscal Focus: flat-rate taxpayers, balance and first instalment by 20 July 2026', u: 'https://www.fiscal-focus.it/quotidiano/il-quotidiano/articoli-fisco/forfettari-saldo-e-primo-acconto-entro-il-20-luglio-2026,3,186295', k: 'secondary' },
    it_acconti: { t: 'Eutekne: flat-rate taxpayers, payment deadlines and instalments', u: 'https://www.ecnews.it/fiscale/in-pratica/guida-agli-adempimenti/contribuenti-forfettari-le-scadenze-di-versamento-delle-imposte/', k: 'secondary' },
    it_dpr322: { t: 'Normattiva: DPR 322/1998 (tax and VAT return deadlines)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.del.presidente.della.repubblica:1998-07-22;322', k: 'official' },
    it_dpr542: { t: 'Normattiva: DPR 542/1999 (quarterly VAT payments)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.del.presidente.della.repubblica:1999-12-14;542', k: 'official' },
    it_dpr600: { t: 'Normattiva: DPR 600/1973 (withholding on pay and dividends)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.del.presidente.della.repubblica:1973-09-29;600', k: 'official' },
    it_gs: { t: 'INPS: Gestione Separata contribution rates for 2026 (circular 8/2026)', u: 'https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.02.gestione-separata-le-aliquote-contributive-per-il-2026.html', k: 'official' },
    it_forf_law: { t: 'Normattiva: Law 190/2014, art. 1 par. 54–89 (flat-rate regime)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:legge:2014-12-23;190', k: 'official' },
    it_impatriati: { t: 'Normattiva: Legislative Decree 209/2023, art. 5 (people moving to Italy)', u: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:2023-12-27;209', k: 'official' }
  };

  // ---------- dates ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); };
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(y, m, d + n); };
  const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  function easter(y) {   // anonymous Gregorian algorithm
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return iso(y, month, day);
  }
  /** National public holidays (regional ones are left out). */
  function holidays(country, y) {
    const e = easter(y), f = (m, d) => iso(y, m, d);
    if (country === 'BE') return [f(1, 1), addDays(e, 1), f(5, 1), addDays(e, 39), addDays(e, 50), f(7, 21), f(8, 15), f(11, 1), f(11, 11), f(12, 25)];
    if (country === 'ES') return [f(1, 1), f(1, 6), addDays(e, -2), f(5, 1), f(8, 15), f(10, 12), f(11, 1), f(12, 6), f(12, 8), f(12, 25)];
    if (country === 'IT') return [f(1, 1), f(1, 6), addDays(e, 1), f(4, 25), f(5, 1), f(6, 2), f(8, 15), f(11, 1), f(12, 8), f(12, 25), f(12, 26)];
    return [];
  }
  const isWorkday = (country, s) => { const day = new Date(s + 'T00:00:00Z').getUTCDay(); return day !== 0 && day !== 6 && !holidays(country, +s.slice(0, 4)).includes(s); };
  /** The day itself, or the next working day. */
  function workday(country, s) { while (!isWorkday(country, s)) s = addDays(s, 1); return s; }
  /** The last working day of a month (Spanish monthly contributions are charged then). */
  function lastWorkday(country, y, m) { let s = iso(y, m, lastDay(y, m)); while (!isWorkday(country, s)) s = addDays(s, -1); return s; }

  /** Deadlines a government moved for one year. Key: rule id and year. */
  const OVERRIDES = {
    'be-return-2026': { date: '2026-07-19', why: 'Extended from 15 July after Tax-on-web connection problems.', sources: [S.be_news] },
    'be-return-self-2026': { date: '2026-11-16', why: 'Extended twice after the outage (first to 31 October, then to 16 November).', sources: [S.be_return_dates, S.be_news] },
    'it-saldo-2026': { date: '2026-07-20', why: 'Moved from 30 June to 20 July for ISA subjects and flat-rate taxpayers (DL 89/2026), with no surcharge.', sources: [S.it_dl89, S.it_dl89b] }
  };

  // ---------- how to pay or file ----------
  /* Per deadline: where to do it (official links, the first is the main one) and the steps. Links are
   * government sites only; where there is no online payment (a private social insurance fund, a bank
   * transfer, a meeting) the steps say what to do instead. */
  const L = {
    myminfin: { t: 'MyMinfin (FPS Finance)', u: 'https://finances.belgium.be/fr/E-services/MyMinfin' },
    be_va_pay: { t: 'FPS Finance: making advance payments', u: 'https://fin.belgium.be/fr/particuliers/paiements-remboursements/paiements/faire-et-gerer-mes-versements-anticipes' },
    be_va_co: { t: 'FPS Finance: advance payments of companies', u: 'https://finances.belgium.be/fr/entreprises/impot_des_societes/versements_anticipes' },
    intervat: { t: 'Intervat (FPS Finance)', u: 'https://finances.belgium.be/fr/E-services/Intervat' },
    be_vat_pay: { t: 'FPS Finance: paying VAT', u: 'https://finances.belgium.be/fr/entreprises/tva/paiement-remboursement/paiement' },
    taxonweb: { t: 'Tax-on-web (FPS Finance)', u: 'https://finances.belgium.be/fr/E-services/Tax-on-web' },
    nbb: { t: 'National Bank of Belgium: filing procedure', u: 'https://www.nbb.be/en/central-balance-sheet-office/preparation-and-filing/when-and-how-file/filing-procedure' },
    es_303: { t: 'AEAT: modelo 303', u: 'https://sede.agenciatributaria.gob.es/Sede/procedimientoini/G414.shtml' },
    es_130: { t: 'AEAT: modelo 130', u: 'https://sede.agenciatributaria.gob.es/Sede/procedimientos/G601.shtml' },
    es_111: { t: 'AEAT: modelo 111', u: 'https://sede.agenciatributaria.gob.es/Sede/procedimientos/GH01.shtml' },
    es_202: { t: 'AEAT: filing modelo 202', u: 'https://sede.agenciatributaria.gob.es/Sede/ayuda/consultas-informaticas/presentacion-declaraciones-ayuda-tecnica/modelo-202.html' },
    es_200: { t: 'AEAT: corporate tax (modelo 200)', u: 'https://sede.agenciatributaria.gob.es/Sede/impuesto-sobre-sociedades/gestiones-sociedades.html' },
    es_models: { t: 'AEAT: file a return by modelo', u: 'https://sede.agenciatributaria.gob.es/Sede/presentar-consultar-declaraciones-modelo.html' },
    es_renta: { t: 'AEAT: Renta campaign', u: 'https://sede.agenciatributaria.gob.es/Sede/Renta.html' },
    es_nrc: { t: 'AEAT: pay a return by bank charge (NRC)', u: 'https://sede.agenciatributaria.gob.es/Sede/ayuda/consultas-informaticas/pago-impuestos-deudas-tasas-ayuda-tecnica/pago-autoliquidaciones.html' },
    importass: { t: 'Import@ss (Seguridad Social)', u: 'https://portal.seg-social.gob.es/wps/portal/importass/importass' },
    registradores: { t: 'Registradores de España: annual accounts', u: 'https://www.registradores.org/' },
    f24: { t: 'Agenzia delle Entrate: F24 web', u: 'https://www.agenziaentrate.gov.it/portale/schede/pagamenti/f24/compilazione-invio-f24-via-web' },
    bollo: { t: 'Agenzia delle Entrate: stamp duty on e-invoices (guide)', u: 'https://www.agenziaentrate.gov.it/portale/documents/d/guest/l-imposta_di_bollo_sulle_fatture_elettronichegiugno2026' },
    precompilata: { t: 'Agenzia delle Entrate: precompiled return (730)', u: 'https://infoprecompilata.agenziaentrate.gov.it/portale/web/guest' },
    redditi: { t: 'Agenzia delle Entrate: Redditi PF web', u: 'https://infoprecompilata.agenziaentrate.gov.it/portale/redditi-web' }
  };
  const F24 = 'Sign in to the Agenzia delle Entrate reserved area (SPID, CIE or CNS), open F24 web, fill in the form and have it debited from your bank account. Your bank\'s home banking also takes an F24, but not when you offset a tax credit.';
  const AEAT = 'Sign in to the AEAT Sede electrónica (Cl@ve, certificate or DNIe) and fill in the form online.';
  const AEAT_PAY = 'To pay, either choose direct debit (domiciliación) when you file, which closes about five days before the deadline, or first get an NRC from your bank or the AEAT payment gateway and enter it in the return.';
  const HOW = {
    be_vat: { act: 'pay', links: [L.intervat, L.be_vat_pay, L.myminfin], steps: [
      'File the quarterly return in Intervat (yourself or through your accountant\'s mandate). Add the EC Sales List if you invoiced EU business clients under reverse charge.',
      'Transfer the VAT due to the FPS Finance VAT account BE41 6792 0036 4210 (BIC GEBABEBB) with the structured communication based on your company number (MyMinfin shows it).',
      'Money already on your VAT provision account is used first; only the rest has to be paid by the 25th.'] },
    be_listing: { act: 'file', links: [L.intervat], steps: ['File the annual client listing in Intervat. No payment.'] },
    be_va: { act: 'pay', links: [L.myminfin, L.be_va_pay], steps: [
      'In MyMinfin, open your advance payments and pay online: the account and your structured communication are filled in.',
      'Or transfer the amount to BE61 6792 0022 9117 (BIC GEBABEBB), Centre de Perception – Service des versements anticipés, with your own structured communication from MyMinfin.',
      'Partners each pay with their own communication.'] },
    be_va_co: { act: 'pay', links: [L.be_va_co, L.myminfin], steps: [
      'Transfer the amount to BE61 6792 0022 9117 (BIC GEBABEBB), Centre de Perception – Service des versements anticipés.',
      'Use the company\'s structured communication: MyMinfin shows it, and it is built from the company number.'] },
    be_social: { act: 'pay', links: [], steps: [
      'You pay your own social insurance fund (Xerius, Liantis, Partena, Acerta, UCM, Securex…), not the government.',
      'Use the bank account and structured communication on the fund\'s quarterly notice, or pay from the fund\'s own portal or by direct debit if you set one up.',
      'If your income changed a lot, ask the fund to base the provisional contributions on an estimate of this year.'] },
    be_cc: { act: 'pay', links: [], steps: [
      'Paid to the company\'s social insurance fund, not to the government: use the account and reference on the fund\'s notice.'] },
    be_return: { act: 'file', links: [L.taxonweb, L.myminfin], steps: [
      'Sign in to MyMinfin (itsme or eID) and open Tax-on-web.',
      'Check the pre-filled figures, complete them and send. If you received a simplified proposal and it is right, there is nothing to send.',
      'Nothing to pay now: the balance comes with the assessment.'] },
    be_agm: { act: 'file', links: [], steps: [
      'Nothing to file with the government on this date: the general meeting (you, as sole shareholder) approves the accounts and the minutes are kept with the company records.'] },
    be_nbb: { act: 'file', links: [L.nbb], steps: [
      'File the approved accounts with the National Bank\'s Filing application (sign in through CSAM), usually done by your accountant.',
      'The filing fee is paid once the filing is accepted.'] },
    es_303: { act: 'pay', links: [L.es_303, L.es_nrc], steps: [AEAT + ' Pre303 can import your books.', AEAT_PAY, 'If you invoiced EU business clients, file modelo 349 on the same dates.'] },
    es_390: { act: 'file', links: [L.es_models], steps: ['File modelo 390 online in the AEAT Sede electrónica. No payment: it summarises the year\'s 303 returns.'] },
    es_130: { act: 'pay', links: [L.es_130, L.es_nrc], steps: [AEAT, AEAT_PAY, 'File it even when nothing is due (a zero return).'] },
    es_111: { act: 'pay', links: [L.es_111, L.es_nrc], steps: ['The company files modelo 111 online with its certificate. ' + AEAT_PAY] },
    es_202: { act: 'pay', links: [L.es_202, L.es_nrc], steps: ['The company files modelo 202 online with its certificate. ' + AEAT_PAY, 'Not filed when nothing is due.'] },
    es_200: { act: 'pay', links: [L.es_200, L.es_nrc], steps: ['The company prepares and files modelo 200 in Sociedades WEB with its certificate. ' + AEAT_PAY] },
    es_renta: { act: 'pay', links: [L.es_renta, L.es_nrc], steps: [
      'Open Renta WEB (Cl@ve, certificate or DNIe), check the draft, complete it and file.',
      'Pay by direct debit (until 25 June) or with an NRC; you can split it 60 % now and 40 % in November. A refund needs nothing more.'] },
    es_151: { act: 'file', links: [L.es_renta], steps: ['Modelo 151 is filed online in the AEAT Sede electrónica during the Renta campaign, with the same payment options as the usual return.'] },
    es_reta: { act: 'auto', links: [L.importass], steps: [
      'Nothing to do: the Seguridad Social charges it by direct debit to the account it has on file.',
      'Import@ss shows the receipt before it is charged, and is where you change the bank account.'] },
    es_accounts: { act: 'file', links: [L.registradores], steps: ['File the approved accounts with the Registro Mercantil of the company\'s address, online through the registrars\' electronic office, usually done by your gestor.'] },
    it_forf: { act: 'pay', links: [L.f24], steps: [F24, 'Tax codes (section Erario): 1792 balance, 1790 first instalment, 1791 second instalment.'] },
    it_irpef: { act: 'pay', links: [L.f24], steps: [F24, 'Tax codes: IRPEF 4001 balance, 4033 first and 4034 second instalment; regional surcharge 3801 and municipal surcharge 3844 (instalment 3843) in the Regions and IMU section.'] },
    it_inps: { act: 'pay', links: [L.f24], steps: [F24, 'In the INPS section, use your INPS office code and the contribution code PXX (professionals in the Gestione Separata). It can go on the same F24 as the tax.'] },
    it_vat: { act: 'pay', links: [L.f24], steps: [F24, 'Tax codes: 6031 Q1, 6032 Q2, 6033 Q3 (with the 1 % interest added), 6099 annual balance, 6035 December advance.'] },
    it_vat_return: { act: 'file', links: [], steps: ['Filed online through the Agenzia delle Entrate\'s services (the precompiled VAT return is in the Fatture e Corrispettivi area) or by your commercialista. No payment with it.'] },
    it_bollo: { act: 'pay', links: [L.bollo, L.f24], steps: [
      'In the Fatture e Corrispettivi area, the Agenzia shows the amount due for the quarter; enter your IBAN there and it is debited.',
      'Or pay with F24, tax codes 2521 Q1, 2522 Q2, 2523 Q3, 2524 Q4.'] },
    it_ires: { act: 'pay', links: [L.f24], steps: ['Paid by the company with F24 (usually sent by the commercialista through Entratel). Tax codes: IRES 2003 balance, 2001 and 2002 instalments; IRAP 3800 balance, 3812 and 3813 instalments.'] },
    it_dir: { act: 'pay', links: [L.f24], steps: ['Paid by the company with F24: the withholding on your pay with tax code 1001, and the Gestione Separata contributions in the INPS section with code CXX.'] },
    it_redditi: { act: 'file', links: [L.redditi], steps: ['File Redditi PF online (Redditi web, with SPID, CIE or CNS) or through your commercialista. The tax is paid on the June/July and November dates, not with the return.'] },
    it_redditi_sc: { act: 'file', links: [], steps: ['The company\'s returns (Redditi SC and IRAP) are filed online through Entratel, normally by the commercialista. No payment with them.'] },
    it_730: { act: 'file', links: [L.precompilata], steps: ['Open the precompiled 730 in the Agenzia delle Entrate\'s reserved area (SPID, CIE or CNS), check it and send it. A balance or refund comes through your pay.'] },
    it_bilancio: { act: 'file', links: [], steps: ['Nothing to pay: the shareholders\' meeting approves the accounts, which are then filed with the Business Register (Registro delle Imprese), usually by the commercialista or a notary.'] }
  };
  /** Which HOW entry a deadline uses, from its id and the calendar kind. */
  function howKey(id, kind) {
    const T = [
      [/^be-vat-/, 'be_vat'], [/^be-listing/, 'be_listing'], [/^be-va\d-self/, 'be_va'], [/^be-va\d-dir/, 'be_va'], [/^be-va\d-srl/, 'be_va_co'],
      [/^be-soc-/, 'be_social'], [/^be-cc/, 'be_cc'], [/^be-return/, 'be_return'], [/^be-agm/, 'be_agm'], [/^be-nbb/, 'be_nbb'],
      [/^es-303/, 'es_303'], [/^es-390/, 'es_390'], [/^es-130/, 'es_130'], [/^es-111/, 'es_111'], [/^es-202/, 'es_202'], [/^es-200/, 'es_200'],
      [/^es-renta/, 'es_renta'], [/^es-151/, 'es_151'], [/^es-reta/, 'es_reta'], [/^es-accounts/, 'es_accounts'],
      [/^it-tax-/, kind === 'it-forf' ? 'it_forf' : 'it_irpef'], [/^it-inps-/, 'it_inps'], [/^it-vat-return/, 'it_vat_return'], [/^it-vat-/, 'it_vat'],
      [/^it-bollo/, 'it_bollo'], [/^it-ires/, 'it_ires'], [/^it-f24-/, 'it_dir'], [/^it-redditi/, kind === 'it-srl' ? 'it_redditi_sc' : 'it_redditi'],
      [/^it-730/, 'it_730'], [/^it-bilancio/, 'it_bilancio']
    ];
    const hit = T.find(([re]) => re.test(id));
    return hit ? hit[1] : null;
  }

  // ---------- kinds ----------
  const KINDS = {
    'be-self': { country: 'BE', label: 'Belgium: self-employed' },
    'be-employee': { country: 'BE', label: 'Belgium: employee (Smart, employer of record)' },
    'be-srl': { country: 'BE', label: 'Belgium: company (SRL) and its director' },
    'es-self': { country: 'ES', label: 'Spain: autónomo' },
    'es-sl': { country: 'ES', label: 'Spain: company (SL) and its director' },
    'es-employee': { country: 'ES', label: 'Spain: employee (employer of record)' },
    'it-forf': { country: 'IT', label: 'Italy: partita IVA, flat-rate regime' },
    'it-ord': { country: 'IT', label: 'Italy: partita IVA, ordinary regime' },
    'it-srl': { country: 'IT', label: 'Italy: company (SRL) and its director' },
    'it-employee': { country: 'IT', label: 'Italy: employee (employer of record)' }
  };
  const PRESET_KIND = { 'be-self': 'be-self', 'be-self-side': 'be-self', 'be-employee': 'be-employee', 'be-smart': 'be-employee', 'eor-be': 'be-employee', 'be-srl': 'be-srl', 'es-autonomo': 'es-self', 'es-sl': 'es-sl', 'eor-es': 'es-employee', 'it-forfettario': 'it-forf', 'it-ordinario': 'it-ord', 'it-srl': 'it-srl', 'eor-it': 'it-employee' };
  /** The calendar a scenario follows: chosen on the scenario, else from its preset, else none. */
  const kindOf = scn => (scn && KINDS[scn.calendar] ? scn.calendar : scn && PRESET_KIND[scn.preset]) || null;

  // ---------- amounts ----------
  const round2 = n => Math.round(n * 100) / 100;
  const line = (x, ...keys) => {
    if (!x || !x.r) return null;
    let t = 0; for (const k of keys) { const l = x.r.lines.find(l => l.key === k); t += l ? +l.value || 0 : 0; }
    return round2(t);
  };
  const quarter = (x, q, field) => x && x.a && x.a.quarters[q] ? round2(x.a.quarters[q][field || 'due'] || 0) : null;
  const val = (scn, key) => { const v = scn && (scn.values || []).find(v => v.key === key); return v ? +v.value || 0 : 0; };
  const QN = ['Q1', 'Q2', 'Q3', 'Q4'];

  /**
   * Events whose date falls in `year`.
   * o: { kind, year, scn, vat (VAT-registered), res(y) -> { r, a, proxy } | null }
   */
  function events(o) {
    const k = KINDS[o.kind]; if (!k) return [];
    const Y = +o.year, C = k.country, out = [];
    const cache = {}, R = y => (y in cache ? cache[y] : (cache[y] = o.res ? o.res(y) : null));
    const basisOf = (...ys) => ys.map(R).some(x => x && x.proxy) ? 'proxy' : ys.map(R).every(x => x) ? 'books' : 'none';
    function add(id, rawDate, e, shift, ovId) {
      const ov = OVERRIDES[(ovId || id) + '-' + Y];
      const date = ov ? ov.date : shift === false ? rawDate : workday(C, rawDate);
      const hk = howKey(id, o.kind);
      out.push(Object.assign({ id: id + '-' + date, date, tag: 'tax', amount: null, how: hk ? HOW[hk] : null }, e, ov ? { moved: ov.why, sources: (e.sources || []).concat(ov.sources) } : {},
        { amount: e.amount == null ? null : round2(e.amount), moved: ov ? ov.why : date !== rawDate ? 'Moved from ' + rawDate + ' to the next working day.' : null }));
    }
    const isaSplit = 0.5;   // ISA subjects and flat-rate taxpayers split the instalments 50/50

    // ----- Belgium -----
    const beVat = () => {
      if (!o.vat) return;
      add('be-vat-q4', iso(Y, 1, 25), { tag: 'vat', title: 'VAT return and payment, Q4 ' + (Y - 1), amount: quarter(R(Y - 1), 3), basis: basisOf(Y - 1), sources: [S.be_vat_chain], what: 'Quarterly VAT return (Intervat) and payment of the VAT due. Also the EC Sales List if you invoiced EU business clients under reverse charge.' });
      for (let q = 0; q < 3; q++) add('be-vat-q' + (q + 1), iso(Y, q * 3 + 4, 25), { tag: 'vat', title: 'VAT return and payment, ' + QN[q] + ' ' + Y, amount: quarter(R(Y), q), basis: basisOf(Y), sources: [S.be_vat_chain, S.be_vat_summer], what: 'Quarterly VAT return (Intervat) and payment of the VAT due. Also the EC Sales List if you invoiced EU business clients under reverse charge.' });
      add('be-listing', iso(Y, 3, 31), { tag: 'filing', title: 'Annual listing of Belgian VAT-registered clients, ' + (Y - 1), sources: [S.be_vat_chain], what: 'List of your Belgian business clients invoiced more than 250 € in ' + (Y - 1) + ' (a nil listing is not needed).' });
    };
    const beVa = (key, label, amount, basis, optional) => {
      [[4, 10], [7, 10], [10, 10], [12, 20]].forEach(([m, d], i) => add('be-va' + (i + 1) + '-' + key, iso(Y, m, d), {
        title: 'Advance tax payment ' + (i + 1) + ' of 4, ' + label, amount: amount == null ? null : amount / 4, basis, optional,
        sources: [S.be_va, S.be_va_reform], what: optional
          ? 'Optional for self-employed individuals from income 2026: skipping it no longer adds a surcharge, but paying early earns a tax reduction. A quarter of the estimated tax shown; a 5th period runs until February.'
          : 'A quarter of the estimated tax. Without enough advance payments a surcharge is added to the tax.'
      }));
    };
    if (o.kind === 'be-self') {
      [3, 6, 9, 12].forEach((m, i) => add('be-soc-q' + (i + 1), iso(Y, m, lastDay(Y, m)), { tag: 'social', title: 'Social contributions, ' + QN[i] + ' ' + Y, amount: line(R(Y), 'social') / 4, basis: basisOf(Y), sources: [S.be_social_pay, S.be_inasti], what: 'Must reach your social insurance fund by the end of the quarter. These are provisional: based on your income of three years earlier unless you ask the fund to use an estimate of this year, and settled later. The amount shown is a quarter of this year\'s estimate.' }, false));
      beVa('self', 'income ' + Y, line(R(Y), 'income_tax'), basisOf(Y), true);
      add('be-return-self', iso(Y, 10, 16), { tag: 'filing', title: 'Income tax return, income ' + (Y - 1) + ' (self-employed, online)', sources: [S.be_reform_self], what: 'Returns with professional income (self-employed) have a later online deadline than employees. The balance is due two months after the assessment arrives.' });
      beVat();
    }
    if (o.kind === 'be-employee') {
      add('be-return', iso(Y, 7, 15), { tag: 'filing', title: 'Income tax return, income ' + (Y - 1) + ' (online)', sources: [S.be_news], what: 'Your employer (or Smart) already withheld tax each month. If you got a simplified proposal and it is correct, there is nothing to do. The balance or refund comes with the assessment.' }, false);
      if (val(o.scn, 'expat_regime')) out.push({ id: 'be-expat-note', date: null, tag: 'filing', title: 'Inpatriate regime: apply within 3 months of starting work', what: 'Your employer files the application with the FPS Finance within three months of the start of your employment.', sources: [] });
    }
    if (o.kind === 'be-srl') {
      beVa('srl', 'company, financial year ' + Y, line(R(Y), 'corporate_tax'), basisOf(Y), false);
      beVa('dir', 'you as director, income ' + Y, line(R(Y), 'director_tax'), basisOf(Y), false);
      [3, 6, 9, 12].forEach((m, i) => add('be-soc-q' + (i + 1), iso(Y, m, lastDay(Y, m)), { tag: 'social', title: 'Social contributions as director, ' + QN[i] + ' ' + Y, amount: line(R(Y), 'director_social') / 4, basis: basisOf(Y), sources: [S.be_social_pay, S.be_inasti], what: 'Must reach your social insurance fund by the end of the quarter (provisional, settled later).' }, false));
      add('be-cc', iso(Y, 6, 30), { tag: 'company', title: 'Annual company contribution ' + Y, amount: line(R(Y), 'company_contrib'), basis: basisOf(Y), sources: [S.be_cc], what: 'Paid to the company\'s social insurance fund.' }, false);
      add('be-agm', iso(Y, 6, 30), { tag: 'filing', title: 'General meeting approves the ' + (Y - 1) + ' accounts', what: 'Within six months of the end of the financial year (calendar year assumed).', sources: [] }, false);
      add('be-nbb', iso(Y, 7, 31), { tag: 'filing', title: 'File the ' + (Y - 1) + ' annual accounts with the National Bank', what: 'Within 30 days of their approval and at most seven months after the end of the financial year.', sources: [] }, false);
      add('be-return-dir', iso(Y, 10, 16), { tag: 'filing', title: 'Your income tax return as director, income ' + (Y - 1), sources: [S.be_reform_self], what: 'Same deadline as the self-employed.' });
      beVat();
    }

    // ----- Spain -----
    const esQuarter = (id, title, amountQ, sources, what, tag) => {
      add(id + '-q4', iso(Y, 1, 30), { tag, title: title + ', Q4 ' + (Y - 1), amount: amountQ(3, Y - 1), basis: basisOf(Y - 1), sources, what });
      [4, 7, 10].forEach((m, i) => add(id + '-q' + (i + 1), iso(Y, m, 20), { tag, title: title + ', ' + QN[i] + ' ' + Y, amount: amountQ(i, Y), basis: basisOf(Y), sources, what }));
    };
    const esVat = () => {
      if (!o.vat) return;
      esQuarter('es-303', 'VAT return (modelo 303)', (q, y) => quarter(R(y), q), [S.es_cal], 'Quarterly VAT return and payment. If you invoiced EU business clients, modelo 349 is due on the same dates.', 'vat');
      add('es-390', iso(Y, 1, 30), { tag: 'filing', title: 'Annual VAT summary (modelo 390), ' + (Y - 1), sources: [S.es_cal], what: 'Summary of the year\'s VAT returns.' });
    };
    const esRenta = (title, amount, basis, extra) => add('es-renta', iso(Y, 6, 30), { title, amount, basis, sources: [S.es_cal_irpf], what: 'Income tax return for ' + (Y - 1) + ' (the campaign opens in early April; 25 June if you pay by direct debit). You can pay 60 % now and 40 % by 5 November.' + (extra || '') });
    const esReta = (amountYear, title) => { for (let m = 1; m <= 12; m++) add('es-reta-' + m, lastWorkday('ES', Y, m), { tag: 'social', title: title + ', ' + MONTHS[m - 1] + ' ' + Y, amount: amountYear == null ? null : amountYear / 12, basis: basisOf(Y), sources: [S.es_ss], what: 'Charged by direct debit on the last working day of the month.' }, false); };
    if (o.kind === 'es-self') {
      esReta(line(R(Y), 'cuota'), 'Self-employed contribution (cuota RETA)');
      esQuarter('es-130', 'Income tax instalment (modelo 130)', (q, y) => { const n = line(R(y), 'net_yield'); return n == null ? null : Math.max(0, n) * 0.2 / 4; }, [S.es_cal], '20 % of the year\'s net income so far, minus what you already paid this year. Not required if Spanish clients withheld tax on more than 70 % of your income. The amount shown is a quarter of 20 % of the yearly estimate.', 'tax');
      esVat();
      const t1 = line(R(Y - 1), 'irpf_state', 'irpf_regional'), n1 = line(R(Y - 1), 'net_yield');
      esRenta('Income tax return (Renta ' + (Y - 1) + '), balance', t1 == null ? null : t1 - Math.max(0, n1) * 0.2, basisOf(Y - 1), ' The amount shown is the estimated tax minus the four modelo 130 instalments; a negative figure is a refund.');
    }
    if (o.kind === 'es-sl') {
      esReta(line(R(Y), 'cuota_company', 'cuota_personal'), 'Director\'s contribution (cuota RETA)');
      esQuarter('es-111', 'Withholding on your director pay (modelo 111)', (q, y) => { const t = line(R(y), 'irpf_state', 'irpf_regional'); return t == null ? null : t / 4; }, [S.es_cal], 'The company pays the income tax it withheld on your pay. The amount shown is a quarter of your estimated income tax.', 'tax');
      esVat();
      const corp = y => line(R(y), 'is_new', 'is_scale');
      [[4, Y - 2], [10, Y - 1], [12, Y - 1]].forEach(([m, y], i) => add('es-202-' + (i + 1), iso(Y, m, 20), { tag: 'company', title: 'Corporate tax instalment ' + (i + 1) + ' of 3 (modelo 202)', amount: corp(y) == null ? null : corp(y) * 0.18, basis: basisOf(y), sources: [S.es_cal], what: '18 % of the corporate tax of the last return filed (' + y + '). Not due if that tax was zero, e.g. in the first year.' }));
      add('es-200', iso(Y, 7, 25), { tag: 'company', title: 'Corporate tax return (modelo 200), ' + (Y - 1), amount: corp(Y - 1) == null ? null : corp(Y - 1) - 0.18 * ((corp(Y - 3) || 0) + 2 * (corp(Y - 2) || 0)), basis: basisOf(Y - 1), sources: [S.es_cal], what: 'Balance of the ' + (Y - 1) + ' corporate tax, after the three modelo 202 instalments paid during ' + (Y - 1) + '.' });
      add('es-accounts', iso(Y, 7, 30), { tag: 'filing', title: 'File the ' + (Y - 1) + ' annual accounts with the Registro Mercantil', what: 'Within a month of their approval, which is due by 30 June.', sources: [] }, false);
      esRenta('Your income tax return (Renta ' + (Y - 1) + ')', null, 'none', ' The company already withheld tax on your pay.');
    }
    if (o.kind === 'es-employee') {
      if (val(o.scn, 'beckham')) add('es-151', iso(Y, 6, 30), { tag: 'filing', title: 'Special-regime income tax return (modelo 151), ' + (Y - 1), sources: [S.es_cal_irpf, S.es_lirpf], what: 'Under the regime for people moving to Spain you file modelo 151 instead of the usual return, in the same campaign.' });
      else esRenta('Income tax return (Renta ' + (Y - 1) + ')', null, 'none', ' Your employer already withheld tax each month; the return settles the difference.');
    }

    // ----- Italy -----
    const itYear = (id, title, tax, sources, what, tag, firstShare) => {
      // tax(y): the year's tax. Balance for Y-1 and 1st instalment for Y in June/July, 2nd instalment in November.
      const t1 = tax(Y - 1), t2 = tax(Y - 2), share = firstShare == null ? isaSplit : firstShare, acc = t1 != null && t1 > 51.65;
      const saldo = t1 == null ? null : t1 - (t2 != null && t2 > 51.65 ? t2 * (tag === 'social' ? 0.8 : 1) : 0);
      const accTot = tag === 'social' ? 0.8 : 1;
      add(id + '-saldo', iso(Y, 6, 30), { tag, title: title + ': balance ' + (Y - 1) + ' and 1st instalment ' + Y, amount: saldo == null ? null : saldo + (acc ? t1 * accTot * share : 0), basis: basisOf(Y - 1, Y - 2), sources, what: what + ' Balance for ' + (Y - 1) + ' plus the first instalment for ' + Y + ' (' + Math.round(accTot * share * 100) + ' % of the ' + (Y - 1) + ' amount).' }, undefined, 'it-saldo');
      if (acc || t1 == null) add(id + '-acc2', iso(Y, 11, 30), { tag, title: title + ': 2nd instalment ' + Y, amount: t1 == null ? null : t1 * accTot * (1 - share), basis: basisOf(Y - 1), sources, what: what + ' Second instalment for ' + Y + ' (' + Math.round(accTot * (1 - share) * 100) + ' % of the ' + (Y - 1) + ' amount).' });
    };
    const fixIds = () => { const seen = {}; for (const e of out) { if (seen[e.id]) e.id += '-' + (seen[e.id]++); else seen[e.id] = 1; } };
    const itVat = () => {
      if (!o.vat) return;
      add('it-vat-annual', iso(Y, 3, 16), { tag: 'vat', title: 'VAT balance for ' + (Y - 1), amount: (() => { const q4 = quarter(R(Y - 1), 3), p = quarter(R(Y - 2), 3); return q4 == null ? null : q4 - (p > 0 ? p * 0.88 : 0); })(), basis: basisOf(Y - 1), sources: [S.it_dpr542], what: 'Q4 VAT is settled with the annual return, minus the December advance.' });
      add('it-vat-return', iso(Y, 4, 30), { tag: 'filing', title: 'Annual VAT return, ' + (Y - 1), sources: [S.it_dpr322], what: 'Filed online.' });
      [[5, 16], [8, 20], [11, 16]].forEach(([m, d], i) => add('it-vat-q' + (i + 1), iso(Y, m, d), { tag: 'vat', title: 'Quarterly VAT payment, ' + QN[i] + ' ' + Y, amount: (() => { const v = quarter(R(Y), i); return v == null ? null : Math.max(0, v) * 1.01; })(), basis: basisOf(Y), sources: [S.it_dpr542], what: 'Paid with form F24, plus 1 % interest for quarterly payers (included). A quarterly summary (LIPE) is filed by the end of the second month after the quarter.' + (i === 1 ? ' The August deadline moves to the 20th.' : '') }));
      add('it-vat-acc', iso(Y, 12, 27), { tag: 'vat', title: 'VAT advance for Q4 ' + Y, amount: (() => { const v = quarter(R(Y - 1), 3); return v == null ? null : Math.max(0, v) * 0.88; })(), basis: basisOf(Y - 1), sources: [S.it_dpr542], what: '88 % of the VAT paid for Q4 ' + (Y - 1) + '.' });
    };
    const itRedditi = title => add('it-redditi', iso(Y, 10, 31), { tag: 'filing', title: title || 'Income tax return (Modello Redditi), ' + (Y - 1), sources: [S.it_dpr322], what: 'Filed online, usually through your commercialista.' });
    const gs = (y, ...keys) => line(R(y), ...keys);
    if (o.kind === 'it-forf') {
      itYear('it-tax', 'Flat-rate tax', y => line(R(y), 'substitute_tax'), [S.it_forf_law, S.it_acconti], 'Flat-rate substitute tax.', 'tax');
      itYear('it-inps', 'INPS Gestione Separata', y => gs(y, 'inps'), [S.it_gs, S.it_acconti], 'Pension contributions, paid with form F24 on the same dates as the tax.', 'social', 0.5);
      // stamp duty on e-invoices without VAT
      const stamp = (y, q) => {
        const x = R(y); if (!x || x.proxy || !x.income) return null;
        return 2 * x.income.filter(e => Math.floor((+String(e.date).slice(5, 7) - 1) / 3) === q && +e.amount > 77.47).length;
      };
      add('it-bollo-q4', iso(Y, 2, 28), { tag: 'tax', title: 'Stamp duty on e-invoices, Q4 ' + (Y - 1), amount: stamp(Y - 1, 3), basis: basisOf(Y - 1), sources: [S.it_forf_law], what: '2 € for each invoice above 77.47 €.' });
      [[5, 31], [9, 30], [11, 30]].forEach(([m, d], i) => add('it-bollo-q' + (i + 1), iso(Y, m, d), { tag: 'tax', title: 'Stamp duty on e-invoices, ' + QN[i] + ' ' + Y, amount: stamp(Y, i), basis: basisOf(Y), sources: [S.it_forf_law], what: '2 € for each invoice above 77.47 €. If Q1 is under 5 000 € it can be paid with Q2, and if Q1 and Q2 together are under 5 000 €, with Q3.' }));
      itRedditi();
    }
    if (o.kind === 'it-ord') {
      itYear('it-tax', 'IRPEF and surcharges', y => line(R(y), 'irpef', 'surcharges'), [S.it_acconti], 'Income tax, with the regional and municipal surcharges.', 'tax');
      itYear('it-inps', 'INPS Gestione Separata', y => gs(y, 'inps'), [S.it_gs, S.it_acconti], 'Pension contributions, paid with form F24 on the same dates as the tax.', 'social', 0.5);
      itVat();
      itRedditi();
    }
    if (o.kind === 'it-srl') {
      itYear('it-ires', 'IRES and IRAP (company)', y => line(R(y), 'ires', 'irap'), [S.it_acconti], 'Corporate taxes of the company.', 'company');
      for (let m = 1; m <= 12; m++) {
        const y = m === 1 ? Y - 1 : Y, x = R(y), t = line(x, 'irpef', 'surcharges', 'gs_company', 'gs_personal');
        add('it-f24-' + m, iso(Y, m, 16), { tag: 'social', title: 'Withholding and INPS on your director pay, ' + MONTHS[(m + 10) % 12] + ' ' + y, amount: t == null ? null : t / 12, basis: basisOf(y), sources: [S.it_dpr600, S.it_gs], what: 'The company pays, with form F24, the income tax withheld on your pay and the Gestione Separata contributions (its two-thirds and your third) for the previous month.' + (m === 8 ? ' The August deadline moves to the 20th.' : '') });
      }
      itVat();
      add('it-bilancio', iso(Y, 4, 30), { tag: 'filing', title: 'Shareholders approve the ' + (Y - 1) + ' accounts', what: 'Within 120 days of the end of the financial year; filed with the Business Register within 30 days of approval.', sources: [] });
      itRedditi('Company tax returns (Redditi SC and IRAP), ' + (Y - 1));
      add('it-730', iso(Y, 9, 30), { tag: 'filing', title: 'Your income tax return (730), ' + (Y - 1), what: 'Tax on your director pay was withheld; file to claim deductions or if you have other income.', sources: [S.it_dpr322] });
    }
    if (o.kind === 'it-employee') {
      add('it-730', iso(Y, 9, 30), { tag: 'filing', title: 'Income tax return (730), ' + (Y - 1), what: 'Your employer withheld tax each month. File to claim deductions, if you have other income, or to claim the regime for people moving to Italy if your employer did not apply it.', sources: [S.it_dpr322].concat(val(o.scn, 'impatriati') ? [S.it_impatriati] : []) });
    }
    // the Italian August deadlines move to the 20th
    for (const e of out) if (C === 'IT' && e.date && e.date.slice(5, 7) === '08' && +e.date.slice(8) < 20) { e.moved = 'Moved from ' + e.date + ' to 20 August.'; e.date = workday('IT', e.date.slice(0, 8) + '20'); }
    fixIds();
    return out.filter(e => !e.date || e.date.slice(0, 4) === String(Y)).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  }
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /** Reminders without a fixed date. */
  function notes(kind) {
    return ({
      'be-srl': ['A dividend is declared and its withholding tax paid within 15 days of the payout (form 273).', 'The corporate tax return is due on a date set each year, usually in the autumn.', 'Small companies pay no surcharge for missing advance payments in their first three financial years.'],
      'es-sl': ['A dividend\'s withholding is paid with modelo 123 in the 20 days after the quarter of the payout.'],
      'it-srl': ['A dividend\'s 26 % withholding is paid with form F24 by the 16th of the month after the payout.'],
      'es-employee': ['Under the regime for people moving to Spain, apply with modelo 149 within six months of starting work.'],
      'be-self': ['If you stop paying advances, keep the money aside: the balance comes about a year after the income.']
    })[kind] || [];
  }

  // ---------- reminders ----------
  /** Whole days from a to b (ISO dates). */
  const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  /**
   * Deadlines to remind of on o.today: due within the longest lead time (o.lead, days before), or at most
   * o.late days overdue, and not marked done (o.done: { id: date }). Automatic debits only with o.auto.
   * Returns [{ e, days }] (days < 0: overdue), soonest first.
   */
  function reminders(list, o) {
    const max = Math.max(0, ...(o.lead || [])), late = o.late == null ? 7 : o.late, done = o.done || {};
    return list.filter(e => e.date && !done[e.id] && (o.auto || !(e.how && e.how.act === 'auto')))
      .map(e => ({ e, days: dayDiff(o.today, e.date) }))
      .filter(x => x.days <= max && x.days >= -late)
      .sort((a, b) => a.days - b.days || a.e.date.localeCompare(b.e.date));
  }
  /** Which reminder a deadline is at: the shortest lead time it is within ('7', '1'), '0' on the day, 'late' after it. */
  function stage(days, lead) {
    if (days < 0) return 'late';
    if (days === 0) return '0';
    const s = (lead || []).filter(l => l >= days && l > 0).sort((a, b) => a - b)[0];
    return s == null ? null : String(s);
  }
  /** The reminders to send as notifications: one per deadline and stage, never twice (sent: { 'id@stage': date }). */
  function toNotify(rems, lead, sent) {
    return rems.map(r => Object.assign({ key: r.e.id + '@' + stage(r.days, lead) }, r))
      .filter(r => !r.key.endsWith('@null') && !(sent || {})[r.key]);
  }
  /** A reminder's wording: 'today', 'tomorrow', 'in 3 days', '2 days late'. */
  const when = days => days === 0 ? 'today' : days === 1 ? 'tomorrow' : days > 1 ? 'in ' + days + ' days' : -days === 1 ? '1 day late' : -days + ' days late';

  // ---------- iCalendar ----------
  const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function fold(l) {   // lines of at most 75 octets
    const out = []; let cur = '', n = 0;
    for (const ch of l) { const b = octets(ch); if (n + b > 75) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; }
    out.push(cur); return out.join('\r\n');
  }
  const octets = ch => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
  /** The steps and links of a HOW entry as plain text. */
  const howText = h => h ? [(h.act === 'file' ? 'How to file:' : h.act === 'auto' ? 'How it is paid:' : 'How to pay:')].concat(h.steps.map(s => '- ' + s), h.links.map(l => l.t + ': ' + l.u)).join('\n') : '';
  /** An alarm at 9:00 on the day, n days before an all-day event (which starts at midnight). */
  const trigger = n => n > 0 ? '-PT' + (24 * n - 9) + 'H' : 'PT9H';
  /** An .ics file with one all-day event per dated event and an alarm at 9:00 per lead time (o.lead, days before; default 3). */
  function ics(list, o) {
    const stamp = (o && o.stamp) || '20260101T000000Z', fmt = o && o.money ? o.money : n => n.toFixed(2) + ' EUR';
    const lead = o && Array.isArray(o.lead) ? [...new Set(o.lead)].sort((a, b) => b - a) : [3];
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//accounting//tax calendar//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Tax calendar'];
    for (const e of list) {
      if (!e.date) continue;
      const d = e.date.replace(/-/g, ''), next = addDays(e.date, 1).replace(/-/g, '');
      const amount = e.amount != null && Math.abs(e.amount) >= 0.5 ? (e.amount < 0 ? 'Refund about ' + fmt(-e.amount) : 'About ' + fmt(e.amount)) : '';
      L.push('BEGIN:VEVENT', 'UID:' + e.id + '@accounting', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + next,
        'SUMMARY:' + icsText(e.title + (amount ? ' (' + amount + ')' : '')), 'DESCRIPTION:' + icsText([amount, e.what, e.moved, howText(e.how)].filter(Boolean).join('\n')),
        ...(e.how && e.how.links.length ? ['URL:' + e.how.links[0].u] : []), 'TRANSP:TRANSPARENT');
      for (const n of lead) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(e.title), 'TRIGGER:' + trigger(n), 'END:VALARM');
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }

  return { KINDS, PRESET_KIND, OVERRIDES, SOURCES: S, HOW, howText, kindOf, events, notes, ics, reminders, stage, toNotify, when, dayDiff, workday, holidays, easter };
});
