import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCalendarPrintRows } from '../shared/calendar-print-layout.js';
import { buildRPTPrintDocument } from '../client/src/rpt-print-layout.js';

const calendar = {
  year:2027,
  sourceFile:'Takwim Johor 2027.xlsx',
  weeks:[
    {week:1,start:'04.01.2027',end:'08.01.2027',schoolDays:5,holidayRaw:''},
    {week:2,start:'11.01.2027',end:'15.01.2027',schoolDays:5,holidayRaw:'14.01.2027 : CUTI UMUM'},
    {week:3,start:'18.01.2027',end:'22.01.2027',schoolDays:0,holidayRaw:'CUTI SEKOLAH'}
  ],
  termBreaks:[{startRaw:'06.03.2027',endRaw:'14.03.2027',holidayRaw:'CUTI PENGGAL I TAHUN 2027',type:'TERM_BREAK'}]
};

test('Takwim cetakan dibina daripada minggu dan cuti dalam takwim yang dimuat naik', () => {
  const result = buildCalendarPrintRows(calendar);
  assert.equal(result.title,'TAKWIM PERSEKOLAHAN 2027');
  assert.equal(result.subtitle,undefined);
  assert.equal(result.entries.length,4);
  assert.deepEqual(result.entries.map(row=>row.week),['M1','M2','—','—']);
  assert.equal(result.entries[0].dates,'4/1 – 8/1');
  assert.equal(result.entries[1].note,'CUTI UMUM');
  assert.equal(result.entries[2].shaded,true);
  assert.equal(result.entries[3].note,'CUTI PENGGAL I TAHUN 2027');
  assert.ok(result.left.length + result.right.length === 4);
});

test('PDF output includes cover, imported calendar, RPT and approval without the old pages 2–7', () => {
  const preview = {
    title:'RANCANGAN PENGAJARAN TAHUNAN',
    subtitle:'KURIKULUM: KP2027',
    school:'NAMA SEKOLAH: SMK Contoh',
    headers:['MINGGU','TARIKH','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN'],
    columnWidths:[9,22,28,28,34],
    calendar:buildCalendarPrintRows(calendar),
    rows:[{rowNumber:6,cells:['1','4/1 – 8/1','Bidang 1','Subbidang 1','SP 1'],continuation:false,rowSpan:1}]
  };
  const html = buildRPTPrintDocument({preview,plan:{level:1,targetYear:2027,subject:'Sejarah',sourceFramework:'KP2027'}});
  assert.match(html,/RANCANGAN PENGAJARAN TAHUNAN/);
  assert.match(html,/TAKWIM PERSEKOLAHAN 2027/);
  assert.doesNotMatch(html,/Takwim Johor 2027\.xlsx|Sumber:/);
  assert.match(html,/PENGESAHAN/);
  assert.match(html,/Disediakan oleh/);
  assert.doesNotMatch(html,/Dokumen Kurikulum|Guru Mata Pelajaran|Ketua Panitia|Guru Besar \/ Pengetua/);
  assert.equal((html.match(/Jawatan:<\/span>/g) || []).length,3);
  assert.doesNotMatch(html,/RUKUN NEGARA|FALSAFAH PENDIDIKAN KEBANGSAAN|JADUAL WAKTU PERSENDIRIAN|ISI KANDUNGAN/);
  assert.match(html,/MINGGU/);
});

test('Takwim menggunakan senarai cuti umum yang diimport dan melabel cuti luar minggu', () => {
  const result = buildCalendarPrintRows({
    year:2027,
    weeks:[{week:1,start:'04.01.2027',end:'08.01.2027',schoolDays:5,holidayRaw:''}],
    termBreaks:[{startRaw:'06.03.2027',endRaw:'14.03.2027',holidayRaw:'CUTI PENGGAL I TAHUN 2027',type:'TERM_BREAK'}],
    publicHolidays:[
      {dateRaw:'07.03.2027',name:'HARI RAYA AIDILFITRI',noteRaw:'CUTI PENGGAL I TAHUN 2027'},
      {dateRaw:'01.05.2027',name:'HARI BURUH'}
    ]
  });
  const term = result.entries.find(row=>row.type==='TERM_BREAK');
  const extra = result.entries.find(row=>row.type==='PUBLIC_HOLIDAY');
  assert.match(term.note,/HARI RAYA AIDILFITRI/);
  assert.equal(extra.dates,'1/5 – 1/5');
  assert.equal(extra.note,'HARI BURUH');
});

test('Takwim Johor sebenar menghasilkan satu jadual dwilajur daripada rekod minggu, cuti dan penggal', async () => {
  const fs = await import('node:fs');
  const calendar = JSON.parse(fs.readFileSync(new URL('../server/data/takwim-johor-2027.json', import.meta.url),'utf8'));
  const result = buildCalendarPrintRows(calendar);
  assert.equal(result.year,2027);
  assert.equal(result.entries.length,51);
  assert.equal(result.left.length,26);
  assert.equal(result.right.length,25);
  assert.ok(result.entries.some(row=>row.note.includes('HARI BURUH')));
  assert.ok(result.entries.some(row=>row.note.includes('HARI RAYA AIDILFITRI')));
});
