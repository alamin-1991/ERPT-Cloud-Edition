import test from 'node:test';
import assert from 'node:assert/strict';
import { selectRelevantSheets, buildColumnSchema } from '../server/services/column-schema.js';
import { isPJPKSourceLayout, usesPJPKLessonRows, buildPJPKLessonRows } from '../server/services/pjpk-row-layout.js';

const sourceSheets = [
  'PERALIHAN',
  'TINGKATAN 1',
  'TINGKATAN 2',
  'TINGKATAN 3',
  'TINGKATAN 4',
  'TINGKATAN 5',
  'RUJUKAN TAKWIM'
];
const headers = [
  'MINGGU','TARIKH','PERKARA','PJ / PK','TAJUK',
  'STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI',
  'BBM / EMK / KBAT','CATATAN'
];

 test('PJPK workbook T1–T5 dipisahkan mengikut helaian dan bukan dicampur', () => {
  for (let level = 1; level <= 5; level += 1) {
    assert.deepEqual(selectRelevantSheets(sourceSheets,level),[`TINGKATAN ${level}`]);
  }
});

test('Import semua tingkatan PJPK memilih lima helaian T1–T5 dan mengecualikan Peralihan serta rujukan takwim', () => {
  const candidates = sourceSheets.filter(name => !/RUJUKAN TAKWIM|CUTI UMUM/i.test(name));
  const levelSheets = candidates.filter(name => /(?:TINGKATAN|FORM|LEVEL)\s*([1-5])/i.test(name));
  const selected = levelSheets.length ? levelSheets : candidates.filter(name => !/PERALIHAN/i.test(name));
  assert.deepEqual(selected,['TINGKATAN 1','TINGKATAN 2','TINGKATAN 3','TINGKATAN 4','TINGKATAN 5']);
});

test('Header sumber PJPK T1–T5 dipetakan kepada sepuluh medan khusus PJPK', () => {
  const schema = buildColumnSchema(headers);
  assert.deepEqual(schema.map(column=>column.key),[
    'week','dates','event','domain','title','sk','sp','activity','bbmEmkKbat','notes'
  ]);
  assert.equal(isPJPKSourceLayout({
    subject:'PJPK',
    sourceSchema:schema,
    rows:[['2','11.01.2027 – 15.01.2027','','PJ','Kelenturan']]
  }),true);
  assert.equal(usesPJPKLessonRows({sourceSchema:schema,records:[{domain:'PJ'}]}),true);
});

test('Baris pelajaran fizikal PJ/PK mengekalkan susunan sumber termasuk PJ+PJ dan PK+PJ', () => {
  const sourceOrder = [
    {id:'PJ-1',domain:'PJ',title:'Kelenturan'},
    {id:'PJ-2',domain:'PJ',title:'Komposisi Badan'}
  ];
  assert.deepEqual(buildPJPKLessonRows(sourceOrder,2).flat().map(row=>row.id),['PJ-1','PJ-2']);
  const mixedOrder = [
    {id:'PK-1',domain:'PK',title:'PEERS'},
    {id:'PJ-1',domain:'PJ',title:'Olahraga'}
  ];
  assert.deepEqual(buildPJPKLessonRows(mixedOrder,2).flat().map(row=>row.id),['PK-1','PJ-1']);
});
