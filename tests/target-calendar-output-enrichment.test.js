import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTargetCalendarEventRecords, ensureTargetCalendarEventRecords } from '../server/services/target-calendar-events.js';
import { buildStandardRPTRows } from '../server/services/standard-rpt-output.js';
import { normalizeTemplateRecord } from '../server/services/template-record.js';

const calendar = JSON.parse(fs.readFileSync(new URL('../server/data/takwim-johor-2027.json', import.meta.url), 'utf8'));

test('export/preview membina semula baris cuti minggu penuh yang hilang daripada plan lama', () => {
  const oldPlanRecords = [
    { id:'lesson-m5', week:5, targetDates:'01.02.2027 – 05.02.2027', title:'Topik minggu 5', sp:'SP 5' },
    { id:'lesson-m7', week:7, targetDates:'15.02.2027 – 19.02.2027', title:'Topik minggu 7', sp:'SP 7' }
  ];

  const enriched = ensureTargetCalendarEventRecords(oldPlanRecords, calendar);
  const fullWeekHoliday = enriched.find(record => record.targetCalendarEvent && Number(record.week) === 6 && Number(record.targetCalendarWeek) === 6);
  assert.ok(fullWeekHoliday, 'cuti minggu penuh mesti kekal pada minggu bernombor dalam RPT');
  assert.match(fullWeekHoliday.event, /CUTI TBC|AWAL RAMADHAN/i);
  assert.match(fullWeekHoliday.event, /TAHUN BARU CINA/i);
  assert.equal(fullWeekHoliday.dates,'08.02.2027 – 12.02.2027');

  const rows = buildStandardRPTRows(enriched);
  const holidayRow = rows.find(row => row.week === 6 && row.eventOnly && /CUTI TBC|AWAL RAMADHAN/i.test(row.cells[2]));
  assert.ok(holidayRow, 'baris cuti mesti dipaparkan pada Minggu 6');
  assert.equal(holidayRow.cells[0],'M6');
  assert.equal(holidayRow.cells[1],'08/02/2027 – 12/02/2027');
});

test('cuti dalam minggu yang masih mempunyai PdP masuk ke CATATAN minggu berkenaan', () => {
  const records = [
    { id:'lesson-m5', week:5, targetDates:'01.02.2027 – 05.02.2027', title:'Topik minggu 5', sp:'SP 5' }
  ];
  const enriched = ensureTargetCalendarEventRecords(records, calendar);
  const rows = buildStandardRPTRows(enriched);
  const m5 = rows.find(row => row.week === 5);
  assert.ok(m5);
  assert.match(m5.cells[8], /CUTI TBC/i);
});

test('rekod takwim sedia ada digabung dan tidak diduplikasi semasa eksport', () => {
  const existing = [
    { id:'lesson-m1', week:1, targetDates:'04.01.2027 – 08.01.2027', title:'Topik minggu 1', sp:'SP 1' },
    { id:'target-calendar-existing-m6', week:6, dates:'08.02.2027 – 12.02.2027', targetDates:'08.02.2027 – 12.02.2027', event:'CUTI TBC / AWAL RAMADHAN', targetCalendarEvent:true, targetCalendarYear:2027 }
  ];
  const enriched = ensureTargetCalendarEventRecords(existing, calendar);
  const m6 = enriched.filter(record => record.targetCalendarEvent && Number(record.week) === 6 && Number(record.targetCalendarWeek) === 6);
  assert.equal(m6.length, 1);
  assert.match(m6[0].event, /TAHUN BARU CINA/i);
});

test('cuti penggal tanpa nombor minggu kekal sebagai baris PERKARA bertarikh', () => {
  const enriched = ensureTargetCalendarEventRecords([{ id:'lesson', week:1, title:'Topik', sp:'SP' }], calendar);
  const rows = buildStandardRPTRows(enriched);
  assert.ok(rows.some(row => row.unnumberedEvent && /CUTI PENGGAL I/i.test(row.cells[2])));
  assert.ok(rows.some(row => row.unnumberedEvent && /CUTI PERTENGAHAN TAHUN/i.test(row.cells[2])));
});


