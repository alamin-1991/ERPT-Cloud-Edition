/**
 * RPT Google Sheets Bridge
 * Purpose: allow the Node.js backend to read/write a dedicated Google Sheets database
 * through SpreadsheetApp, without using the Advanced Google Sheets API.
 *
 * IMPORTANT:
 * - The Web App must be reachable by the Node server.
 * - For server-to-server requests, an anonymous/Anyone deployment protected by the secret
 *   is normally required. Google Workspace administrators may disable this deployment mode.
 * - If Workspace blocks the deployment, do not bypass that policy; use a permitted deployment
 *   or keep the app in local mode until the administrator approves the integration.
 */
const RPT_DEFAULT_SUBJECTS = ['Bahasa Melayu','Bahasa Inggeris','Matematik','Sains','Sejarah','Geografi','Pendidikan Islam','Pendidikan Moral','Pendidikan Seni Visual','Pendidikan Muzik','PJPK','RBT','ASK','Bahasa Arab','Bahasa Arab Komunikasi'];

const RPT_BRIDGE = {
  DB_PROPERTY: 'RPT_BRIDGE_DATABASE_ID',
  SECRET_PROPERTY: 'RPT_BRIDGE_SECRET',
  DRIVE_FOLDER_PROPERTY: 'RPT_BRIDGE_SOURCE_FOLDER_ID',
  VERSION: '1.2.6',
  SHEETS: {
    CONFIG: ['KEY','VALUE'],
    CALENDAR: ['ID','YEAR','DATA_JSON'],
    SOURCES: ['SOURCE_ID','DATA_JSON'],
    RECORDS: ['RECORD_ID','SOURCE_ID','LEVEL','SUBJECT','TARGET_YEAR','WEEK','DATA_JSON'],
    PLANS: ['PLAN_ID','TARGET_YEAR','LEVEL','SUBJECT','DATA_JSON'],
    PLAN_ROWS: ['PLAN_ID','RECORD_ID','ROW_INDEX','DATA_JSON'],
    AUDIT: ['TIMESTAMP','ACTION','DETAIL']
  }
};

function doPost(e) {
  try {
    const request = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const savedSecret = PropertiesService.getScriptProperties().getProperty(RPT_BRIDGE.SECRET_PROPERTY);
    if (!savedSecret || request.secret !== savedSecret) return json_({ ok:false, error:'Akses bridge tidak dibenarkan.' });
    const data = handleAction_(String(request.action || ''), request.payload || {});
    return json_({ ok:true, data:data });
  } catch (err) {
    return json_({ ok:false, error:String(err && err.message || err) });
  }
}

function doGet() {
  return json_({ ok:true, service:'RPT Google Sheets Bridge', version:RPT_BRIDGE.VERSION,
    instruction:'Gunakan POST JSON dengan action dan secret yang sah.' });
}

/** Run once in the Apps Script editor. Creates the Sheets database and a bridge secret. */
function rptBridgeSetup() {
  const ss = ensureDb_();
  const sourceFolder = getOrCreateSourceFolder_();
  let secret = PropertiesService.getScriptProperties().getProperty(RPT_BRIDGE.SECRET_PROPERTY);
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,'');
    PropertiesService.getScriptProperties().setProperty(RPT_BRIDGE.SECRET_PROPERTY, secret);
  }
  Logger.log('RPT_BRIDGE_DATABASE_URL=' + ss.getUrl());
  Logger.log('RPT_BRIDGE_SOURCE_FOLDER_URL=' + sourceFolder.getUrl());
  Logger.log('RPT_BRIDGE_SECRET=' + secret);
  return { spreadsheetUrl:ss.getUrl(), databaseName:ss.getName(), sourceFolderUrl:sourceFolder.getUrl(), secret:secret, version:RPT_BRIDGE.VERSION };
}

function rptBridgeRotateSecret() {
  const secret = Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,'');
  PropertiesService.getScriptProperties().setProperty(RPT_BRIDGE.SECRET_PROPERTY, secret);
  Logger.log('RPT_BRIDGE_SECRET=' + secret);
  return 'Secret baharu dijana. Kemas kini GAS_BRIDGE_SECRET dalam .env.';
}

