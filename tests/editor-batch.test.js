import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LocalStore } from '../server/storage/local-store.js';

test('editor RPT boleh menyimpan banyak baris sekali gus tanpa mengubah rekod lain', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'rpt-editor-batch-'));
  const dbFile = path.join(dir, 'db.json');
  const calendarFile = path.join(dir, 'calendar.json');
  await fs.writeFile(calendarFile, JSON.stringify({calendarId:'test',year:2027,weeks:[],termBreaks:[],publicHolidays:[]}));
  try {
    const store = await new LocalStore(dbFile, calendarFile).init();
    await store.savePlan({
      id:'plan-1', title:'RPT Ujian', level:1, subject:'Geografi', targetYear:2027,
      records:[
        {id:'r1',week:1,title:'Tajuk 1',sk:'SK 1',sp:'SP 1'},
        {id:'r2',week:2,title:'Tajuk 2',sk:'SK 2',sp:'SP 2'}
      ]
    });

    const saved = await store.updatePlanRecords('plan-1', [
      {id:'r1',week:3,title:'Tajuk baharu',sp:'SP baharu'},
      {id:'r2',activity:'Aktiviti baharu'}
    ]);

    assert.equal(saved.length, 2);
    const plan = await store.getPlan('plan-1');
    assert.equal(plan.records[0].week, 3);
    assert.equal(plan.records[0].title, 'Tajuk baharu');
    assert.equal(plan.records[0].sk, 'SK 1');
    assert.equal(plan.records[1].week, 2);
    assert.equal(plan.records[1].activity, 'Aktiviti baharu');
  } finally {
    await fs.rm(dir, {recursive:true, force:true});
  }
});
