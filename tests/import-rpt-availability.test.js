import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRPTAvailability, countRPTAvailability } from '../client/src/import-rpt-availability.js';

const app = readFileSync(new URL('../client/src/App.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../client/src/styles.css', import.meta.url), 'utf8');

test('availability matrix shows existing plans only for the selected target year and subject/level', () => {
  const rows = buildRPTAvailability(['Sains', 'Matematik'], [
    { subject:'Sains', level:1, targetYear:2027, status:'DRAFT', recordCount:42 },
    { subject:'Matematik', level:3, targetYear:2026, status:'APPROVED', recordCount:35 }
  ], 2027);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].levels[0].exists, true);
  assert.equal(rows[0].levels[0].plans[0].recordCount, 42);
  assert.equal(rows[0].levels[1].exists, false);
  assert.equal(rows[1].levels[2].exists, false);
});

test('availability matrix matches subject names without case or spacing differences and recognizes level labels', () => {
  const rows = buildRPTAvailability(['Bahasa Melayu'], [
    { subject:'  bahasa   melayu ', level:'Tingkatan 1', targetYear:'2027', status:'APPROVED', recordCount:44 }
  ], 2027);
  assert.equal(rows[0].levels[0].exists, true);
  assert.equal(rows[0].levels[0].plans[0].status, 'APPROVED');
});

test('availability matrix flags duplicate RPTs at the same subject, level and target year', () => {
  const rows = buildRPTAvailability(['Sains'], [
    { subject:'Sains', level:1, targetYear:2027, status:'DRAFT', recordCount:10 },
    { subject:'Sains', level:1, targetYear:2027, status:'APPROVED', recordCount:20 }
  ], 2027);
  assert.equal(rows[0].levels[0].duplicate, true);
  assert.equal(rows[0].levels[0].plans.length, 2);
  assert.equal(rows[0].levels[0].recordCount, 30);
});

test('availability counters report present, missing and duplicate subject-level slots', () => {
  const rows = buildRPTAvailability(['Sains'], [
    { subject:'Sains', level:1, targetYear:2027, recordCount:4 },
    { subject:'Sains', level:1, targetYear:2027, recordCount:6 }
  ], 2027);
  assert.deepEqual(countRPTAvailability(rows), { available:1, missing:4, duplicates:1, total:5 });
});

test('Import RPT displays the subject-by-level matrix from actual Bank RPT plans', () => {
  assert.match(app, /plans=\{initial\?\.plans\|\|\[\]\}/);
  assert.match(app, /defaultTargetYear=\{initial\?\.settings\?\.targetYear\|\|2027\}/);
  assert.match(app, /buildRPTAvailability\(subjects,plans,batchTargetYear\)/);
  assert.match(app, /className="import-workspace"/);
  assert.match(app, /className="import-workspace-main"/);
  assert.match(app, /RPT sedia ada/);
  assert.match(app, /!cell\.exists\?'×':needsReview\?'!':'✓'/);
  assert.match(app, /title=\{description\}/);
  assert.doesNotMatch(app, /<span className="status-badge missing">Belum ada<\/span>/);
  assert.match(css, /\.import-workspace\{display:grid/);
  assert.match(css, /\.rpt-availability-mark\.absent/);
  assert.match(css, /@media\(max-width:980px\)\{\.import-workspace/);
});