function rptBridgeCheck() {
  const ss = ensureDb_();
  return { ok:true, database:ss.getName(), url:ss.getUrl(), tabs:Object.keys(RPT_BRIDGE.SHEETS) };
}

function handleAction_(action, payload) {
  if (action === 'driveMetadata') return driveMetadata_(payload);
  const ss = ensureDb_();
  switch (action) {
    case 'ping': return { version:RPT_BRIDGE.VERSION, database:ss.getName(), spreadsheetUrl:ss.getUrl(), user:Session.getEffectiveUser().getEmail() || '' };
    case 'snapshot': return snapshot_(ss);
    case 'getCalendar': return readCalendar_(ss, payload.year);
    case 'saveCalendar': writeCalendar_(ss, payload.calendar); audit_(ss,'SAVE_CALENDAR','Takwim dikemas kini'); return true;
    case 'saveSettings': saveSettings_(ss,payload.settings || {}); audit_(ss,'SAVE_SETTINGS','Tetapan sistem'); return readSettings_(ss);
    case 'listSources': return readJsonRows_(ss.getSheetByName('SOURCES'),1,2);
    case 'getSource': return findJsonRow_(ss.getSheetByName('SOURCES'),1,2,String(payload.id || ''));
    case 'saveSource': saveSource_(ss,payload.source,payload.records || []); audit_(ss,'SAVE_SOURCE',String(payload.source && payload.source.id || '')); return true;
    case 'uploadOriginalFile': return uploadOriginalFile_(payload);
    case 'driveUpload': return driveUpload_(payload);
    case 'driveGet': return driveGet_(payload);
    case 'driveDelete': return driveDelete_(payload);
    case 'deleteSource': deleteSource_(ss,String(payload.id || '')); audit_(ss,'DELETE_SOURCE',String(payload.id || '')); return true;
    case 'deleteAllSources': return deleteAllSources_(ss, payload.expectedCount);
    case 'listRecords': return listRecords_(ss,payload.filters || {});
    case 'updateRecord': return updateRecord_(ss,String(payload.id || ''),payload.patch || {});
    case 'savePlan': savePlan_(ss,payload.plan); audit_(ss,'SAVE_PLAN',String(payload.plan && payload.plan.id || '')); return getPlan_(ss,String(payload.plan.id));
    case 'listPlans': return listPlans_(ss,payload.filters || {});
    case 'getPlan': return getPlan_(ss,String(payload.id || ''));
    case 'updatePlanRecord': return updatePlanRecord_(ss,String(payload.planId || ''),String(payload.recordId || ''),payload.patch || {});
    case 'updatePlanRecords': return updatePlanRecords_(ss,String(payload.planId || ''),payload.records || []);
    case 'deletePlan': deletePlan_(ss,String(payload.id || '')); audit_(ss,'DELETE_PLAN',String(payload.id || '')); return true;
    case 'listAudit': return readAudit_(ss,Number(payload.limit || 100));
    case 'exportBackup': return exportBackup_(ss);
    case 'cleanupIncompleteWeekRows': return {removedSourceRows:0,removedPlanRows:0,totalRemoved:0,disabled:true};
    default: throw new Error('Action bridge tidak dikenali: ' + action);
  }
}

function ensureDb_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty(RPT_BRIDGE.DB_PROPERTY);
  let ss = null;
  let created = false;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('Pangkalan Data Sistem Analisis RPT');
    props.setProperty(RPT_BRIDGE.DB_PROPERTY,ss.getId());
    created = true;
  }
  Object.keys(RPT_BRIDGE.SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const headers = RPT_BRIDGE.SHEETS[name];
    if (sh.getLastRow() === 0) sh.getRange(1,1,1,headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  });
  // Only remove the blank default tab from a spreadsheet created by this installer.
  // Never delete existing/custom sheets: they may contain user data.
  if (created) {
    const defaultSheet = ss.getSheetByName('Sheet1');
    if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(defaultSheet);
  }
  return ss;
}

