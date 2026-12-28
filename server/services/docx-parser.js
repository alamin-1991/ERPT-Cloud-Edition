import JSZip from 'jszip';
import {
  parseWordDocumentXml,
  parseKP2027ProfileDocumentXml,
  inferWordDocumentFramework
} from './word-xml-parser.js';
import { expectedCurriculumForLevel } from './curriculum-transition.js';
import { isPJPKSubjectName } from './pjpk-row-layout.js';

function isPJPKTenColumnDocxSchema(schema = [], subject = '') {
  if (!isPJPKSubjectName(subject)) return false;
  const expected = [
    ['week','MINGGU'],['dates','TARIKH'],['event','PERKARA'],['domain','PJ / PK'],
    ['title','TAJUK'],['sk','STANDARD KANDUNGAN'],['sp','STANDARD PEMBELAJARAN'],
    ['activity','AKTIVITI'],['bbmEmkKbat','BBM / EMK / KBAT'],['notes','CATATAN']
  ];
  return Array.isArray(schema) && schema.length === expected.length && expected.every(([key,label],index) =>
    schema[index]?.key === key && String(schema[index]?.label || '').trim().toUpperCase() === label
  );
}

export async function parseDocxRPT(buffer, originalName, meta = {}) {
  const zip = await JSZip.loadAsync(buffer);
  const documentEntry = zip.file('word/document.xml');
  if (!documentEntry) throw new Error('DOCX tidak mempunyai word/document.xml yang sah.');
  const xml = await documentEntry.async('string');
  const level = Number(meta.level);
  const expected = expectedCurriculumForLevel(meta.sourceYear, level);
  const inferred = inferWordDocumentFramework(xml, originalName, meta.sourceYear, level, expected);

  // PJPK DOCX 2027 has a stable ten-column school RPT header for Tingkatan 1–5.
  // The cover title is shared across levels, so the staged curriculum for the
  // actual level is the authoritative framework (T1 KP2027; T2–T5 DSKP in 2027).
  const initial = parseWordDocumentXml(xml,{ ...meta, sourceFramework:inferred },originalName);
  if (initial.found && isPJPKTenColumnDocxSchema(initial.columnSchema,meta.subject)) {
    const sourceFramework = expected || inferred;
    const context = { ...meta, sourceFramework, pjpkDocxProfile:true };
    const parsed = parseWordDocumentXml(xml,context,originalName);
    return {
      ...parsed,
      sourceFramework,
      expectedSourceFramework:expected,
      parserProfile:'pjpk-docx-2027-t1-t5',
      pjpkDocxProfile:true
    };
  }

  const context={ ...meta, sourceFramework:inferred };
  // Other exact KP2027 Word profiles remain routed through their dedicated readers.
  const kp2027 = inferred === 'KP2027'
    ? parseKP2027ProfileDocumentXml(xml,context,originalName)
    : { found:false };
  const parsed = kp2027.found ? kp2027 : initial;
  return { ...parsed, sourceFramework:inferred, expectedSourceFramework:expected, parserProfile:kp2027.found ? kp2027.kp2027Profile : null };
}
