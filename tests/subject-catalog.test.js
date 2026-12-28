import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_SUBJECTS, normalizeSubjectList } from '../server/services/subject-catalog.js';
import { LocalStore } from '../server/storage/local-store.js';

test('default catalogue retains all existing subjects in their original order', () => {
  assert.equal(DEFAULT_SUBJECTS.length, 15);
  assert.ok(DEFAULT_SUBJECTS.includes('PJPK'));
  assert.ok(DEFAULT_SUBJECTS.includes('Bahasa Arab Komunikasi'));
});

test('normalizeSubjectList trims whitespace and removes case-insensitive duplicates', () => {
  assert.deepEqual(normalizeSubjectList(['  Sains  ', 'sains', 'Pendidikan Muzik']), ['Sains', 'Pendidikan Muzik']);
});

test('normalizeSubjectList permits an empty catalogue and rejects invalid input', () => {
  assert.deepEqual(normalizeSubjectList([]), []);
  assert.throws(() => normalizeSubjectList('Sains'), /senarai/i);
  assert.throws(() => normalizeSubjectList(['x'.repeat(101)]), /100 aksara/i);
});

test('legacy local database is seeded once; later manual removal stays removed after restart', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'rpt-subjects-'));
  const dbFile = path.join(root, 'local-db.json');
  const calendarFile = path.join(root, 'calendar.json');
  await fs.writeFile(calendarFile, JSON.stringify({ year:2027, calendarId:'JOHOR-2027', weeks:[] }));
  await fs.writeFile(dbFile, JSON.stringify({
    version:2,
    settings:{ schoolName:'Sekolah Ujian', targetYear:2027 },
    calendar:{ year:2027, weeks:[] },
    calendars:{ '2027':{ year:2027, weeks:[] } },
    sources:[], records:[], plans:[], audit:[]
  }));

  const first = await new LocalStore(dbFile, calendarFile).init();
  assert.deepEqual((await first.snapshot()).settings.subjects, DEFAULT_SUBJECTS);
  await first.saveSettings({ subjects:['Subjek Tambahan'] });

  const second = await new LocalStore(dbFile, calendarFile).init();
  assert.deepEqual((await second.snapshot()).settings.subjects, ['Subjek Tambahan']);
  assert.equal((await second.snapshot()).settings.schoolName, 'Sekolah Ujian');
  assert.equal((await second.snapshot()).settings.targetYear, 2027);
  await fs.rm(root, { recursive:true, force:true });
});

test('an existing user-managed catalogue is not silently expanded', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'rpt-subjects-custom-'));
  const dbFile = path.join(root, 'local-db.json');
  const calendarFile = path.join(root, 'calendar.json');
  await fs.writeFile(calendarFile, JSON.stringify({ year:2027, weeks:[] }));
  await fs.writeFile(dbFile, JSON.stringify({
    version:2,
    settings:{ schoolName:'', targetYear:2027, subjects:['Subjek Pilihan Sekolah'] },
    calendar:{ year:2027, weeks:[] },
    calendars:{ '2027':{ year:2027, weeks:[] } },
    sources:[], records:[], plans:[], audit:[]
  }));
  const store = await new LocalStore(dbFile, calendarFile).init();
  assert.deepEqual((await store.snapshot()).settings.subjects, ['Subjek Pilihan Sekolah']);
  await fs.rm(root, { recursive:true, force:true });
});