function snapshot_(ss) {
  const sources = readJsonRows_(ss.getSheetByName('SOURCES'),1,2).map(s => {
    const copy = Object.assign({},s); delete copy.rows; return copy;
  });
  const plans = listPlans_(ss,{});
  const sh = ss.getSheetByName('RECORDS');
  const settings=readSettings_(ss);
  return { settings:settings, calendar:readCalendar_(ss, settings.targetYear), sources:sources, plans:plans,
    counts:{sources:sources.length,records:Math.max(0,sh.getLastRow()-1),plans:plans.length} };
}

function readCalendar_(ss, year) {
  const sh = ss.getSheetByName('CALENDAR');
  if (sh.getLastRow() < 2) return null;
  const rows = sh.getRange(2,1,sh.getLastRow()-1,3).getDisplayValues();
  const wanted = Number(year || readSettings_(ss).targetYear || 2027);
  const row = rows.find(item => Number(item[1]) === wanted);
  if (!row) return null;
  try { return JSON.parse(row[2]); } catch(e) { return null; }
}
function writeCalendar_(ss, calendar) {
  if (!calendar || !Array.isArray(calendar.weeks)) throw new Error('Data takwim tidak sah.');
  const json = JSON.stringify(calendar);
  if (json.length > 45000) throw new Error('Data takwim melebihi had satu sel.');
  const sh = ss.getSheetByName('CALENDAR');
  const year = Number(calendar.year || 0);
  if (!year) throw new Error('Tahun takwim tiada.');
  const rows = sh.getLastRow() > 1 ? sh.getRange(2,1,sh.getLastRow()-1,3).getDisplayValues() : [];
  const found = rows.findIndex(item => Number(item[1]) === year);
  const values = [[calendar.calendarId || `JOHOR-${year}`,year,json]];
  if (found >= 0) sh.getRange(found+2,1,1,3).setValues(values);
  else sh.getRange(sh.getLastRow()+1,1,1,3).setValues(values);
}
function readSettings_(ss) {
  const sh = ss.getSheetByName('CONFIG'), out = {};
  if (sh.getLastRow() > 1) sh.getRange(2,1,sh.getLastRow()-1,2).getDisplayValues().forEach(r=>out[r[0]]=r[1]);
  let subjects = RPT_DEFAULT_SUBJECTS.slice();
  if (Object.prototype.hasOwnProperty.call(out,'subjects')) {
    try { const parsed = JSON.parse(out.subjects); if (Array.isArray(parsed)) subjects = parsed; } catch(e) {}
  }
  return { schoolName:out.schoolName || '', targetYear:Number(out.targetYear || 2027), templatePath:out.templatePath || '', templateName:out.templateName || '', subjects:subjects, storageDriver:'google-sheets' };
}
function saveSettings_(ss, settings) {
  const sh=ss.getSheetByName('CONFIG');
  const merged={};
  if(sh.getLastRow()>1) sh.getRange(2,1,sh.getLastRow()-1,2).getDisplayValues().forEach(row=>{ if(row[0]) merged[row[0]]=row[1]; });
  Object.keys(settings || {}).forEach(key=>{
    const value = settings[key];
    merged[key] = key === 'subjects' ? JSON.stringify(Array.isArray(value) ? value : []) : String(value == null ? '' : value);
  });
  const data=Object.keys(merged).map(key=>[key,merged[key]]);
  if(sh.getLastRow()>1) sh.getRange(2,1,sh.getLastRow()-1,2).clearContent();
  if(data.length) sh.getRange(2,1,data.length,2).setValues(data);
}
function readJsonRows_(sh,keyCol,jsonCol) {
  if(sh.getLastRow()<2) return [];
  return sh.getRange(2,1,sh.getLastRow()-1,sh.getLastColumn()).getDisplayValues().map(r=>{
    try { return JSON.parse(r[jsonCol-1]); } catch(e) { return null; }
  }).filter(Boolean);
}
function findJsonRow_(sh,keyCol,jsonCol,id) {
  if(sh.getLastRow()<2) return null;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,sh.getLastColumn()).getDisplayValues();
  const row=rows.find(r=>String(r[keyCol-1])===id);
  if(!row) return null;
  try { return JSON.parse(row[jsonCol-1]); } catch(e) { return null; }
}

