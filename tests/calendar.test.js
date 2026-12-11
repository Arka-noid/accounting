const test = require('node:test');
const assert = require('node:assert');
const Calendar = require('../js/calendar.js');
const Engine = require('../js/engine.js');
const Store = require('../js/store.js');

const TODAY = '2026-12-10';
function setup(id, vat = true) {
  const S = Store.fresh(TODAY), scn = S.scenarios.find(s => s.id === id);
  const res = y => {
    const has = S.income.some(e => e.date.startsWith(String(y)));
    const use = has ? y : 2026, a = Engine.aggregate(S, { year: use, project: false, today: TODAY });
    return { a, r: Engine.run(scn, a), income: S.income.filter(e => e.date.startsWith(String(use))), proxy: use !== y };
  };
  return { S, scn, r: res(2026), list: Calendar.events({ kind: Calendar.kindOf(scn), year: 2026, scn, vat, res }) };
}
const find = (list, re) => list.find(e => re.test(e.title));
const line = (r, k) => r.r.lines.find(l => l.key === k).value;

test('working days: weekends and national holidays move a deadline', () => {
  assert.strictEqual(Calendar.easter(2026), '2026-04-05');
  assert.strictEqual(Calendar.workday('BE', '2026-10-10'), '2026-10-12');   // Saturday
  assert.strictEqual(Calendar.workday('BE', '2026-07-21'), '2026-07-22');   // national day
  assert.strictEqual(Calendar.workday('IT', '2026-10-31'), '2026-11-02');   // Saturday, then All Saints on Sunday
  assert.strictEqual(Calendar.workday('ES', '2026-04-20'), '2026-04-20');
});

test('every ready-made scenario with a country has a calendar', () => {
  const S = Store.fresh(TODAY);
  for (const s of S.scenarios) if (s.group !== 'Other') assert.ok(Calendar.kindOf(s), s.id);
  assert.strictEqual(Calendar.kindOf(S.scenarios.find(s => s.id === 'generic')), null);
  assert.strictEqual(Calendar.kindOf({ calendar: 'it-forf' }), 'it-forf');
});

test('Belgium, self-employed: 2026 advance payments, VAT on the 25th, social contributions per quarter', () => {
  const { list, r } = setup('be-self');
  const va = list.filter(e => /Advance tax payment/.test(e.title)).map(e => e.date);
  assert.deepStrictEqual(va, ['2026-04-10', '2026-07-10', '2026-10-12', '2026-12-21']);
  assert.ok(list.filter(e => /Advance/.test(e.title)).every(e => e.optional), 'optional for the self-employed from income 2026');
  assert.ok(Math.abs(find(list, /Advance tax payment 1/).amount - line(r, 'income_tax') / 4) < 0.01);
  assert.strictEqual(find(list, /VAT return and payment, Q1 2026/).date, '2026-04-27');
  assert.strictEqual(find(list, /VAT return and payment, Q1 2026/).amount, Math.round(r.a.quarters[0].due * 100) / 100);
  assert.deepStrictEqual(list.filter(e => e.tag === 'social').map(e => e.date), ['2026-03-31', '2026-06-30', '2026-09-30', '2026-12-31']);
  assert.strictEqual(find(list, /Income tax return/).date, '2026-11-16');
  assert.ok(find(list, /Income tax return/).moved);
});

test('Belgium, not VAT-registered: no VAT dates', () => {
  assert.ok(!setup('be-self', false).list.some(e => e.tag === 'vat'));
});

test('Belgium, employee: 2026 online return deadline was extended to 19 July', () => {
  const { list } = setup('eor-be');
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].date, '2026-07-19');
});

test('Spain, autónomo: quarterly 130 and 303, monthly RETA, Renta by 30 June', () => {
  const { list, r } = setup('es-autonomo');
  assert.deepStrictEqual(list.filter(e => /modelo 303/.test(e.title)).map(e => e.date), ['2026-01-30', '2026-04-20', '2026-07-20', '2026-10-20']);
  assert.strictEqual(list.filter(e => /RETA/.test(e.title)).length, 12);
  assert.strictEqual(find(list, /RETA\), May/).date, '2026-05-29');   // last working day
  assert.ok(Math.abs(find(list, /modelo 130\), Q1 2026/).amount - Math.max(0, line(r, 'net_yield')) * 0.2 / 4) < 0.01);
  assert.strictEqual(find(list, /Renta 2025/).date, '2026-06-30');
});

test('Spain, special regime: modelo 151 instead of the usual return', () => {
  const S = Store.fresh(TODAY), scn = S.scenarios.find(s => s.id === 'eor-es');
  scn.values.find(v => v.key === 'beckham').value = 1;
  const list = Calendar.events({ kind: 'es-employee', year: 2026, scn, vat: false, res: () => null });
  assert.deepStrictEqual(list.map(e => e.title), ['Special-regime income tax return (modelo 151), 2025']);
});

