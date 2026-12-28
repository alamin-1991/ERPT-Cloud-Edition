import test from 'node:test';
import assert from 'node:assert/strict';
import { isWeekGroupContinuation } from '../client/src/week-display.js';

const base = { sourceId:'src-1', originalWeek:2, week:2, dates:'11.01.2027 – 15.01.2027' };

test('repeated week labels in separate lesson rows are hidden in the editor but records remain', () => {
  const next = { ...base, skill:'Bertutur', sp:'SP kedua' };
  assert.equal(isWeekGroupContinuation(next, base, 'week'), true);
  assert.equal(isWeekGroupContinuation(next, base, 'dates'), true);
  assert.equal(isWeekGroupContinuation(next, base, 'sp'), false);
});

test('the first row of a different week or source remains visible', () => {
  assert.equal(isWeekGroupContinuation({ ...base, week:3, originalWeek:3, dates:'18.01.2027 – 22.01.2027' }, base, 'week'), false);
  assert.equal(isWeekGroupContinuation({ ...base, sourceId:'src-2' }, base, 'week'), false);
});

test('true Word vertical-merge continuation remains hidden even when filtered predecessor is absent', () => {
  const continued = { ...base, sourceMergedContinuations:['week'] };
  assert.equal(isWeekGroupContinuation(continued, null, 'week'), true);
  assert.equal(isWeekGroupContinuation(continued, null, 'dates'), true);
  assert.equal(isWeekGroupContinuation({ ...base, sourceMergedContinuations:['notes'] }, null, 'notes'), true);
});

test('BBM/EMK/KBAT berulang dalam minggu yang sama dipaparkan sekali sahaja', async () => {
  const { isRedundantWeekMaterialRow } = await import('../client/src/week-display.js');
  const material = { ...base, bbmEmkKbat:'EMK: Kelestarian Global', activity:'Aktiviti pertama' };
  const duplicate = { ...base, bbmEmkKbat:'EMK: Kelestarian Global' };
  assert.equal(isWeekGroupContinuation(duplicate, material, 'bbmEmkKbat'), true);
  assert.equal(isRedundantWeekMaterialRow(duplicate, [material]), true);
});

test('baris bahan minggu yang mempunyai aktiviti berbeza tidak dibuang', async () => {
  const { isRedundantWeekMaterialRow } = await import('../client/src/week-display.js');
  const previous = { ...base, bbmEmkKbat:'EMK: Kelestarian Global', activity:'Aktiviti pertama' };
  const current = { ...base, bbmEmkKbat:'EMK: Kelestarian Global', activity:'Aktiviti kedua' };
  assert.equal(isRedundantWeekMaterialRow(current, [previous]), false);
});