function getOrCreateSourceFolder_() {
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty(RPT_BRIDGE.DRIVE_FOLDER_PROPERTY);
  if (folderId) {
    try { return DriveApp.getFolderById(folderId); } catch (e) {}
  }
  const folder = DriveApp.createFolder('Sistem Analisis RPT - Fail Sumber');
  props.setProperty(RPT_BRIDGE.DRIVE_FOLDER_PROPERTY, folder.getId());
  return folder;
}

function uploadOriginalFile_(payload) {
  const fileName = String(payload.fileName || 'RPT_source');
  const mimeType = String(payload.mimeType || 'application/octet-stream');
  const base64 = String(payload.base64 || '');
  if (!base64) throw new Error('Kandungan fail asal tiada.');
  // Keep this bridge upload conservative because base64 expands the payload size.
  if (base64.length > 15 * 1024 * 1024) throw new Error('Fail terlalu besar untuk penghantaran melalui Apps Script Bridge. Had bridge ialah kira-kira 10 MB fail asal.');
  const folder = getOrCreateSourceFolder_();
  const bytes = Utilities.base64Decode(base64);
  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const file = folder.createFile(blob);
  return { fileId:file.getId(), fileName:file.getName(), fileUrl:file.getUrl(), folderId:folder.getId() };
}


function getOrCreateErptDriveFolder_(folderName) {
  const safeName=String(folderName || 'sources').replace(/[^A-Za-z0-9_-]/g,'_').slice(0,40) || 'sources';
  const props=PropertiesService.getScriptProperties();
  const property='ERPT_DRIVE_FOLDER_'+safeName.toUpperCase();
  const existingId=props.getProperty(property);
  if (existingId) { try { return DriveApp.getFolderById(existingId); } catch(e) {} }
  const rootId=props.getProperty('ERPT_DRIVE_ROOT_FOLDER_ID');
  let rootFolder=null;
  if (rootId) { try { rootFolder=DriveApp.getFolderById(rootId); } catch(e) {} }
  if (!rootFolder) {
    rootFolder=DriveApp.createFolder('ERPT Cloud Files');
    props.setProperty('ERPT_DRIVE_ROOT_FOLDER_ID',rootFolder.getId());
  }
  const iterator=rootFolder.getFoldersByName(safeName);
  const folder=iterator.hasNext()?iterator.next():rootFolder.createFolder(safeName);
  props.setProperty(property,folder.getId());
  return folder;
}

