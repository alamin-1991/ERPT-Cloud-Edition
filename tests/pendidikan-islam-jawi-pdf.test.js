import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseStandardRPTPageLayouts } from '../server/services/standard-rpt-pdf.js';
import {
  buildStandardPdfSourceProfile,
  shouldUsePendidikanIslamJawiTemplateForStandardPdf,
  PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_7,
  PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_8
} from '../server/services/standard-pdf-template-profile.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = level => JSON.parse(fs.readFileSync(path.join(here,'fixtures','pendidikan-islam-jawi',`tingkatan-${level}.json`),'utf8'));

test('Pendidikan Islam PDF mula dibaca pada halaman 9 dan mengekalkan teks Jawi', () => {
  const parsed = parseStandardRPTPageLayouts(fixture(2), { subject:'Pendidikan Islam' });
  assert.equal(parsed.detectedStartPage,9);
  assert.ok(parsed.pagesRead.length > 30);
  assert.deepEqual(parsed.layoutIds,['pendidikan-islam-jawi-seven-column']);
  assert.ok(parsed.rows.some(row => row.week === 'M2' && row.title.includes('القرءان')));
  assert.ok(parsed.rows.some(row => row.week === 'M2' && row.title.includes('حديث')));
  assert.equal(parsed.rows[0].event.includes('ڤروݢرام'),true);
  assert.equal(parsed.rows.find(row=>row.week==='M2').dates,'11/01 – 15/01');
});

test('Tingkatan 1 mengesan lajur KOMPETENSI tambahan dalam header Jawi', () => {
  const parsed = parseStandardRPTPageLayouts(fixture(1), { subject:'Pendidikan Islam' });
  assert.deepEqual(parsed.layoutIds,['pendidikan-islam-jawi-eight-column']);
  assert.ok(parsed.rows.some(row => row.week === 'M2' && row.title.includes('القرءان')));
  assert.ok(parsed.rows.some(row => row.week === 'M2' && row.title.includes('حديث')));
  assert.ok(parsed.rows.some(row => row.week === 'M2' && row.title.includes('جاوي')));
  assert.ok(parsed.rows.find(row=>row.week==='M2')?.competency);
});

test('Tingkatan 2 hingga 5 menggunakan profil Jawi tujuh kolum dan kekalkan beberapa rekod perjumpaan', () => {
  for (const level of [2,3,4,5]) {
    const parsed = parseStandardRPTPageLayouts(fixture(level), { subject:'Pendidikan Islam' });
    assert.deepEqual(parsed.layoutIds,['pendidikan-islam-jawi-seven-column']);
    assert.ok(parsed.withWeek >= 40,`T${level} should parse weekly rows`);
    assert.ok(parsed.rows.filter(row=>row.week==='M2').length >= 2,`T${level} should keep multiple M2 meetings`);
  }
});

test('Pemetaan sumber dan output mengekalkan header Jawi mengikut tingkatan', () => {
  const t1 = buildStandardPdfSourceProfile({subject:'Pendidikan Islam',language:'jawi',columnCount:8});
  const t25 = buildStandardPdfSourceProfile({subject:'Pendidikan Islam',language:'jawi',columnCount:7});
  assert.equal(t1.templateProfile,'PENDIDIKAN_ISLAM_JAWI_T1');
  assert.equal(t25.templateProfile,'PENDIDIKAN_ISLAM_JAWI_T2_T5');
  assert.deepEqual(t1.columnSchema.map(column=>column.key),['week','title','sk','sp','objective','activity','competency','notes']);
  assert.deepEqual(t25.columnSchema.map(column=>column.key),['week','title','sk','sp','objective','activity','notes']);
  assert.equal(PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_7.length,7);
  assert.equal(PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_8.length,8);
  assert.equal(shouldUsePendidikanIslamJawiTemplateForStandardPdf({subject:'Pendidikan Islam',sourceRecords:[{sourceFormat:'PDF_STANDARD_RPT',sourcePdfTemplateProfile:t1.templateProfile}]}),true);
});
