import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildGeneratedRecords } from '../server/services/scheduler.js';
import { buildStandardRPTRows } from '../server/services/standard-rpt-output.js';
import { ensureTargetCalendarEventRecords } from '../server/services/target-calendar-events.js';
import { buildEnglishWeekBlocks } from '../server/services/english-output-layout.js';

const calendar = JSON.parse(fs.readFileSync(new URL('../server/data/takwim-johor-2027.json', import.meta.url), 'utf8'));

function standardPdfRecord(record) {
  return {
    sourceYear:2027,
    targetYear:2027,
    sourceFormat:'PDF_STANDARD_RPT',
    ...record
  };
}

test('PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6', () => {
  const result = buildGeneratedRecords({
    processMode:'calendar',
    sourceYear:2027,
    targetYear:2027,
    level:1,
    subject:'Teknologi dan Digital',
    calendar,
    directRecords:[
      standardPdfRecord({id:'m5',week:5,originalWeek:5,dates:'01/02 – 05/02',title:'10. Kecerunan Garis Lurus',sk:'10.1 Kecerunan',sp:'10.1.1 Memerihalkan kecerunan',notes:'05/02: Cuti Tambahan KPM (Tahun Baharu Cina)',rowIndex:5}),
      standardPdfRecord({id:'holiday-m6-gap',week:null,originalWeek:null,dates:'08/02 – 12/02',event:'Cuti Tambahan KPM (Tahun Baharu Cina)',rowIndex:6}),
      standardPdfRecord({id:'m6',week:6,originalWeek:6,dates:'15/02 – 19/02',title:'1.0 PENYIASAT MUDA',sk:'1.2 Merancang kerja baik pulih',sp:'1.2.2 Menyatakan kerosakan',rowIndex:7}),
      standardPdfRecord({id:'m7',week:7,originalWeek:7,dates:'22/02 – 26/02',title:'1.0 PENYIASAT MUDA',sk:'1.2 Merancang kerja baik pulih',sp:'1.2.4 Menyenaraikan bahan',notes:'24/02: Cuti Umum (Nuzul al-Quran)',rowIndex:8})
    ]
  });

  const m6 = result.records.find(record => record.id === 'm6');
  const m7 = result.records.find(record => record.id === 'm7');
  assert.equal(m6.week,6);
  assert.equal(m6.targetCalendarWeek,7);
  assert.equal(m6.targetDates,'15.02.2027 – 19.02.2027');
  assert.equal(m7.week,7);
  assert.equal(m7.targetCalendarWeek,8);
  assert.equal(m7.targetDates,'22.02.2027 – 26.02.2027');

  const holiday = result.records.find(record => record.targetCalendarEvent && record.calendarEventType === 'SAME_YEAR_SOURCE_HOLIDAY');
  assert.ok(holiday);
  assert.equal(holiday.week,null);
  assert.equal(holiday.dates,'08.02.2027 – 12.02.2027');
  assert.equal(holiday.event,'Cuti Tambahan KPM (Tahun Baharu Cina)');

  const outputRows = buildStandardRPTRows(result.records);
  const breakRow = outputRows.find(row => row.unnumberedEvent && /Cuti Tambahan KPM \(Tahun Baharu Cina\)/i.test(row.cells[1]));
  assert.ok(breakRow);
  assert.equal(breakRow.cells[0],'08/02/2027 – 12/02/2027');
  assert.equal(outputRows.find(row => row.week === 6).cells[0],'M6\n15/02 – 19/02');
  assert.equal(outputRows.find(row => row.week === 7).cells[0],'M7\n22/02 – 26/02');
  assert.match(outputRows.find(row => row.week === 5).cells[7],/05\/02: Cuti Tambahan KPM \(Tahun Baharu Cina\)/i);
  assert.match(outputRows.find(row => row.week === 7).cells[7],/24\/02: Cuti Umum \(Nuzul al-Quran\)/i);
  assert.doesNotMatch(JSON.stringify(result.records),/CUTI TBC|AWAL RAMADHAN/i);
});