/** Upload a private file into the ERPT-owned Drive folder. */
function driveUpload_(payload) {
  const base64=String(payload.base64 || '');
  if (!base64) throw new Error('Kandungan fail tiada.');
  if (base64.length > 12*1024*1024) throw new Error('Fail melebihi had bridge 8 MB.');
  const folder=getOrCreateErptDriveFolder_(payload.folder || 'sources');
  const fileName=String(payload.fileName || 'ERPT_file').replace(/[\\/:*?"<>|\r\n]/g,'_').slice(0,180);
  const mimeType=String(payload.mimeType || 'application/octet-stream');
  const blob=Utilities.newBlob(Utilities.base64Decode(base64),mimeType,fileName);
  const file=folder.createFile(blob);
  // DriveApp.createFile creates a private file by default; never enable public sharing here.
  return {fileId:file.getId(),fileName:file.getName(),mimeType:file.getMimeType(),fileUrl:file.getUrl(),folderId:folder.getId(),...getDriveMetadata_(file)};
}

/** Return a Drive file only when its direct parent is a registered ERPT folder. */
function getAuthorizedErptDriveFile_(id) {
  const props=PropertiesService.getScriptProperties();
  const allowedFolderIds=new Set();
  const legacySourceFolderId=props.getProperty(RPT_BRIDGE.DRIVE_FOLDER_PROPERTY);
  if (legacySourceFolderId) allowedFolderIds.add(String(legacySourceFolderId));
  props.getKeys().forEach(key=>{
    if (!key.startsWith('ERPT_DRIVE_FOLDER_')) return;
    const folderId=props.getProperty(key);
    if (folderId) allowedFolderIds.add(String(folderId));
  });

  const file=DriveApp.getFileById(id);
  const parents=file.getParents();
  while (parents.hasNext()) {
    if (allowedFolderIds.has(String(parents.next().getId()))) return file;
  }
  throw new Error('Fail tidak ditemui atau bukan dalam folder ERPT yang dibenarkan.');
}

/** Read lightweight Drive revision fields when the Advanced Drive v3 service is enabled. */
function getDriveMetadata_(file) {
  const fallback={
    fileId:file.getId(),
    revisionId:'',
    md5Checksum:'',
    modifiedTime:file.getLastUpdated().toISOString(),
    size:Number(file.getSize())
  };
  try {
    if (typeof Drive === 'undefined' || !Drive.Files || typeof Drive.Files.get !== 'function') return fallback;
    const metadata=Drive.Files.get(file.getId(),{
      fields:'id,headRevisionId,md5Checksum,modifiedTime,size'
    });
    return {
      fileId:String(metadata.id || file.getId()),
      revisionId:String(metadata.headRevisionId || ''),
      md5Checksum:String(metadata.md5Checksum || ''),
      modifiedTime:String(metadata.modifiedTime || fallback.modifiedTime),
      size:Number.isFinite(Number(metadata.size))?Number(metadata.size):fallback.size
    };
  } catch (error) {
    console.warn('Metadata lanjutan Google Drive tidak tersedia; hash kandungan akan digunakan.');
    return fallback;
  }
}

function driveMetadata_(payload) {
  const id=String(payload.fileId || '');
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) throw new Error('Google Drive file ID tidak sah.');
  return getDriveMetadata_(getAuthorizedErptDriveFile_(id));
}

/** Return private file bytes to the authenticated Cloudflare Worker bridge only. */
function driveGet_(payload) {
  const id=String(payload.fileId || '');
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) throw new Error('Google Drive file ID tidak sah.');
  const file=getAuthorizedErptDriveFile_(id);
  const blob=file.getBlob();
  const bytes=blob.getBytes();
  return {fileId:id,fileName:file.getName(),mimeType:file.getMimeType(),size:file.getSize(),base64:Utilities.base64Encode(bytes)};
}

function driveDelete_(payload) {
  const id=String(payload.fileId || '');
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) throw new Error('Google Drive file ID tidak sah.');
  const file=getAuthorizedErptDriveFile_(id);
  file.setTrashed(true);
  return {deleted:true,fileId:id};
}