test('Italy, flat-rate: balance and instalments moved to 20 July 2026, stamp duty per quarter', () => {
  const { list, S } = setup('it-forfettario');
  const saldo = list.filter(e => /balance 2025/.test(e.title));
  assert.strictEqual(saldo.length, 2);
  assert.ok(saldo.every(e => e.date === '2026-07-20' && /DL 89\/2026/.test(e.moved)));
  assert.strictEqual(find(list, /Flat-rate tax: 2nd instalment/).date, '2026-11-30');
  assert.ok(!list.some(e => e.tag === 'vat'), 'no VAT under the flat-rate regime');
  const q1 = S.income.filter(e => e.date >= '2026-01-01' && e.date < '2026-04-01' && e.amount > 77.47).length;
  assert.strictEqual(find(list, /Stamp duty on e-invoices, Q1 2026/).amount, 2 * q1);
  assert.strictEqual(find(list, /Stamp duty on e-invoices, Q1 2026/).date, '2026-06-01');
  assert.strictEqual(find(list, /Modello Redditi/).date, '2026-11-02');
});

test('Italy, instalments: balance minus last year\'s advances, 50/50 split', () => {
  const S = Store.fresh(TODAY), scn = S.scenarios.find(s => s.id === 'it-forfettario');
  const fake = tax => ({ r: { lines: [{ key: 'substitute_tax', value: tax }, { key: 'inps', value: 0 }] }, a: null });
  const res = y => ({ 2025: fake(3000), 2024: fake(2000) })[y] || null;
  const list = Calendar.events({ kind: 'it-forf', year: 2026, scn, vat: false, res });
  assert.strictEqual(find(list, /Flat-rate tax: balance/).amount, 1000 + 1500);
  assert.strictEqual(find(list, /Flat-rate tax: 2nd/).amount, 1500);
});

test('Italy, company: monthly F24 on the 16th, August moved to the 20th', () => {
  const { list } = setup('it-srl');
  const f24 = list.filter(e => /director pay/.test(e.title));
  assert.strictEqual(f24.length, 12);
  assert.strictEqual(f24[7].date, '2026-08-20');
  assert.strictEqual(find(list, /Quarterly VAT payment, Q2/).date, '2026-08-20');
});

test('every event has a date in the year, a known tag and a unique id', () => {
  for (const id of ['be-self', 'be-self-side', 'be-employee', 'be-srl', 'be-smart', 'eor-be', 'es-autonomo', 'es-sl', 'eor-es', 'it-forfettario', 'it-ordinario', 'it-srl', 'eor-it']) {
    const { list } = setup(id);
    assert.ok(list.length, id);
    const ids = new Set();
    for (const e of list) {
      assert.ok(!e.date || e.date.startsWith('2026'), id + ' ' + e.title);
      assert.ok(['tax', 'vat', 'social', 'company', 'filing'].includes(e.tag), id + ' ' + e.tag);
      assert.ok(e.what, id + ' ' + e.title);
      assert.ok(!ids.has(e.id), id + ' duplicate ' + e.id); ids.add(e.id);
      for (const s of e.sources || []) assert.ok(s.t && s.u, id + ' source');
    }
  }
});

