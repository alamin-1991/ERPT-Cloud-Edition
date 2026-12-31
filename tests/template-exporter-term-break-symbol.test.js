import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { formatRPTTermBreakLabel } from '../server/services/standard-rpt-output.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('standard DSKP PDF exporter calls the imported term-break label formatter', async () => {
  const source = await readFile(path.join(root, 'server/services/template-exporter-core.js'), 'utf8');

  assert.match(
    source,
    /import\s*\{[^}]*\bformatRPTTermBreakLabel\b[^}]*\}\s*from\s*['"]\.\/standard-rpt-output\.js['"]/s,
    'template-exporter must import the shared formatter'
  );
  assert.match(
    source,
    /writeFullWidthTermBreakCell\([\s\S]*?formatRPTTermBreakLabel\(event\s*,\s*dates\)/,
    'standard PDF term-break rows must use the imported formatter'
  );
  assert.doesNotMatch(
    source,
    /(?<![\w$])termBreakLabel\s*\(/,
    'there must be no call to the undefined termBreakLabel identifier'
  );
});

test('DSKP term-break label preserves holiday name and date range', () => {
  assert.equal(
    formatRPTTermBreakLabel('CUTI PENGGAL 1', '08.03.2027 – 12.03.2027'),
    'CUTI PENGGAL 1\n08.03.2027 – 12.03.2027'
  );
});

let previewRPTTemplate = null;
try {
  ({ previewRPTTemplate } = await import('../server/services/template-exporter.js'));
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}

test('preview DSKP PDF renders term-break row for all five supplied subject examples', {
  skip: !previewRPTTemplate ? 'ExcelJS dependencies are not installed in this audit environment' : false
}, async () => {
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const path = await import('node:path');
  const exportDir = await mkdtemp(path.join(tmpdir(), 'rpt-dskp-term-break-'));
  const subjects = [
    { subject:'Geografi', level:2 },
    { subject:'Kimia', level:4 },
    { subject:'Matematik', level:2 },
    { subject:'Perniagaan', level:4 },
    { subject:'Prinsip Perakaunan', level:4 }
  ];
  try {
    for (const { subject, level } of subjects) {
      const record = {
        id:`${subject}-term-break`,
        sourceFormat:'PDF_STANDARD_RPT',
        sourceYear:2027,
        targetYear:2027,
        subject,
        level,
        week:null,
        originalWeek:null,
        targetCalendarWeek:null,
        dates:'08.03.2027 – 12.03.2027',
        targetDates:'08.03.2027 – 12.03.2027',
        event:'CUTI PENGGAL 1',
        calendarEventType:'TERM_BREAK',
        rowIndex:1
      };
      const preview = await previewRPTTemplate({
        templateFile:'',
        exportDir,
        plan:{ subject, level, targetYear:2027, sourceFramework:'KSSM', records:[record] },
        settings:{ schoolName:'Ujian DSKP' }
      });
      assert.equal(preview.layoutType, 'STANDARD_PDF', `${subject} must use the standard DSKP PDF layout`);
      const holidayRow = preview.rows.find(row => row.fullWidthEvent);
      assert.ok(holidayRow, `${subject} should render a full-width term-break row`);
      assert.match(holidayRow.cells[0], /CUTI PENGGAL 1/i);
      assert.match(holidayRow.cells[0], /08\/03\/2027\s*[–-]\s*12\/03\/2027/);
    }
  } finally {
    await rm(exportDir, { recursive:true, force:true });
  }
});