function saveSource_(ss,source,records) {
  if(!source || !source.id || !Array.isArray(records)) throw new Error('Sumber RPT tidak lengkap.');
  const meta=Object.assign({},source); delete meta.rows;
  upsertJsonRow_(ss.getSheetByName('SOURCES'),1,2,String(source.id),meta);
  const sh=ss.getSheetByName('RECORDS');
  const existing=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,7).getDisplayValues():[];
  const kept=existing.filter(r=>String(r[1])!==String(source.id));
  replaceRows_(sh,kept);
  if(records.length) {
    const values=records.map(r=>[String(r.id),String(source.id),Number(r.level||source.level||1),String(r.subject||source.subject||''),Number(r.targetYear||source.targetYear||2027),Number(r.week||0),JSON.stringify(r)]);
    values.forEach(r=>{if(r[6].length>45000) throw new Error('Satu rekod RPT melebihi had sel Google Sheets.');});
    sh.getRange(sh.getLastRow()+1,1,values.length,7).setValues(values);
  }
}
function deleteSource_(ss,id) {
  deleteJsonRow_(ss.getSheetByName('SOURCES'),1,id);
  const sh=ss.getSheetByName('RECORDS');
  if(sh.getLastRow()<2) return;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,7).getDisplayValues().filter(r=>String(r[1])!==id);
  replaceRows_(sh,rows);
}
function deleteAllSources_(ss, expectedCount) {
  const sourceSheet = ss.getSheetByName('SOURCES');
  const recordSheet = ss.getSheetByName('RECORDS');
  const sources = readJsonRows_(sourceSheet, 1, 2);
  const sourceCount = sources.length;
  if (Number.isInteger(Number(expectedCount)) && sourceCount !== Number(expectedCount)) {
    return { conflict:true, currentCount:sourceCount };
  }
  let driveFilesTrashed = 0;
  let driveFileFailures = 0;
  sources.forEach(source => {
    if (!source.driveFileId) return;
    try {
      DriveApp.getFileById(String(source.driveFileId)).setTrashed(true);
      driveFilesTrashed += 1;
    } catch (error) {
      driveFileFailures += 1;
    }
  });
  const sourceIds = new Set(sources.map(source => String(source.id || '')));
  const recordRows = recordSheet.getLastRow() > 1
    ? recordSheet.getRange(2, 1, recordSheet.getLastRow() - 1, 7).getDisplayValues()
    : [];
  const keptRows = recordRows.filter(row => !sourceIds.has(String(row[1] || '')));
  const recordCount = recordRows.length - keptRows.length;
  if (sourceSheet.getLastRow() > 1) {
    sourceSheet.getRange(2, 1, sourceSheet.getLastRow() - 1, sourceSheet.getLastColumn()).clearContent();
  }
  replaceRows_(recordSheet, keptRows);
  audit_(ss, 'DELETE_ALL_SOURCES', sourceCount + ' arkib; ' + recordCount + ' rekod sumber');
  return { sourceCount:sourceCount, recordCount:recordCount, driveFilesTrashed:driveFilesTrashed, driveFileFailures:driveFileFailures };
}
function listRecords_(ss,filters) {
  const sh=ss.getSheetByName('RECORDS'); if(sh.getLastRow()<2) return [];
  const rows=sh.getRange(2,1,sh.getLastRow()-1,7).getDisplayValues();
  return rows.filter(r=>(!filters.sourceId||r[1]===filters.sourceId)&&(!filters.level||Number(r[2])===Number(filters.level))&&(!filters.subject||r[3]===filters.subject)&&(!filters.targetYear||Number(r[4])===Number(filters.targetYear))&&(filters.week===undefined||filters.week===''||Number(r[5])===Number(filters.week)))
    .map(r=>{try{return JSON.parse(r[6]);}catch(e){return null;}}).filter(Boolean);
}
function updateRecord_(ss,id,patch) {
  const sh=ss.getSheetByName('RECORDS'); if(sh.getLastRow()<2) return null;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,7).getDisplayValues();
  for(let i=0;i<rows.length;i++) if(rows[i][0]===id) {
    const current=JSON.parse(rows[i][6]); const next=Object.assign({},current,patch,{updatedAt:new Date().toISOString()});
    sh.getRange(i+2,3,1,5).setValues([[Number(next.level||1),String(next.subject||''),Number(next.targetYear||2027),Number(next.week||0),JSON.stringify(next)]]);
    return next;
  }
  return null;
}
function savePlan_(ss,plan) {
  if(!plan || !plan.id) throw new Error('Pelan RPT tidak lengkap.');
  const meta=Object.assign({},plan); const records=Array.isArray(meta.records)?meta.records:[]; delete meta.records;
  meta.recordCount=records.length;
  const metaSheet=ss.getSheetByName('PLANS');
  const json=JSON.stringify(meta); if(json.length>45000) throw new Error('Metadata RPT melebihi had sel.');
  const metaRows=metaSheet.getLastRow()>1?metaSheet.getRange(2,1,metaSheet.getLastRow()-1,5).getDisplayValues():[];
  let found=false;
  for(let i=0;i<metaRows.length;i++) if(metaRows[i][0]===String(plan.id)) {
    metaSheet.getRange(i+2,2,1,4).setValues([[Number(plan.targetYear||2027),Number(plan.level||1),String(plan.subject||''),json]]); found=true; break;
  }
  if(!found) metaSheet.appendRow([String(plan.id),Number(plan.targetYear||2027),Number(plan.level||1),String(plan.subject||''),json]);
  const rowsSheet=ss.getSheetByName('PLAN_ROWS');
  const existing=rowsSheet.getLastRow()>1?rowsSheet.getRange(2,1,rowsSheet.getLastRow()-1,4).getDisplayValues():[];
  replaceRows_(rowsSheet,existing.filter(r=>r[0]!==String(plan.id)));
  const rowValues=records.map((r,i)=>[String(plan.id),String(r.id||('plan-row-'+i)),Number(r.rowIndex??i),JSON.stringify(r)]);
  rowValues.forEach(r=>{if(r[3].length>45000) throw new Error('Satu baris RPT melebihi had sel Google Sheets.');});
  if(rowValues.length) rowsSheet.getRange(rowsSheet.getLastRow()+1,1,rowValues.length,4).setValues(rowValues);
}
function listPlans_(ss,filters) {
  const meta=readJsonRows_(ss.getSheetByName('PLANS'),1,5);
  const rows=ss.getSheetByName('PLAN_ROWS');
  const counts={};
  if(rows.getLastRow()>1) rows.getRange(2,1,rows.getLastRow()-1,1).getDisplayValues().forEach(r=>counts[r[0]]=(counts[r[0]]||0)+1);
  return meta.filter(p=>(!filters.level||Number(p.level)===Number(filters.level))&&(!filters.subject||p.subject===filters.subject)&&(!filters.targetYear||Number(p.targetYear)===Number(filters.targetYear)))
    .map(p=>({...p,recordCount:counts[p.id]||Number(p.recordCount||0)}));
}
function getPlan_(ss,id) {
  if(!id) return null;
  const plan=findJsonRow_(ss.getSheetByName('PLANS'),1,5,id); if(!plan) return null;
  const sh=ss.getSheetByName('PLAN_ROWS'); plan.records=[];
  if(sh.getLastRow()>1) sh.getRange(2,1,sh.getLastRow()-1,4).getDisplayValues().filter(r=>r[0]===id)
    .sort((a,b)=>Number(a[2])-Number(b[2])).forEach(r=>{try{plan.records.push(JSON.parse(r[3]));}catch(e){}});
  plan.recordCount=plan.records.length;
  return plan;
}
function updatePlanRecord_(ss,planId,recordId,patch) {
  const sh=ss.getSheetByName('PLAN_ROWS'); if(sh.getLastRow()<2) return null;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,4).getDisplayValues();
  for(let i=0;i<rows.length;i++) if(rows[i][0]===planId && rows[i][1]===recordId) {
    const record=Object.assign({},JSON.parse(rows[i][3]),patch,{updatedAt:new Date().toISOString()});
    sh.getRange(i+2,4).setValue(JSON.stringify(record));
    const meta=findJsonRow_(ss.getSheetByName('PLANS'),1,5,planId);
    if(meta){meta.updatedAt=new Date().toISOString();const json=JSON.stringify(meta);const ms=ss.getSheetByName('PLANS');const ids=ms.getRange(2,1,ms.getLastRow()-1,1).getDisplayValues();for(let j=0;j<ids.length;j++)if(ids[j][0]===planId){ms.getRange(j+2,5).setValue(json);break;}}
    return record;
  }
  return null;
}

