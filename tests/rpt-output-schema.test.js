import test from 'node:test';
import assert from 'node:assert/strict';
import { buildColumnSchema } from '../server/services/column-schema.js';
import { buildRPTOutputSchema, outputColumnValue, outputValueForWeek, recordsToCsv, recordsToEpbdCsv } from '../server/services/rpt-output-schema.js';
import { normalizeTemplateRecord } from '../server/services/template-record.js';
import { ensureTargetCalendarEventRecords } from '../server/services/target-calendar-events.js';

const keys = schema => schema.map(column => column.key);
const labels = schema => schema.map(column => column.label);

function output(sourceHeaders, records = [], subject = '') {
  const source = buildColumnSchema(sourceHeaders);
  return buildRPTOutputSchema(source, records.map(record => normalizeTemplateRecord(record,subject,source)), subject);
}

test('KP2027 Sejarah mengekalkan BIDANG/SUBBIDANG dan tidak memaksa TAJUK atau SK', () => {
  const source = buildColumnSchema(['MINGGU','TARIKH','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','AKTIVITI','BBM / EMK / KBAT','TAHAP PENGUASAAN','TAFSIRAN']);
  const records = [
    normalizeTemplateRecord({week:1,field:'1.0 SEJARAH DAN KITA',sp:'1.1.1 Murid menyatakan maksud sejarah',activity:'Perbincangan',bbmEmkKbat:'Kreativiti dan Inovasi',standardPerformanceLevel:'1',performanceInterpretation:'Tafsiran'},'Sejarah',source),
    normalizeTemplateRecord({week:2,subField:'(sambungan 1.1)',sp:'1.1.3 Menerangkan konsep ruang dan masa',activity:'Peta minda'},'Sejarah',source)
  ];
  const schema = buildRPTOutputSchema(source,records,'Sejarah');
  assert.deepEqual(keys(schema),['week','dates','event','field','subField','sp','activity','bbmEmkKbat','notes']);
  assert.equal(keys(schema).includes('title'),false);
  assert.equal(keys(schema).includes('sk'),false);
  assert.equal(keys(schema).includes('standardPerformanceLevel'),false);
  assert.equal(keys(schema).includes('performanceInterpretation'),false);
});

test('KP2027 Geografi mengekalkan BIDANG bersama TAJUK dan SP tanpa SK kosong', () => {
  const source = buildColumnSchema(['MINGGU','BIDANG','TAJUK','STANDARD PEMBELAJARAN','AKTIVITI']);
  const schema = buildRPTOutputSchema(source,[{week:1,field:'Kemahiran Geografi',title:'Skala',sp:'SP 1'}],'Geografi');
  assert.deepEqual(keys(schema),['week','dates','event','field','title','sp','activity','emk','notes']);
  assert.equal(keys(schema).includes('sk'),false);
});

test('KP2027 Matematik mengekalkan TAJUK/SUBTAJUK tanpa SK', () => {
  const source = buildColumnSchema(['MINGGU','TAJUK','SUBTAJUK','STANDARD PEMBELAJARAN']);
  const schema = buildRPTOutputSchema(source,[{week:1,title:'Nombor dan Operasi',subTitle:'Nombor Bulat',sp:'SP 1'}],'Matematik');
  assert.deepEqual(keys(schema),['week','dates','event','title','subTitle','sp','activity','emk','notes']);
  assert.equal(keys(schema).includes('sk'),false);
});

test('KP2027 Bahasa mengekalkan KEMAHIRAN bersama SK dan SP', () => {
  const source = buildColumnSchema(['MINGGU','KEMAHIRAN','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI']);
  const schema = buildRPTOutputSchema(source,[{week:1,skill:'Mendengar dan Bertutur',sk:'1.1',sp:'1.1.1'}],'Bahasa Melayu');
  assert.deepEqual(keys(schema),['week','dates','event','skill','sk','sp','activity','emk','notes']);
});