test('iCalendar export: all-day events, escaped text, lines folded at 75 octets', () => {
  const { list } = setup('be-self');
  const text = Calendar.ics(list, { stamp: '20261210T000000Z' });
  assert.ok(text.startsWith('BEGIN:VCALENDAR\r\n') && text.endsWith('END:VCALENDAR\r\n'));
  assert.strictEqual((text.match(/BEGIN:VEVENT/g) || []).length, list.filter(e => e.date).length);
  assert.ok(text.includes('DTSTART;VALUE=DATE:20260410'));
  assert.ok(text.includes('TRIGGER:-PT63H'), 'default: 9:00 three days before');
  for (const l of text.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.ok(!/[^\\],/.test(text.split('\r\n').filter(l => l.startsWith('SUMMARY')).join('')), 'commas escaped');
});

test('every dated deadline says how to pay or file it, with official links only', () => {
  const OFFICIAL = /^https:\/\/([a-z0-9-]+\.)*(belgium\.be|nbb\.be|agenciatributaria\.gob\.es|seg-social\.gob\.es|registradores\.org|agenziaentrate\.gov\.it)\//;
  for (const id of ['be-self', 'be-employee', 'be-srl', 'eor-be', 'es-autonomo', 'es-sl', 'eor-es', 'it-forfettario', 'it-ordinario', 'it-srl', 'eor-it']) {
    for (const e of setup(id).list.filter(e => e.date)) {
      assert.ok(e.how, id + ': ' + e.title + ' has no instructions');
      assert.ok(['pay', 'file', 'auto'].includes(e.how.act), e.title);
      assert.ok(e.how.steps.length && e.how.steps.every(s => typeof s === 'string' && s.length > 10), e.title);
      if (e.tag === 'filing') assert.notStrictEqual(e.how.act, 'pay', e.title);
      for (const l of e.how.links) assert.match(l.u, OFFICIAL, e.title + ' ' + l.u);
    }
  }
  for (const [k, h] of Object.entries(Calendar.HOW)) assert.ok(h.links.length || h.steps.length >= 1, k);
});

test('payment instructions: the right place per country and kind', () => {
  const how = (id, re) => find(setup(id).list, re).how;
  assert.match(how('be-self', /Advance tax payment 1/).steps.join(' '), /BE61 6792 0022 9117/);
  assert.match(how('be-self', /VAT return and payment, Q1/).steps.join(' '), /BE41 6792 0036 4210/);
  assert.strictEqual(how('be-self', /Social contributions, Q1/).links.length, 0, 'paid to a private fund: instructions only');
  assert.strictEqual(how('es-autonomo', /RETA\), May/).act, 'auto');
  assert.match(how('es-autonomo', /modelo 303\), Q1/).links[0].u, /G414/);
  assert.match(how('it-forfettario', /Flat-rate tax: balance/).steps.join(' '), /1792/);
  assert.match(how('it-ordinario', /IRPEF and surcharges: balance/).steps.join(' '), /4001/);
  assert.strictEqual(how('it-srl', /Company tax returns/).act, 'file');
});

test('iCalendar export carries the instructions and the main link', () => {
  const { list } = setup('be-self');
  const text = Calendar.ics(list, { stamp: '20261210T000000Z' }).replace(/\r\n /g, '');
  assert.ok(text.includes('URL:https://finances.belgium.be/fr/E-services/MyMinfin'));
  assert.ok(text.includes('How to pay:'));
});

test('reminders: due within the lead time or a few days late, not done, no automatic debits unless asked', () => {
  const ev = (id, date, act) => ({ id, date, title: id, how: { act: act || 'pay', links: [], steps: [] } });
  const list = [ev('a', '2026-12-10'), ev('b', '2026-12-11'), ev('c', '2026-12-18'), ev('d', '2026-12-19'), ev('e', '2026-12-01'), ev('f', '2026-12-12', 'auto'), ev('g', '2026-12-14'), { id: 'h', date: null }];
  const r = Calendar.reminders(list, { today: '2026-12-11', lead: [7, 1, 0], done: { g: '2026-12-11' } });
  assert.deepStrictEqual(r.map(x => [x.e.id, x.days]), [['a', -1], ['b', 0], ['c', 7]]);
  assert.ok(Calendar.reminders(list, { today: '2026-12-11', lead: [7], auto: true }).some(x => x.e.id === 'f'));
  assert.deepStrictEqual(Calendar.reminders(list, { today: '2026-12-11', lead: [7], late: 10 }).map(x => x.e.id)[0], 'e');
});

test('reminders: one notification per deadline and stage, never twice', () => {
  const lead = [7, 1, 0];
  assert.strictEqual(Calendar.stage(5, lead), '7');
  assert.strictEqual(Calendar.stage(1, lead), '1');
  assert.strictEqual(Calendar.stage(0, lead), '0');
  assert.strictEqual(Calendar.stage(-2, lead), 'late');
  assert.strictEqual(Calendar.stage(9, lead), null);
  const rems = [{ e: { id: 'x' }, days: 5 }, { e: { id: 'y' }, days: 1 }];
  assert.deepStrictEqual(Calendar.toNotify(rems, lead, {}).map(r => r.key), ['x@7', 'y@1']);
  assert.deepStrictEqual(Calendar.toNotify(rems, lead, { 'x@7': '2026-12-10' }).map(r => r.key), ['y@1']);
  assert.deepStrictEqual([0, 1, 3, -1, -4].map(Calendar.when), ['today', 'tomorrow', 'in 3 days', '1 day late', '4 days late']);
});

test('iCalendar export: one alarm at 9:00 per chosen lead time', () => {
  const { list } = setup('be-self');
  const text = Calendar.ics(list.slice(0, 1), { stamp: '20261210T000000Z', lead: [7, 1, 0] });
  assert.deepStrictEqual(text.match(/TRIGGER:[^\r]+/g), ['TRIGGER:-PT159H', 'TRIGGER:-PT15H', 'TRIGGER:PT9H']);
});
