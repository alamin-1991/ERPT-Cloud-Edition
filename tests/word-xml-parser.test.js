import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWordDocumentXml } from '../server/services/word-xml-parser.js';
import { outputValueForWeek } from '../server/services/rpt-output-schema.js';

const w = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const textRun = value => `<w:r><w:t>${String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')}</w:t></w:r>`;
const cell = (value = '', properties = '', extraParagraphs = []) => {
  const paragraphs = [value, ...extraParagraphs].filter(Boolean).map(item => `<w:p>${textRun(item)}</w:p>`).join('');
  return `<w:tc>${properties ? `<w:tcPr>${properties}</w:tcPr>` : ''}${paragraphs || '<w:p/>'}</w:tc>`;
};
const weekCell = (week, dateStart, dateEnd, merge = '') => `<w:tc>${merge ? `<w:tcPr><w:vMerge w:val="${merge}"/></w:tcPr>` : ''}<w:p>${textRun(`MINGGU ${week}`)}${textRun(dateStart)}${textRun(dateEnd)}${textRun('2027')}</w:p></w:tc>`;
const headerRow = `<w:tr>${['MINGGU','BIDANG','TAJUK','STANDARD PEMBELAJARAN','CATATAN'].map(value=>cell(value)).join('')}</w:tr>`;
const orientationRow = `<w:tr>${weekCell(1,'4 JANUARI –','8 JANUARI')}<w:tc><w:tcPr><w:gridSpan w:val="4"/></w:tcPr><w:p>${textRun('MINGGU ORIENTASI')}</w:p><w:p>${textRun('Tiada PdP formal. PdP bermula Minggu 2.')}</w:p></w:tc></w:tr>`;
const weekTwoFirst = `<w:tr>${weekCell(2,'11 JANUARI –','15 JANUARI','restart')}${cell('1.0 KEMAHIRAN')}${cell('1.1 Arah')}${cell('1.1.1 Mengenal pasti lapan arah mata angin.')}${cell('Kompetensi dan catatan minggu.', '<w:vMerge w:val="restart"/>')}</w:tr>`;
const weekTwoContinue = `<w:tr>${cell('', '<w:vMerge/>')}${cell('1.0 KEMAHIRAN')}${cell('1.2 Kedudukan')}${cell('1.2.1 Menentukan kedudukan relatif.')}${cell('', '<w:vMerge/>')}</w:tr>`;
const calendarBreakRow = `<w:tr><w:tc><w:tcPr><w:gridSpan w:val="5"/></w:tcPr><w:p>${textRun('CUTI PENGGAL 1')}</w:p></w:tc></w:tr>`;
const weekThree = `<w:tr>${weekCell(3,'18 JANUARI –','22 JANUARI')}${cell('2.0 GEOGRAFI')}${cell('2.1 Bumi')}${cell('2.1.1 Mengenal bentuk bumi.')}${cell('Buku teks halaman 20.')}</w:tr>`;
const xml = `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="${w}"><w:body><w:tbl><w:tr>${cell('MUKA DEPAN')}</w:tr></w:tbl><w:tbl>${headerRow}${orientationRow}${weekTwoFirst}${weekTwoContinue}${calendarBreakRow}${weekThree}</w:tbl></w:body></w:document>`;

test('DOCX parser chooses the original main Word table and ignores the cover table', () => {
  const parsed = parseWordDocumentXml(xml, { level:1, sourceYear:2027, targetYear:2027 }, 'Geografi KP2027.docx');
  assert.equal(parsed.found, true);
  assert.deepEqual(parsed.selectedTableIndexes, [2]);
  assert.deepEqual(parsed.columnSchema.map(column=>column.key), ['week','field','title','sp','notes']);
});

test('merged week/date cells create two content records without creating two week groups', () => {
  const parsed = parseWordDocumentXml(xml, { level:1, sourceYear:2027, targetYear:2027 }, 'Geografi KP2027.docx');
  const weekTwo = parsed.records.filter(record=>record.week===2);
  assert.equal(weekTwo.length, 2, 'dua subtopik minggu yang sama mesti dikekalkan');
  assert.ok(weekTwo.every(record=>record.dates==='11.01.2027 – 15.01.2027'));
  assert.equal(weekTwo[0].title, '1.1 Arah');
  assert.equal(weekTwo[1].title, '1.2 Kedudukan');
  assert.ok(weekTwo[1].sourceMergedContinuations.includes('week'));
  assert.equal(weekTwo[1].notes, 'Kompetensi dan catatan minggu.');
  assert.match(weekTwo[1].event, /CUTI PENGGAL 1/);
  assert.equal(new Set(parsed.records.map(record=>record.week)).size, 3);
});

test('orientation and standalone calendar-break rows are preserved as event notes', () => {
  const parsed = parseWordDocumentXml(xml, { level:1, sourceYear:2027, targetYear:2027 }, 'Geografi KP2027.docx');
  const weekOne = parsed.records.find(record=>record.week===1);
  const weekTwo = parsed.records.find(record=>record.week===2);
  assert.equal(weekOne.event, 'MINGGU ORIENTASI');
  assert.match(weekOne.notes, /Tiada PdP formal/);
  const finalWeekTwo = parsed.records.filter(record=>record.week===2).at(-1);
  assert.match(finalWeekTwo.event, /CUTI PENGGAL 1/);
});

