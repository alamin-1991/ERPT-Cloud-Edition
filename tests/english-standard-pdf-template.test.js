import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStandardPdfSourceProfile, shouldUseEnglishTemplateForStandardPdf } from '../server/services/standard-pdf-template-profile.js';
import { buildColumnSchema } from '../server/services/column-schema.js';
import { buildRPTOutputSchema } from '../server/services/rpt-output-schema.js';

const expectedHeaders = [
  'WEEK', 'DATES', 'THEME / TOPIC', 'CONTENT STANDARD',
  'LEARNING STANDARD', 'OBJECTIVES', 'SUGGESTED ACTIVITIES', 'NOTES'
];

test('English standard PDF is mapped to the English DSKP source schema', () => {
  const profile = buildStandardPdfSourceProfile({ subject:'ENGLISH', language:'en', columnCount:7 });
  assert.equal(profile.templateProfile,'ENGLISH_DSKP');
  assert.deepEqual(profile.columnSchema.map(column => column.label),[
    'WEEK', 'THEME / TOPIC', 'CONTENT STANDARD', 'LEARNING STANDARD',
    'OBJECTIVES', 'SUGGESTED ACTIVITIES', 'NOTES'
  ]);
  const output = buildRPTOutputSchema(profile.columnSchema,[], 'ENGLISH');
  assert.deepEqual(output.map(column => column.label),expectedHeaders);
});

test('Bahasa Inggeris name routes English standard PDF to English template', () => {
  const profile = buildStandardPdfSourceProfile({ subject:'Bahasa Inggeris', language:'en', columnCount:7 });
  const records = [{ sourceFormat:'PDF_STANDARD_RPT', sourcePdfLanguage:'en', sourcePdfTemplateProfile:profile.templateProfile }];
  assert.equal(shouldUseEnglishTemplateForStandardPdf({
    subject:'Bahasa Inggeris', sourceRecords:records, sourceSchema:profile.columnSchema
  }),true);
});

test('English standard PDF route does not affect other subjects', () => {
  const profile = buildStandardPdfSourceProfile({ subject:'Biologi', language:'en', columnCount:7 });
  const records = [{ sourceFormat:'PDF_STANDARD_RPT', sourcePdfLanguage:'en', sourcePdfTemplateProfile:profile.templateProfile }];
  assert.equal(profile.templateProfile,'STANDARD');
  assert.equal(shouldUseEnglishTemplateForStandardPdf({
    subject:'Biologi', sourceRecords:records, sourceSchema:profile.columnSchema
  }),false);
});

test('non-English standard PDF keeps the existing generic source schema', () => {
  const profile = buildStandardPdfSourceProfile({ subject:'Biologi', language:'ms', columnCount:7 });
  assert.deepEqual(profile.columnSchema.map(column => column.label),[
    'MINGGU','TARIKH','PERKARA','TEMA / TAJUK','STANDARD KANDUNGAN',
    'STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN'
  ]);
});

test('English legacy eight-column PDF retains the competency field in English schema', () => {
  const profile = buildStandardPdfSourceProfile({ subject:'English', language:'en', columnCount:8 });
  assert.equal(profile.templateProfile,'ENGLISH_DSKP_COMPETENCY');
  assert.ok(profile.columnSchema.some(column => column.key === 'competency' && column.label === 'COMPETENCY'));
  const output = buildRPTOutputSchema(profile.columnSchema,[], 'English');
  assert.deepEqual(output.slice(0,2).map(column => column.label),['WEEK','DATES']);
  assert.ok(output.some(column => column.label === 'COMPETENCY'));
});

test('Bahasa Melayu DSKP PDF uses Malay columns on the same separated week/date language layout as English', async () => {
  const { buildStandardPdfSourceProfile, shouldUseBahasaMelayuTemplateForStandardPdf } = await import('../server/services/standard-pdf-template-profile.js');
  const { usesBahasaMelayuDskpOutput } = await import('../server/services/rpt-output-schema.js');
  const profile = buildStandardPdfSourceProfile({ subject:'Bahasa Melayu', language:'ms', columnCount:7 });
  assert.equal(profile.templateProfile,'MALAY_DSKP');
  const output = buildRPTOutputSchema(profile.columnSchema,[], 'Bahasa Melayu');
  assert.deepEqual(output.map(column=>column.label),[
    'MINGGU','TARIKH','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'OBJEKTIF','CADANGAN AKTIVITI','CATATAN'
  ]);
  const records = [{sourceFormat:'PDF_STANDARD_RPT',sourcePdfTemplateProfile:'MALAY_DSKP'}];
  assert.equal(shouldUseBahasaMelayuTemplateForStandardPdf({
    subject:'Bahasa Melayu',sourceRecords:records,sourceSchema:profile.columnSchema
  }),true);
  assert.equal(usesBahasaMelayuDskpOutput({sourceSchema:profile.columnSchema,records,subject:'Bahasa Melayu'}),true);
});

test('Bahasa Melayu DSKP Word source receives the same output columns, but BM KP2027 retains its own profile', async () => {
  const { usesBahasaMelayuDskpOutput } = await import('../server/services/rpt-output-schema.js');
  const source = buildColumnSchema([
    'MINGGU','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'OBJEKTIF','CADANGAN AKTIVITI','CATATAN'
  ]);
  const dskpOutput = buildRPTOutputSchema(source,[], 'Bahasa Melayu');
  assert.deepEqual(dskpOutput.map(column=>column.label),[
    'MINGGU','TARIKH','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'OBJEKTIF','CADANGAN AKTIVITI','CATATAN'
  ]);
  assert.equal(usesBahasaMelayuDskpOutput({sourceSchema:source,records:[],subject:'Bahasa Melayu'}),true);

  const kp2027Source = buildColumnSchema(['MINGGU','KEMAHIRAN','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','CATATAN']);
  const kpRecord = {sourceFramework:'KP2027',sourceFormat:'DOCX_KP2027_PROFILE'};
  assert.equal(usesBahasaMelayuDskpOutput({sourceSchema:kp2027Source,records:[kpRecord],subject:'Bahasa Melayu'}),false);
  assert.deepEqual(buildRPTOutputSchema(kp2027Source,[kpRecord],'Bahasa Melayu').map(column=>column.label),[
    'MINGGU','TARIKH','KEMAHIRAN','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','CATATAN'
  ]);
});
