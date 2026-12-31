import { api } from './api.js';
import { enqueuePreviewRequest } from './preview-request-queue.js';

let worker=null;
let nextRequestId=0;
const pending=new Map();
const browserPreviewCache=new Map();
const BROWSER_PREVIEW_CACHE_LIMIT=4;
const WORKER_TIMEOUT_MS=60_000;

export function makeBrowserPreviewCacheKey(data,templateHash) {
  return `${String(templateHash||'')}:${JSON.stringify({
    plan:data.plan,
    settings:data.settings||{},
    calendar:data.calendar||null,
    sourceRecords:data.sourceRecords||[]
  })}`;
}

function getBrowserPreview(key) {
  const value=browserPreviewCache.get(key);
  if(!value) return null;
  browserPreviewCache.delete(key);
  browserPreviewCache.set(key,value);
  return value;
}

function setBrowserPreview(key,value) {
  browserPreviewCache.delete(key);
  browserPreviewCache.set(key,value);
  while(browserPreviewCache.size>BROWSER_PREVIEW_CACHE_LIMIT) browserPreviewCache.delete(browserPreviewCache.keys().next().value);
}

function clearWorker(error) {
  worker?.terminate();
  worker=null;
  for(const [requestId,job] of pending) {
    pending.delete(requestId);
    clearTimeout(job.timer);
    job.reject(error);
  }
}

function getWorker() {
  if(worker) return worker;
  const instance=new Worker(new URL('./workers/rpt-preview.worker.js',import.meta.url),{type:'module'});
  instance.addEventListener('message',event=>{
    const message=event.data||{};
    const job=pending.get(message.requestId);
    if(!job) return;
    pending.delete(message.requestId);
    clearTimeout(job.timer);
    if(message.ok) job.resolve(message);
    else job.reject(new Error(message.error||'Preview RPT gagal dibina dalam Web Worker.'));
  });
  instance.addEventListener('error',event=>clearWorker(new Error(event.message||'Web Worker preview berhenti tanpa hasil.')));
  worker=instance;
  return instance;
}

export function requestBrowserRPTPreview(planId) {
  return enqueuePreviewRequest(async()=>{
    const dataStartedAt=performance.now();
    const data=await api(`/plans/${encodeURIComponent(planId)}/preview-data`);
    console.info('[ERPT_PREVIEW_BROWSER] plan.data:ready',{planId,records:Number(data.plan?.records?.length||0),elapsedMs:Math.round(performance.now()-dataStartedAt)});
    const templateStartedAt=performance.now();
    const response=await api('/templates/active/binary');
    const templateHash=response.headers.get('x-template-hash')||'';
    const templateBuffer=await response.arrayBuffer();
    console.info('[ERPT_PREVIEW_BROWSER] template.buffer:ready',{bytes:templateBuffer.byteLength,hash:templateHash.slice(0,12),elapsedMs:Math.round(performance.now()-templateStartedAt)});
    const cacheKey=makeBrowserPreviewCacheKey(data,templateHash);
    const cached=getBrowserPreview(cacheKey);
    if(cached) return cached;
    const requestId=`preview-${++nextRequestId}`;
    const workerStartedAt=performance.now();
    const result=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{
        if(!pending.has(requestId)) return;
        clearWorker(new Error('Preview RPT melebihi masa 60 saat dalam Web Worker. Cuba RPT lain atau tekan Cuba semula.'));
      },WORKER_TIMEOUT_MS);
      pending.set(requestId,{resolve,reject,timer});
      try {
        getWorker().postMessage({
          requestId,
          templateBuffer,
          plan:data.plan,
          settings:data.settings,
          calendar:data.calendar,
          sourceRecords:data.sourceRecords
        },[templateBuffer]);
      } catch(error) {
        pending.delete(requestId);
        clearTimeout(timer);
        reject(error);
      }
    });
    console.info('[ERPT_PREVIEW_BROWSER] worker.preview:done',{planId,rows:Number(result.preview?.rows?.length||0),elapsedMs:Math.round(performance.now()-workerStartedAt)});
    setBrowserPreview(cacheKey,result);
    return result;
  });
}