test('PJPK mengekalkan struktur PJ/PK, TAJUK, SK/SP dan bahan PdP yang benar-benar wujud', () => {
  const source = buildColumnSchema(['MINGGU','TARIKH','PERKARA','PJ / PK','TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI','BBM / EMK / KBAT','CATATAN']);
  const schema = buildRPTOutputSchema(source,[{week:1,domain:'PJ',title:'Pergerakan',sk:'1.1',sp:'1.1.1',activity:'Latihan',bbmEmkKbat:'Kon'}],'PJPK');
  assert.deepEqual(keys(schema),['week','dates','event','domain','title','sk','sp','activity','bbmEmkKbat','notes']);
});

test('Kolum SK hanya dipaparkan apabila sumber mempunyai data SK', () => {
  const source = buildColumnSchema(['MINGGU','BIDANG','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN']);
  const withoutSK = buildRPTOutputSchema(source,[{week:1,field:'Peta',sp:'SP 1'}],'Geografi');
  const withSK = buildRPTOutputSchema(source,[{week:1,field:'Peta',sk:'1.1',sp:'SP 1'}],'Geografi');
  assert.equal(keys(withoutSK).includes('sk'),false);
  assert.equal(keys(withSK).includes('sk'),true);
});

test('kolum TP, Tafsiran dan kolum sumber yang tidak berkaitan tidak dimasukkan', () => {
  const source = buildColumnSchema(['MINGGU','TAJUK','STANDARD PEMBELAJARAN','TAHAP PENGUASAAN','TAFSIRAN','STRATEGI PdP','RUJUKAN']);
  const schema = buildRPTOutputSchema(source,[{week:1,title:'Topik',sp:'SP 1'}],'Geografi');
  assert.equal(keys(schema).includes('standardPerformanceLevel'),false);
  assert.equal(keys(schema).includes('performanceInterpretation'),false);
  assert.equal(keys(schema).includes('strategy'),false);
  assert.equal(keys(schema).includes('extra_7'),false);
});

test('migrasi rekod v1.2.10 memulihkan label Bidang/Subbidang dan membuang TAJUK/SK kosong', () => {
  const oldStaticSchema = buildColumnSchema(['MINGGU','TARIKH','PERKARA','TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI','BBM / EMK / KBAT','CATATAN']);
  const migrated = [
    normalizeTemplateRecord({week:1,title:'Bidang: 1.0 SEJARAH DAN KITA\nBuku teks:',sp:'1.1.1 Menyatakan maksud sejarah',activity:'Mengenal skala lurus',bbmEmkKbat:'Kreativiti dan Inovasi'},'Sejarah',oldStaticSchema),
    normalizeTemplateRecord({week:2,title:'Subbidang: (sambungan 1.1)',sp:'1.1.3 Menerangkan konsep ruang dan masa',bbmEmkKbat:'EMK: Kelestarian Global, TMK, Kreativiti dan Inovasi'},'Sejarah',oldStaticSchema)
  ];
  assert.equal(migrated[0].field,'1.0 SEJARAH DAN KITA');
  assert.equal(migrated[0].title,'');
  assert.equal(migrated[1].subField,'(sambungan 1.1)');
  assert.equal(migrated[1].title,'');
  const schema = buildRPTOutputSchema(oldStaticSchema,migrated,'Sejarah');
  assert.equal(keys(schema).includes('field'),true);
  assert.equal(keys(schema).includes('subField'),true);
  assert.equal(keys(schema).includes('title'),false);
  assert.equal(keys(schema).includes('sk'),false);
  assert.equal(keys(schema).includes('bbmEmkKbat'),true);
  assert.equal(keys(schema).includes('activity'),true);
});

test('CSV RPT menggunakan struktur dinamik dan mengabaikan TP/Tafsiran serta baris minggu kosong', () => {
  const source = buildColumnSchema(['MINGGU','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','TAHAP PENGUASAAN','TAFSIRAN']);
  const csv = recordsToCsv([
    {week:1,field:'Sejarah dan Kita',sp:'SP 1',standardPerformanceLevel:'1',performanceInterpretation:'Tafsiran'},
    {week:2,subField:'Sambungan 1.1',sp:'SP 2',standardPerformanceLevel:'2',performanceInterpretation:'Kosong'}
  ],source,'Sejarah');
  const firstLine = csv.split('\r\n')[0];
  assert.match(firstLine,/"BIDANG"/);
  assert.match(firstLine,/"SUBBIDANG"/);
  assert.doesNotMatch(firstLine,/TAJUK|STANDARD KANDUNGAN|TAHAP PENGUASAAN|TAFSIRAN/);
  assert.doesNotMatch(csv,/Tafsiran|TAHAP PENGUASAAN/);
  assert.equal(csv.split('\r\n').length,3);
});

