import fs from 'node:fs/promises';
import path from 'node:path';
import { buildRPTPreviewFromBuffer, buildRPTWorkbookFromBuffer } from './template-exporter-core.js';

/** Node adapter for existing server exports; layout logic lives in the shared core. */
export async function exportRPTTemplate({ templateFile, exportDir, plan, settings = {}, calendar = null, sourceRecords = [] }) {
  await fs.mkdir(exportDir,{recursive:true});
  let templateBuffer;
  if(templateFile) {
    const templateReadStartedAt=Date.now();
    console.log('[ERPT_PREVIEW] template.read:start');
    templateBuffer=await fs.readFile(templateFile);
    console.log('[ERPT_PREVIEW] template.read:done',{bytes:templateBuffer.length,elapsedMs:Date.now()-templateReadStartedAt});
  }
  const result=await buildRPTWorkbookFromBuffer({templateBuffer,plan,settings,calendar,sourceRecords});
  const filePath=path.join(exportDir,result.fileName);
  await fs.writeFile(filePath,result.buffer);
  console.log('[ERPT_PREVIEW] workbook.fileWrite:done',{bytes:result.buffer.length});
  return {...result,filePath};
}

/** Node adapter for server preview consumers such as DOCX export. */
export async function previewRPTTemplate({ templateFile, plan, settings = {}, calendar = null, sourceRecords = [] }) {
  let templateBuffer;
  if(templateFile) {
    const templateReadStartedAt=Date.now();
    console.log('[ERPT_PREVIEW] template.read:start');
    templateBuffer=await fs.readFile(templateFile);
    console.log('[ERPT_PREVIEW] template.read:done',{bytes:templateBuffer.length,elapsedMs:Date.now()-templateReadStartedAt});
  }
  const result=await buildRPTPreviewFromBuffer({templateBuffer,plan,settings,calendar,sourceRecords});
  return result.preview;
}
