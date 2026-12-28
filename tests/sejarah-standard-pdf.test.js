import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseStandardRPTPageLayouts } from '../server/services/standard-rpt-pdf.js';
import {
  buildStandardPdfSourceProfile,
  shouldUseSejarahTemplateForStandardPdf
} from '../server/services/standard-pdf-template-profile.js';
import { buildRPTOutputSchema } from '../server/services/rpt-output-schema.js';

const fixtures = new Map();
for (const level of [2,3,4,5]) {
  const name = `RPT_2027_SEJARAH_Tingkatan_${level}_Kump_B.json`;
  fixtures.set(level,JSON.parse(await readFile(new URL(`./fixtures/sejarah-pdf-pages/${name}`,import.meta.url),'utf8')));
}

const page8CalendarWithFalseHeader = {
  pageNumber:8,
  width:595,
  items:[
    {text:'MINGGU',x:40,y:780,width:42},
    {text:'TEMA / TAJUK',x:100,y:780,width:80},
    {text:'STANDARD KANDUNGAN',x:190,y:780,width:110},
    {text:'STANDARD PEMBELAJARAN',x:305,y:780,width:120},
    {text:'OBJEKTIF',x:430,y:780,width:55},
    {text:'CADANGAN AKTIVITI',x:490,y:780,width:70},
    {text:'CATATAN',x:560,y:780,width:35}
  ]
};

test('semua PDF Sejarah T2–T5 mula dibaca pada halaman jadual sebenar, bukan halaman Takwim 8', () => {
  for (const level of [2,3,4,5]) {
    const layouts = [page8CalendarWithFalseHeader,...fixtures.get(level)];
    const parsed = parseStandardRPTPageLayouts(layouts,{startPage:9,subject:'Sejarah'});
    assert.equal(parsed.detectedStartPage,9,`Tingkatan ${level}`);
    assert.ok(parsed.pagesRead.includes(9));
    assert.ok(!parsed.pagesRead.includes(8));
    const week2 = parsed.rows.find(row=>row.week==='M2');
    assert.ok(week2,`Minggu 2 T${level} dikenal pasti`);
    assert.equal(week2.dates,'11/01 – 15/01');
    assert.ok(week2.title);
    assert.ok(week2.sk);
    assert.ok(week2.sp);
  }
});

test('PDF Sejarah menggunakan profil tujuh kolum khusus dan skema output MINGGU/TARIKH berasingan', () => {
  const profile = buildStandardPdfSourceProfile({subject:'Sejarah',language:'ms',columnCount:7});
  assert.equal(profile.templateProfile,'SEJARAH_DSKP');
  assert.deepEqual(profile.columnSchema.map(column=>column.label),[
    'MINGGU','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'OBJEKTIF','CADANGAN AKTIVITI','CATATAN'
  ]);
  const sampleRecords = [{
    week:2,level:2,subject:'Sejarah',sourceFormat:'PDF_STANDARD_RPT',sourcePdfTemplateProfile:'SEJARAH_DSKP',
    title:'Warisan Negara',sk:'5.1 Kerajaan Alam Melayu',sp:'5.1.1',objective:'Objektif',activity:'Aktiviti',notes:'Catatan'
  }];
  assert.equal(shouldUseSejarahTemplateForStandardPdf({subject:'Sejarah',sourceRecords:sampleRecords,sourceSchema:profile.columnSchema}),true);
  assert.equal(shouldUseSejarahTemplateForStandardPdf({subject:'Sains',sourceRecords:sampleRecords,sourceSchema:profile.columnSchema}),false);
  const outputSchema = buildRPTOutputSchema(profile.columnSchema,sampleRecords,'Sejarah');
  assert.deepEqual(outputSchema.map(column=>column.label),[
    'MINGGU','TARIKH','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'OBJEKTIF','CADANGAN AKTIVITI','CATATAN'
  ]);
});