test('CSV menggabungkan rekod minggu yang sama tanpa menggugurkan SP berbeza', () => {
  const source = buildColumnSchema(['MINGGU','TAJUK','STANDARD PEMBELAJARAN']);
  const csv = recordsToCsv([
    {week:2,targetDates:'11.01.2027 – 15.01.2027',title:'Topik A',sp:'SP A'},
    {week:2,targetDates:'11.01.2027 – 15.01.2027',title:'Topik A',sp:'SP B'},
    {week:3,targetDates:'18.01.2027 – 22.01.2027',title:'Topik B',sp:'SP C'}
  ],source,'Geografi');
  const lines=csv.split('\r\n');
  assert.equal(lines.length,3);
  assert.match(lines[1],/^"2"/);
  assert.match(lines[1],/SP A/);
  assert.match(lines[1],/SP B/);
});

test('BBM/EMK/KBAT daripada medan berasingan masih digabungkan apabila template menggunakan satu kolum', () => {
  const source = buildColumnSchema(['MINGGU','TAJUK','STANDARD PEMBELAJARAN','BBM / EMK / KBAT']);
  const schema = buildRPTOutputSchema(source,[{week:1,title:'Skala',bbm:'Buku teks',emk:'Kelestarian alam',kbat:'Mengaplikasi'}],'Geografi');
  const column = schema.find(item=>item.key==='bbmEmkKbat');
  assert.equal(outputColumnValue({bbm:'Buku teks',emk:'Kelestarian alam',kbat:'Mengaplikasi'},column),'BBM: Buku teks\nEMK: Kelestarian alam\nKBAT: Mengaplikasi');
});

test('BBM/EMK/KBAT gabungan dikekalkan tanpa nilai pendua', () => {
  const column = {key:'bbmEmkKbat'};
  assert.equal(outputColumnValue({bbmEmkKbat:'Buku teks\nEMK: Kelestarian alam',bbm:'Buku teks'},column),'Buku teks\nEMK: Kelestarian alam\nBBM: Buku teks');
  const value = 'EMK: Kelestarian Global\nKBAT: Kreativiti dan Inovasi';
  assert.equal(outputValueForWeek([{bbmEmkKbat:value},{bbmEmkKbat:value},{bbmEmkKbat:'BBM: Buku teks'}],column),`${value}\n\nBBM: Buku teks`);
});

test('rekod aktif mengekalkan struktur bidang tetapi menyingkirkan data TP/Tafsiran', () => {
  const source = buildColumnSchema(['MINGGU','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','BBM','EMK','TAHAP PENGUASAAN','TAFSIRAN']);
  const record = normalizeTemplateRecord({week:1,field:'Peta',subField:'Skala',sp:'SP 1',standardPerformanceLevel:'1',performanceInterpretation:'Tafsiran',standardPerformance:'Standard',extraFields:{extra_7:'Tak relevan'},bbm:'Buku teks',emk:'Kelestarian'},'Geografi',source);
  assert.equal(record.field,'Peta');
  assert.equal(record.subField,'Skala');
  assert.equal(record.sp,'SP 1');
  assert.equal(Object.hasOwn(record,'standardPerformanceLevel'),false);
  assert.equal(Object.hasOwn(record,'performanceInterpretation'),false);
  assert.equal(Object.hasOwn(record,'standardPerformance'),false);
  assert.equal(Object.hasOwn(record.extraFields||{},'extra_7'),false);
  assert.match(record.bbmEmkKbat,/BBM: Buku teks/);
  assert.match(record.bbmEmkKbat,/EMK: Kelestarian/);
});

