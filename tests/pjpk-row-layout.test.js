import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyPJPKRecord, splitPJPKRecordsByLesson, buildPJPKLessonRows, buildPJPKPreviewContinuationMetadata, hasPJPKSecondLessonSlot, usesPJPKLessonRows } from '../server/services/pjpk-row-layout.js';
import { shouldOmitRPTContinuationCell } from '../client/src/rpt-print-layout.js';

test('PJPK domain labels recognize PJ and PK', () => {
  assert.equal(classifyPJPKRecord({domain:'PJ'}),'pj');
  assert.equal(classifyPJPKRecord({domain:'PK'}),'pk');
  assert.equal(classifyPJPKRecord({domain:'Pendidikan Jasmani'}),'pj');
  assert.equal(classifyPJPKRecord({domain:'Pendidikan Kesihatan'}),'pk');
});

test('PJPK preview continuation omits only the two already-merged MINGGU and TARIKH cells', () => {
  const metadata = buildPJPKPreviewContinuationMetadata(true);
  assert.deepEqual(metadata, { continuation:true, continuationColumns:[0,1] });
  const row = { cells:['','','','PJ','1.1 Pergerakan Berirama','1.0 Asas Pergerakan'], ...metadata };
  assert.equal(shouldOmitRPTContinuationCell(row,0), true);
  assert.equal(shouldOmitRPTContinuationCell(row,1), true);
  assert.equal(shouldOmitRPTContinuationCell(row,2), false);
  assert.equal(shouldOmitRPTContinuationCell(row,3), false);
  assert.equal(shouldOmitRPTContinuationCell(row,4), false);
  assert.deepEqual(buildPJPKPreviewContinuationMetadata(false), { continuation:false, continuationColumns:[] });
});

test('PJ and PK records are separated into two template content rows', () => {
  const records = [
    {id:'1',domain:'PJ',title:'Permainan Bola Jaring'},
    {id:'2',domain:'PK',title:'Kesihatan Diri'},
    {id:'3',domain:'PJ',title:'Kemahiran Asas'}
  ];
  const [pj,pk] = splitPJPKRecordsByLesson(records);
  assert.deepEqual(pj.map(item=>item.id), ['1','3']);
  assert.deepEqual(pk.map(item=>item.id), ['2']);
});

test('unlabelled records are retained and assigned to the less populated PJ/PK row', () => {
  const records = [
    {id:'1',domain:'PJ'},
    {id:'2',domain:'PK'},
    {id:'3',title:'Catatan minggu'}
  ];
  const [pj,pk] = splitPJPKRecordsByLesson(records);
  assert.equal(pj.length + pk.length, 3);
  assert.ok(pj.some(item=>item.id==='3') || pk.some(item=>item.id==='3'));
});

test('when domain markers are absent, records are preserved in the first content row', () => {
  const records = [{id:'1',title:'Aktiviti 1'},{id:'2',title:'Aktiviti 2'}];
  const [pj,pk] = splitPJPKRecordsByLesson(records);
  assert.deepEqual(pj, records);
  assert.deepEqual(pk, []);
});


test('PJPK dua rekod PJ dalam minggu yang sama dipaparkan pada dua baris berasingan mengikut turutan sumber', () => {
  const records = [
    {id:'lesson-1',domain:'PJ',title:'KECERGASAN - Kelenturan (2)'},
    {id:'lesson-2',domain:'PJ',title:'KECERGASAN - Komposisi Badan (1)'}
  ];
  const rows = buildPJPKLessonRows(records,2);
  assert.deepEqual(rows.map(row=>row.map(item=>item.id)), [['lesson-1'],['lesson-2']]);
});

test('PJPK pasangan PJ + PK kekal satu pelajaran pada satu baris mengikut turutan sumber', () => {
  const records = [
    {id:'pj',domain:'PJ',title:'Sepak Takraw'},
    {id:'pk',domain:'PK',title:'Pemakanan'}
  ];
  const rows = buildPJPKLessonRows(records,2);
  assert.deepEqual(rows.map(row=>row.map(item=>item.id)), [['pj'],['pk']]);
});

test('PJPK pasangan PK + PJ tidak disusun semula mengikut domain', () => {
  const records = [
    {id:'pk',domain:'PK',title:'PEERS'},
    {id:'pj',domain:'PJ',title:'Lontar Peluru'}
  ];
  const rows = buildPJPKLessonRows(records,2);
  assert.deepEqual(rows.map(row=>row.map(item=>item.id)), [['pk'],['pj']]);
});

test('PJPK lebihan pelajaran melebihi kapasiti template tidak digugurkan', () => {
  const records = [1,2,3].map(id=>({id,domain:'PJ',title:`Pelajaran ${id}`}));
  const rows = buildPJPKLessonRows(records,2);
  assert.deepEqual(rows.map(row=>row.map(item=>item.id)), [[1],[2,3]]);
  assert.equal(rows.flat().length,3);
});


