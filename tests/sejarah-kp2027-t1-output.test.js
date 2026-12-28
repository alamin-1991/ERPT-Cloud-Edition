import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseKP2027ProfileDocumentXml } from '../server/services/word-xml-parser.js';
import { buildEnglishWeekBlocks } from '../server/services/english-output-layout.js';
import { buildRPTOutputSchema } from '../server/services/rpt-output-schema.js';
import {
  getKP2027T1SharedSourceFields,
  getKP2027T1MeetingDividerColumnIndexes,
  prepareSejarahT1KP2027WordOutputRecords,
  usesSejarahT1KP2027WordOutput
} from '../server/services/sains-t1-output-layout.js';

const sourceXml = await readFile(new URL('./fixtures/sejarah-kp2027-t1-word-document.xml', import.meta.url), 'utf8');
const parsed = parseKP2027ProfileDocumentXml(sourceXml, {
  level:1,
  sourceYear:2027,
  targetYear:2027,
  subject:'Sejarah',
  sourceId:'sejarah-t1-kp2027-fixture'
}, 'RPT Sejarah Tingkatan 1 KP2027 DOCX');
const records = parsed.records.map(record => ({
  ...record,
  level:1,
  subject:'Sejarah',
  sourceFramework:'KP2027',
  sourceFormat:'DOCX_KP2027_PROFILE'
}));

test('Sejarah Tingkatan 1 DOCX menggunakan profil KP2027 khas dan mengekalkan semua baris sumber', () => {
  assert.equal(parsed.found,true);
  assert.equal(parsed.kp2027Profile,'kp2027-sejarah-t1');
  assert.deepEqual(parsed.columnSchema.map(column=>column.label),[
    'MINGGU / TARIKH','BIDANG / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'CADANGAN AKTIVITI','EMK & BBM','CATATAN'
  ]);
  assert.equal(records.length,51);
  assert.equal(usesSejarahT1KP2027WordOutput({records,subject:'Sejarah',level:1}),true);
  assert.equal(usesSejarahT1KP2027WordOutput({records,subject:'Sejarah',level:2}),false);
  assert.equal(usesSejarahT1KP2027WordOutput({records,subject:'Sains',level:1}),false);
  assert.equal(usesSejarahT1KP2027WordOutput({
    records:records.map(record=>({...record,sourceFormat:'PDF_STANDARD_RPT'})),subject:'Sejarah',level:1
  }),false);
});

test('Minggu 2, 8 dan 9 mengekalkan dua perjumpaan berasingan dengan minggu/tarikh yang sama', () => {
  const prepared = prepareSejarahT1KP2027WordOutputRecords(records);
  const blocks = buildEnglishWeekBlocks(prepared);
  for (const week of [2,8,9]) {
    const block = blocks.find(item=>item.week===week);
    assert.ok(block,`Minggu ${week} patut wujud`);
    assert.equal(block.rows.length,2,`Minggu ${week} patut mempunyai dua baris sumber`);
    assert.ok(block.rows.every(item=>item.record.field),`Bidang Minggu ${week} mesti tersedia pada setiap baris`);
    assert.ok(block.rows.every(item=>item.record.dates===block.rows[0].record.dates));
    assert.deepEqual(getKP2027T1SharedSourceFields(block.rows.map(item=>item.record)),['notes']);
  }
  const week2 = blocks.find(item=>item.week===2);
  assert.equal(week2.dates,'11.01.2027 – 15.01.2027');
  assert.match(week2.rows[0].record.sp,/1\.1\.1/);
  assert.match(week2.rows[1].record.sp,/1\.1\.2/);
  const outputSchema = buildRPTOutputSchema(parsed.columnSchema,records,'Sejarah');
  assert.deepEqual(outputSchema.map(column=>column.label),[
    'MINGGU','TARIKH','BIDANG / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'CADANGAN AKTIVITI','EMK & BBM','CATATAN'
  ]);
  assert.deepEqual(
    getKP2027T1MeetingDividerColumnIndexes(outputSchema,week2.rows.map(item=>item.record),['notes']),
    [2,3,4,5,6]
  );
});

test('baris cuti dan cuti penggal kekal sebagai acara, bukan perjumpaan PdP', () => {
  const holidays = records.filter(record=>record.sourceHolidayOnly);
  assert.ok(holidays.length >= 5);
  assert.ok(holidays.every(record=>record.sourceHolidayLabel || record.event || record.field));
  const termBreak = records.find(record=>/CUTI PENGGAL 1/i.test(record.sourceHolidayLabel || record.field || ''));
  assert.ok(termBreak);
  assert.equal(termBreak.sourceHolidayOnly,true);
});
