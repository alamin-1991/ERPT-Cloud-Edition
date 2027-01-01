import test from 'node:test';
import assert from 'node:assert/strict';
import {
  contentHash,
  getCachedPreview,
  getCachedTemplate,
  getPreviewQueueState,
  invalidateCachedTemplate,
  PreviewQueueBusyError,
  runSerializedPreview,
  setCachedPreview
} from '../server/services/rpt-preview-cache.js';

function previewKey({ plan, templateHash = 'template-v1', settings = {}, calendar = {}, sourceRecords = [] }) {
  return contentHash(JSON.stringify({ templateHash, plan, settings, calendar, sourceRecords }));
}

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test('repeated opens for the same RPT share one in-flight preview job', async () => {
  const key = previewKey({ plan:{ id:'repeat-rpt', records:[{ id:'r1', activity:'asal' }] } });
  const gate = deferred();
  let calls = 0;
  const task = async () => { calls++; await gate.promise; return { planId:'repeat-rpt', rows:151 }; };
  const first = runSerializedPreview(key, task);
  const second = runSerializedPreview(key, task);
  const third = runSerializedPreview(key, task);
  assert.equal(first, second);
  assert.equal(second, third);
  gate.resolve();
  assert.deepEqual(await Promise.all([first, second, third]), [
    { planId:'repeat-rpt', rows:151 },
    { planId:'repeat-rpt', rows:151 },
    { planId:'repeat-rpt', rows:151 }
  ]);
  assert.equal(calls, 1);
});

test('ten different RPTs opened sequentially retain separate cache results', async () => {
  for (let index = 0; index < 10; index++) {
    const plan = { id:`sequential-rpt-${index}`, records:[{ id:`row-${index}`, activity:`RPT ${index}` }] };
    const key = previewKey({ plan });
    const result = await runSerializedPreview(key, async () => ({ planId:plan.id, rows:[plan.records[0].activity] }));
    setCachedPreview(key, result);
  }
  for (let index = 0; index < 10; index++) {
    const plan = { id:`sequential-rpt-${index}`, records:[{ id:`row-${index}`, activity:`RPT ${index}` }] };
    assert.deepEqual(getCachedPreview(previewKey({ plan }))?.rows, [`RPT ${index}`]);
  }
});

test('several different RPT previews run concurrently but ExcelJS tasks stay serialized', async () => {
  let active = 0;
  let maximumActive = 0;
  const run = id => runSerializedPreview(previewKey({ plan:{ id } }), async () => {
    active++;
    maximumActive = Math.max(maximumActive, active);
    await new Promise(resolve => setTimeout(resolve, 4));
    active--;
    return { planId:id };
  });
  assert.deepEqual(await Promise.all(['a','b','c','d'].map(run)), [
    { planId:'a' }, { planId:'b' }, { planId:'c' }, { planId:'d' }
  ]);
  assert.equal(maximumActive, 1);
});

test('Bahasa Melayu, PJPK and Bahasa Inggeris large record fixtures remain isolated', async () => {
  const fixtures = [
    { id:'bm-213', subject:'Bahasa Melayu', records:Array.from({ length:213 }, (_,i)=>({ id:`bm-${i}`, activity:`BM ${i}` })) },
    { id:'pjpk-88', subject:'PJPK', records:Array.from({ length:88 }, (_,i)=>({ id:`pjpk-${i}`, pjpkLesson:`PJPK ${i}` })) },
    { id:'bi-160', subject:'Bahasa Inggeris', records:Array.from({ length:160 }, (_,i)=>({ id:`bi-${i}`, activity:`English ${i}` })) }
  ];
  const outputs = await Promise.all(fixtures.map(plan => runSerializedPreview(previewKey({ plan }), async () => ({
    planId:plan.id,
    subject:plan.subject,
    recordCount:plan.records.length,
    firstRecord:plan.records[0].activity || plan.records[0].pjpkLesson
  }))));
  assert.deepEqual(outputs.map(result=>[result.subject,result.recordCount]), [
    ['Bahasa Melayu',213], ['PJPK',88], ['Bahasa Inggeris',160]
  ]);
  assert.deepEqual(outputs.map(result=>result.planId), fixtures.map(plan=>plan.id));
});

test('RPT edits and template, settings or calendar changes generate a new cache key', () => {
  const original = { plan:{ id:'update-rpt', records:[{ id:'r1', activity:'asal' }] } };
  const variants = [
    { ...original, plan:{ ...original.plan, records:[{ id:'r1', activity:'dikemas kini' }] } },
    { ...original, templateHash:'template-v2' },
    { ...original, settings:{ schoolName:'Sekolah Baharu' } },
    { ...original, calendar:{ year:2028, weeks:[{ week:1 }] } }
  ];
  const oldKey = previewKey(original);
  setCachedPreview(oldKey, { planId:'update-rpt', preview:'old' });
  for (const variant of variants) {
    const nextKey = previewKey(variant);
    assert.notEqual(nextKey, oldKey);
    assert.equal(getCachedPreview(nextKey), null);
  }
  assert.equal(getCachedPreview(oldKey).preview, 'old');
});