test('komponen SP Psikomotor/Kognitif/Afektif dikekalkan dalam medan tambahannya', () => {
  const schema = buildColumnSchema(['MINGGU','STANDARD PEMBELAJARAN','SP PSIKOMOTOR','SP KOGNITIF','SP AFEKTIF']);
  const record = normalizeTemplateRecord({week:1,sp:'SP utama',extraFields:{extra_sp_psikomotor:'Lakuan motor',extra_sp_kognitif:'Pengetahuan',extra_sp_afektif:'Nilai murni'}},'PJPK',schema);
  assert.equal(record.extraFields.extra_sp_psikomotor,'Lakuan motor');
  assert.equal(record.extraFields.extra_sp_kognitif,'Pengetahuan');
  assert.equal(record.extraFields.extra_sp_afektif,'Nilai murni');
  const outputSchema = buildRPTOutputSchema(schema,[record],'PJPK');
  assert.deepEqual(keys(outputSchema).filter(key=>key.startsWith('extra_sp_')),['extra_sp_psikomotor','extra_sp_kognitif','extra_sp_afektif']);
});

test('CSV ePBD menggunakan enam medan dan tidak mengeksport TP/Tafsiran', () => {
  const csv = recordsToEpbdCsv([{title:'Skala',sk:'1.1 Skala',sp:'Murid mengenal skala',objective:'Mengenal pasti jenis skala',standardPerformanceLevel:'1',performanceInterpretation:'Menamakan jenis skala'}],{level:2,subject:'Geografi'});
  const lines = csv.split('\r\n');
  assert.equal(lines[0],'"TINGKATAN","SUBJEK","TAJUK","STANDARD KANDUNGAN","STANDARD PEMBELAJARAN","OBJEKTIF"');
  assert.match(lines[1],/"2","Geografi","Skala","1\.1 Skala","Murid mengenal skala","Mengenal pasti jenis skala"/);
  assert.doesNotMatch(csv,/TAHAP PENGUASAAN|TAFSIRAN|Menamakan jenis skala/);
});

test('CSV ePBD tidak mereka objektif yang tiada dalam sumber', () => {
  const csv = recordsToEpbdCsv([{title:'Topik tanpa objektif',sk:'SK 1',sp:'SP 1'}],{level:1,subject:'Sejarah'});
  assert.match(csv,/"1","Sejarah","Topik tanpa objektif","SK 1","SP 1",""/);
});

test('CSV ePBD mengekalkan SP tambahan PJPK Psikomotor/Kognitif/Afektif', () => {
  const csv = recordsToEpbdCsv([{title:'Pergerakan',sp:'SP utama',extraFields:{extra_sp_psikomotor:'Melakukan pergerakan',extra_sp_kognitif:'Menerangkan konsep',extra_sp_afektif:'Mengamalkan nilai'}}],{level:1,subject:'PJPK'});
  assert.match(csv,/SP PSIKOMOTOR: Melakukan pergerakan/);
  assert.match(csv,/SP KOGNITIF: Menerangkan konsep/);
  assert.match(csv,/SP AFEKTIF: Mengamalkan nilai/);
});

for (const subject of ['Pendidikan Moral','Sains','Pendidikan Seni Visual']) {
  test(`struktur KP2027 ${subject} mengekalkan Bidang/Subbidang tanpa SK/Tajuk kosong`, () => {
    const source = buildColumnSchema(['MINGGU','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','TAHAP PENGUASAAN','TAFSIRAN']);
    const schema = buildRPTOutputSchema(source,[{week:1,field:'Bidang 1',subField:'Subbidang 1',sp:'SP 1'}],subject);
    assert.equal(keys(schema).includes('field'),true);
    assert.equal(keys(schema).includes('subField'),true);
    assert.equal(keys(schema).includes('sk'),false);
    assert.equal(keys(schema).includes('title'),false);
    assert.equal(keys(schema).includes('standardPerformanceLevel'),false);
  });
}

