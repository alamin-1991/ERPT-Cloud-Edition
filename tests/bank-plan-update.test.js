import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LocalStore } from '../server/storage/local-store.js';

test('saving a reviewed source again updates its Bank RPT document instead of duplicating it', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'rpt-bank-idempotent-'));
  t.after(() => fs.rm(root, { recursive:true, force:true }));
  const calendarPath = path.resolve('server/data/takwim-johor-2027.json');
  const store = await new LocalStore(path.join(root, 'db.json'), calendarPath).init();
  const first = {
    id:'plan-source-1', sourceId:'source-1', title:'RPT Geografi Tingkatan 1 2027',
    level:1, subject:'Geografi', targetYear:2027, status:'DRAFT',
    records:[{id:'row-1',week:1,title:'Bentuk Muka Bumi'}]
  };
  await store.savePlan(first);
  await store.savePlan({...first, records:[{id:'row-1',week:1,title:'Bentuk Muka Bumi dan Saliran'},{id:'row-2',week:2,title:'Cuaca'}]});
  const snapshot = await store.snapshot();
  const saved = await store.getPlan('plan-source-1');
  assert.equal(snapshot.plans.length, 1);
  assert.equal(snapshot.plans[0].recordCount, 2);
  assert.equal(saved.records[0].title, 'Bentuk Muka Bumi dan Saliran');
  assert.equal(saved.records.length, 2);
});
