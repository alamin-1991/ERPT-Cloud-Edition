import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKP2027ProfileDocumentXml, parseWordDocumentXml } from '../server/services/word-xml-parser.js';
import { buildRPTOutputSchema, outputColumnValue, recordsToCsv, usesBahasaMelayuKP2027WordOutput } from '../server/services/rpt-output-schema.js';
import { normalizeTemplateRecord } from '../server/services/template-record.js';
import { normalizeImportedRecords } from '../server/services/source-normalizer.js';
import { isLegacyHolidayOnlyRecord } from '../server/services/week-distributor.js';
import { buildEnglishWeekBlocks } from '../server/services/english-output-layout.js';
import { readFile } from 'node:fs/promises';

const NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const run = value => `<w:r><w:t xml:space="preserve">${esc(value)}</w:t></w:r>`;
const cell = (value = '', merge = '') => `<w:tc>${merge ? `<w:tcPr><w:vMerge${merge === 'restart' ? ' w:val="restart"' : ''}/></w:tcPr>` : ''}<w:p>${run(value)}</w:p></w:tc>`;
const row = cells => `<w:tr>${cells.join('')}</w:tr>`;
const doc = rows => `<?xml version="1.0"?><w:document xmlns:w="${NS}"><w:body><w:tbl>${rows.join('')}</w:tbl></w:body></w:document>`;

const EN_HEADERS = ['WEEK / DATES','SKILL','CONTENT STANDARD','LEARNING STANDARD','SUGGESTED ACTIVITIES','EMK & BBM','NOTES'];
const TD_HEADERS = ['MINGGU / TARIKH','PROJEK / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','CADANGAN AKTIVITI','EMK & BBM','CATATAN'];

function englishFixture() {
  const rows = [row(EN_HEADERS.map(value=>cell(value)))];
  const date2 = 'MINGGU 2 11 JANUARI – 15 JANUARI 2027';
  const skills = [
    ['1.0 Listening','1.1 Understand meaning','1.1.2 Understand announcements','Q&A Listening','EMK: Bahasa; BBM: Audio'],
    ['2.0 Speaking','2.2 Engage in conversation','2.2.2 Agree and disagree','Pair discussion','EMK: Nilai Murni; BBM: Kad frasa'],
    ['3.0 Reading','3.1 Reading for information','3.1.1 Find specific information','Reading task','EMK: Bahasa; BBM: Teks'],
    ['4.0 Writing','4.2 Produce texts','4.2.2 Produce simple texts','Writing task','EMK: Kreativiti; BBM: Lembaran']
  ];
  skills.forEach((item,index)=>rows.push(row([
    cell(index===0?date2:'',index===0?'restart':'continue'),
    cell(item[0]),cell(item[1]),cell(item[2]),cell(item[3]),cell(item[4]),
    cell(index===0?'Theme: People & Culture · Unit 1': '',index===0?'restart':'continue')
  ])));
  rows.push(row([
    cell('MINGGU 6 08 FEBRUARI – 12 FEBRUARI 2027'),
    cell('CUTI TAHUN BAHARU CINA'),cell('— (Holiday Week)'),cell('— (Holiday Week)'),
    cell('CNY holiday week (no PdP).'),cell('EMK: Nilai Murni; BBM: Takwim'),cell('CNY holiday week (no PdP).')
  ]));
  rows.push(row([
    cell('CUTI PENGGAL 1 06 MAC – 14 MAC 2027'),cell('CUTI PENGGAL 1'),
    cell('— (Term Break)'),cell('— (Term Break)'),cell('Term 1 break per school calendar (no PdP).'),
    cell('EMK: —; BBM: Takwim'),cell('Term 1 school break (no PdP).')
  ]));
  return doc(rows);
}

