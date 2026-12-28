import test from 'node:test';
import assert from 'node:assert/strict';
import { buildColumnSchema, selectRelevantSheets } from '../server/services/column-schema.js';
import { combineLegacyHeaderRows } from '../server/services/legacy-week.js';
import { buildRPTOutputSchema } from '../server/services/rpt-output-schema.js';

const keys = headers => buildColumnSchema(headers).map(column => column.key);

test('KP2027 Sejarah mengekalkan Bidang/Subbidang dan tidak memaksa kolum SK', () => {
  const schema = keys(['MINGGU','TARIKH','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','AKTIVITI','BBM','EMK / KBAT','CATATAN']);
  assert.deepEqual(schema, ['week','dates','field','subField','sp','activity','bbm','emkKbat','notes']);
  assert.equal(schema.includes('sk'), false);
});

test('KP2027 Geografi membezakan Bidang dan Tajuk', () => {
  const schema = keys(['MINGGU','TARIKH','BIDANG','TAJUK','STANDARD PEMBELAJARAN','AKTIVITI','BBM','EMK / KBAT','CATATAN']);
  assert.deepEqual(schema, ['week','dates','field','title','sp','activity','bbm','emkKbat','notes']);
});

test('KP2027 Bahasa Melayu mengekalkan Kemahiran, SK dan SP', () => {
  const schema = keys(['MINGGU','TARIKH','KEMAHIRAN','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI','BBM','EMK / KBAT','CATATAN']);
  assert.deepEqual(schema, ['week','dates','skill','sk','sp','activity','bbm','emkKbat','notes']);
});

test('Header dwibahasa Bahasa Arab Komunikasi masih dipadankan', () => {
  const schema = keys(['MINGGU','TARIKH','KEMAHIRAN\nالمهارات','STANDARD KANDUNGAN\nمعيار المحتوى','STANDARD PEMBELAJARAN\nمعيار التعلّم','AKTIVITI','BBM','EMK / KBAT','CATATAN\nالملاحظة']);
  assert.deepEqual(schema, ['week','dates','skill','sk','sp','activity','bbm','emkKbat','notes']);
});

test('KP2027 Matematik menggunakan Tajuk/Subtajuk tanpa SK', () => {
  const schema = keys(['MINGGU','TARIKH','TAJUK','SUBTAJUK','STANDARD PEMBELAJARAN','AKTIVITI','BBM','EMK / KBAT','CATATAN']);
  assert.deepEqual(schema, ['week','dates','title','subTitle','sp','activity','bbm','emkKbat','notes']);
  assert.equal(schema.includes('sk'), false);
});

test('PJPK kekalkan struktur PERKARA, PJ/PK, SK/SP dan BBM/EMK/KBAT', () => {
  const schema = keys(['MINGGU','TARIKH','PERKARA','PJ / PK','TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI','BBM / EMK / KBAT','CATATAN']);
  assert.deepEqual(schema, ['week','dates','event','domain','title','sk','sp','activity','bbmEmkKbat','notes']);
});

test('Import workbook berbilang tingkatan hanya memilih helaian tingkatan dipilih dan abaikan rujukan takwim', () => {
  const selected = selectRelevantSheets(['PERALIHAN','TINGKATAN 1','TINGKATAN 2','TINGKATAN 3','TINGKATAN 4','TINGKATAN 5','RUJUKAN TAKWIM'], 3);
  assert.deepEqual(selected, ['TINGKATAN 3']);
});

test('Sumber yang mempunyai SP menggunakan SP sebagai kandungan utama', async () => {
  const { resolvePrimaryContent } = await import('../server/services/column-schema.js');
  const result = resolvePrimaryContent({ title:'Bentuk Muka Bumi', sp:'Mengenal pasti bentuk muka bumi' }, [
    { key:'title', label:'TAJUK' }, { key:'sp', label:'STANDARD PEMBELAJARAN' }
  ]);
  assert.deepEqual(result, { value:'Mengenal pasti bentuk muka bumi', field:'sp', label:'STANDARD PEMBELAJARAN' });
});

