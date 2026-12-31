import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Worker as NodeWorker } from 'node:worker_threads';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import calendar from '../server/data/takwim-johor-2027.json' with { type:'json' };
import { DEFAULT_SUBJECTS } from '../server/services/subject-catalog.js';
import { parseWordDocumentXml, parseKP2027ProfileDocumentXml } from '../server/services/word-xml-parser.js';
import { buildStandardPdfSourceProfile } from '../server/services/standard-pdf-template-profile.js';
import { normalizeExcelJSWorkbookBuffer } from '../server/services/ooxml-workbook.js';
import { previewRPTTemplate } from '../server/services/template-exporter.js';
import { processPreviewJob } from '../client/src/workers/rpt-preview.worker.js';
import {
  contentHash,
  getCachedPreview,
  runSerializedPreview,
  setCachedPreview
} from '../server/services/rpt-preview-cache.js';

const templateFile = path.resolve('templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx');
const settings = { schoolName:'Sekolah Fixture Integrasi ExcelJS', targetYear:2027 };
let integrationExportDir = '';

function datesForWeek(week) {
  const entry = calendar.weeks.find(item => Number(item.week) === Number(week));
  return entry ? `${entry.start} – ${entry.end}` : `04.01.2027 – 08.01.2027`;
}

function languagePlan({ id, subject, count, language }) {
  const profile = buildStandardPdfSourceProfile({ subject, language, columnCount:7 });
  const records = Array.from({ length:count }, (_,index) => {
    const week = Math.floor(index / 5) + 1;
    const row = {
      id:`${id}-row-${index+1}`,
      sourceId:`${id}-source`,
      sourceFormat:'PDF_STANDARD_RPT',
      sourcePdfLanguage:language,
      sourcePdfTemplateProfile:profile.templateProfile,
      sourceYear:2027,
      targetYear:2027,
      level:1,
      week,
      originalWeek:week,
      dates:datesForWeek(week),
      targetDates:datesForWeek(week),
      rowIndex:index+1,
      title:`${id}-TOPIK-${index+1}`,
      sk:`${id}-SK-${index+1}`,
      sp:`${id}-SP-${index+1}`,
      objective:`${id}-OBJEKTIF-${index+1}`,
      activity:`${id}-AKTIVITI-${index+1}`,
      notes:`${id}-CATATAN-${index+1}`
    };
    return row;
  });
  return {
    id,
    title:`Fixture ${subject}`,
    subject,
    level:1,
    targetYear:2027,
    sourceYear:2027,
    sourceId:`${id}-source`,
    records,
    sourceSchema:profile.columnSchema,
    columnSchema:profile.columnSchema
  };
}

function pjpkPlan(count = 88, id = 'PJPK-FIXTURE') {
  const sourceSchema = [
    { key:'week', label:'MINGGU', kind:'number' },
    { key:'dates', label:'TARIKH', kind:'text' },
    { key:'domain', label:'PJ / PK', kind:'text' },
    { key:'field', label:'BIDANG', kind:'text' },
    { key:'subField', label:'SUBBIDANG', kind:'text' },
    { key:'title', label:'PERKARA', kind:'textarea' },
    { key:'sk', label:'STANDARD KANDUNGAN', kind:'textarea' },
    { key:'sp', label:'STANDARD PEMBELAJARAN', kind:'textarea' },
    { key:'bbmEmkKbat', label:'BBM / EMK / KBAT', kind:'textarea' }
  ];
  const records = Array.from({ length:count }, (_,index) => {
    const week = Math.floor(index / 2) + 1;
    return {
      id:`${id}-row-${index+1}`,
      sourceId:`${id}-source`,
      sourceYear:2027,
      targetYear:2027,
      level:1,
      week,
      originalWeek:week,
      dates:datesForWeek(week),
      targetDates:datesForWeek(week),
      domain:index % 2 ? 'PK' : 'PJ',
      field:index % 2 ? 'KESIHATAN' : 'KECERGASAN',
      subField:`${id}-SUBBIDANG-${index+1}`,
      title:`${id}-PELAJARAN-${index+1}`,
      sk:`${id}-SK-${index+1}`,
      sp:`${id}-SP-${index+1}`,
      bbmEmkKbat:`${id}-BBM-${index+1}`,
      rowIndex:index+1
    };
  });
  return {
    id,
    title:'Fixture PJPK',
    subject:'PJPK',
    level:1,
    targetYear:2027,
    sourceYear:2027,
    sourceId:`${id}-source`,
    records,
    sourceSchema,
    columnSchema:sourceSchema
  };
}

