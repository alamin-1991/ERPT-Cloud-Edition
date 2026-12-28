import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getPJPKPreviewColumnWidths, isPJPKSubject, PJPK_PREVIEW_COLUMN_WIDTHS } from '../client/src/pjpk-display-layout.js';

test('recognises PJPK subject labels used by the school catalogue', () => {
  assert.equal(isPJPKSubject('PJPK'), true);
  assert.equal(isPJPKSubject('Pendidikan Jasmani dan Kesihatan'), true);
  assert.equal(isPJPKSubject('Pendidikan Jasmani dan Pendidikan Kesihatan'), true);
  assert.equal(isPJPKSubject('Sains'), false);
});

test('PJPK ten-column widths fill exactly 100 percent', () => {
  assert.equal(PJPK_PREVIEW_COLUMN_WIDTHS.length, 10);
  assert.equal(PJPK_PREVIEW_COLUMN_WIDTHS.reduce((sum, value) => sum + value, 0), 100);
  const widths = getPJPKPreviewColumnWidths(10);
  assert.equal(widths.length, 10);
  assert.ok(Math.abs(widths.reduce((sum, value) => sum + value, 0) - 100) < 0.001);
  assert.equal(widths[0], 6);
  assert.equal(widths[1], 14);
});

test('fallback widths remain usable if a future PJPK template changes column count', () => {
  for (const count of [7, 8, 9, 11]) {
    const widths = getPJPKPreviewColumnWidths(count);
    assert.equal(widths.length, count);
    assert.ok(Math.abs(widths.reduce((sum, value) => sum + value, 0) - 100) < 0.001);
    assert.ok(widths.every(value => value > 0));
  }
});

test('PJPK preview and print styles explicitly fill the available table width', async () => {
  const [app, css, printLayout] = await Promise.all([
    readFile(new URL('../client/src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../client/src/styles.css', import.meta.url), 'utf8'),
    readFile(new URL('../client/src/rpt-print-layout.js', import.meta.url), 'utf8')
  ]);
  assert.match(app, /rpt-document-table-pjpk/);
  assert.match(app, /<colgroup>/);
  assert.match(css, /\.rpt-document-table-pjpk\{[^}]*width:100%!important/s);
  assert.match(printLayout, /pjpk-rpt-table/);
  assert.match(printLayout, /width:100%!important/);
});