test('CSV RPT includes target-calendar holiday rows while CSV ePBD excludes calendar-only rows', () => {
  const records = [
    { week:1, targetDates:'04.01.2027 – 08.01.2027', title:'Tajuk pembelajaran', sk:'SK 1', sp:'SP 1' },
    { week:null, dates:'06.03.2027 – 14.03.2027', targetDates:'06.03.2027 – 14.03.2027', event:'CUTI PENGGAL I TAHUN 2027', targetCalendarEvent:true }
  ];
  const rptCsv = recordsToCsv(records, [], 'Geografi');
  const epbdCsv = recordsToEpbdCsv(records, { level:2, subject:'Geografi' });
  assert.match(rptCsv, /CUTI PENGGAL I TAHUN 2027/);
  assert.doesNotMatch(epbdCsv, /CUTI PENGGAL I TAHUN 2027/);
  assert.match(epbdCsv, /Tajuk pembelajaran/);
});


test('CSV RPT lama diperkaya semula dengan cuti minggu penuh daripada takwim sasaran', async () => {
  const fs = await import('node:fs');
  const calendar = JSON.parse(fs.readFileSync(new URL('../server/data/takwim-johor-2027.json', import.meta.url), 'utf8'));
  const oldPlan = [
    { week:5, targetDates:'01.02.2027 – 05.02.2027', title:'Tajuk minggu 5', sp:'SP minggu 5' },
    { week:7, targetDates:'15.02.2027 – 19.02.2027', title:'Tajuk minggu 7', sp:'SP minggu 7' }
  ];
  const exportRecords = ensureTargetCalendarEventRecords(oldPlan, calendar);
  const rptCsv = recordsToCsv(exportRecords, [], 'Geografi');
  const epbdCsv = recordsToEpbdCsv(exportRecords, { level:2, subject:'Geografi' });
  assert.match(rptCsv, /CUTI TBC \/ AWAL RAMADHAN/i);
  assert.match(rptCsv, /TAHUN BARU CINA/i);
  assert.doesNotMatch(epbdCsv, /CUTI TBC|TAHUN BARU CINA/i);
});


test('KP2027 Tingkatan 1 keeps subject-specific fields and maps source headers to school labels', () => {
  // Use the exact keys returned by the dedicated KP2027 English profile
  // parser. Generic header detection is intentionally not the profile router.
  const source = [
    { key:'week', label:'WEEK / DATES', layoutProfile:'kp2027-english-v5' },
    { key:'skill', label:'SKILL', layoutProfile:'kp2027-english-v5' },
    { key:'sk', label:'CONTENT STANDARD', layoutProfile:'kp2027-english-v5' },
    { key:'sp', label:'LEARNING STANDARD', layoutProfile:'kp2027-english-v5' },
    { key:'activity', label:'SUGGESTED ACTIVITIES', layoutProfile:'kp2027-english-v5' },
    { key:'emkBbm', label:'EMK & BBM', layoutProfile:'kp2027-english-v5' },
    { key:'notes', label:'NOTES', layoutProfile:'kp2027-english-v5' }
  ];
  const record = normalizeTemplateRecord({
    week:2,dates:'11.01.2027 – 15.01.2027',sourceFramework:'KP2027',kp2027Profile:'kp2027-english-v5',
    skill:'1.0 Listening',sk:'1.1 Understand meaning',sp:'1.1.2 Understand announcements',
    activity:'Q&A Listening',emkBbm:'EMK: Bahasa; BBM: Audio'
  },'Bahasa Inggeris',source);
  const schema = buildRPTOutputSchema(source,[record],'Bahasa Inggeris');
  assert.deepEqual(labels(schema),['WEEK','DATES','SKILL','CONTENT STANDARD','LEARNING STANDARD','SUGGESTED ACTIVITIES','EMK & BBM','NOTES']);
  assert.equal(outputColumnValue(record,schema.find(column=>column.key==='skill')),'1.0 Listening');
  assert.equal(outputColumnValue(record,schema.find(column=>column.key==='emkBbm')),'EMK: Bahasa; BBM: Audio');
});