function genericSubjectPlan(subject,id) {
  const sourceSchema=[
    {key:'week',label:'MINGGU',kind:'number'},
    {key:'dates',label:'TARIKH',kind:'text'},
    {key:'field',label:'BIDANG',kind:'textarea'},
    {key:'subField',label:'SUBBIDANG',kind:'textarea'},
    {key:'title',label:'TAJUK',kind:'textarea'},
    {key:'sk',label:'STANDARD KANDUNGAN',kind:'textarea'},
    {key:'sp',label:'STANDARD PEMBELAJARAN',kind:'textarea'},
    {key:'activity',label:'CADANGAN AKTIVITI',kind:'textarea'}
  ];
  const records=[{
    id:`${id}-row-1`,sourceId:`${id}-source`,level:1,sourceYear:2027,targetYear:2027,
    week:1,originalWeek:1,dates:datesForWeek(1),targetDates:datesForWeek(1),rowIndex:1,
    field:`${id}-BIDANG`,subField:`${id}-SUBBIDANG`,title:`${id}-TAJUK`,
    sk:`${id}-SK`,sp:`${id}-SP`,activity:`${id}-AKTIVITI`
  }];
  return {id,title:`Fixture ${subject}`,subject,level:1,targetYear:2027,sourceYear:2027,sourceId:`${id}-source`,records,sourceSchema,columnSchema:sourceSchema};
}

function makeCachedPreview({ templatePath = templateFile, plan, sourceRecords = [] }) {
  return async () => {
    const templateHash = contentHash(await fs.readFile(templatePath));
    const key = contentHash(JSON.stringify({ templateHash, plan, settings, calendar, sourceRecords }));
    const cached = getCachedPreview(key);
    if (cached) return { key, value:cached, cacheHit:true };
    const value = await runSerializedPreview(key, async () => {
      const afterWait = getCachedPreview(key);
      if (afterWait) return afterWait;
      const preview = await previewRPTTemplate({
        templateFile:templatePath,
        exportDir:integrationExportDir,
        plan,
        settings,
        calendar,
        sourceRecords
      });
      const result = { plan:{ id:plan.id, subject:plan.subject }, preview };
      setCachedPreview(key,result);
      return result;
    });
    return { key, value, cacheHit:false };
  };
}

function previewText(preview) {
  return preview.rows.flatMap(row=>row.cells||[]).join('\n');
}