test('export combines merged notes once while retaining distinct subject content', () => {
  const parsed = parseWordDocumentXml(xml, { level:1, sourceYear:2027, targetYear:2027 }, 'Geografi KP2027.docx');
  const weekTwo = parsed.records.filter(record=>record.week===2);
  assert.equal(outputValueForWeek(weekTwo, { key:'notes' }), 'Kompetensi dan catatan minggu.');
  assert.equal(outputValueForWeek(weekTwo, { key:'title' }), '1.1 Arah\n\n1.2 Kedudukan');
});

const dskpHeaderFirst = `<w:tr>${cell('MINGGU / TARIKH')}${cell('STANDARD KANDUNGAN')}${cell('STANDARD PEMBELAJARAN')}${cell('STANDARD PRESTASI','<w:gridSpan w:val="2"/>')}${cell('CADANGAN AKTIVITI')}${cell('STRATEGI PdP')}</w:tr>`;
const dskpHeaderSecond = `<w:tr>${cell()}${cell()}${cell()}${cell('TAHAP PENGUASAAN')}${cell('TAFSIRAN')}${cell()}${cell()}</w:tr>`;
const legacyMultiWeek = `<w:tr>${cell('M2 18.01.2026 - 22.01.2026 M3 25.01.2026 - 29.01.2026','<w:vMerge w:val="restart"/>')}${cell('1.1 Arah')}${cell('1.1.1 Mengenal pasti lapan arah mata angin.')}${cell('1')}${cell('Menunjukkan arah mata angin.')}${cell('Aktiviti kompas')}${cell('Berpusatkan murid')}</w:tr>`;
const legacySecondPage = `<w:tr>${cell('M10 15.03.2026 - 19.03.2026')}${cell('2.1 Bumi')}${cell('2.1.1 Mengenal bentuk bumi.')}${cell('1')}${cell('Menyatakan bentuk bumi.')}${cell('Aktiviti glob')}${cell('Perbincangan')}</w:tr>`;
const legacyDocx = `<?xml version="1.0"?><w:document xmlns:w="${w}"><w:body><w:tbl>${dskpHeaderFirst}${dskpHeaderSecond}${legacyMultiWeek}</w:tbl><w:tbl>${dskpHeaderFirst}${dskpHeaderSecond}${legacySecondPage}</w:tbl></w:body></w:document>`;

test('legacy DSKP DOCX supports two-tier headers, M10 week labels and split page tables in original order', () => {
  const parsed = parseWordDocumentXml(legacyDocx, { level:1, sourceYear:2026, targetYear:2026 }, 'RPT DSKP Geografi.docx');
  assert.equal(parsed.found, true);
  assert.deepEqual(parsed.selectedTableIndexes, [1,2]);
  assert.deepEqual(parsed.columnSchema.map(column=>column.key), [
    'week','sk','sp','activity'
  ]);
  assert.deepEqual(parsed.records.map(record=>record.week), [2,3,10]);
  assert.deepEqual(parsed.records.map(record=>record.dates), [
    '18.01.2026 – 22.01.2026','25.01.2026 – 29.01.2026','15.03.2026 – 19.03.2026'
  ]);
  assert.equal(Object.hasOwn(parsed.records[0], 'standardPerformanceLevel'), false);
  assert.equal(Object.hasOwn(parsed.records[0], 'performanceInterpretation'), false);
  assert.equal(parsed.records[0].activity, 'Aktiviti kompas');
  assert.equal(Object.hasOwn(parsed.records[0], 'strategy'), false);
});

test('DOCX infers a missing source week from a new date range without retaining old dates as target dates',()=>{
  const m9=`<w:tr>${cell('M9 08.03.2026 - 12.03.2026')}${cell('2.1 Bumi')}${cell('2.1.5 Menghuraikan kesan bumi.')}${cell('1')}${cell('Tafsiran')}${cell('Aktiviti')}${cell('Strategi')}</w:tr>`;
  const dateOnlyM10=`<w:tr>${cell('15.03.2026 - 19.03.2026')}${cell('2.2 Cuaca')}${cell('2.2.1 Mengenal pasti iklim.')}${cell('2')}${cell('Tafsiran')}${cell('Aktiviti')}${cell('Strategi')}</w:tr>`;
  const m11=`<w:tr>${cell('M11 29.03.2026 - 02.04.2026')}${cell('2.2 Cuaca')}${cell('2.2.2 Menjelaskan iklim.')}${cell('3')}${cell('Tafsiran')}${cell('Aktiviti')}${cell('Strategi')}</w:tr>`;
  const source=`<?xml version="1.0"?><w:document xmlns:w="${w}"><w:body><w:tbl>${dskpHeaderFirst}${dskpHeaderSecond}${m9}${dateOnlyM10}${m11}</w:tbl></w:body></w:document>`;
  const parsed=parseWordDocumentXml(source,{level:2,sourceYear:2026,targetYear:2027},'RPT date-only week.docx');
  assert.deepEqual(parsed.records.map(record=>record.week),[9,10,11]);
  assert.equal(parsed.records[1].sourceWeekInferred,true);
});