test('PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama', () => {
  const legacyPlan = [
    standardPdfRecord({id:'m5',week:5,originalWeek:5,dates:'01/02 – 05/02',targetDates:'01.02.2027 – 05.02.2027',title:'Topik M5',notes:'05/02: Cuti Tambahan KPM (Tahun Baharu Cina)'}),
    standardPdfRecord({id:'m6',week:6,originalWeek:6,dates:'15/02 – 19/02',targetDates:'15.02.2027 – 19.02.2027',title:'Topik M6'}),
    {id:'source-holiday',week:null,dates:'08.02.2027 – 12.02.2027',targetDates:'08.02.2027 – 12.02.2027',event:'Cuti Tambahan KPM (Tahun Baharu Cina)',targetCalendarEvent:true,calendarEventType:'SAME_YEAR_SOURCE_HOLIDAY',sourceFormat:'TARGET_CALENDAR',sourceYear:2027,targetYear:2027},
    {id:'wrong-calendar-event',week:6,dates:'08.02.2027 – 12.02.2027',targetDates:'08.02.2027 – 12.02.2027',event:'CUTI TBC / AWAL RAMADHAN',targetCalendarEvent:true,calendarEventType:'SCHOOL_BREAK',sourceFormat:'TARGET_CALENDAR',sourceYear:2027,targetYear:2027}
  ];
  const enriched = ensureTargetCalendarEventRecords(legacyPlan,calendar);
  assert.equal(enriched.some(record => record.id === 'wrong-calendar-event'),false);
  const holiday = enriched.find(record => record.id === 'source-holiday');
  assert.ok(holiday);
  assert.equal(holiday.event,'Cuti Tambahan KPM (Tahun Baharu Cina)');
  assert.equal(holiday.dates,'08.02.2027 – 12.02.2027');
  assert.equal(holiday.week,null);
});

test('PDF standard same-year: semua peristiwa cuti yang dinyatakan dalam RPT dikekalkan tanpa menambah label dari calendar JSON', () => {
  const sourceRecords = [
    standardPdfRecord({id:'m5',week:5,dates:'01/02 – 05/02',title:'Topik M5',notes:'05/02: Cuti Tambahan KPM (Tahun Baharu Cina)'}),
    standardPdfRecord({id:'m7',week:7,dates:'22/02 – 26/02',title:'Topik M7',notes:'24/02: Cuti Umum (Nuzul al-Quran)\nMinggu Sivik: KEGEMBIRAAN'}),
    standardPdfRecord({id:'gap1',week:null,dates:'08/03 – 12/03',event:'Cuti Penggal 1'}),
    standardPdfRecord({id:'gap2',week:null,dates:'17/05 – 21/05',event:'Cuti Tambahan KPM (Hari Raya Korban)'}),
    standardPdfRecord({id:'gap3',week:null,dates:'24/05 – 04/06',event:'Cuti Pertengahan Tahun'}),
    standardPdfRecord({id:'m18',week:18,dates:'07/06 – 11/06',title:'Topik M18',notes:'07/06: Cuti Umum (Hari Keputeraan YDP Agong)'}),
    standardPdfRecord({id:'m28',week:28,dates:'16/08 – 20/08',title:'Topik M28',notes:'16/08: Cuti Umum (Ganti Maulidur Rasul)'}),
    standardPdfRecord({id:'gap4',week:null,dates:'30/08 – 03/09',event:'Cuti Penggal 2'}),
    standardPdfRecord({id:'m31',week:31,dates:'13/09 – 17/09',title:'Topik M31',notes:'16/09: Cuti Umum (Hari Malaysia)'}),
    standardPdfRecord({id:'m37',week:37,dates:'25/10 – 29/10',title:'Topik M37',notes:'27/10: Cuti Tambahan KPM (Deepavali)\n28/10: Cuti Umum (Deepavali)\n29/10: Cuti Tambahan KPM (Deepavali)'}),
    standardPdfRecord({id:'gap5',week:null,dates:'06/12 – 31/12',event:'Cuti Akhir Persekolahan'})
  ];
  const result = buildGeneratedRecords({processMode:'calendar',sourceYear:2027,targetYear:2027,level:1,subject:'Teknologi dan Digital',calendar,directRecords:sourceRecords});
  const text = result.records.map(record => `${record.event || ''}\n${record.notes || ''}`).join('\n');
  for (const expected of [
    'Cuti Tambahan KPM (Tahun Baharu Cina)',
    'Cuti Umum (Nuzul al-Quran)',
    'Cuti Penggal 1',
    'Cuti Tambahan KPM (Hari Raya Korban)',
    'Cuti Pertengahan Tahun',
    'Cuti Umum (Hari Keputeraan YDP Agong)',
    'Cuti Umum (Ganti Maulidur Rasul)',
    'Cuti Penggal 2',
    'Cuti Umum (Hari Malaysia)',
    'Cuti Tambahan KPM (Deepavali)',
    'Cuti Umum (Deepavali)',
    'Cuti Akhir Persekolahan'
  ]) assert.ok(text.includes(expected),`Sumber RPT perlu mengekalkan: ${expected}`);
  assert.doesNotMatch(text,/CUTI TBC|AWAL RAMADHAN|HARI WESAK/i);
});