test('real ExcelJS/template integration covers large subjects, many RPTs, cache, concurrency and recovery', async t => {
  const fixtureDir = await fs.mkdtemp(path.join(os.tmpdir(),'erpt-exceljs-fixtures-'));
  integrationExportDir = path.join(fixtureDir,'exports');
  await fs.mkdir(integrationExportDir,{ recursive:true });
  const memoryBefore = process.memoryUsage().heapUsed;
  const captured = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (...args) => {
    if (String(args[0]||'').startsWith('[ERPT_PREVIEW]')) captured.push({ event:String(args[0]), meta:args[1]||{} });
    else originalLog(...args);
  };
  console.error = (...args) => {
    if (String(args[0]||'').startsWith('[ERPT_PREVIEW]')) captured.push({ event:String(args[0]), meta:args[1]||{} });
    else originalError(...args);
  };
  try {
    const originalTemplateBuffer=await fs.readFile(templateFile);
    const originalTemplateHash=contentHash(originalTemplateBuffer);
    const sourceWorkbook=new ExcelJS.Workbook();
    await sourceWorkbook.xlsx.load(await normalizeExcelJSWorkbookBuffer(originalTemplateBuffer));
    assert.equal(sourceWorkbook.worksheets.length,13);
    assert.ok(sourceWorkbook.getWorksheet('TINGKATAN 1').model.merges.length>0);
    const bm = languagePlan({ id:'BM-213', subject:'Bahasa Melayu', count:213, language:'ms' });
    const bi = languagePlan({ id:'BI-160', subject:'Bahasa Inggeris', count:160, language:'en' });
    const pjpk = pjpkPlan(88);
    const subjectResults = [];
    const subjectPreviews = new Map();
    for (const plan of [bm,bi,pjpk]) {
      const result = await makeCachedPreview({ plan })();
      assert.equal(result.value.plan.subject,plan.subject);
      assert.ok(result.value.preview.rows.length > 0);
      assert.match(previewText(result.value.preview),new RegExp(plan.id));
      subjectPreviews.set(plan.subject,result.value.preview);
      subjectResults.push({ subject:plan.subject, inputRecords:plan.records.length, previewRows:result.value.preview.rows.length });
    }

    const transferTemplate=await fs.readFile(templateFile);
    const workerBm=await processPreviewJob({requestId:'worker-bm',templateBuffer:new Uint8Array(transferTemplate),plan:bm,settings,calendar,sourceRecords:[]});
    assert.deepEqual(workerBm.preview,subjectPreviews.get('Bahasa Melayu'));
    assert.ok(workerBm.xlsxBuffer instanceof ArrayBuffer);
    const workerWorkbook=new ExcelJS.Workbook();
    await workerWorkbook.xlsx.load(await normalizeExcelJSWorkbookBuffer(workerBm.xlsxBuffer));
    assert.equal(workerWorkbook.worksheets.length,4);
    assert.ok(workerWorkbook.getWorksheet('TINGKATAN 1'));
    assert.ok(workerWorkbook.getWorksheet('TINGKATAN 1').model.merges.length>0);

    const workerThreadBuffer=Uint8Array.from(transferTemplate).buffer;
    const isolatedWorker=new NodeWorker(new URL('./fixtures/rpt-preview-worker-node-harness.js',import.meta.url),{type:'module'});
    const isolatedResult=await new Promise((resolve,reject)=>{
      isolatedWorker.once('error',reject);
      isolatedWorker.on('message',message=>{if(message&&typeof message==='object'&&!message.metric&&'ok' in message)resolve(message);});
      isolatedWorker.postMessage({requestId:'isolated-browser-worker',templateBuffer:workerThreadBuffer,plan:bm,settings,calendar,sourceRecords:[]},[workerThreadBuffer]);
    }).finally(()=>isolatedWorker.terminate());
    assert.equal(isolatedResult.ok,true,JSON.stringify(isolatedResult));
    assert.deepEqual(isolatedResult.preview,subjectPreviews.get('Bahasa Melayu'));
    assert.ok(isolatedResult.xlsxBuffer instanceof ArrayBuffer);

    const sainsXml=await fs.readFile(new URL('./fixtures/sains-kp2027-t1-word-document.xml',import.meta.url),'utf8');
    const sainsParsed=parseWordDocumentXml(sainsXml,{level:1,sourceYear:2027,targetYear:2027,subject:'Sains',sourceId:'Sains-KP2027-Fixture'},'Sains T1 fixture.docx');
    const sainsPlan={id:'Sains-KP2027-Fixture',title:'Sains fixture',subject:'Sains',level:1,targetYear:2027,sourceYear:2027,sourceId:'Sains-KP2027-Fixture',sourceSchema:sainsParsed.columnSchema,columnSchema:sainsParsed.columnSchema,records:sainsParsed.records.map((record,index)=>({...record,id:`sains-fixture-${index}`,level:1,subject:'Sains',sourceFramework:'KP2027',sourceFormat:'DOCX_KP2027_PROFILE'}))};
    const sejarahXml=await fs.readFile(new URL('./fixtures/sejarah-kp2027-t1-word-document.xml',import.meta.url),'utf8');
    const sejarahParsed=parseKP2027ProfileDocumentXml(sejarahXml,{level:1,sourceYear:2027,targetYear:2027,subject:'Sejarah',sourceId:'Sejarah-KP2027-Fixture'},'Sejarah T1 fixture.docx');
    const sejarahPlan={id:'Sejarah-KP2027-Fixture',title:'Sejarah fixture',subject:'Sejarah',level:1,targetYear:2027,sourceYear:2027,sourceId:'Sejarah-KP2027-Fixture',sourceSchema:sejarahParsed.columnSchema,columnSchema:sejarahParsed.columnSchema,records:sejarahParsed.records.map((record,index)=>({...record,id:`sejarah-fixture-${index}`,level:1,subject:'Sejarah',sourceFramework:'KP2027',sourceFormat:'DOCX_KP2027_PROFILE'}))};
    const allSubjectPlans=DEFAULT_SUBJECTS.map((subject,index)=>{
      if(subject==='Bahasa Melayu') return bm;
      if(subject==='Bahasa Inggeris') return bi;
      if(subject==='PJPK') return pjpk;
      if(subject==='Sains') return sainsPlan;
      if(subject==='Sejarah') return sejarahPlan;
      return genericSubjectPlan(subject,`SUBJECT-${index+1}`);
    });
    for(const plan of allSubjectPlans) {
      const nodePreview=await previewRPTTemplate({templateFile,plan,settings,calendar,sourceRecords:[]});
      const workerOutput=await processPreviewJob({requestId:`worker-${plan.id}`,templateBuffer:new Uint8Array(transferTemplate),plan,settings,calendar,sourceRecords:[]});
      assert.deepEqual(workerOutput.preview,nodePreview,`${plan.subject} worker preview should match the Node adapter output`);
      assert.equal(workerOutput.plan.subject,plan.subject);
      assert.ok(workerOutput.preview.rows.length>0,`${plan.subject} should produce preview rows`);
      if(!['Sains','Sejarah'].includes(plan.subject)) {
        assert.match(previewText(workerOutput.preview),new RegExp(String(plan.id).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
      }
    }

    let samePlanBuilds = 0;
    const repeated = { ...pjpkPlan(12,'PJPK-REPEAT'), records:pjpkPlan(12,'PJPK-REPEAT').records };
    const realBuild = makeCachedPreview({ plan:repeated });
    const firstRepeated = await realBuild();
    samePlanBuilds++;
    const secondRepeated = await realBuild();
    if (!secondRepeated.cacheHit) samePlanBuilds++;
    assert.equal(firstRepeated.key,secondRepeated.key);
    assert.equal(secondRepeated.cacheHit,true);
    assert.equal(samePlanBuilds,1);

    const tenRpts = Array.from({ length:10 }, (_,index)=>languagePlan({
      id:`SEQ-${index+1}`,
      subject:index%2?'Bahasa Inggeris':'Bahasa Melayu',
      count:4,
      language:index%2?'en':'ms'
    }));
    const sequential = [];
    for (const plan of tenRpts) {
      const result = await makeCachedPreview({ plan })();
      assert.equal(result.value.plan.id,plan.id);
      assert.match(previewText(result.value.preview),new RegExp(plan.id));
      sequential.push(result.value.plan.id);
    }
    assert.equal(new Set(sequential).size,10);

    const concurrentPlans = [
      languagePlan({ id:'CONCURRENT-A',subject:'Bahasa Melayu',count:7,language:'ms' }),
      languagePlan({ id:'CONCURRENT-B',subject:'Bahasa Inggeris',count:7,language:'en' }),
      pjpkPlan(8,'CONCURRENT-C')
    ];
    const concurrentResults = await Promise.all(concurrentPlans.map(plan=>makeCachedPreview({ plan })()));
    assert.deepEqual(concurrentResults.map(result=>result.value.plan.id),concurrentPlans.map(plan=>plan.id));
    for (const [index,result] of concurrentResults.entries()) {
      assert.match(previewText(result.value.preview),new RegExp(concurrentPlans[index].id));
    }

    let updatedPlan = languagePlan({ id:'UPDATE-REAL',subject:'Bahasa Melayu',count:5,language:'ms' });
    const oldResult = await makeCachedPreview({ plan:updatedPlan })();
    updatedPlan = { ...updatedPlan, records:updatedPlan.records.map((record,index)=>index===0?{...record,activity:'UPDATE-REAL-AKTIVITI-BAHARU'}:record) };
    const updatedResult = await makeCachedPreview({ plan:updatedPlan })();
    assert.notEqual(oldResult.key,updatedResult.key);
    assert.match(previewText(updatedResult.value.preview),/UPDATE-REAL-AKTIVITI-BAHARU/);

    const changedTemplate = path.join(fixtureDir,'changed-template.xlsx');
    const templateWorkbook = new ExcelJS.Workbook();
    await templateWorkbook.xlsx.load(await normalizeExcelJSWorkbookBuffer(await fs.readFile(templateFile)));
    templateWorkbook.getWorksheet('TINGKATAN 1').getCell('A5').font = {
      ...(templateWorkbook.getWorksheet('TINGKATAN 1').getCell('A5').font||{}),
      bold:true,
      color:{ argb:'FFAA2211' }
    };
    await fs.writeFile(changedTemplate,await templateWorkbook.xlsx.writeBuffer());
    const templatePlan = languagePlan({ id:'TEMPLATE-CHANGE',subject:'Bahasa Melayu',count:5,language:'ms' });
    const beforeTemplate = await makeCachedPreview({ plan:templatePlan })();
    const afterTemplate = await makeCachedPreview({ plan:templatePlan,templatePath:changedTemplate })();
    assert.notEqual(beforeTemplate.key,afterTemplate.key);
    assert.equal(afterTemplate.cacheHit,false);

    const brokenTemplate = path.join(fixtureDir,'broken-workbook.xlsx');
    const zip = await JSZip.loadAsync(await fs.readFile(templateFile));
    zip.file('xl/workbook.xml','<workbook><sheets>broken');
    await fs.writeFile(brokenTemplate,await zip.generateAsync({ type:'nodebuffer' }));
    const brokenPlan = languagePlan({ id:'BROKEN-WORKBOOK',subject:'Bahasa Melayu',count:3,language:'ms' });
    const brokenOpen = makeCachedPreview({ plan:brokenPlan,templatePath:brokenTemplate });
    let excelFailure = null;
    await assert.rejects(brokenOpen(),error=>{ excelFailure=error; return /sheets/i.test(error.message); });
    assert.ok(captured.some(item=>item.event==='[ERPT_PREVIEW] template.workbookLoad:failed' && /sheets/i.test(item.meta.error)));
    const recoveredPlan = languagePlan({ id:'RECOVER-AFTER-EXCEL-ERROR',subject:'Bahasa Inggeris',count:3,language:'en' });
    const recovered = await makeCachedPreview({ plan:recoveredPlan })();
    assert.equal(recovered.value.plan.id,recoveredPlan.id);
    assert.ok(recovered.value.preview.rows.length>0);

    const metricEvents = captured.filter(item=>[
      '[ERPT_PREVIEW] template.read:done',
      '[ERPT_PREVIEW] template.workbookLoad:done',
      '[ERPT_PREVIEW] workbook.build:done',
      '[ERPT_PREVIEW] workbook.writeBuffer:done',
      '[ERPT_PREVIEW] preview.done'
    ].includes(item.event));
    const memoryAfter = process.memoryUsage().heapUsed;
    assert.equal(contentHash(await fs.readFile(templateFile)),originalTemplateHash);
    const stageNames = [
      '[ERPT_PREVIEW] template.read:done',
      '[ERPT_PREVIEW] template.workbookLoad:done',
      '[ERPT_PREVIEW] workbook.build:done',
      '[ERPT_PREVIEW] workbook.writeBuffer:done',
      '[ERPT_PREVIEW] preview.done'
    ];
    const stageTimingMs = Object.fromEntries(stageNames.map(event=>{
      const values=metricEvents.filter(item=>item.event===event).map(item=>Number(item.meta.elapsedMs)).filter(Number.isFinite);
      return [event.replace('[ERPT_PREVIEW] ',''),{
        count:values.length,
        total:values.reduce((sum,value)=>sum+value,0),
        max:values.length?Math.max(...values):null
      }];
    }));
    originalLog('[ERPT_EXCELJS_INTEGRATION]',JSON.stringify({
      templateBytes:(await fs.stat(templateFile)).size,
      subjectResults,
      sequentialRpts:sequential.length,
      concurrentRpts:concurrentResults.length,
      repeatedBuilds:samePlanBuilds,
      excelLoadFailure:excelFailure?.message,
      stageTimingMs,
      nodeHeapDeltaBytes:memoryAfter-memoryBefore
    }));
    assert.ok(metricEvents.some(item=>item.event==='[ERPT_PREVIEW] template.read:done' && typeof item.meta.elapsedMs==='number'));
    assert.ok(metricEvents.some(item=>item.event==='[ERPT_PREVIEW] template.workbookLoad:done' && typeof item.meta.elapsedMs==='number'));
    assert.ok(metricEvents.some(item=>item.event==='[ERPT_PREVIEW] workbook.build:done' && typeof item.meta.elapsedMs==='number'));
    assert.ok(metricEvents.some(item=>item.event==='[ERPT_PREVIEW] workbook.writeBuffer:done' && typeof item.meta.elapsedMs==='number'));
    assert.ok(metricEvents.some(item=>item.event==='[ERPT_PREVIEW] preview.done' && typeof item.meta.elapsedMs==='number'));
  } finally {
    console.log = originalLog;
    console.error = originalError;
    await fs.rm(fixtureDir,{ recursive:true,force:true });
  }
});
