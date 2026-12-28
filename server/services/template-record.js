import { getKP2027LayoutProfile, KP2027_LAYOUT_PROFILES } from '../../shared/kp2027-layout.js';

/**
 * Source-preserving RPT normalisation.
 *
 * Source documents are normalised into the school's approved RPT template.
 * KP2027 source-specific headers are mapped into the fixed school columns;
 * their original values remain available in the archived source records.
 */

const SUPPORTED_KEYS = new Set([
  'level','week','dates','event','domain','field','subField','skill','title','subTitle',
  'project','learningContent','sk','sp','objective','activity','competency','bbm','emkKbat',
  'bbmEmkKbat','emk','emkBbm','kbat','notes','rawText'
]);

const TECHNICAL_KEYS = [
  'id','sourceId','sourceRole','processMode','level','subject','sourceYear','targetYear',
  'sourceFramework','targetFramework','curriculumStatus','curriculumWarnings','kp2027Profile','sourceWeekLabel','sourceHolidayOnly','sourceHolidayLabel','sourceTermBreakCalendarRow',
  'originalWeek','week','dates','targetDates','event','domain','field','subField','skill',
  'title','subTitle','project','learningContent','sk','sp','objective','activity','competency','bbm',
  'emkKbat','bbmEmkKbat','emk','emkBbm','kbat','notes','rawText','rowIndex','sourceRowIndex',
  'sourceTableIndex','sourceFormat','sourcePdfPageStart','sourcePdfPagesRead','sourcePdfLanguage','sourcePdfColumnCount','sourcePdfTemplateProfile','sourceWeek','sourceWeekInferred','sourceWeekSequenceIndex',
  'sourceWeekSequenceCount','sourceWeekSequenceInferred','sourceMergedFields',
  'sourceMergedContinuations','sourceOriginalSp','sourceOriginalExtraSP','manualWeekOverride',
  'weekDistribution','weekDistributionStatus','weekDistributionReview','reviewStatus',
  'reviewNotes','parserWarnings','primaryContent','primaryContentField','primaryContentLabel',
  'sourceHasSkColumn','sourceHasSpColumn','templateMappingVersion','createdAt','updatedAt','pjpkLesson','activityHtml','targetCalendarEvent','targetCalendarYear','calendarEventType',
  'activityDoc','transferStatus','transferNote','transferSourceId','sourceId','targetCalendarWeek'
];

const text = value => String(value ?? '').trim();

const STANDARD_TEMPLATE_COLUMNS = [
  { key:'week', label:'MINGGU', kind:'number', system:true },
  { key:'dates', label:'TARIKH', kind:'text', system:true },
  { key:'event', label:'PERKARA', kind:'textarea', system:true },
  { key:'title', label:'TAJUK', kind:'textarea', system:true },
  { key:'sk', label:'STANDARD KANDUNGAN', kind:'textarea', system:true },
  { key:'sp', label:'STANDARD PEMBELAJARAN', kind:'textarea', system:true },
  { key:'activity', label:'AKTIVITI', kind:'textarea', system:true },
  { key:'bbmEmkKbat', label:'BBM / EMK / KBAT', kind:'textarea', system:true },
  { key:'notes', label:'CATATAN', kind:'textarea', system:true }
];
const PJPK_TEMPLATE_COLUMNS = [
  ...STANDARD_TEMPLATE_COLUMNS.slice(0,3),
  { key:'domain', label:'PJ / PK', kind:'text', system:true },
  ...STANDARD_TEMPLATE_COLUMNS.slice(3)
];

export function buildTemplateSchema(subject = '') {
  const value = text(subject).toLocaleLowerCase('ms');
  const isPJPK = value.includes('pjpk') || value.includes('pendidikan jasmani dan pendidikan kesihatan');
  return (isPJPK ? PJPK_TEMPLATE_COLUMNS : STANDARD_TEMPLATE_COLUMNS).map(column => ({ ...column }));
}

function mapKP2027ProfileToSchoolTemplate(record = {}, sourceSchema = []) {
  const profile = getKP2027LayoutProfile(record.kp2027Profile) || getKP2027LayoutProfile(sourceSchema);
  const isKP2027 = String(record.sourceFramework || '').toUpperCase() === 'KP2027' || Boolean(profile);
  if (!isKP2027 || Number(record.templateMappingVersion) === 1) return record;

  // Preserve the actual subject-specific KP2027 fields. Earlier output mapping
  // flattened BIDANG/SUBBIDANG/KEMAHIRAN/PROJEK into TAJUK, which made it
  // impossible to show the correct header for each Tingkatan 1 subject.
  // The output-schema layer now chooses the appropriate header labels while
  // this normalizer keeps the original field values and Word merge metadata.
  const next = { ...record };

  if (!text(next.bbmEmkKbat)) {
    const combined = combinedMaterialValue(next);
    if (combined) next.bbmEmkKbat = combined;
  }

  // Retain the existing edit-protection marker: once a teacher has edited a
  // normalized record, reopening it must not reconstruct cleared values from
  // the archived source-only fields.
  next.templateMappingVersion = 1;
  return next;
}