test('plan PDF lama memulihkan baris cuti penuh daripada sumber PDF asal dan menggabungkannya satu baris', () => {
  const planRecords = [
    { id:'lesson-m5', week:5, originalWeek:5, sourceFormat:'PDF_STANDARD_RPT', sourceYear:2027, targetYear:2027, dates:'01/02 – 05/02', targetDates:'01.02.2027 – 05.02.2027', title:'Topik M5', notes:'05/02: Cuti Tambahan KPM (Tahun Baharu Cina)' },
    { id:'lesson-m6', week:6, originalWeek:6, sourceFormat:'PDF_STANDARD_RPT', sourceYear:2027, targetYear:2027, dates:'15/02 – 19/02', targetDates:'15.02.2027 – 19.02.2027', title:'Topik M6', sp:'SP M6' }
  ];
  const sourceRecords = [
    { id:'source-gap-holiday', sourceId:'source-1', sourceFormat:'PDF_STANDARD_RPT', sourceYear:2027, targetYear:2027, week:null, originalWeek:null, dates:'08/02 – 12/02', targetDates:'08.02.2027 – 12.02.2027', event:'Cuti Tambahan KPM (Tahun Baharu Cina)', rowIndex:6 }
  ];
  const enriched = ensureTargetCalendarEventRecords(planRecords, calendar, sourceRecords);
  const holiday = enriched.find(record => record.targetCalendarEvent && Number(record.week) === 6 && /Cuti Tambahan KPM \(Tahun Baharu Cina\)/i.test(record.event));
  assert.ok(holiday, 'baris cuti yang hilang daripada plan lama mesti dipulihkan');
  assert.equal(holiday.dates,'08.02.2027 – 12.02.2027');
  const rows = buildStandardRPTRows(enriched);
  const row = rows.find(item => item.week === 6 && item.eventOnly && /Cuti Tambahan KPM \(Tahun Baharu Cina\)/i.test(item.cells[2]));
  assert.ok(row);
  assert.equal(row.cells[0],'M6');
  assert.equal(row.cells[1],'08/02/2027 – 12/02/2027');
  assert.equal(rows.some(item => item.week === 7 && item.cells[0] === 'M7' && /15\/02\/2027 – 19\/02\/2027/.test(item.cells[1])),true);
});


test('minggu cuti Takwim 2027 kekal nombor minggu selepas normalisasi rekod template',()=>{
  const enriched=ensureTargetCalendarEventRecords([
    {id:'lesson-m5',week:5,targetDates:'01.02.2027 – 05.02.2027',title:'Topik minggu 5',sp:'SP 5'},
    {id:'lesson-m7',week:7,targetDates:'15.02.2027 – 19.02.2027',title:'Topik minggu 7',sp:'SP 7'}
  ],calendar);
  const holiday=enriched.find(record=>record.targetCalendarEvent && Number(record.targetCalendarWeek)===6);
  const normalized=normalizeTemplateRecord(holiday,'Bahasa Melayu',[]);
  assert.equal(normalized.week,6);
  assert.equal(normalized.targetCalendarWeek,6);
  assert.match(normalized.event,/CUTI TBC|AWAL RAMADHAN/i);
});

test('cuti sumber tanpa nombor minggu dipadankan kepada Minggu 6 berdasarkan tarikh takwim tahun yang sama',()=>{
  const generated=buildTargetCalendarEventRecords(calendar,[],[
    {id:'holiday-no-week',week:null,originalWeek:null,dates:'08.02.2027 – 12.02.2027',targetDates:'08.02.2027 – 12.02.2027',event:'CUTI TAMBAHAN KPM / AWAL RAMADHAN'}
  ]);
  const holiday=generated.find(record=>record.targetCalendarEvent && /CUTI TAMBAHAN KPM/i.test(record.event));
  assert.ok(holiday);
  assert.equal(holiday.week,6);
  assert.equal(holiday.targetCalendarWeek,6);
  assert.equal(holiday.dates,'08.02.2027 – 12.02.2027');
});

test('tarikh RPT tahun sama mengatasi label minggu sumber yang tersasar',()=>{
  const generated=buildTargetCalendarEventRecords(calendar,[],[
    {id:'holiday-wrong-label',week:6,originalWeek:6,dates:'15.02.2027 – 19.02.2027',targetDates:'15.02.2027 – 19.02.2027',event:'CUTI SUMBER'}
  ]);
  const holiday=generated.find(record=>record.targetCalendarEvent && /CUTI SUMBER/i.test(record.event));
  assert.ok(holiday);
  assert.equal(holiday.week,7);
  assert.equal(holiday.targetCalendarWeek,7);
});