function technologyFixture() {
  const rows = [row(TD_HEADERS.map(value=>cell(value)))];
  const date2 = 'MINGGU 2 11 JANUARI – 15 JANUARI 2027';
  const lessons = [
    ['1.0 PENYIASAT MUDA','1.1 Pengenalan teknologi','1.1.1 Menerangkan maksud teknologi.','Pengenalan dan kuiz.','EMK: Digital; BBM: Buku teks'],
    ['1.0 PENYIASAT MUDA','1.1 Pengenalan teknologi','1.1.2 Menyatakan amalan kelestarian.','Perbincangan kumpulan.','EMK: Kelestarian; BBM: Senarai semak']
  ];
  lessons.forEach((item,index)=>rows.push(row([
    cell(index===0?date2:'',index===0?'restart':'continue'),
    cell(item[0]),cell(item[1]),cell(item[2]),cell(item[3]),cell(item[4]),
    cell(index===0?'Theme: Teknologi Kelestarian': '',index===0?'restart':'continue')
  ])));
  rows.push(row([
    cell('MINGGU 6 08 FEBRUARI – 12 FEBRUARI 2027'),cell('CUTI TAHUN BAHARU CINA'),
    cell('— (Minggu Cuti)'),cell('— (Minggu Cuti)'),cell('Tiada PdP.'),cell('EMK: —; BBM: Takwim'),cell('Cuti Tahun Baharu Cina (tiada PdP).')
  ]));
  return doc(rows);
}


const BM_T1_HEADERS = [
  'MINGGU / TARIKH','BIDANG / TAJUK','STANDARD KANDUNGAN',
  'STANDARD PEMBELAJARAN','CADANGAN AKTIVITI','EMK & BBM','CATATAN'
];

function bahasaMelayuT1KP2027Fixture() {
  const rows=[row(BM_T1_HEADERS.map(value=>cell(value)))];
  const week2='MINGGU 2 11 JANUARI – 15 JANUARI 2027';
  const week2Skills=[
    ['1.0 MENDENGAR','1.1 Mendengar dan memahami maklumat.','1.1.1 Mendengar bahan untuk mengenal pasti maklumat.','Aktiviti mendengar.','EMK: Literasi; BBM: Audio','Catatan kemahiran bahasa.'],
    ['2.0 BERTUTUR','2.1 Bertutur dan menyampaikan maklumat.','2.1.1 Bertutur untuk mengenal pasti maklumat.','Aktiviti bertutur.','EMK: Komunikasi; BBM: Kad peranan',''],
    ['3.0 MEMBACA','3.1 Membaca dan menaakul maklumat.','3.1.1 Membaca pelbagai bahan.','Aktiviti membaca.','EMK: Kemahiran berfikir; BBM: Petikan',''],
    ['4.0 MENULIS','4.1 Menulis dan menghasilkan rumusan.','4.1.1 Menulis perkataan dan ungkapan.','Aktiviti menulis.','EMK: Kreativiti; BBM: Lembaran','']
  ];
  week2Skills.forEach((item,index)=>rows.push(row([
    cell(index===0?week2:'',index===0?'restart':'continue'),
    cell(item[0]),cell(item[1]),cell(item[2]),cell(item[3]),cell(item[4]),
    cell(item[5],index===0?'restart':'continue')
  ])));
  rows.push(row([
    cell('MINGGU 6 8 FEBRUARI – 12 FEBRUARI 2027'),cell('CUTI TAHUN BAHARU CINA'),
    cell('— (Minggu Cuti)'),cell('— (Minggu Cuti)'),cell('Cuti Tahun Baharu Cina (tiada PdP).'),
    cell('EMK: Nilai Murni; BBM: Takwim'),cell('Cuti Tahun Baharu Cina (tiada PdP).')
  ]));
  return doc(rows);
}