function updatePlanRecords_(ss,planId,updates) {
  if(!planId || !Array.isArray(updates)) throw new Error('Permintaan simpan pukal tidak sah.');
  if(updates.length>500) throw new Error('Maksimum 500 rekod boleh disimpan sekali gus.');
  const updateMap={};
  updates.forEach(item=>{ if(item && item.id) updateMap[String(item.id)]=item; });
  const sh=ss.getSheetByName('PLAN_ROWS'); if(sh.getLastRow()<2) return [];
  const rows=sh.getRange(2,1,sh.getLastRow()-1,4).getDisplayValues();
  const now=new Date().toISOString(); const saved=[]; let changed=false;
  for(let i=0;i<rows.length;i++) {
    if(rows[i][0]!==planId) continue;
    const patch=updateMap[String(rows[i][1])]; if(!patch) continue;
    const record=Object.assign({},JSON.parse(rows[i][3]),patch,{updatedAt:now});
    const json=JSON.stringify(record);
    if(json.length>45000) throw new Error('Satu baris RPT melebihi had sel Google Sheets.');
    rows[i][3]=json; saved.push(record); changed=true;
  }
  if(!changed) return [];
  sh.getRange(2,1,rows.length,4).setValues(rows);
  const meta=findJsonRow_(ss.getSheetByName('PLANS'),1,5,planId);
  if(meta){meta.updatedAt=now;const json=JSON.stringify(meta);const ms=ss.getSheetByName('PLANS');const ids=ms.getRange(2,1,ms.getLastRow()-1,1).getDisplayValues();for(let j=0;j<ids.length;j++)if(ids[j][0]===planId){ms.getRange(j+2,5).setValue(json);break;}}
  audit_(ss,'BULK_EDIT_PLAN_RECORDS',planId+':'+saved.length+' rekod');
  return saved;
}

