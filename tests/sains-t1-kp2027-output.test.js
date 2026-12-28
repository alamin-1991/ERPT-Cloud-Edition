import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseWordDocumentXml } from '../server/services/word-xml-parser.js';
import { buildEnglishWeekBlocks } from '../server/services/english-output-layout.js';
import {
  getSainsT1SharedSourceFields,
  getSainsT1MeetingDividerColumnIndexes,
  prepareSainsT1KP2027WordOutputRecords,
  usesSainsT1KP2027WordOutput
} from '../server/services/sains-t1-output-layout.js';

const sourceXml = await readFile(new URL('./fixtures/sains-kp2027-t1-word-document.xml', import.meta.url), 'utf8');
const parsed = parseWordDocumentXml(sourceXml, {
  level:1,
  sourceYear:2027,
  targetYear:2027,
  subject:'Sains',
  sourceId:'sains-t1-kp2027-fixture'
}, 'RPT Sains Tingkatan 1 KP2027 DOCX');
const records = parsed.records.map(record => ({
  ...record,
  level:1,
  subject:'Sains',
  sourceFramework:'KP2027',
  sourceFormat:'DOCX_WORD_TABLE'
}));

test('Sains Tingkatan 1 KP2027 DOCX sahaja menggunakan laluan dua baris sumber', () => {
  assert.equal(parsed.found, true);
  assert.equal(records.length, 64);
  assert.equal(usesSainsT1KP2027WordOutput({ records, subject:'Sains', level:1 }), true);
  assert.equal(usesSainsT1KP2027WordOutput({ records, subject:'Sains', level:2 }), false);
  assert.equal(usesSainsT1KP2027WordOutput({ records, subject:'Biologi', level:1 }), false);
  assert.equal(usesSainsT1KP2027WordOutput({
    records:records.map(record => ({ ...record, sourceFormat:'PDF_STANDARD_RPT' })),
    subject:'Sains', level:1
  }), false);
  assert.equal(usesSainsT1KP2027WordOutput({
    records:records.map(record => ({ ...record, sourceFramework:'DSKP' })),
    subject:'Sains', level:1
  }), false);
});

test('laluan sebenar KP2027 DOCX profile dikesan untuk Sains Tingkatan 1', () => {
  const actualProfileRecords = records.map(record => ({ ...record, sourceFormat:'DOCX_KP2027_PROFILE' }));
  assert.equal(usesSainsT1KP2027WordOutput({ records:actualProfileRecords, subject:'Sains', level:1 }), true);
  assert.equal(usesSainsT1KP2027WordOutput({ records:actualProfileRecords, subject:'Sains', level:2 }), false);
  assert.equal(usesSainsT1KP2027WordOutput({ records:actualProfileRecords, subject:'Sains Tingkatan 1', level:1 }), true);
  assert.equal(usesSainsT1KP2027WordOutput({ records:actualProfileRecords, subject:'Bahasa Melayu', level:1 }), false);
});

test('Minggu 5 mengekalkan dua perjumpaan sebagai dua baris dengan minggu/tarikh yang sama', () => {
  const prepared = prepareSainsT1KP2027WordOutputRecords(records);
  const blocks = buildEnglishWeekBlocks(prepared);
  const week5 = blocks.find(block => block.week === 5);
  assert.ok(week5);
  assert.equal(week5.rows.length, 2);
  assert.equal(week5.dates, '01.02.2027 – 05.02.2027');
  assert.equal(week5.rows[0].record.field, '1.0 PENGENALAN SAINS');
  assert.equal(week5.rows[1].record.field, '1.0 PENGENALAN SAINS');
  assert.match(week5.rows[0].record.subField, /sambungan 1\.2/i);
  assert.match(week5.rows[1].record.subField, /1\.3[\s\S]*Kuantiti Fizik dan Unitnya/i);
  assert.match(week5.rows[0].record.sp, /1\.2\.10/);
  assert.match(week5.rows[1].record.sp, /1\.3\.1/);
  assert.deepEqual(getSainsT1SharedSourceFields(week5.rows.map(item => item.record)), ['notes']);
  const schema = [
    {key:'week'}, {key:'dates'}, {key:'field'}, {key:'subField'}, {key:'sp'},
    {key:'activity'}, {key:'emkBbm'}, {key:'notes'}
  ];
  assert.deepEqual(
    getSainsT1MeetingDividerColumnIndexes(schema,week5.rows.map(item => item.record),['notes']),
    [2,3,4,5,6]
  );
});

test('minggu 7 juga kekal dua baris dan bidang diwarisi sehingga bidang baharu bermula', () => {
  const prepared = prepareSainsT1KP2027WordOutputRecords(records);
  const blocks = buildEnglishWeekBlocks(prepared);
  const week7 = blocks.find(block => block.week === 7);
  assert.ok(week7);
  assert.equal(week7.rows.length, 2);
  assert.ok(week7.rows.every(item => item.record.field === '1.0 PENGENALAN SAINS'));
  assert.match(week7.rows[0].record.subField, /1\.4[\s\S]*Penggunaan Alat Pengukur dan Ralat/i);
  assert.match(week7.rows[1].record.subField, /1\.5[\s\S]*Langkah dalam Penyiasatan Saintifik/i);
  assert.deepEqual(getSainsT1SharedSourceFields(week7.rows.map(item => item.record)), ['notes']);
});

test('bidang baharu dikemas kini dan tidak mewarisi bidang sebelumnya', () => {
  const prepared = prepareSainsT1KP2027WordOutputRecords(records);
  const week8 = buildEnglishWeekBlocks(prepared).find(block => block.week === 8);
  assert.ok(week8);
  const first = week8.rows.find(item => /2\.1/.test(item.record.subField || ''));
  assert.ok(first);
  assert.equal(first.record.field, '2.0 SEL DAN ORGANISASI ORGANISMA');
});

test('baris cuti bernombor tidak menerima label bidang dan kekal sebagai acara', () => {
  const prepared = prepareSainsT1KP2027WordOutputRecords(records);
  const week6 = buildEnglishWeekBlocks(prepared).find(block => block.week === 6);
  assert.ok(week6);
  assert.equal(week6.rows.length, 1);
  assert.equal(week6.rows[0].eventOnly, true);
  assert.equal(week6.rows[0].record, null);
  assert.match(week6.eventText, /CUTI TAHUN BAHARU CINA/i);
});

test('pratonton aplikasi meletakkan garis pemisah terus pada sel perjumpaan Sains T1', async () => {
  const app = await readFile(new URL('../client/src/App.jsx', import.meta.url), 'utf8');
  assert.match(app, /row\.sainsT1MeetingContinuation\s*\?\s*\{\s*borderTop:\s*'1px solid #667984'/);
  assert.match(app, /shouldOmitRPTContinuationCell\(row,cellIndex,layoutType\)\)return null/);
  assert.match(app, /normalizeStandardPdfMeetingRows, shouldOmitRPTContinuationCell } from '\.\/rpt-print-layout\.js'/);
});