test('English DSKP retains the DSKP header order and splits M1 date range into separate fields', () => {
  const headers=['WEEK','THEME / TOPIC','CONTENT STANDARD','LEARNING STANDARD','OBJECTIVES','SUGGESTED ACTIVITIES','NOTES'];
  const xml=doc([
    row(headers.map(value=>cell(value))),
    row([cell('M1 04/01 – 08/01'),cell('1.0 Listening Skills'),cell('1.1 Understand meaning'),cell('1.1.1 Understand the main ideas'),cell('By the end of the lesson, pupils can identify key information.'),cell('Teacher introduces the unit.'),cell('Civic Week')]),
    row([cell('M2 11/01 – 15/01'),cell('1.0 Listening Skills'),cell('1.1 Understand meaning'),cell('1.1.2 Understand announcements'),cell('Pupils can identify announcements.'),cell('Q&A and Fan-N-Pick.'),cell('Formal lessons begin')])
  ]);
  const parsed=parseWordDocumentXml(xml,{level:1,sourceYear:2026,targetYear:2027,subject:'Bahasa Inggeris'},'RPT Bahasa Inggeris DSKP 2026.docx');
  assert.equal(parsed.records.length,2);
  assert.equal(parsed.records[0].week,1);
  assert.equal(parsed.records[0].dates,'04.01.2026 – 08.01.2026');
  const schema=buildRPTOutputSchema(parsed.columnSchema,parsed.records,'Bahasa Inggeris');
  assert.deepEqual(schema.map(column=>column.label),['WEEK','DATES','THEME / TOPIC','CONTENT STANDARD','LEARNING STANDARD','OBJECTIVES','SUGGESTED ACTIVITIES','NOTES']);
  assert.equal(outputColumnValue(parsed.records[0],schema[1]),'04.01.2026 – 08.01.2026');
});

test('KP2027 English v5 retains source headers and order while splitting week/date', () => {
  const parsed = parseKP2027ProfileDocumentXml(englishFixture(), { level:1, sourceYear:2027, targetYear:2027, subject:'Bahasa Inggeris', sourceId:'en-source' }, 'RPT Bahasa Inggeris KP2027 v5.docx');
  assert.equal(parsed.found,true);
  assert.equal(parsed.kp2027Profile,'kp2027-english-v5');
  assert.deepEqual(parsed.columnSchema.map(column=>column.label),EN_HEADERS);
  const week2 = parsed.records.filter(record=>record.week===2);
  assert.deepEqual(week2.map(record=>record.skill),['1.0 Listening','2.0 Speaking','3.0 Reading','4.0 Writing']);
  assert.ok(week2.slice(1).every(record=>record.sourceMergedContinuations.includes('week')));
  assert.ok(week2.slice(1).every(record=>record.sourceMergedContinuations.includes('notes')));
  const schema = buildRPTOutputSchema(parsed.columnSchema,parsed.records,'Bahasa Inggeris');
  assert.deepEqual(schema.map(column=>column.label),['WEEK','DATES','SKILL','CONTENT STANDARD','LEARNING STANDARD','SUGGESTED ACTIVITIES','EMK & BBM','NOTES']);
  assert.equal(schema.length,8);
  const normalized = normalizeTemplateRecord(week2[0],'Bahasa Inggeris',parsed.columnSchema);
  assert.equal(outputColumnValue(normalized,schema[0]),2);
  assert.equal(outputColumnValue(normalized,schema[1]),'11.01.2027 – 15.01.2027');
  assert.equal(outputColumnValue(normalized,schema[2]),'1.0 Listening');
  assert.equal(Object.hasOwn(normalized,'title'),false);
});

test('KP2027 English holiday and term-break rows are identified separately from teaching rows', () => {
  const parsed = parseKP2027ProfileDocumentXml(englishFixture(), { level:1, sourceYear:2027, targetYear:2027 }, 'RPT Bahasa Inggeris KP2027 v5.docx');
  const holidays = parsed.records.filter(record=>record.sourceHolidayOnly);
  assert.equal(holidays.length,2);
  assert.equal(holidays[0].sourceHolidayLabel,'CUTI TAHUN BAHARU CINA');
  assert.equal(holidays[1].sourceHolidayLabel,'CUTI PENGGAL 1');
  assert.ok(holidays.every(isLegacyHolidayOnlyRecord));
});

