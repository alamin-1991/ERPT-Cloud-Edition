import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBatchPlanDrafts } from '../server/services/batch-generation.js';

const mockBuild = ({ level, subject, directRecords, calendar }) => ({
  records:directRecords.map(record => ({ ...record, targetLevel:level, targetSubject:subject, calendarYear:calendar.year })),
  warnings:[]
});
const passthroughSchema = schema => schema;
const outputSchema = (_schema, records) => [{ key:'week', label:'MINGGU', count:records.length }];

test('batch generation builds several subjects and levels against their own source and target calendar', () => {
  const sources = [
    { id:'s1', fileName:'Geografi.xlsx', level:2, subject:'Geografi', sourceYear:2026, targetYear:2027, sourceSchema:[] },
    { id:'s2', fileName:'PJPK.xlsx', level:4, subject:'PJPK', sourceYear:2027, targetYear:2027, sourceSchema:[] },
    { id:'s3', fileName:'Sejarah.pdf', level:1, subject:'Sejarah', sourceYear:2027, targetYear:2027, sourceSchema:[] }
  ];
  const drafts = buildBatchPlanDrafts({
    sources,
    recordsBySource:new Map([['s1',[{ id:'r1', week:1 }]],['s2',[{ id:'r2', week:2 }]],['s3',[{ id:'r3', week:3 }]]]),
    calendarsByYear:new Map([[2027,{ year:2027 }]]),
    buildGeneratedRecords:mockBuild,
    filterTemplateSourceSchema:passthroughSchema,
    buildRPTOutputSchema:outputSchema,
    createId:(()=>{let i=0;return()=>`p${++i}`;})(),
    now:()=> '2026-12-13T00:00:00.000Z'
  });
  assert.equal(drafts.length,3);
  assert.deepEqual(drafts.map(item=>`${item.subject}:T${item.level}`),['Geografi:T2','PJPK:T4','Sejarah:T1']);
  assert.ok(drafts.every(item=>item.records[0].calendarYear===2027));
});

test('batch generation rejects the entire batch before saving when a target calendar is missing', () => {
  assert.throws(() => buildBatchPlanDrafts({
    sources:[{ id:'s1', fileName:'RPT.xlsx', level:2, subject:'Geografi', sourceYear:2026, targetYear:2028 }],
    recordsBySource:new Map([['s1',[{ id:'r1' }]]]),
    calendarsByYear:new Map([[2027,{ year:2027 }]]),
    buildGeneratedRecords:mockBuild,
    filterTemplateSourceSchema:passthroughSchema,
    buildRPTOutputSchema:outputSchema
  }), /Takwim tahun 2028 belum dimuat naik/);
});

test('batch generation updates the existing plan id for an already generated source', () => {
  const drafts = buildBatchPlanDrafts({
    sources:[{ id:'s1', fileName:'RPT.xlsx', level:2, subject:'Geografi', sourceYear:2026, targetYear:2027 }],
    recordsBySource:new Map([['s1',[{ id:'r1' }]]]),
    calendarsByYear:new Map([[2027,{ year:2027 }]]),
    existingPlans:[{ id:'existing-plan', sourceId:'s1', status:'APPROVED', createdAt:'2026-01-01' }],
    buildGeneratedRecords:mockBuild,
    filterTemplateSourceSchema:passthroughSchema,
    buildRPTOutputSchema:outputSchema,
    createId:()=> 'must-not-be-used',
    now:()=> '2026-12-13T00:00:00.000Z'
  });
  assert.equal(drafts[0].id,'existing-plan');
  assert.equal(drafts[0].status,'APPROVED');
  assert.equal(drafts[0].createdAt,'2026-01-01');
});
