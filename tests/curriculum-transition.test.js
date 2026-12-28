import test from 'node:test';
import assert from 'node:assert/strict';
import { expectedCurriculumForLevel, buildCurriculumContext, detectCurriculumFramework } from '../server/services/curriculum-transition.js';

test('KP2027 starts by year and Tingkatan according to staged transition', () => {
  assert.equal(expectedCurriculumForLevel(2027,1), 'KP2027');
  for (const level of [2,3,4,5]) assert.equal(expectedCurriculumForLevel(2027,level), 'DSKP');
  assert.deepEqual([1,2,3,4,5].map(level=>expectedCurriculumForLevel(2028,level)), ['KP2027','KP2027','DSKP','DSKP','DSKP']);
  assert.deepEqual([1,2,3,4,5].map(level=>expectedCurriculumForLevel(2029,level)), ['KP2027','KP2027','KP2027','DSKP','DSKP']);
  assert.deepEqual([1,2,3,4,5].map(level=>expectedCurriculumForLevel(2030,level)), ['KP2027','KP2027','KP2027','KP2027','DSKP']);
  assert.deepEqual([1,2,3,4,5].map(level=>expectedCurriculumForLevel(2031,level)), ['KP2027','KP2027','KP2027','KP2027','KP2027']);
  assert.deepEqual([1,2,3,4,5].map(level=>expectedCurriculumForLevel(2032,level)), ['KP2027','KP2027','KP2027','KP2027','KP2027']);
});

test('explicit framework labels in DOCX or filename override year-level assumptions', () => {
  assert.equal(detectCurriculumFramework({ filename:'RPT KP2027.docx', year:2027, level:2 }), 'KP2027');
  assert.equal(detectCurriculumFramework({ filename:'RPT DSKP Tingkatan 1.docx', year:2027, level:1 }), 'DSKP');
  assert.equal(detectCurriculumFramework({ filename:'RPT Lama.docx', year:2027, level:2 }), 'DSKP');
});

test('framework mismatch warns the teacher but does not transform source content', () => {
  const context = buildCurriculumContext({ sourceYear:2026, targetYear:2027, level:1, detectedSourceFramework:'DSKP' });
  assert.equal(context.sourceFramework, 'DSKP');
  assert.equal(context.targetFramework, 'KP2027');
  assert.equal(context.warnings.length, 1);
});

test('Label DK 2027 dalam PDF dikenal pasti sebagai KP2027', async () => {
  const { detectCurriculumFramework } = await import('../server/services/curriculum-transition.js');
  assert.equal(detectCurriculumFramework({filename:'RPT.pdf',documentText:'Kurikulum: DK 2027 (Dokumen Kurikulum)',year:2027,level:1}),'KP2027');
});