test('KP2027 Technology and Digital retains source headers and variable SP rows', () => {
  const parsed = parseKP2027ProfileDocumentXml(technologyFixture(), { level:1, sourceYear:2027, targetYear:2027, subject:'Teknologi dan Digital', sourceId:'td-source' }, 'RPT Teknologi dan Digital KP2027.docx');
  assert.equal(parsed.found,true);
  assert.equal(parsed.kp2027Profile,'kp2027-technology-digital');
  assert.deepEqual(parsed.columnSchema.map(column=>column.label),TD_HEADERS);
  const week2 = parsed.records.filter(record=>record.week===2);
  assert.equal(week2.length,2);
  assert.deepEqual(week2.map(record=>record.sp),[
    '1.1.1 Menerangkan maksud teknologi.',
    '1.1.2 Menyatakan amalan kelestarian.'
  ]);
  const schema = buildRPTOutputSchema(parsed.columnSchema,parsed.records,'Teknologi dan Digital');
  assert.deepEqual(schema.map(column=>column.label),['MINGGU','TARIKH','PROJEK / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','CADANGAN AKTIVITI','EMK & BBM','CATATAN']);
  const csv = recordsToCsv(parsed.records,parsed.columnSchema,'Teknologi dan Digital');
  assert.match(csv, /"PROJEK \/ TAJUK"/);
  assert.match(csv,/1\.1\.1 Menerangkan maksud teknologi/);
  assert.match(csv,/1\.1\.2 Menyatakan amalan kelestarian/);
});

test('KP2027 profile source fields remain editable under their original subject headers', () => {
  const parsed = parseKP2027ProfileDocumentXml(technologyFixture(), { level:1, sourceYear:2027, targetYear:2027 }, 'RPT Teknologi dan Digital KP2027.docx');
  const record = normalizeTemplateRecord(parsed.records[0],'Teknologi dan Digital',parsed.columnSchema);
  assert.equal(record.kp2027Profile,'kp2027-technology-digital');
  assert.equal(record.emkBbm,'EMK: Digital; BBM: Buku teks');
  assert.equal(record.project,'1.0 PENYIASAT MUDA');
  assert.equal(Object.hasOwn(record,'title'),false);
  assert.equal(record.bbmEmkKbat,'EMK: Digital; BBM: Buku teks');
  assert.equal(record.sourceWeekLabel,'MINGGU 2 11 JANUARI – 15 JANUARI 2027');
  assert.equal(parsed.columnSchema.some(column=>column.layoutProfile==='kp2027-technology-digital'),true);
});


test('KP2027 mapping does not overwrite teacher edits when the record is reopened', () => {
  const parsed = parseKP2027ProfileDocumentXml(technologyFixture(), { level:1, sourceYear:2027, targetYear:2027 }, 'RPT Teknologi dan Digital KP2027.docx');
  const imported = normalizeTemplateRecord(parsed.records[0],'Teknologi dan Digital',parsed.columnSchema);
  const edited = { ...imported, project:'', bbmEmkKbat:'' };
  const reopened = normalizeTemplateRecord(edited,'Teknologi dan Digital',parsed.columnSchema);
  assert.equal(reopened.project,'');
  assert.equal(reopened.bbmEmkKbat,'');
});

test('Unknown or DSKP headers do not enter the new KP2027 profile reader', () => {
  const xml = doc([row(['MINGGU','TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI','CATATAN'].map(value=>cell(value)))]);
  const parsed = parseKP2027ProfileDocumentXml(xml,{level:1,sourceYear:2026,targetYear:2027},'RPT DSKP.docx');
  assert.equal(parsed.found,false);
});