test('PJPK templateless merge fallback recognises a second lesson row before the next week anchor', () => {
  const weekRows = new Map([[1,6],[2,8],[3,10],[4,12],[5,14],[6,16]]);
  assert.equal(hasPJPKSecondLessonSlot(8,weekRows),true);
  assert.equal(hasPJPKSecondLessonSlot(10,weekRows),true);
  assert.equal(hasPJPKSecondLessonSlot(14,weekRows),true);
});

test('PJPK does not claim a second lesson row when the next week starts immediately', () => {
  const weekRows = new Map([[5,14],[6,16],[7,17],[8,19]]);
  assert.equal(hasPJPKSecondLessonSlot(16,weekRows),false);
  assert.equal(hasPJPKSecondLessonSlot(17,weekRows),true);
});

test('Label subjek PJPK yang berbeza tetap dikenal pasti sebagai PJPK', async () => {
  const { isPJPKSubjectName, isPJPKPlan, isPJPKSourceLayout } = await import('../server/services/pjpk-row-layout.js');
  assert.equal(isPJPKSubjectName('PJPK'), true);
  assert.equal(isPJPKSubjectName('Pendidikan Jasmani dan Pendidikan Kesihatan'), true);
  assert.equal(isPJPKSubjectName('Pendidikan Jasmani & Kesihatan'), true);
  assert.equal(isPJPKSubjectName('Pendidikan Jasmani dan Kesihatan'), true);
  assert.equal(isPJPKSubjectName('PJ / PK'), true);
  assert.equal(isPJPKSubjectName('Geografi'), false);
});

test('Exporter mengenal pasti PJPK melalui domain PJ/PK dan skema sumber walaupun nama subjek katalog tidak standard', async () => {
  const { isPJPKPlan, isPJPKSourceLayout } = await import('../server/services/pjpk-row-layout.js');
  assert.equal(isPJPKPlan({
    subject:'Pendidikan Jasmani',
    sourceSchema:[{key:'week'},{key:'domain'},{key:'title'}],
    records:[{domain:'PJ'},{domain:'PK'}]
  }), true);
  assert.equal(isPJPKPlan({
    subject:'Geografi',
    sourceSchema:[{key:'week'},{key:'title'}],
    records:[{title:'Bentuk Muka Bumi'}]
  }), false);
  assert.equal(isPJPKSourceLayout({
    subject:'Pendidikan Jasmani',
    sourceSchema:[{key:'week',sourceIndex:0},{key:'domain',sourceIndex:3}],
    rows:[['', '', '', 'PJ'], ['', '', '', 'PK']]
  }), true);
  assert.equal(isPJPKSourceLayout({
    subject:'Sejarah',
    sourceSchema:[{key:'week',sourceIndex:0},{key:'domain',sourceIndex:3}],
    rows:[['', '', '', 'SEJARAH']]
  }), false);
});


test('PJPK KP2027 dengan BIDANG/SUBBIDANG/SP tidak diubah menjadi layout PJ/PK DSKP lama', () => {
  const sourceSchema = [
    { key:'week', label:'MINGGU' },
    { key:'field', label:'BIDANG' },
    { key:'subField', label:'SUBBIDANG' },
    { key:'sp', label:'STANDARD PEMBELAJARAN' },
    { key:'notes', label:'CATATAN' }
  ];
  const records = [{ sourceFramework:'KP2027', field:'1.0 ASAS PERGERAKAN', sp:'P1.1.1 ...' }];
  assert.equal(usesPJPKLessonRows({ sourceSchema, records }), false);
  assert.equal(usesPJPKLessonRows({
    sourceSchema:[...sourceSchema,{ key:'domain', label:'PJ / PK' }],
    records:[{ domain:'PJ' }]
  }), true);
});

test('PJPK unnumbered term-break rows are treated as calendar events, not the next teaching week', async () => {
  const { isPJPKTermBreakSourceRow } = await import('../server/services/pjpk-row-layout.js');
  const base = {
    isPJPKSource:true,
    dates:'06.03.2027 – 14.03.2027',
    explicitWeeks:[]
  };
  assert.equal(isPJPKTermBreakSourceRow({ ...base, event:'CUTI PENGGAL I TAHUN 2027' }),true);
  assert.equal(isPJPKTermBreakSourceRow({ ...base, dates:'22.05.2027 – 06.06.2027', event:'CUTI PERTENGAHAN TAHUN 2027' }),true);
  assert.equal(isPJPKTermBreakSourceRow({ ...base, dates:'28.08.2027 – 05.09.2027', event:'CUTI PENGGAL II TAHUN 2027' }),true);
  assert.equal(isPJPKTermBreakSourceRow({ ...base, dates:'04.12.2027 – 31.12.2027', event:'CUTI AKHIR PERSEKOLAHAN 2027' }),true);
  assert.equal(isPJPKTermBreakSourceRow({ ...base, explicitWeeks:[6], event:'CUTI TBC / AWAL RAMADHAN' }),false);
  assert.equal(isPJPKTermBreakSourceRow({ ...base, isPJPKSource:false, event:'CUTI PENGGAL I TAHUN 2027' }),false);
  assert.equal(isPJPKTermBreakSourceRow({ ...base, dates:'06.03.2027', event:'CUTI PENGGAL I TAHUN 2027' }),false);
});
