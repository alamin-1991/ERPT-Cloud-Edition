import { buildColumnSchema } from './column-schema.js';

const ENGLISH_SUBJECT_PATTERN = /bahasa\s+inggeris|english/i;
const MALAY_SUBJECT_PATTERN = /bahasa\s+melayu/i;
const SEJARAH_SUBJECT_PATTERN = /\bsejarah\b/i;

const ENGLISH_DSKP_PDF_HEADERS = [
  'WEEK',
  'THEME / TOPIC',
  'CONTENT STANDARD',
  'LEARNING STANDARD',
  'OBJECTIVES',
  'SUGGESTED ACTIVITIES',
  'NOTES'
];

const ENGLISH_DSKP_PDF_HEADERS_WITH_COMPETENCY = [
  'WEEK',
  'THEME / TOPIC',
  'CONTENT STANDARD',
  'LEARNING STANDARD',
  'OBJECTIVES',
  'SUGGESTED ACTIVITIES',
  'COMPETENCY',
  'NOTES'
];

const MALAY_DSKP_PDF_HEADERS = [
  'MINGGU',
  'TEMA / TAJUK',
  'STANDARD KANDUNGAN',
  'STANDARD PEMBELAJARAN',
  'OBJEKTIF',
  'CADANGAN AKTIVITI',
  'CATATAN'
];

const SEJARAH_DSKP_PDF_HEADERS = [
  'MINGGU',
  'TEMA / TAJUK',
  'STANDARD KANDUNGAN',
  'STANDARD PEMBELAJARAN',
  'OBJEKTIF',
  'CADANGAN AKTIVITI',
  'CATATAN'
];


const ISLAMIC_JAWI_PDF_HEADERS_7 = [
  'ميڠݢو', 'تاجوق / تيما', 'ستندرد كاندوڠن', 'ستندرد ڤمبالجرن',
  'أوبجيكتيف', 'چادڠن اكتيۏيتي', 'چاتنت'
];
const ISLAMIC_JAWI_PDF_HEADERS_8 = [
  'ميڠݢو', 'تاجوق / تيما', 'ستندرد كاندوڠن', 'ستندرد ڤمبالجرن',
  'أوبجيكتيف', 'چادڠن اكتيۏيتي', 'كومڤيتنسي', 'چاتنت'
];

export function isPendidikanIslamRPTSubject(subject = '') {
  return /pendidikan\s+islam|\bislam\b/i.test(String(subject || ''));
}

const STANDARD_PDF_HEADERS = [
  'MINGGU', 'TARIKH', 'PERKARA', 'TEMA / TAJUK', 'STANDARD KANDUNGAN',
  'STANDARD PEMBELAJARAN', 'OBJEKTIF', 'CADANGAN AKTIVITI', 'KOMPETENSI', 'CATATAN'
];

const clean = value => String(value ?? '').toUpperCase().replace(/\s+/g, ' ').trim();

export function isEnglishRPTSubject(subject = '') {
  return ENGLISH_SUBJECT_PATTERN.test(String(subject ?? ''));
}

export function isBahasaMelayuRPTSubject(subject = '') {
  return MALAY_SUBJECT_PATTERN.test(String(subject ?? ''));
}

export function isSejarahRPTSubject(subject = '') {
  return SEJARAH_SUBJECT_PATTERN.test(String(subject ?? ''));
}

/**
 * Resolve the subject-specific source schema for the school-book PDF reader.
 * The physical PDF positions are parsed by standard-rpt-pdf.js; this function
 * only maps those positions to the correct English or generic column keys.
 */
export function buildStandardPdfSourceProfile({ subject = '', language = '', columnCount = 7 } = {}) {
  const isEnglish = isEnglishRPTSubject(subject);
  if (isPendidikanIslamRPTSubject(subject) && String(language).toLowerCase() === 'jawi') {
    const headers = Number(columnCount) === 8 ? ISLAMIC_JAWI_PDF_HEADERS_8 : ISLAMIC_JAWI_PDF_HEADERS_7;
    return { templateProfile:Number(columnCount) === 8 ? 'PENDIDIKAN_ISLAM_JAWI_T1' : 'PENDIDIKAN_ISLAM_JAWI_T2_T5', columnSchema:buildColumnSchema(headers), headerLanguage:'jawi', weekDateCombined:true };
  }
  if (isEnglish && Number(columnCount) === 7) {
    return {
      templateProfile: 'ENGLISH_DSKP',
      columnSchema: buildColumnSchema(ENGLISH_DSKP_PDF_HEADERS)
    };
  }
  if (isEnglish && Number(columnCount) === 8) {
    return {
      templateProfile: 'ENGLISH_DSKP_COMPETENCY',
      columnSchema: buildColumnSchema(ENGLISH_DSKP_PDF_HEADERS_WITH_COMPETENCY)
    };
  }
  if (isBahasaMelayuRPTSubject(subject) && Number(columnCount) === 7) {
    return {
      templateProfile: 'MALAY_DSKP',
      columnSchema: buildColumnSchema(MALAY_DSKP_PDF_HEADERS)
    };
  }
  if (isSejarahRPTSubject(subject) && Number(columnCount) === 7) {
    return {
      templateProfile: 'SEJARAH_DSKP',
      columnSchema: buildColumnSchema(SEJARAH_DSKP_PDF_HEADERS)
    };
  }
  return {
    templateProfile: 'STANDARD',
    columnSchema: buildColumnSchema(STANDARD_PDF_HEADERS)
  };
}

