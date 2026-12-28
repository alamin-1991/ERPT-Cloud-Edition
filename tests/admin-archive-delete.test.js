import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LocalStore } from '../server/storage/local-store.js';

async function createStore(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'rpt-archive-delete-'));
  t.after(() => fs.rm(root, { recursive:true, force:true }));
  const calendarFile = path.resolve('server/data/takwim-johor-2027.json');
  const calendar = JSON.parse(await fs.readFile(calendarFile, 'utf8'));
  const dbFile = path.join(root, 'local-db.json');
  await fs.writeFile(dbFile, JSON.stringify({
    version:2,
    settings:{ subjects:['Sains'], targetYear:2027 },
    calendar,
    calendars:{'2027':calendar},
    sources:[
      {id:'source-1',fileName:'sains-t1.docx',recordCount:2,storedFilePath:'uploads/sources/source-1.docx'},
      {id:'source-2',fileName:'sains-t2.pdf',recordCount:1,storedFilePath:'uploads/sources/source-2.pdf'}
    ],
    records:[
      {id:'record-1',sourceId:'source-1',week:1},
      {id:'record-2',sourceId:'source-1',week:2},
      {id:'record-3',sourceId:'source-2',week:1},
      {id:'orphan-record',sourceId:'legacy-source',week:9}
    ],
    plans:[{id:'plan-1',title:'RPT Sains T1',records:[{id:'plan-record-1',week:1}]}],
    audit:[]
  }));
  return new LocalStore(dbFile, calendarFile).init();
}

test('padam semua arkib memadam sumber dan rekod berkaitan sahaja, bukan pelan RPT', async t => {
  const store = await createStore(t);
  const result = await store.deleteAllSources(2);
  assert.deepEqual(result, { sourceCount:2, recordCount:3 });
  const snapshot = await store.snapshot();
  assert.equal(snapshot.sources.length, 0);
  assert.equal(snapshot.counts.sources, 0);
  assert.equal(snapshot.counts.records, 1);
  assert.equal(snapshot.plans.length, 1);
  assert.equal(snapshot.plans[0].id, 'plan-1');
  assert.equal(snapshot.settings.targetYear, 2027);
  const audit = await store.listAudit(10);
  assert.equal(audit[0].action, 'DELETE_ALL_SOURCES');
});

test('padam semua arkib menolak jumlah lama dan tidak memadam apa-apa jika senarai berubah', async t => {
  const store = await createStore(t);
  const result = await store.deleteAllSources(1);
  assert.deepEqual(result, { conflict:true, currentCount:2 });
  const snapshot = await store.snapshot();
  assert.equal(snapshot.sources.length, 2);
  assert.equal(snapshot.counts.records, 4);
});

test('Backup & Data menyediakan tindakan pukal dengan pengesahan dua langkah dan endpoint terlindung', async () => {
  const app = await fs.readFile(path.resolve('client/src/App.jsx'), 'utf8');
  const server = await fs.readFile(path.resolve('server/index.js'), 'utf8');
  assert.match(app, /Padam semua arkib \(\$\{sources\.length\}\)/);
  assert.match(app, /taip tepat: \$\{phrase\}/);
  assert.match(app, /confirmation:phrase,expectedCount/);
  assert.match(server, /app\.delete\('\/api\/admin\/sources', requireAdmin/);
  assert.match(server, /store\.deleteAllSources\(expectedCount\)/);
  assert.match(server, /status\(409\).*Jumlah arkib telah berubah/s);
});