test('plan lama mengekalkan turutan semua minggu daripada Takwim dan memulihkan Minggu 6 cuti',()=>{
  const enriched=ensureTargetCalendarEventRecords([
    {id:'lesson-m5',week:5,dates:'01.02.2027 – 05.02.2027',targetDates:'01.02.2027 – 05.02.2027',sourceYear:2027,title:'Topik M5'},
    {id:'lesson-m7',week:6,dates:'15.02.2027 – 19.02.2027',targetDates:'15.02.2027 – 19.02.2027',sourceYear:2027,title:'Topik M7'}
  ],calendar);
  const m6=enriched.find(record=>record.targetCalendarEvent && Number(record.week)===6);
  const m7=enriched.find(record=>!record.targetCalendarEvent && Number(record.week)===7);
  assert.ok(m6);
  assert.ok(m7);
  assert.match(m6.event,/CUTI TBC|AWAL RAMADHAN/i);
  assert.equal(m7.targetDates,'15.02.2027 – 19.02.2027');
});

test('cuti sumber tahun 2026 tidak dipulihkan dalam RPT 2027; cuti 2027 datang daripada takwim sasaran',()=>{
  const oldPlan=[
    {id:'lesson-m5',week:5,dates:'01.02.2026 – 05.02.2026',targetDates:'01.02.2027 – 05.02.2027',sourceYear:2026,targetYear:2027,title:'Topik M5'},
    {id:'old-holiday-m6',week:6,dates:'08.02.2026 – 12.02.2026',targetDates:'08.02.2026 – 12.02.2026',sourceYear:2026,targetYear:2027,event:'CUTI KHAS SEKOLAH 2026'}
  ];
  const enriched=ensureTargetCalendarEventRecords(oldPlan,calendar);
  const m6=enriched.find(record=>record.targetCalendarEvent && Number(record.week)===6);
  assert.ok(m6);
  assert.match(m6.event,/CUTI TBC|AWAL RAMADHAN/i);
  assert.doesNotMatch(m6.event,/CUTI KHAS SEKOLAH 2026/i);
});


test('PJPK source term-break rows are not duplicated when the target calendar already supplies them',()=>{
  const sourceBreaks = [
    {id:'pjpk-break-1',week:null,originalWeek:null,dates:'06.03.2027 – 14.03.2027',targetDates:'06.03.2027 – 14.03.2027',event:'CUTI PENGGAL I TAHUN 2027',sourceHolidayOnly:true,sourceTermBreakCalendarRow:true},
    {id:'pjpk-break-mid',week:null,originalWeek:null,dates:'22.05.2027 – 06.06.2027',targetDates:'22.05.2027 – 06.06.2027',event:'CUTI PERTENGAHAN TAHUN 2027',sourceHolidayOnly:true,sourceTermBreakCalendarRow:true},
    {id:'pjpk-break-2',week:null,originalWeek:null,dates:'28.08.2027 – 05.09.2027',targetDates:'28.08.2027 – 05.09.2027',event:'CUTI PENGGAL II TAHUN 2027',sourceHolidayOnly:true,sourceTermBreakCalendarRow:true},
    {id:'pjpk-break-end',week:null,originalWeek:null,dates:'04.12.2027 – 31.12.2027',targetDates:'04.12.2027 – 31.12.2027',event:'CUTI AKHIR PERSEKOLAHAN 2027',sourceHolidayOnly:true,sourceTermBreakCalendarRow:true}
  ];
  const generated = buildTargetCalendarEventRecords(calendar,[],sourceBreaks);
  for (const range of [
    '06.03.2027 – 14.03.2027',
    '22.05.2027 – 06.06.2027',
    '28.08.2027 – 05.09.2027',
    '04.12.2027 – 31.12.2027'
  ]) {
    assert.equal(generated.filter(record => record.targetCalendarEvent && record.dates === range).length,1,`Cuti ${range} mesti dijana sekali sahaja daripada Takwim sasaran`);
  }
});