/**
 * PDF RPTs for English must bypass the generic fixed 8-column PDF worksheet
 * and continue through the same English worksheet builder used by DOCX/XLSX.
 * The schema check also supports older saved English PDF records that predate
 * sourcePdfTemplateProfile metadata.
 */
export function shouldUseEnglishTemplateForStandardPdf({ subject = '', sourceRecords = [], sourceSchema = [] } = {}) {
  if (!isEnglishRPTSubject(subject)) return false;
  const pdfRecords = (Array.isArray(sourceRecords) ? sourceRecords : [])
    .filter(record => record?.sourceFormat === 'PDF_STANDARD_RPT');
  if (!pdfRecords.length) return false;

  const hasEnglishPdfProfile = pdfRecords.some(record =>
    record.sourcePdfTemplateProfile === 'ENGLISH_DSKP' ||
    record.sourcePdfTemplateProfile === 'ENGLISH_DSKP_COMPETENCY' ||
    record.sourcePdfLanguage === 'en'
  );
  if (hasEnglishPdfProfile) return true;

  const labels = new Set((Array.isArray(sourceSchema) ? sourceSchema : [])
    .map(column => clean(column?.label)));
  return [
    'THEME / TOPIC', 'CONTENT STANDARD', 'LEARNING STANDARD',
    'OBJECTIVES', 'SUGGESTED ACTIVITIES', 'NOTES'
  ].every(label => labels.has(label));
}

export const ENGLISH_DSKP_PDF_OUTPUT_HEADERS = Object.freeze([
  'WEEK', 'DATES', 'THEME / TOPIC', 'CONTENT STANDARD',
  'LEARNING STANDARD', 'OBJECTIVES', 'SUGGESTED ACTIVITIES', 'NOTES'
]);

/** Bahasa Melayu DSKP PDFs use the same separated week/date worksheet layout as English. */
export function shouldUseBahasaMelayuTemplateForStandardPdf({ subject = '', sourceRecords = [], sourceSchema = [] } = {}) {
  if (!isBahasaMelayuRPTSubject(subject)) return false;
  const pdfRecords = (Array.isArray(sourceRecords) ? sourceRecords : [])
    .filter(record => record?.sourceFormat === 'PDF_STANDARD_RPT');
  if (!pdfRecords.length) return false;
  if (pdfRecords.some(record => record.sourcePdfTemplateProfile === 'MALAY_DSKP')) return true;
  const labels = new Set((Array.isArray(sourceSchema) ? sourceSchema : [])
    .map(column => clean(column?.label)));
  return [
    'TEMA / TAJUK', 'STANDARD KANDUNGAN', 'STANDARD PEMBELAJARAN',
    'OBJEKTIF', 'CADANGAN AKTIVITI', 'CATATAN'
  ].every(label => labels.has(label));
}

export const MALAY_DSKP_PDF_OUTPUT_HEADERS = Object.freeze([
  'MINGGU', 'TARIKH', 'TEMA / TAJUK', 'STANDARD KANDUNGAN',
  'STANDARD PEMBELAJARAN', 'OBJEKTIF', 'CADANGAN AKTIVITI', 'CATATAN'
]);

/** Sejarah KSSM Tingkatan 2–5 uses the seven-column school PDF row layout. */
export function shouldUseSejarahTemplateForStandardPdf({ subject = '', sourceRecords = [], sourceSchema = [] } = {}) {
  if (!isSejarahRPTSubject(subject)) return false;
  const pdfRecords = (Array.isArray(sourceRecords) ? sourceRecords : [])
    .filter(record => record?.sourceFormat === 'PDF_STANDARD_RPT');
  if (!pdfRecords.length) return false;
  if (pdfRecords.some(record => record.sourcePdfTemplateProfile === 'SEJARAH_DSKP')) return true;
  const labels = new Set((Array.isArray(sourceSchema) ? sourceSchema : [])
    .map(column => clean(column?.label)));
  return [
    'MINGGU', 'TEMA / TAJUK', 'STANDARD KANDUNGAN', 'STANDARD PEMBELAJARAN',
    'OBJEKTIF', 'CADANGAN AKTIVITI', 'CATATAN'
  ].every(label => labels.has(label));
}

export const SEJARAH_DSKP_PDF_OUTPUT_HEADERS = Object.freeze([
  'MINGGU', 'TARIKH', 'TEMA / TAJUK', 'STANDARD KANDUNGAN',
  'STANDARD PEMBELAJARAN', 'OBJEKTIF', 'CADANGAN AKTIVITI', 'CATATAN'
]);


export function shouldUsePendidikanIslamJawiTemplateForStandardPdf({ subject = '', sourceRecords = [] } = {}) {
  return isPendidikanIslamRPTSubject(subject) && (Array.isArray(sourceRecords) ? sourceRecords : [])
    .some(record => record?.sourceFormat === 'PDF_STANDARD_RPT' && String(record?.sourcePdfTemplateProfile || '').startsWith('PENDIDIKAN_ISLAM_JAWI'));
}

export const PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_7 = Object.freeze([
  'ميڠݢو', 'تاجوق / تيما', 'ستندرد كاندوڠن', 'ستندرد ڤمبالجرن', 'أوبجيكتيف', 'چادڠن اكتيۏيتي', 'چاتنت'
]);
export const PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_8 = Object.freeze([
  'ميڠݢو', 'تاجوق / تيما', 'ستندرد كاندوڠن', 'ستندرد ڤمبالجرن', 'أوبجيكتيف', 'چادڠن اكتيۏيتي', 'كومڤيتنسي', 'چاتنت'
]);
