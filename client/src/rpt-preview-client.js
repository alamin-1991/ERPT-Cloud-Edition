import { api } from './api.js';
import { enqueuePreviewRequest } from './preview-request-queue.js';

let worker=null;
let nextRequestId=0;
const pending=new Map();
const browserPreviewCache=new Map();
const BROWSER_PREVIEW_CACHE_LIMIT=4;
const WORKER_TIMEOUT_MS=60_000;

const TEMPLATE_DB_NAME = 'erpt-template-cache';
const TEMPLATE_DB_VERSION = 1;
const TEMPLATE_STORE_NAME = 'templates';

function openTemplateDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('IndexedDB tidak tersedia.'));
      return;
    }

    const request = indexedDB.open(
      TEMPLATE_DB_NAME,
      TEMPLATE_DB_VERSION
    );

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(TEMPLATE_STORE_NAME)) {
        db.createObjectStore(TEMPLATE_STORE_NAME, {
          keyPath: 'version'
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getStoredTemplate(version) {
  const db = await openTemplateDatabase();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(
        TEMPLATE_STORE_NAME,
        'readonly'
      );

      const request = transaction
        .objectStore(TEMPLATE_STORE_NAME)
        .get(version);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

async function saveStoredTemplate(version, hash, buffer) {
  const db = await openTemplateDatabase();

  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(
        TEMPLATE_STORE_NAME,
        'readwrite'
      );

      transaction.objectStore(TEMPLATE_STORE_NAME).put({
        version,
        hash,
        buffer: buffer.slice(0),
        savedAt: Date.now()
      });

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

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

const templateStartedAt = performance.now();
const templateVersion = String(data.templateVersion || '');
let templateBuffer = null;
let templateHash = '';

if (templateVersion) {
  try {
    const stored = await getStoredTemplate(templateVersion);

    if (stored?.buffer && stored?.hash) {
      templateBuffer = stored.buffer.slice(0);
      templateHash = stored.hash;

      console.info('[ERPT_PREVIEW_BROWSER] template.indexedDB:hit', {
        hash: templateHash.slice(0, 12)
      });
    }
  } catch (error) {
    console.warn(
      '[ERPT_PREVIEW_BROWSER] template.indexedDB:read-failed',
      error.message
    );
  }
}

if (!templateBuffer) {
  const response = await api('/templates/active/binary');

  if (!response.ok) {
    throw new Error('Template sekolah gagal dimuat turun.');
  }

  templateHash = response.headers.get('x-template-hash') || '';
  templateBuffer = await response.arrayBuffer();

  if (templateVersion && templateHash) {
    try {
      await saveStoredTemplate(
        templateVersion,
        templateHash,
        templateBuffer
      );

      console.info('[ERPT_PREVIEW_BROWSER] template.indexedDB:saved');
    } catch (error) {
      console.warn(
        '[ERPT_PREVIEW_BROWSER] template.indexedDB:save-failed',
        error.message
      );
    }
  }
}

console.info('[ERPT_PREVIEW_BROWSER] template.buffer:ready', {
  bytes: templateBuffer.byteLength,
  hash: templateHash.slice(0, 12),
  elapsedMs: Math.round(performance.now() - templateStartedAt)
});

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