test('KP2027 Tingkatan 1 subject headers remain subject-specific and week/date stay split', () => {
  const cases = [
    {
      subject:'Sejarah',
      headers:['MINGGU','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','AKTIVITI'],
      record:{week:1,field:'Sejarah dan Kita',subField:'Pengenalan Sejarah',sp:'SP 1',activity:'Perbincangan'},
      expected:['MINGGU','TARIKH','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','AKTIVITI']
    },
    {
      subject:'Geografi',
      headers:['MINGGU','BIDANG','TAJUK','STANDARD PEMBELAJARAN','AKTIVITI'],
      record:{week:1,field:'Kemahiran Geografi',title:'Arah',sp:'SP 1',activity:'Latihan'},
      expected:['MINGGU','TARIKH','BIDANG','TAJUK','STANDARD PEMBELAJARAN','AKTIVITI']
    },
    {
      subject:'Matematik',
      headers:['MINGGU','TAJUK','SUBTAJUK','STANDARD PEMBELAJARAN'],
      record:{week:1,title:'Nombor',subTitle:'Nombor Bulat',sp:'SP 1'},
      expected:['MINGGU','TARIKH','TAJUK','SUBTAJUK','STANDARD PEMBELAJARAN']
    },
    {
      subject:'Bahasa Melayu',
      headers:['MINGGU','KEMAHIRAN','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN'],
      record:{week:1,skill:'Mendengar dan Bertutur',sk:'1.1',sp:'1.1.1'},
      expected:['MINGGU','TARIKH','KEMAHIRAN','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN']
    },
    {
      subject:'PJPK',
      headers:['MINGGU','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','CATATAN'],
      record:{week:1,field:'Asas Pergerakan',subField:'Pergerakan Berirama',sp:'K1.1.1',notes:'Kompetensi'},
      expected:['MINGGU','TARIKH','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','CATATAN']
    }
  ];
  for (const item of cases) {
    const sourceSchema = item.headers.map((label,index)=>({key:({
      'MINGGU':'week','BIDANG':'field','SUBBIDANG':'subField','TAJUK':'title','SUBTAJUK':'subTitle',
      'KEMAHIRAN':'skill','STANDARD KANDUNGAN':'sk','STANDARD PEMBELAJARAN':'sp','AKTIVITI':'activity','CATATAN':'notes'
    })[label],label,kind:'textarea',sourceIndex:index})).filter(column=>column.key);
    const records = [{...item.record,level:1,sourceFramework:'KP2027'}];
    const schema = buildRPTOutputSchema(sourceSchema,records,item.subject);
    assert.deepEqual(schema.map(column=>column.label),item.expected,item.subject);
    assert.equal(schema[0].key,'week');
    assert.equal(schema[1].key,'dates');
  }
});

test('Tingkatan 2–5 source header labels are not rewritten as KP2027 labels', () => {
  const sourceSchema = [
    {key:'week',label:'MINGGU',kind:'number'},
    {key:'dates',label:'TARIKH',kind:'text'},
    {key:'title',label:'TEMA / TAJUK',kind:'textarea'},
    {key:'sk',label:'STANDARD KANDUNGAN',kind:'textarea'},
    {key:'sp',label:'STANDARD PEMBELAJARAN',kind:'textarea'},
    {key:'activity',label:'CADANGAN AKTIVITI',kind:'textarea'},
    {key:'notes',label:'CATATAN',kind:'textarea'}
  ];
  const schema = buildRPTOutputSchema(sourceSchema,[{level:2,sourceFramework:'DSKP',week:1,title:'Topik',sk:'1.1',sp:'1.1.1'}],'Geografi');
  assert.equal(schema.find(column=>column.key==='title').label,'TEMA / TAJUK');
  assert.equal(schema.find(column=>column.key==='activity').label,'CADANGAN AKTIVITI');
});


