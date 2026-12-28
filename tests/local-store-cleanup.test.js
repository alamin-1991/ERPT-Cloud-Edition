import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LocalStore } from '../server/storage/local-store.js';

test('LocalStore does not delete source or plan rows because legacy dates are incomplete', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'rpt-store-cleanup-'));
  const dbFile = path.join(dir, 'local-db.json');
  const calendarFile = path.resolve('server/data/takwim-johor-2027.json');
  const calendar = JSON.parse(await fs.readFile(calendarFile, 'utf8'));
  const fixture = {
    version:1, settings:{}, calendar,
    sources:[{id:'source-a',recordCount:2}],
    records:[
      {id:'single-date-source',sourceId:'source-a',week:2,dates:'11.01.2027',title:'Kandungan sumber'},
      {id:'full-date-source',sourceId:'source-a',week:2,dates:'11.01.2027 – 15.01.2027',title:'Kandungan kedua'}
    ],
    plans:[{id:'plan-a',title:'RPT ujian',records:[
      {id:'single-date-plan',week:2,dates:'11.01.2027',targetDates:'11.01.2027 – 15.01.2027'},
      {id:'full-date-plan',week:2,dates:'11.01.2027 – 15.01.2027'}
    ]}],
    audit:[]
  };
  await fs.writeFile(dbFile, JSON.stringify(fixture));
  try {
    const store = await new LocalStore(dbFile, calendarFile).init();
    const result = await store.cleanupIncompleteWeekRows();
    assert.deepEqual(result, { removedSourceRows:0, removedPlanRows:0, totalRemoved:0, disabled:true });
    assert.deepEqual((await store.listRecords({})).map(row=>row.id), ['single-date-source','full-date-source']);
    assert.deepEqual((await store.getPlan('plan-a')).records.map(row=>row.id), ['single-date-plan','full-date-plan']);
    assert.equal((await store.snapshot()).sources[0].recordCount, 2);
  } finally {
    await fs.rm(dir,{recursive:true,force:true});
  }
});

test('LocalStore keeps calendars from different years without overwriting earlier years', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'rpt-calendar-years-'));
  t.after(() => fs.rm(root, { recursive:true, force:true }));
  const seed = JSON.parse(await fs.readFile(path.resolve('server/data/takwim-johor-2027.json'),'utf8'));
  const store = await new LocalStore(path.join(root,'db.json'),path.resolve('server/data/takwim-johor-2027.json')).init();
  const next = {...seed,year:2028,calendarId:'JOHOR-2028',weeks:seed.weeks.map(w=>({...w}))};
  await store.saveCalendar(next);
  assert.equal((await store.getCalendar(2027)).year,2027);
  assert.equal((await store.getCalendar(2028)).year,2028);
  assert.equal((await store.snapshot()).calendars.length,2);
});

test('LocalStore tidak memaparkan takwim tahun lama sebagai takwim tahun sasaran baharu', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'rpt-calendar-target-'));
  t.after(() => fs.rm(root, { recursive:true, force:true }));
  const calendarPath=path.resolve('server/data/takwim-johor-2027.json');
  const store=await new LocalStore(path.join(root,'db.json'),calendarPath).init();
  await store.saveSettings({targetYear:2028});
  const snapshot=await store.snapshot();
  assert.equal(snapshot.calendar,null);
  assert.equal((await store.getCalendar(2027)).year,2027);
  assert.equal(await store.getCalendar(2028),null);
});
