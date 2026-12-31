import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ExcelJS from 'exceljs';
import { chromium } from 'playwright';
import calendar from '../server/data/takwim-johor-2027.json' with { type:'json' };
import { DEFAULT_SUBJECTS } from '../server/services/subject-catalog.js';
import { buildStandardPdfSourceProfile } from '../server/services/standard-pdf-template-profile.js';
import { buildRPTPreviewFromBuffer } from '../server/services/template-exporter-core.js';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const templatePath=path.join(projectRoot,'templates','Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx');
const calendarPath=path.join(projectRoot,'server','data','takwim-johor-2027.json');
const adminPassword='fasa5-browser-fixture-password';
const dummyBridgeSecret='fasa5-dummy-secret-must-not-leak';
const browserBinaries=[
  {name:'Chrome',path:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'},
  {name:'Edge',path:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'}
];

function datesForWeek(week) {
  const entry=calendar.weeks.find(item=>Number(item.week)===Number(week));
  return entry?`${entry.start} â€“ ${entry.end}`:'04.01.2027 â€“ 08.01.2027';
}

function languagePlan({id,subject,count,language}) {
  const profile=buildStandardPdfSourceProfile({subject,language,columnCount:7});
  const records=Array.from({length:count},(_,index)=>{
    const week=Math.floor(index/5)+1;
    return {
      id:`${id}-row-${index+1}`,sourceId:`${id}-source`,sourceFormat:'PDF_STANDARD_RPT',
      sourcePdfLanguage:language,sourcePdfTemplateProfile:profile.templateProfile,
      sourceYear:2027,targetYear:2027,level:1,week,originalWeek:week,
      dates:datesForWeek(week),targetDates:datesForWeek(week),rowIndex:index+1,
      title:`${id}-TOPIK-${index+1}`,sk:`${id}-SK-${index+1}`,sp:`${id}-SP-${index+1}`,
      objective:`${id}-OBJEKTIF-${index+1}`,activity:`${id}-AKTIVITI-${index+1}`,
      notes:`${id}-CATATAN-${index+1}`
    };
  });
  return {id,title:`Fixture ${subject}`,subject,level:1,targetYear:2027,sourceYear:2027,sourceId:`${id}-source`,status:'APPROVED',recordCount:records.length,records,sourceSchema:profile.columnSchema,columnSchema:profile.columnSchema};
}

function pjpkPlan(count=88) {
  const sourceSchema=[
    {key:'week',label:'MINGGU',kind:'number'},{key:'dates',label:'TARIKH',kind:'text'},
    {key:'domain',label:'PJ / PK',kind:'text'},{key:'field',label:'BIDANG',kind:'text'},
    {key:'subField',label:'SUBBIDANG',kind:'text'},{key:'title',label:'PERKARA',kind:'textarea'},
    {key:'sk',label:'STANDARD KANDUNGAN',kind:'textarea'},
    {key:'sp',label:'STANDARD PEMBELAJARAN',kind:'textarea'},
    {key:'bbmEmkKbat',label:'BBM / EMK / KBAT',kind:'textarea'}
  ];
  const records=Array.from({length:count},(_,index)=>{
    const week=Math.floor(index/2)+1;
    return {id:`PJPK-88-row-${index+1}`,sourceId:'PJPK-88-source',sourceYear:2027,targetYear:2027,level:1,week,originalWeek:week,dates:datesForWeek(week),targetDates:datesForWeek(week),domain:index%2?'PK':'PJ',field:index%2?'KESIHATAN':'KECERGASAN',subField:`PJPK-SUBBIDANG-${index+1}`,title:`PJPK-PELAJARAN-${index+1}`,sk:`PJPK-SK-${index+1}`,sp:`PJPK-SP-${index+1}`,bbmEmkKbat:`PJPK-BBM-${index+1}`,rowIndex:index+1};
  });
  return {id:'PJPK-88',title:'Fixture PJPK',subject:'PJPK',level:1,targetYear:2027,sourceYear:2027,sourceId:'PJPK-88-source',status:'APPROVED',recordCount:records.length,records,sourceSchema,columnSchema:sourceSchema};
}

function genericPlan(subject,index) {
  const id=`RPT-${String(index+1).padStart(2,'0')}`;
  const sourceSchema=[
    {key:'week',label:'MINGGU',kind:'number'},{key:'dates',label:'TARIKH',kind:'text'},
    {key:'field',label:'BIDANG',kind:'textarea'},{key:'subField',label:'SUBBIDANG',kind:'textarea'},
    {key:'title',label:'TAJUK',kind:'textarea'},{key:'sk',label:'STANDARD KANDUNGAN',kind:'textarea'},
    {key:'sp',label:'STANDARD PEMBELAJARAN',kind:'textarea'},
    {key:'activity',label:'CADANGAN AKTIVITI',kind:'textarea'}
  ];
  const records=[{id:`${id}-row-1`,sourceId:`${id}-source`,sourceYear:2027,targetYear:2027,level:1,week:1,originalWeek:1,dates:datesForWeek(1),targetDates:datesForWeek(1),rowIndex:1,field:`${id}-BIDANG`,subField:`${id}-SUBBIDANG`,title:`${id}-TAJUK`,sk:`${id}-SK`,sp:`${id}-SP`,activity:`${id}-AKTIVITI`}];
  return {id,title:`Fixture ${subject}`,subject,level:1,targetYear:2027,sourceYear:2027,sourceId:`${id}-source`,status:'APPROVED',recordCount:1,records,sourceSchema,columnSchema:sourceSchema};
}

async function freePort() {
  const server=await import('node:net').then(({createServer})=>createServer());
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  return port;
}

async function waitForUrl(url,processRef,label) {
  let lastError='';
  for(let attempt=0;attempt<100;attempt++) {
    if(processRef.exitCode!==null) throw new Error(`${label} berhenti awal (${processRef.exitCode}): ${processRef.output}`);
    try { const response=await fetch(url); if(response.ok)return; lastError=`HTTP ${response.status}`; }
    catch(error) { lastError=error.message; }
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw new Error(`${label} tidak bersedia: ${lastError}\n${processRef.output}`);
}

function startProcess(command,args,options={}) {
  const child=spawn(command,args,{...options,stdio:['ignore','pipe','pipe']});
  child.output='';
  child.stdout.setEncoding('utf8').on('data',chunk=>{child.output+=chunk;});
  child.stderr.setEncoding('utf8').on('data',chunk=>{child.output+=chunk;});
  return child;
}

async function stopProcess(child) {
  if(!child||child.exitCode!==null)return;
  child.kill();
  await Promise.race([new Promise(resolve=>child.once('exit',resolve)),new Promise(resolve=>setTimeout(resolve,3000))]);
}

async function openBank(page) {
  await page.getByRole('button',{name:'Bank RPT',exact:true}).click();
  await page.getByRole('menuitem',{name:'RPT Tersusun'}).click();
  await page.getByRole('heading',{name:'Bank RPT'}).waitFor();
}

async function openPlan(page,subject) {
  const card=page.locator('.bank-subject-card').filter({has:page.locator('h4').getByText(subject,{exact:true})});
  await card.getByRole('button',{name:/Buka RPT/}).click();
}

async function backToBank(page) {
  await page.locator('button[aria-label="Kembali ke Bank RPT"]').click();
  await page.getByRole('heading',{name:'Bank RPT'}).waitFor();
}

test('real Chrome and Edge verify Bank RPT, module Worker, API security and XLSX download',async t=>{
  const fixtureRoot=await fs.mkdtemp(path.join(os.tmpdir(),'erpt-fasa5-browser-'));
  const plans=[
    languagePlan({id:'BM-213',subject:'Bahasa Melayu',count:213,language:'ms'}),
    languagePlan({id:'BI-160',subject:'Bahasa Inggeris',count:160,language:'en'}),
    pjpkPlan(88)
  ];
  const remaining=DEFAULT_SUBJECTS.filter(subject=>!['Bahasa Melayu','Bahasa Inggeris','PJPK'].includes(subject));
  plans.push(...remaining.map((subject,index)=>genericPlan(subject,index)));
  const settings={schoolName:'Sekolah Fixture Fasa 5',schoolGroup:'Ujian Browser',teacherName:'Guru Fixture',className:'1A',targetYear:2027,subjects:[...DEFAULT_SUBJECTS],templateName:path.basename(templatePath),templatePath:''};
  const dbPath=path.join(fixtureRoot,'db.json');
  await fs.writeFile(dbPath,JSON.stringify({version:2,settings,calendar,calendars:{2027:calendar},sources:[],records:[],plans,audit:[]}));
  // Vite's checked-in dev proxy targets the local API on port 4000.
  const apiPort=4000;
  const vitePort=await freePort();
  const env={...process.env,PORT:String(apiPort),HOST:'127.0.0.1',DB_FILE:dbPath,UPLOAD_DIR:path.join(fixtureRoot,'uploads'),EXPORT_DIR:path.join(fixtureRoot,'exports'),TEMPLATE_FILE:templatePath,CALENDAR_FILE:calendarPath,ADMIN_SESSION_SECRET:'fasa5-local-test-session-secret-32-bytes-minimum',BOOTSTRAP_ADMIN_ID:'admin',BOOTSTRAP_ADMIN_PASSWORD:adminPassword,GAS_BRIDGE_SECRET:dummyBridgeSecret,ADMIN_COOKIE_SECURE:'false'};
  const configUrl=pathToFileURL(path.join(projectRoot,'server','config.js')).href;
  const serverUrl=pathToFileURL(path.join(projectRoot,'server','index.js')).href;
  const bootstrap=`const {config}=await import(${JSON.stringify(configUrl)});config.rootDir=process.env.ERPT_FIXTURE_ROOT;await import(${JSON.stringify(serverUrl)});`;
  const apiProcess=startProcess(process.execPath,['--input-type=module','-e',bootstrap],{cwd:projectRoot,env:{...env,ERPT_FIXTURE_ROOT:fixtureRoot}});
  let viteProcess;
  const browserResults=[];
  try {
    await waitForUrl(`http://127.0.0.1:${apiPort}/api/health`,apiProcess,'API fixture');
    viteProcess=startProcess(process.execPath,[path.join(projectRoot,'node_modules','vite','bin','vite.js'),'--host','127.0.0.1','--port',String(vitePort),'--strictPort'],{cwd:projectRoot,env});
    await waitForUrl(`http://127.0.0.1:${vitePort}/`,viteProcess,'Vite fixture');

    const templateBuffer=await fs.readFile(templatePath);
    const noSession=await fetch(`http://127.0.0.1:${apiPort}/api/plans/BM-213/preview-data`);
    assert.equal(noSession.status,401,'preview data must reject requests without a session');
    const login=await fetch(`http://127.0.0.1:${apiPort}/api/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'admin',password:adminPassword})});
    assert.equal(login.status,200,'fixture admin login should succeed');
    const setCookie=login.headers.get('set-cookie');
    assert.ok(setCookie);
    const cookie=setCookie.split(';',1)[0];
    const authHeaders={cookie};
    const authorized=await fetch(`http://127.0.0.1:${apiPort}/api/plans/BM-213/preview-data`,{headers:authHeaders});
    assert.equal(authorized.status,200,'valid session must retrieve its selected plan');
    const authorizedData=await authorized.json();
    assert.equal(authorizedData.plan.id,'BM-213');
    assert.equal(authorizedData.plan.records.length,213);
    assert.equal(authorizedData.settings.schoolName,settings.schoolName);
    assert.deepEqual(Object.keys(authorizedData.settings).sort(),['className','schoolGroup','schoolName','targetYear','teacherName'].sort());
    assert.equal(JSON.stringify(authorizedData).includes('RPT-01'),false,'a selected-plan response must not contain other plans');
    assert.equal(JSON.stringify(authorizedData).includes(dummyBridgeSecret),false);
    const templateResponse=await fetch(`http://127.0.0.1:${apiPort}/api/templates/active/binary`,{headers:authHeaders});
    assert.equal(templateResponse.status,200);
    assert.equal(templateResponse.headers.get('content-type'),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    assert.ok(templateResponse.headers.get('x-template-hash'));
    assert.deepEqual(Buffer.from(await templateResponse.arrayBuffer()),templateBuffer);
    assert.equal(JSON.stringify([...templateResponse.headers]).includes(dummyBridgeSecret),false);

    for(const browserInfo of browserBinaries) {
      let browser;
      try { await fs.access(browserInfo.path); }
      catch { t.diagnostic(`${browserInfo.name} executable tidak tersedia; ujian browser itu dilangkau.`); continue; }
      try { browser=await chromium.launch({executablePath:browserInfo.path,headless:true}); }
      catch(error) { t.diagnostic(`${browserInfo.name} gagal dilancarkan: ${error.message}`); continue; }
      await t.test(browserInfo.name,async browserTest=>{
        const context=await browser.newContext({acceptDownloads:true});
        const page=await context.newPage();
        page.setDefaultTimeout(15000);
        const consoleErrors=[];
        const pageErrors=[];
        const workerTimings=[];
        page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text());if(message.text().includes('[ERPT_PREVIEW_BROWSER] worker.preview:done'))workerTimings.push(message.text());});
        page.on('pageerror',error=>pageErrors.push(error.message));
        try {
          await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
          await page.goto(`http://127.0.0.1:${vitePort}/`);
          await page.getByLabel('ID pengguna').fill('admin');
          await page.getByPlaceholder('Masukkan kata laluan').fill(adminPassword);
          const initialResponsePromise=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/initial',{timeout:10000}).catch(()=>null);
          await page.getByRole('button',{name:'Log Masuk'}).click();
          const initialResponse=await initialResponsePromise;
          if(!initialResponse||!initialResponse.ok()) throw new Error(`UI gagal memuatkan sesi/data: ${await page.locator('body').innerText()} | console=${consoleErrors.join(' | ')} | page=${pageErrors.join(' | ')} | api=${initialResponse?initialResponse.status():'tiada respons'}`);
          await page.getByRole('button',{name:'Bank RPT',exact:true}).waitFor({timeout:10000});
          await openBank(page);

          let releaseSlowPlan;
          let slowPlanStarted;
          const slowPlanStart=new Promise(resolve=>{slowPlanStarted=resolve;});
          const holdSlowPlan=new Promise(resolve=>{releaseSlowPlan=resolve;});
          const slowPlan=plans.find(plan=>plan.subject===remaining[0]);
          await page.route(`**/api/plans/${slowPlan.id}/preview-data`,async route=>{
            const response=await route.fetch();
            slowPlanStarted();
            await holdSlowPlan;
            await route.fulfill({response});
          });
          await openPlan(page,slowPlan.subject);
          await slowPlanStart;
          await backToBank(page);
          await openPlan(page,'Bahasa Inggeris');
          await backToBank(page);
          await openPlan(page,'PJPK');
          releaseSlowPlan();
          await page.locator('.rpt-document-shell').waitFor({timeout:45000}).catch(async error=>{throw new Error(`${error.message}; final UI=${await page.locator('body').innerText()}; console=${consoleErrors.join(' | ')}`);});
          await page.getByText('MATA PELAJARAN: PJPK',{exact:true}).waitFor({timeout:120000});
          process.stderr.write(`[F5 ${browserInfo.name}] rapid-switch complete\n`);
          assert.equal(await page.getByText('MATA PELAJARAN: PJPK',{exact:true}).count(),1);
          await page.unroute(`**/api/plans/${slowPlan.id}/preview-data`);
          const pjpkRows=await page.locator('.rpt-document-table tbody tr').count();
          assert.equal(pjpkRows,90,'PJPK browser preview must display 90 rows');
          const pjpkMs=Number((workerTimings.at(-1)||'').match(/elapsedMs[=: ]+(\d+)/)?.[1]||0);
          browserResults.push({browser:browserInfo.name,subject:'PJPK',inputRecords:88,previewRows:pjpkRows,workerElapsedMs:pjpkMs});

          await backToBank(page);
          const subjectCases=[
            {subject:'Bahasa Melayu',plan:plans[0],expectedRows:213},
            {subject:'Bahasa Inggeris',plan:plans[1],expectedRows:160}
          ];
          for(const item of subjectCases) {
            const started=Date.now();
            await openPlan(page,item.subject);
            await page.getByText(`MATA PELAJARAN: ${item.subject}`,{exact:true}).waitFor({timeout:20000});
            const rows=await page.locator('.rpt-document-table tbody tr').count();
            assert.equal(rows,item.expectedRows,`${item.subject} browser row count`);
            browserResults.push({browser:browserInfo.name,subject:item.subject,inputRecords:item.plan.records.length,previewRows:rows,elapsedMs:Date.now()-started});
            await backToBank(page);
          }

          for(const subject of remaining.slice(0,10)) {
            await openPlan(page,subject);
            await page.getByText(`MATA PELAJARAN: ${subject}`,{exact:true}).waitFor({timeout:20000});
            assert.ok(await page.locator('.rpt-document-table tbody tr').count()>0,`${subject} sequential RPT should have rows`);
            await backToBank(page);
          }
          process.stderr.write(`[F5 ${browserInfo.name}] ten sequential RPT complete\n`);

          await openPlan(page,'Bahasa Melayu');
          await page.getByText('MATA PELAJARAN: Bahasa Melayu',{exact:true}).waitFor({timeout:20000});
          await backToBank(page);
          const repeatedStart=Date.now();
          await openPlan(page,'Bahasa Melayu');
          await page.getByText('MATA PELAJARAN: Bahasa Melayu',{exact:true}).waitFor({timeout:20000});
          browserResults.push({browser:browserInfo.name,subject:'Bahasa Melayu repeated',elapsedMs:Date.now()-repeatedStart});

          const patchResponse=await page.request.patch(`http://127.0.0.1:${apiPort}/api/plans/BM-213/records/BM-213-row-1`,{data:{activity:'AKTIVITI HASIL EDIT FASA LIMA'}});
          assert.equal(patchResponse.status(),200,'fixture RPT edit should be saved over HTTP');
          await backToBank(page);
          await openPlan(page,'Bahasa Melayu');
          await page.getByText('AKTIVITI HASIL EDIT FASA LIMA',{exact:true}).waitFor({timeout:20000});
          process.stderr.write(`[F5 ${browserInfo.name}] edit invalidation complete\n`);

          const downloadPromise=page.waitForEvent('download');
          await page.getByRole('button',{name:'Eksport Excel'}).click();
          const download=await downloadPromise;
          assert.match(download.suggestedFilename(),/Bahasa_Melayu_T1_2027\.xlsx/i);
          const downloadedPath=await download.path();
          const downloadedBytes=await fs.readFile(downloadedPath);
          const workbook=new ExcelJS.Workbook();
          await workbook.xlsx.load(downloadedBytes);
          assert.ok(workbook.getWorksheet('TINGKATAN 1'));
          assert.ok(workbook.worksheets.length>=4);
          const sheetText=workbook.getWorksheet('TINGKATAN 1').getSheetValues().flat(Infinity).join(' ');
          assert.match(sheetText,/AKTIVITI HASIL EDIT FASA LIMA/);

          await backToBank(page);
          await page.reload();
          await page.getByRole('button',{name:'Bank RPT',exact:true}).waitFor({timeout:10000});
          await openBank(page);
          const errorSubject=remaining[1];
          const recoverySubject=remaining[2];
          const errorPlan=plans.find(plan=>plan.subject===errorSubject);
          let invalidWorkerMessageSent=false;
          await page.route(`**/api/plans/${errorPlan.id}/preview-data`,async route=>{
            const response=await route.fetch();
            const data=await response.json();
            invalidWorkerMessageSent=true;
            data.plan=null;
            await route.fulfill({response,body:JSON.stringify(data)});
          });
          await openPlan(page,errorSubject);
          await page.getByText(/Paparan RPT gagal dimuatkan/).waitFor({timeout:20000}).catch(async error=>{throw new Error(`${error.message}; invalidWorkerMessageSent=${invalidWorkerMessageSent}; worker-error UI=${await page.locator('body').innerText()}; workerLogs=${workerTimings.join(' | ')}; console=${consoleErrors.join(' | ')}`);});
          assert.equal(invalidWorkerMessageSent,true,'the Worker must receive the deliberately invalid plan fixture');
          await backToBank(page);
          await page.unroute(`**/api/plans/${errorPlan.id}/preview-data`);
          await openPlan(page,recoverySubject);
          await page.getByText(`MATA PELAJARAN: ${recoverySubject}`,{exact:true}).waitFor({timeout:20000});
          process.stderr.write(`[F5 ${browserInfo.name}] worker recovery complete\n`);
          await backToBank(page);

          const editedBm={...structuredClone(plans[0]),records:structuredClone(plans[0].records)};
          editedBm.records[0].activity='AKTIVITI HASIL EDIT FASA LIMA';
          for(const plan of [editedBm,plans[1],plans[2]]) {
            const expected=await buildRPTPreviewFromBuffer({templateBuffer:new Uint8Array(templateBuffer),plan,settings,calendar,sourceRecords:[]});
            const browserOutput=await page.evaluate(async id=>{
              const {requestBrowserRPTPreview}=await import('/client/src/rpt-preview-client.js');
              const started=performance.now();
              const result=await requestBrowserRPTPreview(id);
              return {plan:result.plan,preview:result.preview,elapsedMs:Math.round(performance.now()-started)};
            },plan.id);
            assert.deepEqual(browserOutput.preview,expected.preview,`${browserInfo.name} Worker preview must equal Fasa 4 Node fixture for ${plan.subject}`);
            browserResults.push({browser:browserInfo.name,subject:`${plan.subject} equivalence`,inputRecords:plan.records.length,previewRows:browserOutput.preview.rows.length,elapsedMs:browserOutput.elapsedMs});
          }

          assert.deepEqual(pageErrors,[],`${browserInfo.name} page errors`);
          assert.deepEqual(consoleErrors,[],`${browserInfo.name} console errors`);
          browserTest.diagnostic(`${browserInfo.name}: worker logs ${workerTimings.length}; no page/console errors; downloaded XLSX reopened by ExcelJS.`);
        } finally {
          await context.close();
        }
      });
      await browser.close();
    }
    t.diagnostic(`[ERPT_FASA5_BROWSER] ${JSON.stringify(browserResults)}`);
  } finally {
    await stopProcess(viteProcess);
    await stopProcess(apiProcess);
    await fs.rm(fixtureRoot,{recursive:true,force:true});
  }
});