test('KP2027 Bahasa Melayu Tingkatan 1 DOCX reads every skill as a separate source row', () => {
  const parsed=parseKP2027ProfileDocumentXml(
    bahasaMelayuT1KP2027Fixture(),
    {level:1,sourceYear:2027,targetYear:2027,subject:'Bahasa Melayu',sourceId:'bm-t1-source'},
    'RPT Bahasa Melayu Tingkatan 1 KP2027.docx'
  );
  assert.equal(parsed.found,true);
  assert.equal(parsed.kp2027Profile,'kp2027-bahasa-melayu-t1');
  const week2=parsed.records.filter(record=>record.week===2);
  assert.deepEqual(week2.map(record=>record.field),[
    '1.0 MENDENGAR','2.0 BERTUTUR','3.0 MEMBACA','4.0 MENULIS'
  ]);
  assert.ok(week2.slice(1).every(record=>record.sourceMergedContinuations.includes('week')));
  assert.ok(week2.every(record=>record.dates==='11.01.2027 – 15.01.2027'));
  const schema=buildRPTOutputSchema(parsed.columnSchema,parsed.records,'Bahasa Melayu');
  assert.deepEqual(schema.map(column=>column.label),[
    'MINGGU','TARIKH','BIDANG / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'CADANGAN AKTIVITI','EMK & BBM','CATATAN'
  ]);
  assert.equal(usesBahasaMelayuKP2027WordOutput({sourceSchema:parsed.columnSchema,records:parsed.records,subject:'Bahasa Melayu'}),true);
  assert.equal(usesBahasaMelayuKP2027WordOutput({sourceSchema:parsed.columnSchema,records:parsed.records,subject:'Geografi'}),false);
  const blocks=buildEnglishWeekBlocks(parsed.records,{year:2027,weeks:[{week:2,start:'11.01.2027',end:'15.01.2027'}]});
  const block2=blocks.find(block=>block.week===2);
  assert.deepEqual(block2.rows.map(item=>item.record.field),[
    '1.0 MENDENGAR','2.0 BERTUTUR','3.0 MEMBACA','4.0 MENULIS'
  ]);
});

test('Actual uploaded Bahasa Melayu KP2027 Tingkatan 1 DOCX is detected by the dedicated profile parser', async () => {
  const xml=await readFile(new URL('./fixtures/bm-kp2027-t1-word-document.xml',import.meta.url),'utf8');
  const parsed=parseKP2027ProfileDocumentXml(
    xml,
    {level:1,sourceYear:2027,targetYear:2027,subject:'Bahasa Melayu',sourceId:'bm-t1-actual'},
    'RPT_Bahasa_Melayu_Tingkatan_1_KP2027_Kump_B.docx'
  );
  assert.equal(parsed.found,true);
  assert.equal(parsed.kp2027Profile,'kp2027-bahasa-melayu-t1');
  assert.ok(parsed.records.length > 130,`expected the source's full weekly lesson rows, received ${parsed.records.length}`);
  const week2=parsed.records.filter(record=>record.week===2);
  assert.deepEqual(week2.map(record=>record.field).slice(0,4),[
    '1.0 MENDENGAR','2.0 BERTUTUR','3.0 MEMBACA','4.0 MENULIS'
  ]);
  assert.ok(week2.some(record=>record.field==='1.0 MENDENGAR'));
  assert.ok(parsed.records.some(record=>record.week===1 && /MINGGU ORIENTASI/i.test(record.field || '')));
  assert.ok(parsed.records.some(record=>record.week===6 && record.sourceHolidayOnly));
  const normalized=normalizeImportedRecords(parsed.records,parsed.columnSchema,'Bahasa Melayu');
  assert.equal(normalized.length,147,'semua baris sumber termasuk 1.0 MENDENGAR mesti dikekalkan');
  assert.equal(usesBahasaMelayuKP2027WordOutput({sourceSchema:parsed.columnSchema,records:normalized,subject:'Bahasa Melayu'}),true);
  const schema=buildRPTOutputSchema(parsed.columnSchema,normalized,'Bahasa Melayu');
  assert.deepEqual(schema.map(column=>column.label),[
    'MINGGU','TARIKH','BIDANG / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'CADANGAN AKTIVITI','EMK & BBM','CATATAN'
  ]);
  const firstSkill=normalized.find(record=>record.week===2 && record.field==='1.0 MENDENGAR');
  assert.ok(firstSkill,'rekod 1.0 MENDENGAR tidak boleh digugurkan ketika normalisasi');
  assert.equal(outputColumnValue(firstSkill,schema[2]),'1.0 MENDENGAR');
});
