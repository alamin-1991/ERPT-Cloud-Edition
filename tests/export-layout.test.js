import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const appSource = await readFile(new URL('../client/src/App.jsx', import.meta.url), 'utf8');
const start = appSource.indexOf('function ExportsPage({plans,selectedPlan,onSelectPlan,notify}) {');
const end = appSource.indexOf('\nfunction TemplatePage(', start);
const exportsPage = appSource.slice(start, end);

test('Eksport RPT hanya mempunyai satu panel utama', () => {
  assert.equal((exportsPage.match(/className="panel form-panel export-panel"/g) || []).length, 1);
  assert.ok(!exportsPage.includes('Eksport CSV mengikut Tingkatan'));
});

test('Eksport mengikut tingkatan berada di dalam panel eksport utama', () => {
  const panelOpen = exportsPage.indexOf('<div className="panel form-panel export-panel">');
  const bulkOpen = exportsPage.indexOf('<div className="export-bulk">');
  const panelClose = exportsPage.lastIndexOf('\n    </div>\n  </>;');
  assert.ok(panelOpen >= 0 && bulkOpen > panelOpen && panelClose > bulkOpen);
});

test('Fungsi eksport CSV RPT dan CSV ePBD mengikut tingkatan dikekalkan', () => {
  assert.ok(exportsPage.includes('/exports/tingkatan/${csvLevel}/csv?year=${csvYear}'));
  assert.ok(exportsPage.includes('/exports/tingkatan/${csvLevel}/epbd-csv?year=${csvYear}'));
  assert.ok(exportsPage.includes('const exportLevelCsv=async()=>'));
  assert.ok(exportsPage.includes('const exportLevelEpbdCsv=async()=>'));
});

test('Eksport Excel, CSV RPT, CSV ePBD dan PDF bagi RPT dipilih dikekalkan', () => {
  for (const action of ["exportFile('xlsx')", "exportFile('csv')", "exportFile('epbd-csv')", 'onClick={print}']) {
    assert.ok(exportsPage.includes(action), `Missing action: ${action}`);
  }
});
