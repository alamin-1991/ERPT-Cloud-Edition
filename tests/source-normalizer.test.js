import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSourceMeta, normalizeImportedRecords } from '../server/services/source-normalizer.js';

test('source normalizer removes only the obsolete v1.2.0 missing-SK warning', () => {
  const normalized = normalizeSourceMeta({
    warnings:[
      'RPT_Geografi.xlsx: sumber ini tidak mempunyai kolum SK. Sistem mengekalkan struktur asal dan tidak mencipta SK.',
      'PDF imbasan tidak mempunyai lapisan teks.'
    ],
    sheetSummaries:[{sheetName:'TINGKATAN 1',warnings:['sumber ini tidak mempunyai kolum SK.']}]
  });
  assert.deepEqual(normalized.warnings, ['PDF imbasan tidak mempunyai lapisan teks.']);
  assert.deepEqual(normalized.sheetSummaries[0].warnings, []);
});

test('old records imported without SP now use Tajuk as primary content', () => {
  const records = normalizeImportedRecords([{
    id:'old-1', title:'Nombor dan Operasi', sp:'', reviewStatus:'NEEDS_REVIEW',
    reviewNotes:['Standard Pembelajaran belum dikenal pasti. Semak dokumen asal.']
  }], [{key:'title',label:'TAJUK'}]);
  assert.equal(records[0].primaryContent, 'Nombor dan Operasi');
  assert.equal(records[0].primaryContentField, 'title');
  assert.equal(records[0].reviewStatus, 'READY_TO_REVIEW');
  assert.deepEqual(records[0].reviewNotes, []);
});

test('old records keep real review issues such as an unidentified week', () => {
  const records = normalizeImportedRecords([{
    id:'old-2', title:'Nombor dan Operasi', sp:'', reviewStatus:'NEEDS_REVIEW',
    reviewNotes:['Standard Pembelajaran belum dikenal pasti. Semak dokumen asal.','Minggu tidak dikenal pasti. Tetapkan minggu secara manual.']
  }], [{key:'title',label:'TAJUK'}]);
  assert.equal(records[0].reviewStatus, 'NEEDS_REVIEW');
  assert.deepEqual(records[0].reviewNotes, ['Minggu tidak dikenal pasti. Tetapkan minggu secara manual.']);
});


test('KP2027 metadata-only schema uses source headers and splits week/date before records load', () => {
  const normalized = normalizeSourceMeta({
    sourceFramework:'KP2027',
    subject:'Sejarah',
    sourceSchema:[
      {key:'week',label:'MINGGU',kind:'number'},
      {key:'field',label:'BIDANG',kind:'textarea'},
      {key:'subField',label:'SUBBIDANG',kind:'textarea'},
      {key:'sp',label:'STANDARD PEMBELAJARAN',kind:'textarea'},
      {key:'notes',label:'CATATAN',kind:'textarea'}
    ]
  });
  assert.deepEqual(normalized.columnSchema.map(column=>column.label),[
    'MINGGU','TARIKH','BIDANG','SUBBIDANG','STANDARD PEMBELAJARAN','CATATAN'
  ]);
});