test('generic combined WEEK/DATES or MINGGU/TARIKH headers are split without changing the legacy column sequence', () => {
  const englishSource=buildColumnSchema(['WEEK / DATES','THEME / TOPIC','CONTENT STANDARD','LEARNING STANDARD']);
  const englishSchema=buildRPTOutputSchema(englishSource,[{week:1,title:'Unit 1',sk:'1.1',sp:'1.1.1'}],'Geografi');
  assert.deepEqual(labels(englishSchema),['WEEK','DATES','PERKARA','THEME / TOPIC','CONTENT STANDARD','LEARNING STANDARD','AKTIVITI','EMK','CATATAN']);
  const malaySource=buildColumnSchema(['MINGGU / TARIKH','TAJUK','STANDARD PEMBELAJARAN']);
  const malaySchema=buildRPTOutputSchema(malaySource,[{week:1,title:'Topik',sp:'SP'}],'Geografi');
  assert.deepEqual(labels(malaySchema),['MINGGU','TARIKH','PERKARA','TAJUK','STANDARD PEMBELAJARAN','AKTIVITI','EMK','CATATAN']);
});

test('KP2027 Arabic and Jawi subjects keep their source labels while date remains a separate Malay header', () => {
  const arabic = buildColumnSchema(['الأسبوع','المهارة','معيار المحتوى','معيار التعلّم','الملاحظات']);
  const arabicOutput = buildRPTOutputSchema(arabic,[{level:1,sourceFramework:'KP2027'}],'Bahasa Arab');
  assert.deepEqual(labels(arabicOutput),['الأسبوع','TARIKH','المهارة','معيار المحتوى','معيار التعلّم','الملاحظات']);
  const jawi = buildColumnSchema(['ميڠݢو','بيدڠ','سوببيدڠ','ستندرد ڤمبلاجرن','چاتتن']);
  const jawiOutput = buildRPTOutputSchema(jawi,[{level:1,sourceFramework:'KP2027'}],'Pendidikan Islam');
  assert.deepEqual(labels(jawiOutput),['ميڠݢو','TARIKH','بيدڠ','سوببيدڠ','ستندرد ڤمبلاجرن','چاتتن']);
});

test('KP2027 subject structure is retained; DSKP keeps its own source schema', () => {
  const source = buildColumnSchema(['MINGGU','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','AKTIVITI','BBM','EMK','CATATAN']);
  const kpRecord = normalizeTemplateRecord({
    week:3,sourceFramework:'KP2027',field:'1.0 SEJARAH DAN KITA',subField:'1.1 Pengertian Sejarah',
    sp:'1.1.1 Menyatakan maksud sejarah',activity:'Perbincangan',bbm:'Buku teks',emk:'Nilai murni',notes:'Catatan'
  },'Sejarah',source);
  const kpSchema = buildRPTOutputSchema(source,[kpRecord],'Sejarah');
  assert.deepEqual(labels(kpSchema),['MINGGU','TARIKH','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','AKTIVITI','BBM','EMK','CATATAN']);
  assert.equal(kpRecord.field,'1.0 SEJARAH DAN KITA');
  assert.equal(kpRecord.subField,'1.1 Pengertian Sejarah');
  assert.equal(Object.hasOwn(kpRecord,'title'),false);
  assert.match(kpRecord.bbmEmkKbat,/BBM: Buku teks/);
  assert.match(kpRecord.bbmEmkKbat,/EMK: Nilai murni/);
  const dskpSchema = buildRPTOutputSchema(source,[{week:3,sourceFramework:'DSKP',field:'Bidang',sp:'SP'}],'Sejarah');
  assert.ok(keys(dskpSchema).includes('field'));
});


test('Bahasa Inggeris DSKP Tingkatan 2–5 mengekalkan header khusus sumber', () => {
  const source = buildColumnSchema(['WEEK','THEME / TOPIC','CONTENT STANDARD','LEARNING STANDARD','OBJECTIVES','SUGGESTED ACTIVITIES','NOTES']);
  const schema = buildRPTOutputSchema(source,[{level:2,week:3,title:'1.0 Listening Skills',sk:'1.1 Understand meaning',sp:'1.1.1 Understand main ideas'}],'Bahasa Inggeris');
  assert.deepEqual(labels(schema),['WEEK','DATES','THEME / TOPIC','CONTENT STANDARD','LEARNING STANDARD','OBJECTIVES','SUGGESTED ACTIVITIES','NOTES']);
});
