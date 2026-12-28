import test from 'node:test';
import assert from 'node:assert/strict';
import { inferMergedWeekSequences, distributeMergedWeekStandards, removeLegacyHolidayRecords, splitStandardLearningItems } from '../server/services/week-distributor.js';

test('SP bernombor dipecahkan secara berurutan dan seimbang untuk minggu bergabung',()=>{
  const original='1.1.1 SP pertama\n1.1.2 SP kedua\n1.1.3 SP ketiga\n1.1.4 SP keempat\n1.1.5 SP kelima';
  const output=distributeMergedWeekStandards([
    {week:2,sp:original,sourceWeekSequenceIndex:1,sourceWeekSequenceCount:2},
    {week:3,sp:original,sourceWeekSequenceIndex:2,sourceWeekSequenceCount:2}
  ]);
  assert.match(output[0].sp,/1\.1\.1/);
  assert.match(output[0].sp,/1\.1\.3/);
  assert.doesNotMatch(output[0].sp,/1\.1\.4/);
  assert.match(output[1].sp,/1\.1\.4/);
  assert.match(output[1].sp,/1\.1\.5/);
  assert.equal(output[0].weekDistribution.method,'SEQUENTIAL_BALANCED');
  assert.equal(output[0].weekDistributionStatus,'DISTRIBUTED');
});

test('SP tanpa nombor menggunakan sempadan perenggan mengikut urutan',()=>{
  const original='Murid boleh:\nMenerangkan perkara pertama.\nMenghuraikan perkara kedua.\nMembincangkan perkara ketiga.';
  const {prefix,items}=splitStandardLearningItems(original);
  assert.equal(prefix,'Murid boleh:');
  assert.equal(items.length,3);
  const output=distributeMergedWeekStandards([
    {week:4,sp:original,sourceWeekSequenceIndex:1,sourceWeekSequenceCount:2},
    {week:5,sp:original,sourceWeekSequenceIndex:2,sourceWeekSequenceCount:2}
  ]);
  assert.match(output[0].sp,/Murid boleh:/);
  assert.match(output[0].sp,/perkara pertama/);
  assert.doesNotMatch(output[0].sp,/perkara ketiga/);
  assert.match(output[1].sp,/perkara ketiga/);
});

test('SP yang tidak mencukupi tidak direka dan ditandakan untuk semakan',()=>{
  const output=distributeMergedWeekStandards([
    {week:2,sp:'1.1.1 Satu SP sahaja',sourceWeekSequenceIndex:1,sourceWeekSequenceCount:2},
    {week:3,sp:'1.1.1 Satu SP sahaja',sourceWeekSequenceIndex:2,sourceWeekSequenceCount:2}
  ]);
  assert.equal(output[0].sp,'1.1.1 Satu SP sahaja');
  assert.equal(output[1].sp,'');
  assert.equal(output[0].weekDistributionStatus,'NEEDS_REVIEW');
  assert.equal(output[1].weekDistributionStatus,'NEEDS_REVIEW');
});

test('cuti sumber lama dibuang tetapi program, ujian dan kandungan pembelajaran dikekalkan',()=>{
  const result=removeLegacyHolidayRecords([
    {id:'holiday',week:6,event:'CUTI PENGGAL 1 – 2026'},
    {id:'program',week:1,event:'PROGRAM PEMBUKAAN SESI AKADEMIK'},
    {id:'sambutan',week:3,event:'PROGRAM SAMBUTAN HARI RAYA 20.03.2026'},
    {id:'lesson',week:2,title:'Tajuk',sp:'1.1.1 SP',activity:'Aktiviti (Catatan: Cuti Tambahan KPM 2026)'}
  ]);
  assert.deepEqual(result.removed.map(record=>record.id),['holiday']);
  assert.equal(result.kept.length,3);
  assert.ok(result.kept.some(record=>record.id==='sambutan'));
  assert.equal(result.kept.find(record=>record.id==='lesson').activity,'Aktiviti');
});

test('semua lajur SP subjek tambahan seperti PJPK diagihkan secara berasingan',()=>{
  const schema=[
    {key:'sp',label:'STANDARD PEMBELAJARAN PJ',extra:false},
    {key:'extra_12',label:'STANDARD PEMBELAJARAN PK',extra:true}
  ];
  const originalPJ='1.1.1 PJ pertama\n1.1.2 PJ kedua';
  const originalPK='2.1.1 PK pertama\n2.1.2 PK kedua';
  const output=distributeMergedWeekStandards([
    {week:2,sp:originalPJ,extraFields:{extra_12:originalPK},sourceWeekSequenceIndex:1,sourceWeekSequenceCount:2},
    {week:3,sp:originalPJ,extraFields:{extra_12:originalPK},sourceWeekSequenceIndex:2,sourceWeekSequenceCount:2}
  ],schema);
  assert.match(output[0].sp,/PJ pertama/);
  assert.doesNotMatch(output[0].sp,/PJ kedua/);
  assert.match(output[1].sp,/PJ kedua/);
  assert.match(output[0].extraFields.extra_12,/PK pertama/);
  assert.doesNotMatch(output[0].extraFields.extra_12,/PK kedua/);
  assert.match(output[1].extraFields.extra_12,/PK kedua/);
});

test('metadata minggu bergabung versi v1.2.7 dipulihkan daripada merged-cell dan row index',()=>{
  const oldRecords=[
    {id:'old-2',sourceId:'src-old',sourceFormat:'DOCX_WORD_TABLE',rowIndex:22,originalWeek:2,week:2,sp:'1.1.1 SP pertama\n1.1.2 SP kedua',sourceMergedFields:['sp']},
    {id:'old-3',sourceId:'src-old',sourceFormat:'DOCX_WORD_TABLE',rowIndex:22,originalWeek:3,week:3,sp:'1.1.1 SP pertama\n1.1.2 SP kedua',sourceMergedFields:['sp']}
  ];
  const inferred=inferMergedWeekSequences(oldRecords);
  assert.equal(inferred[0].sourceWeekSequenceCount,2);
  assert.equal(inferred[1].sourceWeekSequenceIndex,2);
  const output=distributeMergedWeekStandards(inferred);
  assert.match(output[0].sp,/SP pertama/);
  assert.doesNotMatch(output[0].sp,/SP kedua/);
  assert.match(output[1].sp,/SP kedua/);
});
