import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const arg=(name,fallback='')=>{const i=process.argv.indexOf(`--${name}`);return i>=0?process.argv[i+1]||fallback:fallback;};
const root=path.resolve(arg('root','.'));
const manifestPath=path.resolve(arg('manifest',path.join(root,'private-cloudflare-migration','r2-manifest.json')));
const bridgeUrl=process.env.GAS_BRIDGE_URL||'';
const bridgeSecret=process.env.GAS_BRIDGE_SECRET||'';
const database=arg('database','erpt-cloud-db');
if(!bridgeUrl||!bridgeSecret) throw new Error('Tetapkan GAS_BRIDGE_URL dan GAS_BRIDGE_SECRET dalam sesi PowerShell sebelum menjalankan migrasi.');
const manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
if(!Array.isArray(manifest)||!manifest.length) throw new Error('Manifest fail lama kosong atau tidak sah.');
async function bridge(action,payload){
  const response=await fetch(bridgeUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,secret:bridgeSecret,payload})});
  if(!response.ok) throw new Error(`Apps Script Bridge HTTP ${response.status}`);
  const json=await response.json(); if(!json.ok) throw new Error(json.error||'Bridge gagal'); return json.data;
}
function sqlQuote(value){return `'${String(value).replace(/'/g,"''")}'`;}
function wrangler(sql){
  const result=spawnSync('npx',['wrangler','d1','execute',database,'--remote','--command',sql],{cwd:root,stdio:'inherit',shell:process.platform==='win32'});
  if(result.status!==0) throw new Error('Arahan kemas kini D1 gagal. Hentikan migrasi dan semak database.');
}
const mapping=[];
for(let i=0;i<manifest.length;i++){
  const item=manifest[i];
  const local=path.resolve(root,item.localPath);
  if(!local.startsWith(root+path.sep)) throw new Error(`Laluan fail di luar folder projek: ${item.localPath}`);
  const bytes=await fs.readFile(local);
  const folder=item.key.startsWith('templates/')?'templates':item.key.startsWith('legacy/exports/')?'exports':'sources';
  const saved=await bridge('driveUpload',{fileName:`${String(i+1).padStart(3,'0')}__${path.basename(item.localPath)}`,mimeType:mimeFromName(item.localPath),folder,base64:bytes.toString('base64')});
  mapping.push({key:item.key,localPath:item.localPath,fileId:saved.fileId,fileName:saved.fileName,size:bytes.length});
  console.log(`[${i+1}/${manifest.length}] ${item.localPath} -> Google Drive`);
  if(item.key.startsWith('legacy/uploads/sources/')){
    const key=sqlQuote(item.key), id=sqlQuote(saved.fileId), url=sqlQuote(saved.fileUrl||'');
    const sql=`UPDATE sources SET json=json_set(json,'$.originalStorage','google-drive','$.driveFileId',${id},'$.originalFileUrl',${url},'$.storedFilePath',NULL) WHERE json_extract(json,'$.storedFilePath')=${key};`;
    wrangler(sql);
  }
  if(item.key.startsWith('templates/') && /Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered\.xlsx$/i.test(item.localPath)){
    const id=sqlQuote(saved.fileId), name=sqlQuote(path.basename(item.localPath));
    wrangler(`UPDATE app_meta SET value=json_set(value,'$.templateDriveFileId',${id},'$.templateName',${name}) WHERE key='settings';`);
  }
}
const out=path.join(path.dirname(manifestPath),'google-drive-migration-map.private.json');
await fs.writeFile(out,JSON.stringify({createdAt:new Date().toISOString(),files:mapping},null,2),'utf8');
console.log(`Selesai. Peta fail peribadi disimpan: ${out}`);
function mimeFromName(name){
 const ext=path.extname(name).toLowerCase();
 return ({'.pdf':'application/pdf','.doc':'application/msword','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.xls':'application/vnd.ms-excel','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','.csv':'text/csv','.zip':'application/zip'})[ext]||'application/octet-stream';
}