test('a failed preview does not block later queue jobs', async () => {
  const failingKey = previewKey({ plan:{ id:'fail-first' } });
  const nextKey = previewKey({ plan:{ id:'run-after-failure' } });
  await assert.rejects(runSerializedPreview(failingKey, async () => { throw new Error('mock ExcelJS failure'); }), /mock ExcelJS failure/);
  assert.deepEqual(await runSerializedPreview(nextKey, async () => ({ ok:true })), { ok:true });
  assert.equal(getPreviewQueueState().pending, 0);
});

test('preview cache evicts the least recently used item at its fixed limit', () => {
  const keys = Array.from({ length:25 }, (_,i)=>contentHash(`lru-preview-${i}`));
  for (let index = 0; index < 24; index++) setCachedPreview(keys[index], { index });
  assert.equal(getCachedPreview(keys[0]).index, 0); // Make item 0 most recently used.
  setCachedPreview(keys[24], { index:24 });
  assert.equal(getCachedPreview(keys[0]).index, 0);
  assert.equal(getCachedPreview(keys[1]), null);
  assert.equal(getCachedPreview(keys[24]).index, 24);
});

test('template cache expires by TTL and bounds retained Drive IDs', async () => {
  const realNow = Date.now;
  let now = 1_900_000_000_000;
  Date.now = () => now;
  try {
    let version = 0;
    const load = async () => ({ version:++version });
    for (let index = 0; index < 8; index++) {
      await getCachedTemplate(`stress-template-${index}`, load);
    }
    await getCachedTemplate('stress-template-0', load); // LRU touch.
    await getCachedTemplate('stress-template-8', load); // Evicts template 1.
    const readsBeforeReload = version;
    await getCachedTemplate('stress-template-1', load);
    assert.equal(version, readsBeforeReload + 1);

    const ttlId = 'stress-template-ttl';
    invalidateCachedTemplate(ttlId);
    const initial = await getCachedTemplate(ttlId, load);
    now += 60_001;
    const renewed = await getCachedTemplate(ttlId, load);
    assert.equal(renewed.version, initial.version + 1);
  } finally {
    Date.now = realNow;
  }
});

test('queue rejects excess distinct jobs with a controlled busy error and accepts same-key joins', async () => {
  const gate = deferred();
  const started = deferred();
  const firstKey = previewKey({ plan:{ id:'queue-active' } });
  const first = runSerializedPreview(firstKey, async () => { started.resolve(); await gate.promise; return 'done'; });
  await started.promise;
  const queued = [];
  for (let index = 1; index < getPreviewQueueState().limit; index++) {
    queued.push(runSerializedPreview(previewKey({ plan:{ id:`queue-${index}` } }), async () => index));
  }
  assert.equal(runSerializedPreview(firstKey, async () => 'duplicate'), first);
  assert.throws(
    () => runSerializedPreview(previewKey({ plan:{ id:'queue-overflow' } }), async () => 'never'),
    error => error instanceof PreviewQueueBusyError && error.statusCode === 429 && /cuba semula/i.test(error.message)
  );
  assert.equal(getPreviewQueueState().pending, getPreviewQueueState().limit);
  gate.resolve();
  await Promise.all([first, ...queued]);
  assert.deepEqual(getPreviewQueueState(), { active:0, pending:0, limit:8 });
});

test('template invalidation during a pending load cannot restore or remove a newer cache entry', async () => {
  const fileId = 'template-invalidation-race';
  invalidateCachedTemplate(fileId);
  const oldGate = deferred();
  const oldRequest = getCachedTemplate(fileId, () => oldGate.promise);
  invalidateCachedTemplate(fileId);
  const current = await getCachedTemplate(fileId, async () => ({ version:'new' }));
  oldGate.resolve({ version:'old' });
  await oldRequest;
  assert.equal(current.version, 'new');
  assert.equal((await getCachedTemplate(fileId, async () => ({ version:'unexpected' }))).version, 'new');
});

test('server template cache isolates revisions and invalidates every revision for an uploaded File ID',async()=>{
  const fileId='template-file-revision-guard';
  let oldLoads=0;
  let newLoads=0;
  const old=await getCachedTemplate(`${fileId}::revision-a`,async()=>{oldLoads++;return {version:'revision-a'};});
  const current=await getCachedTemplate(`${fileId}::revision-b`,async()=>{newLoads++;return {version:'revision-b'};});
  assert.equal(old.version,'revision-a');
  assert.equal(current.version,'revision-b');
  assert.equal(oldLoads,1);
  assert.equal(newLoads,1);

  invalidateCachedTemplate(fileId);
  await getCachedTemplate(`${fileId}::revision-a`,async()=>{oldLoads++;return {version:'revision-a-reloaded'};});
  await getCachedTemplate(`${fileId}::revision-b`,async()=>{newLoads++;return {version:'revision-b-reloaded'};});
  assert.equal(oldLoads,2);
  assert.equal(newLoads,2);
});