function deletePlan_(ss,id) {
  deleteJsonRow_(ss.getSheetByName('PLANS'),1,id);
  const sh=ss.getSheetByName('PLAN_ROWS'); if(sh.getLastRow()<2)return;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,4).getDisplayValues().filter(r=>r[0]!==id);
  replaceRows_(sh,rows);
}

function upsertJsonRow_(sh,keyCol,jsonCol,id,obj) {
  const json=JSON.stringify(obj); if(json.length>45000) throw new Error('Rekod melebihi had saiz satu sel Google Sheets.');
  const last=sh.getLastRow();
  if(last>1) {
    const ids=sh.getRange(2,keyCol,last-1,1).getDisplayValues();
    for(let i=0;i<ids.length;i++) if(String(ids[i][0])===id) {sh.getRange(i+2,jsonCol).setValue(json); return;}
  }
  const row=new Array(sh.getLastColumn()).fill(''); row[keyCol-1]=id; row[jsonCol-1]=json; sh.appendRow(row);
}
function deleteJsonRow_(sh,keyCol,id) {
  if(sh.getLastRow()<2) return;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,sh.getLastColumn()).getDisplayValues().filter(r=>String(r[keyCol-1])!==id);
  replaceRows_(sh,rows);
}
function replaceRows_(sh,rows) {
  if(sh.getLastRow()>1) sh.getRange(2,1,sh.getLastRow()-1,sh.getLastColumn()).clearContent();
  if(rows.length) sh.getRange(2,1,rows.length,sh.getLastColumn()).setValues(rows);
}
function audit_(ss,action,detail) { ss.getSheetByName('AUDIT').appendRow([new Date().toISOString(),action,detail]); }
function readAudit_(ss,limit) {
  const sh=ss.getSheetByName('AUDIT'); if(sh.getLastRow()<2) return [];
  return sh.getRange(2,1,sh.getLastRow()-1,3).getDisplayValues().slice(-Math.max(1,limit)).reverse().map(r=>({at:r[0],action:r[1],detail:r[2]}));
}

function exportBackup_(ss) {
  const settings=readSettings_(ss), calendar=readCalendar_(ss);
  const sources=readJsonRows_(ss.getSheetByName('SOURCES'),1,2);
  const records=listRecords_(ss,{});
  const planMeta=readJsonRows_(ss.getSheetByName('PLANS'),1,5);
  const plans=planMeta.map(p=>getPlan_(ss,String(p.id))).filter(Boolean);
  return {version:1,exportedAt:new Date().toISOString(),settings,calendar,sources,records,plans,audit:readAudit_(ss,1000)};
}


function isSingleStartDate_(value) {
  const text=String(value == null ? '' : value).trim();
  if(!text) return false;
  const matches=text.match(/\b(?:\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{4}-\d{1,2}-\d{1,2})\b/g) || [];
  return new Set(matches).size===1;
}
function isIncompleteWeekRow_(record) {
  if(!record) return false;
  const w=record.week != null && record.week !== '' ? record.week : record.originalWeek;
  if(w == null || w === '' || !isFinite(Number(w)) || Number(w)<1) return false;
  return isSingleStartDate_(record.dates) || isSingleStartDate_(record.targetDates);
}
function cleanupIncompleteWeekRows_(ss) {
  // Legacy date formats are not a validity condition. Never delete source or plan rows by date.
  return {removedSourceRows:0,removedPlanRows:0,totalRemoved:0,disabled:true};
}

function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
