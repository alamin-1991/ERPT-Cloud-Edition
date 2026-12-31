import test from 'node:test';
import assert from 'node:assert/strict';
import { api } from '../client/src/api.js';
import {
  enqueuePreviewRequest,
  getPreviewRequestQueueState,
  PreviewRequestSupersededError
} from '../client/src/preview-request-queue.js';
import { makeBrowserPreviewCacheKey } from '../client/src/rpt-preview-client.js';

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test('browser queue holds one request and keeps only the most recent waiting RPT', async () => {
  const gate = deferred();
  const started = deferred();
  const order = [];
  const first = enqueuePreviewRequest(async () => { order.push('active'); started.resolve(); await gate.promise; return 'active-result'; });
  await started.promise;
  const stalePending = enqueuePreviewRequest(async () => { order.push('stale'); return 'stale-result'; });
  const latest = enqueuePreviewRequest(async () => { order.push('latest'); return 'latest-result'; });
  await assert.rejects(stalePending, PreviewRequestSupersededError);
  assert.deepEqual(getPreviewRequestQueueState(), { active:true, pending:true });
  gate.resolve();
  assert.deepEqual(await Promise.all([first, latest]), ['active-result','latest-result']);
  assert.deepEqual(order, ['active','latest']);
  assert.deepEqual(getPreviewRequestQueueState(), { active:false, pending:false });
});

test('a failed active preview does not block the newest browser request', async () => {
  const gate = deferred();
  const active = enqueuePreviewRequest(async () => { await gate.promise; throw new Error('ExcelJS failed'); });
  const next = enqueuePreviewRequest(async () => 'next RPT loaded');
  gate.resolve();
  await assert.rejects(active, /ExcelJS failed/);
  assert.equal(await next, 'next RPT loaded');
  assert.deepEqual(getPreviewRequestQueueState(), { active:false, pending:false });
});

test('API errors retain HTTP 429 status and the server busy message', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error:'Preview queue full.' }), {
    status:429,
    headers:{ 'content-type':'application/json' }
  });
  try {
    await assert.rejects(api('/plans/mock/preview'), error => error.status === 429 && error.message === 'Preview queue full.');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('browser preview cache key changes for RPT, records, template, settings and calendar', () => {
  const data={
    plan:{id:'browser-plan-a',records:[{id:'row-1',activity:'asal'}]},
    settings:{schoolName:'Sekolah A'},
    calendar:{year:2027,weeks:[{week:1}]},
    sourceRecords:[]
  };
  const key=makeBrowserPreviewCacheKey(data,'template-hash-a');
  assert.notEqual(makeBrowserPreviewCacheKey({...data,plan:{...data.plan,id:'browser-plan-b'}},'template-hash-a'),key);
  assert.notEqual(makeBrowserPreviewCacheKey({...data,plan:{...data.plan,records:[{id:'row-1',activity:'edit'}]}},'template-hash-a'),key);
  assert.notEqual(makeBrowserPreviewCacheKey({...data,settings:{schoolName:'Sekolah B'}},'template-hash-a'),key);
  assert.notEqual(makeBrowserPreviewCacheKey({...data,calendar:{year:2028,weeks:[]}},'template-hash-a'),key);
  assert.notEqual(makeBrowserPreviewCacheKey(data,'template-hash-b'),key);
});