test('Sumber tanpa SP menggunakan Tajuk dan Subtajuk sebagai kandungan utama tanpa mencipta SP', async () => {
  const { resolvePrimaryContent } = await import('../server/services/column-schema.js');
  const result = resolvePrimaryContent({ title:'Bentuk Muka Bumi', subTitle:'Jenis-jenis bentuk muka bumi', sp:'' }, [
    { key:'week', label:'MINGGU' }, { key:'title', label:'TAJUK' }, { key:'subTitle', label:'SUBTAJUK' }
  ]);
  assert.deepEqual(result, { value:'Bentuk Muka Bumi\nJenis-jenis bentuk muka bumi', field:'title', label:'TAJUK' });
});

test('Baris tanpa SP masih mempunyai kandungan sah apabila Tajuk wujud', async () => {
  const { resolvePrimaryContent } = await import('../server/services/column-schema.js');
  const result = resolvePrimaryContent({ title:'Nombor dan Operasi', sp:'' }, [{ key:'title', label:'TAJUK' }]);
  assert.equal(result.value, 'Nombor dan Operasi');
  assert.equal(result.field, 'title');
});

test('Baris tanpa SP dan tanpa Tajuk kekal kosong untuk semakan, bukan direka', async () => {
  const { resolvePrimaryContent } = await import('../server/services/column-schema.js');
  const result = resolvePrimaryContent({ title:'', sp:'' }, [{ key:'week', label:'MINGGU' }]);
  assert.equal(result.value, '');
  assert.equal(result.field, null);
});


test('Susunan kolum yang berlainan tidak mengubah pemetaan SP dan Tajuk', () => {
  const schema = buildColumnSchema(['STANDARD PEMBELAJARAN','MINGGU','CATATAN','TAJUK','TARIKH']);
  assert.deepEqual(schema.map(column => column.key), ['sp','week','notes','title','dates']);
  assert.equal(schema.find(column => column.key === 'sp').sourceIndex, 0);
  assert.equal(schema.find(column => column.key === 'title').sourceIndex, 3);
});


test('kolum Tahap Penguasaan, Tafsiran dan sumber yang tidak diperlukan diabaikan', () => {
  const schema = buildColumnSchema(['MINGGU','TAJUK','STANDARD PEMBELAJARAN','TAHAP PENGUASAAN','TAFSIRAN','STANDARD PRESTASI','STRATEGI PdP','KOLOM TAMBAHAN']);
  assert.deepEqual(schema.map(column=>column.key), ['week','title','sp']);
});

test('komponen SP PJPK yang dipecahkan dikekalkan untuk digabung ke kolum SP templat', () => {
  const schema = buildColumnSchema(['MINGGU','SP PSIKOMOTOR','SP KOGNITIF','SP AFEKTIF']);
  assert.deepEqual(schema.map(column=>column.key), ['week','extra_sp_psikomotor','extra_sp_kognitif','extra_sp_afektif']);
});

test('PDF RPT standard mengekalkan OBJEKTIF, KOMPETENSI dan CATATAN', () => {
  const schema = keys(['MINGGU','TARIKH','PERKARA','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN']);
  assert.deepEqual(schema,['week','dates','event','title','sk','sp','objective','activity','competency','notes']);
});


test('Header TEMA / TAJUK dipetakan sebagai kolum Tajuk', () => {
  const schema = buildColumnSchema(['MINGGU','TARIKH','PERKARA','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN']);
  assert.ok(schema.some(column => column.key === 'title' && column.label === 'TEMA / TAJUK'));
});


test('PJPK header dua baris PJ/PK mengekalkan susunan kolum template PJPK sahaja', () => {
  const combined = combineLegacyHeaderRows(
    ['MINGGU','TARIKH','PERKARA','PJ','TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI','BBM / EMK / KBAT','CATATAN','BULAN'],
    ['','','','PK','','','','','','','']
  );
  assert.equal(combined.consumedRows,2);
  assert.equal(combined.headers[3],'PJ / PK');
  const source = buildColumnSchema(combined.headers);
  const output = buildRPTOutputSchema(source,[
    {week:2,domain:'PJ',title:'Kelenturan (2)',sk:'SK PJ',sp:'SP PJ',activity:'Aktiviti PJ',bbmEmkKbat:'BBB PJ'},
    {week:2,domain:'PJ',title:'Komposisi Badan (1)',sk:'SK PJ 2',sp:'SP PJ 2',activity:'Aktiviti PJ 2',bbmEmkKbat:'BBB PJ 2'}
  ],'PJPK');
  assert.deepEqual(output.map(column=>column.key),[
    'week','dates','event','domain','title','sk','sp','activity','bbmEmkKbat','notes'
  ]);
});