function uniqueBlocks(values) {
  const seen = new Set();
  return values.map(text).filter(value => {
    if (!value || seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

function labelledValue(label, value) {
  const clean = text(value);
  return clean ? `${label}: ${clean}` : '';
}

function combinedMaterialValue(record = {}) {
  return uniqueBlocks([
    record.bbmEmkKbat,
    record.emkBbm,
    record.emkKbat,
    labelledValue('BBM', record.bbm),
    labelledValue('EMK', record.emk),
    labelledValue('KBAT', record.kbat)
  ]).join('\n');
}

function recoverLegacyKP2027Title(record, sourceSchema) {
  if (record?.kp2027Profile) return record;
  const keys = new Set((Array.isArray(sourceSchema) ? sourceSchema : []).map(column => column?.key));
  // v1.2.10 flattened these KP2027 structural columns into TAJUK. Only reverse
  // that exact labelled representation when the source schema has no matching
  // structural columns of its own.
  const canRecover = !keys.has('field') && !keys.has('subField') && !keys.has('skill');
  if (!canRecover) return record;

  const original = text(record.title);
  if (!/^(?:Bidang|Subbidang|Kemahiran)\s*:/im.test(original)) return record;

  const next = { ...record };
  const remaining = [];
  for (const line of original.split(/\r?\n/)) {
    const match = line.trim().match(/^(Bidang|Subbidang|Kemahiran)\s*:\s*(.*)$/i);
    if (match) {
      const key = match[1].toLowerCase() === 'bidang' ? 'field'
        : match[1].toLowerCase() === 'subbidang' ? 'subField' : 'skill';
      if (!text(next[key]) && text(match[2])) next[key] = text(match[2]);
      continue;
    }
    // Old normalisation sometimes left an empty source label, such as
    // "Buku teks:", inside the flattened TAJUK cell. It carries no value.
    if (/^Buku\s+teks\s*:\s*$/i.test(line.trim())) continue;
    remaining.push(line);
  }
  next.title = remaining.join('\n').trim();
  return next;
}

export function isSupportedTemplateSourceKey(key) {
  const value = String(key || '');
  return SUPPORTED_KEYS.has(value) || /^extra_sp_(?:psikomotor|kognitif|afektif|bahagian_\d+)$/.test(value);
}

/**
 * Keep recognised curriculum/RPT columns only. Assessment-only fields such as
 * Tahap Penguasaan and Tafsiran are not part of the active RPT model.
 */
export function filterTemplateSourceSchema(schema = []) {
  return (Array.isArray(schema) ? schema : []).filter(column => {
    if (!column?.key || !isSupportedTemplateSourceKey(column.key)) return false;
    if (column.key === 'standardPerformanceLevel' || column.key === 'performanceInterpretation') return false;
    return true;
  }).map(column => ({ ...column }));
}

/**
 * Keep the original subject-specific data shape while stripping unsupported
 * assessment/source-only properties. No source content is moved into TAJUK.
 */
export function normalizeTemplateRecord(record = {}, subject = '', sourceSchema = []) {
  const mapped = mapKP2027ProfileToSchoolTemplate(record, sourceSchema);
  const migrated = recoverLegacyKP2027Title(mapped, sourceSchema);
  const next = {};
  for (const key of TECHNICAL_KEYS) {
    if (Object.hasOwn(migrated, key)) next[key] = migrated[key];
  }

  const allowedExtras = new Set(filterTemplateSourceSchema(sourceSchema)
    .filter(column => column.extra || String(column.key).startsWith('extra_'))
    .map(column => column.key));
  const extras = {};
  for (const key of allowedExtras) {
    const value = migrated.extraFields?.[key];
    if (text(value)) extras[key] = value;
  }
  if (Object.keys(extras).length) next.extraFields = extras;
  else delete next.extraFields;

  for (const key of SUPPORTED_KEYS) {
    if (Object.hasOwn(next, key) && typeof next[key] === 'string') next[key] = text(next[key]);
  }
  next.week = migrated.week ?? migrated.originalWeek ?? null;
  next.originalWeek = migrated.originalWeek ?? migrated.week ?? null;
  // Keep the established BBM/EMK/KBAT consolidation for plans that use the
  // combined school-template column, while retaining the source-specific
  // fields above for dynamic subject layouts.
  const combinedMaterials = combinedMaterialValue(next);
  if (Number(next.templateMappingVersion) !== 1 && combinedMaterials) next.bbmEmkKbat = combinedMaterials;
  if (subject) next.subject = migrated.subject || subject;
  return next;
}
