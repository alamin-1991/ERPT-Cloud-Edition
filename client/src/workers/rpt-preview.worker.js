import { buildRPTPreviewFromBuffer } from '../../../server/services/template-exporter-core.js';

export async function processPreviewJob(message) {
  const result=await buildRPTPreviewFromBuffer({
    templateBuffer:message.templateBuffer,
    plan:message.plan,
    settings:message.settings||{},
    calendar:message.calendar||null,
    sourceRecords:message.sourceRecords||[]
  });
  const bytes=result.buffer instanceof Uint8Array ? result.buffer : new Uint8Array(result.buffer);
  const xlsxBuffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  return {
    requestId:message.requestId,
    plan:{ id:message.plan.id,title:message.plan.title,level:message.plan.level,subject:message.plan.subject,targetYear:message.plan.targetYear,sourceYear:message.plan.sourceYear,processMode:message.plan.processMode,sourceId:message.plan.sourceId,recordCount:message.plan.recordCount||message.plan.records?.length||0,status:message.plan.status },
    preview:result.preview,
    xlsxBuffer,
    fileName:result.fileName
  };
}

const workerScope=globalThis.self;
if(workerScope?.addEventListener) {
  let queue=Promise.resolve();
  workerScope.addEventListener('message',event=>{
    const message=event.data||{};
    const process=async()=>{
      try {
        const result=await processPreviewJob(message);
        workerScope.postMessage({ok:true,...result},[result.xlsxBuffer]);
      } catch(error) {
        workerScope.postMessage({ok:false,requestId:message.requestId,error:error?.message||'Preview RPT gagal dibina.'});
      }
    };
    queue=queue.then(process,process);
  });
}
