import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWordDocumentXml } from '../server/services/word-xml-parser.js';
import { buildRPTOutputSchema } from '../server/services/rpt-output-schema.js';
import { normalizeImportedRecords } from '../server/services/source-normalizer.js';
import { expectedCurriculumForLevel } from '../server/services/curriculum-transition.js';

const headers = [
  'MINGGU','TARIKH','PERKARA','PJ / PK','TAJUK',
  'STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI',
  'BBM / EMK / KBAT','CATATAN'
];

function xmlText(value) {
  return String(value ?? '').replace(/[&<>]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;' })[char]);
}

function wordCell(value) {
  return `<w:tc><w:tcPr/><w:p><w:r><w:t xml:space="preserve">${xmlText(value)}</w:t></w:r></w:p></w:tc>`;
}

function wordRow(values) {
  return `<w:tr>${values.map(wordCell).join('')}</w:tr>`;
}

function fixtureDocument() {
  const rows = [
    headers,
    ['2','11.01.2027 – 15.01.2027','','PJ','PERMAINAN BOLA JARING','1.1 Kemahiran asas','1.1.1 Menghantar bola','Latihan hantaran','Bola jaring','Catatan A'],
    ['','','','PK','PENDIDIKAN KESIHATAN','2.1 Kesihatan diri','2.1.1 Mengenal pasti risiko','Perbincangan','Buku teks','Catatan B'],
    ['','06.03.2027 – 14.03.2027','CUTI PENGGAL I TAHUN 2027','','','','','','',''],
    ['3','15.03.2027 – 19.03.2027','','PJ','OLAHRAGA','3.1 Kemahiran asas','3.1.1 Melakukan larian','Latihan larian','Kon','']
  ];
  return `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl>${rows.map(wordRow).join('')}</w:tbl></w:body></w:document>`;
}

test('PJPK DOCX profile recognises the exact ten-column source header and order', () => {
  const parsed = parseWordDocumentXml(fixtureDocument(), {
    subject:'PJPK', level:2, sourceYear:2027, targetYear:2027, pjpkDocxProfile:true
  }, 'PJPK T2 fixture');
  assert.equal(parsed.found, true);
  assert.deepEqual(parsed.columnSchema.map(column => column.label), headers);
});

test('PJPK DOCX keeps two meetings as two records with date and content in their own columns', () => {
  const parsed = parseWordDocumentXml(fixtureDocument(), {
    subject:'PJPK', level:2, sourceYear:2027, targetYear:2027, pjpkDocxProfile:true
  }, 'PJPK T2 fixture');
  const weekTwo = parsed.records.filter(record => Number(record.week) === 2);
  assert.equal(weekTwo.length, 2);
  assert.ok(weekTwo.every(record => record.dates === '11.01.2027 – 15.01.2027'));
  assert.equal(weekTwo[0].domain, 'PJ');
  assert.equal(weekTwo[0].title, 'PERMAINAN BOLA JARING');
  assert.equal(weekTwo[0].sk, '1.1 Kemahiran asas');
  assert.equal(weekTwo[1].domain, 'PK');
  assert.equal(weekTwo[1].title, 'PENDIDIKAN KESIHATAN');
  assert.equal(weekTwo[1].sp, '2.1.1 Mengenal pasti risiko');
});

test('PJPK DOCX term-break rows remain unnumbered and do not shift the next lesson week', () => {
  const parsed = parseWordDocumentXml(fixtureDocument(), {
    subject:'PJPK', level:2, sourceYear:2027, targetYear:2027, pjpkDocxProfile:true
  }, 'PJPK T2 fixture');
  const breaks = parsed.records.filter(record => record.sourceHolidayOnly);
  assert.equal(breaks.length, 1);
  assert.equal(breaks[0].week, null);
  assert.equal(breaks[0].sourceTermBreakCalendarRow, true);
  assert.match(breaks[0].sourceHolidayLabel, /CUTI PENGGAL I/);
  assert.equal(parsed.records.find(record => record.title === 'OLAHRAGA')?.week, 3);
});

test('PJPK output schema preserves the ten DOCX headers for all staged levels', () => {
  const parsed = parseWordDocumentXml(fixtureDocument(), {
    subject:'PJPK', level:2, sourceYear:2027, targetYear:2027, pjpkDocxProfile:true
  }, 'PJPK T2 fixture');
  const records = normalizeImportedRecords(parsed.records, parsed.columnSchema, 'PJPK');
  const schema = buildRPTOutputSchema(parsed.columnSchema, records, 'PJPK');
  assert.deepEqual(schema.map(column => column.label), headers);
});


test('PJPK DOCX bundle follows staged curriculum: T1 KP2027 and T2–T5 DSKP for 2027', () => {
  assert.equal(expectedCurriculumForLevel(2027,1), 'KP2027');
  for (const level of [2,3,4,5]) {
    assert.equal(expectedCurriculumForLevel(2027,level), 'DSKP');
  }
});