test('English same-year PDF: MOE Additional Holiday pada 08/02–12/02 dipadankan ke Minggu 6 Takwim dan M6 bertarikh 15/02–19/02 menjadi Minggu 7',()=>{
  const result = buildGeneratedRecords({
    processMode:'calendar',
    sourceYear:2027,
    targetYear:2027,
    level:2,
    subject:'English',
    calendar,
    directRecords:[
      standardPdfRecord({id:'english-m5',subject:'English',week:5,originalWeek:5,dates:'01/02 – 05/02',title:'1.0 Listening Skills',sk:'1.1 Understand meaning',sp:'1.1.1 Understand independently',objective:'Pupils can understand',activity:'Teacher introduces LS',notes:'05/02: MOE Additional Holiday (Tahun Baharu Cina)',rowIndex:5}),
      standardPdfRecord({id:'english-m6-break',subject:'English',week:null,originalWeek:null,dates:'08/02 – 12/02',event:'MOE Additional Holiday (Tahun Baharu Cina)',rowIndex:6}),
      standardPdfRecord({id:'english-m6',subject:'English',week:6,originalWeek:6,dates:'15/02 – 19/02',title:'1.0 Listening Skills',sk:'1.1 Understand meaning in a variety of contexts',sp:'1.1.1 Understand independently the main ideas',objective:'Pupils can understand the main ideas',activity:'Teacher introduces LS 1.1.1',notes:'',rowIndex:7})
    ]
  });

  const holiday = result.records.find(record => record.targetCalendarEvent && Number(record.week) === 6);
  assert.ok(holiday,'Minggu 6 mesti mempunyai rekod cuti sasaran');
  assert.match(holiday.event,/CUTI TBC \/ AWAL RAMADHAN/i);
  assert.match(holiday.event,/MOE Additional Holiday \(Tahun Baharu Cina\)/i);
  assert.equal(holiday.dates,'08.02.2027 – 12.02.2027');

  const lesson = result.records.find(record => record.id === 'english-m6');
  assert.equal(lesson.week,7);
  assert.equal(lesson.targetCalendarWeek,7);
  assert.equal(lesson.targetDates,'15.02.2027 – 19.02.2027');

  const blocks = buildEnglishWeekBlocks(result.records,calendar);
  const week6 = blocks.find(block => block.week === 6);
  const week7 = blocks.find(block => block.week === 7);
  assert.ok(week6,'blok Minggu 6 cuti mesti wujud');
  assert.equal(week6.rows.length,1);
  assert.equal(week6.rows[0].record,null);
  assert.match(week6.eventText,/MOE Additional Holiday/i);
  assert.match(week6.eventText,/CUTI TBC \/ AWAL RAMADHAN/i);
  assert.ok(week7?.lessons.some(record => record.id === 'english-m6'));
});

test('PDF standard subjek bukan-English kekal menggunakan dasar sumber same-year yang sedia ada',()=>{
  const result = buildGeneratedRecords({
    processMode:'calendar', sourceYear:2027, targetYear:2027, level:4,
    subject:'Biologi', calendar,
    directRecords:[
      standardPdfRecord({id:'bio-holiday',subject:'Biologi',week:null,originalWeek:null,dates:'08/02 – 12/02',event:'MOE Additional Holiday (Tahun Baharu Cina)',rowIndex:6}),
      standardPdfRecord({id:'bio-m6',subject:'Biologi',week:6,originalWeek:6,dates:'15/02 – 19/02',title:'1.0 ASAS BIOLOGI',sk:'1.1 Bidang Biologi',sp:'1.1.1 Menyatakan maksud biologi',rowIndex:7})
    ]
  });
  const holiday = result.records.find(record => record.targetCalendarEvent && record.calendarEventType === 'SAME_YEAR_SOURCE_HOLIDAY');
  assert.ok(holiday);
  assert.match(holiday.event,/MOE Additional Holiday/i);
  assert.doesNotMatch(holiday.event,/CUTI TBC \/ AWAL RAMADHAN/i);
});
