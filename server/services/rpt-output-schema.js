import { buildTemplateSchema, filterTemplateSourceSchema, normalizeTemplateRecord } from './template-record.js';
import { getKP2027LayoutProfile } from '../../shared/kp2027-layout.js';

const FIXED_PREFIX = [
  { key:'week', label:'MINGGU', kind:'number', system:true },
  { key:'dates', label:'TARIKH', kind:'text', system:true },
  { key:'event', label:'PERKARA', kind:'textarea', system:true }
];

const EMK_KEYS = new Set(['emk','emkBbm','emkKbat','bbmEmkKbat']);
const ALWAYS_VISIBLE_SOURCE_KEYS = new Set(['week','dates','event','activity','notes','rawText']);

const LEGACY_RECORD_COLUMNS = [
  ['field','BIDANG'],['subField','SUBBIDANG'],['skill','KEMAHIRAN'],['domain','PJ / PK'],
  ['project','PROJEK'],['learningContent','KANDUNGAN PEMBELAJARAN'],['title','TAJUK'],
  ['subTitle','SUBTAJUK'],['sk','STANDARD KANDUNGAN'],['sp','STANDARD PEMBELAJARAN'],
  ['objective','OBJEKTIF'],['activity','AKTIVITI'],['competency','KOMPETENSI'],['bbm','BBM'],
  ['bbmEmkKbat','BBM / EMK / KBAT'],['emkKbat','EMK / KBAT'],['emk','EMK'],
  ['kbat','KBAT'],['notes','CATATAN'],['rawText','TEKS ASAL']
];

const text = value => String(value ?? '').trim();

function inferLegacySchema(records = []) {
  return LEGACY_RECORD_COLUMNS
    .filter(([key]) => (records || []).some(record => text(record?.[key])))
    .map(([key,label]) => ({ key,label,kind:'textarea' }));
}

function withRecoveredStructuralColumns(schema, records) {
  const output = schema.map(column => ({ ...column }));
  const findIndex = key => output.findIndex(column => column.key === key);
  let structuralInsertIndex = findIndex('title');
  if (structuralInsertIndex < 0) structuralInsertIndex = output.length;
  for (const [key,label] of [['field','BIDANG'],['subField','SUBBIDANG'],['skill','KEMAHIRAN']]) {
    if (findIndex(key) >= 0 || !(records || []).some(record => text(record?.[key]))) continue;
    output.splice(structuralInsertIndex,0,{ key,label,kind:'textarea', recoveredFromLegacy:true });
    structuralInsertIndex += 1;
  }
  return output;
}

function columnHasValues(column, records) {
  if (ALWAYS_VISIBLE_SOURCE_KEYS.has(column.key)) return true;
  if (column.key === 'bbmEmkKbat') return (records || []).some(record => text(outputColumnValue(record,column))); 
  if (column.extra || String(column.key).startsWith('extra_')) {
    return (records || []).some(record => text(record.extraFields?.[column.key]));
  }
  return (records || []).some(record => text(record[column.key]));
}

function cloneColumn(column) {
  return {
    key:String(column.key),
    label:String(column.label || column.key).trim(),
    kind:column.kind || 'textarea',
    ...(column.extra ? { extra:true } : {}),
    ...(column.optional ? { optional:true } : {}),
    ...(column.sourceIndex !== undefined ? { sourceIndex:column.sourceIndex } : {}),
    ...(column.system ? { system:true } : {}),
    ...(column.recoveredFromLegacy ? { recoveredFromLegacy:true } : {}),
    ...(column.layoutProfile ? { layoutProfile:column.layoutProfile } : {}),
    ...(column.layoutRole ? { layoutRole:column.layoutRole } : {})
  };
}

function makeSystemColumn(key,label,kind='textarea') {
  return { key,label,kind,system:true };
}

/**
 * Tingkatan 1 KP2027 output follows the actual subject source header/order.
 * The source's first week cell may contain both week and date; the output
 * always separates those values into two adjacent columns. No default
 * PERKARA/AKTIVITI/BBM columns are invented when the source does not contain
 * them. This is deliberately separate from the fixed DSKP T2–T5 schema.
 */
function sourceWeekLabel(column = {}) {
  const label = text(column.label).toUpperCase().replace(/\s+/g,' ').trim();
  if (/^WEEK\s*\/\s*DATES$/.test(label)) return 'WEEK';
  if (/^MINGGU\s*\/\s*TARIKH$/.test(label)) return 'MINGGU';
  return text(column.label) || 'MINGGU';
}

function sourceDateLabel(column = {}) {
  const label = text(column.label).toUpperCase().replace(/\s+/g,' ').trim();
  if (/^WEEK\s*\/\s*DATES$/.test(label) || /^WEEK$/.test(label)) return 'DATES';
  if (/^MINGGU\s*\/\s*TARIKH$/.test(label) || /^MINGGU/.test(label)) return 'TARIKH';
  return /WEEK|DATE/u.test(label) ? 'DATES' : 'TARIKH';
}

function buildSourceDrivenSubjectSchema(input = [], records = []) {
  const source = (Array.isArray(input) ? input : []).filter(column => column?.key);
  const weekColumn = source.find(column => column.key === 'week');
  const explicitDatesColumn = source.find(column => column.key === 'dates');
  const output = [];

  if (weekColumn) {
    // Do not carry the source's combined WEEK / DATES presentation role into
    // the editor: week and date are now independently editable fields.
    const outputWeekColumn = cloneColumn(weekColumn);
    delete outputWeekColumn.layoutRole;
    output.push({ ...outputWeekColumn, label:sourceWeekLabel(weekColumn), kind:'number' });
    output.push(explicitDatesColumn
      ? { ...cloneColumn(explicitDatesColumn), label:text(explicitDatesColumn.label) || sourceDateLabel(weekColumn), kind:'text' }
      : makeSystemColumn('dates',sourceDateLabel(weekColumn),'text'));
  } else {
    output.push(makeSystemColumn('week','MINGGU','number'));
    output.push(makeSystemColumn('dates','TARIKH','text'));
  }

  for (const column of source) {
    if (column.key === 'week' || column.key === 'dates') continue;
    // Keep every recognised source header in its original order, including
    // fields that are intentionally blank in some/all source rows.
    output.push(cloneColumn(column));
  }
  return output;
}

function isEnglishDskpSubjectSchema(input = [], records = [], subject = '') {
  const name = text(subject).toLocaleLowerCase('ms');
  if (!/bahasa\s+inggeris|english/.test(name)) return false;
  const labels = new Set((Array.isArray(input) ? input : []).map(column =>
    text(column?.label).toUpperCase().replace(/\s+/g,' ').trim()
  ));
  const required = ['THEME / TOPIC','CONTENT STANDARD','LEARNING STANDARD','OBJECTIVES','SUGGESTED ACTIVITIES','NOTES'];
  if (!required.every(label => labels.has(label))) return false;
  // The English DSKP RPT has its own source-defined header order at every
  // DSKP level. Detect it by its complete header set, not by the level number.
  return true;
}

function isBahasaMelayuDskpSubjectSchema(input = [], records = [], subject = '') {
  if (!/bahasa\s+melayu/i.test(text(subject))) return false;
  if ((Array.isArray(records) ? records : []).some(record =>
    String(record?.sourceFramework || '').toUpperCase() === 'KP2027' ||
    String(record?.sourceFormat || '').toUpperCase() === 'DOCX_KP2027_PROFILE'
  )) return false;
  const labels = new Set((Array.isArray(input) ? input : []).map(column =>
    text(column?.label).toUpperCase().replace(/\s+/g,' ').trim()
  ));
  const required = ['TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','CATATAN'];
  return required.every(label => labels.has(label));
}

export function usesBahasaMelayuDskpOutput({ sourceSchema = [], records = [], subject = '' } = {}) {
  const input = (Array.isArray(sourceSchema) ? sourceSchema : []).filter(column => column?.key);
  return isBahasaMelayuDskpSubjectSchema(input, records, subject);
}

function isSejarahDskpSubjectSchema(input = [], records = [], subject = '') {
  if (!/\bsejarah\b/i.test(text(subject))) return false;
  if ((Array.isArray(records) ? records : []).some(record =>
    String(record?.sourceFramework || '').toUpperCase() === 'KP2027' ||
    String(record?.sourceFormat || '').toUpperCase() === 'DOCX_KP2027_PROFILE'
  )) return false;
  const labels = new Set((Array.isArray(input) ? input : []).map(column =>
    text(column?.label).toUpperCase().replace(/\s+/g,' ').trim()
  ));
  return [
    'MINGGU', 'TEMA / TAJUK', 'STANDARD KANDUNGAN', 'STANDARD PEMBELAJARAN',
    'OBJEKTIF', 'CADANGAN AKTIVITI', 'CATATAN'
  ].every(label => labels.has(label));
}

export function usesSejarahDskpOutput({ sourceSchema = [], records = [], subject = '' } = {}) {
  const input = (Array.isArray(sourceSchema) ? sourceSchema : []).filter(column => column?.key);
  return isSejarahDskpSubjectSchema(input, records, subject);
}

/**
 * Only the KP2027 Bahasa Melayu Tingkatan 1 SmartRPH DOCX profile uses the
 * source-row language worksheet route. Other KP2027 subjects keep their own
 * established template/export behaviour.
 */
export function usesBahasaMelayuKP2027WordOutput({ sourceSchema = [], records = [], subject = '' } = {}) {
  if (!/bahasa\s+melayu/i.test(text(subject))) return false;
  const profile = getKP2027LayoutProfile(Array.isArray(sourceSchema) ? sourceSchema : []);
  if (profile?.id !== 'kp2027-bahasa-melayu-t1') return false;
  return (Array.isArray(records) ? records : []).some(record =>
    String(record?.sourceFramework || '').toUpperCase() === 'KP2027' &&
    String(record?.sourceFormat || '').toUpperCase() === 'DOCX_KP2027_PROFILE' &&
    record?.kp2027Profile === profile.id
  );
}

function isLegacyPJPKSourceSchema(input = [], records = []) {
  // The older PJPK DSKP/workbook layout has an explicit PJ / PK domain.
  // KP2027 PJPK DOCX uses BIDANG/SUBBIDANG/SP and must not be forced into it.
  return (Array.isArray(input) && input.some(column => column?.key === 'domain')) ||
    (Array.isArray(records) && records.some(record => ['PJ','PK'].includes(text(record?.domain).toUpperCase())));
}

export function buildRPTOutputSchema(sourceSchema = [], records = [], subject = '') {
  let input = filterTemplateSourceSchema(sourceSchema).filter(column => column.key !== 'level');
  const kp2027Profile = getKP2027LayoutProfile(input);
  const isKP2027 = Boolean(kp2027Profile) || (records || []).some(record => String(record?.sourceFramework || '').toUpperCase() === 'KP2027');
  if (!input.length) input = inferLegacySchema(records);
  input = withRecoveredStructuralColumns(input, records);

  // Tingkatan 1 KP2027 is source-header driven: retain the exact subject
  // fields/order and add a separate date column after the week. This includes
  // the KP2027 PJPK profile (BIDANG/SUBBIDANG/SP), which is distinct from the
  // legacy PJ/PK two-lesson template below.
  // Under the staged transition, KP2027 is the Tingkatan 1 framework. Its
  // subject headers are therefore source-driven even when this function is
  // called with source metadata only (before individual records are loaded).
  // Tingkatan 2–5 continue through the established DSKP/KSSM path.
  if (isKP2027) return buildSourceDrivenSubjectSchema(input,records);

  // The supplied English DSKP table has its own source-defined sequence.
  // Apply it only when the exact English header set is detected at T1.
  if (!isKP2027 && isEnglishDskpSubjectSchema(input,records,subject)) {
    return buildSourceDrivenSubjectSchema(input,records);
  }

  // Bahasa Melayu DSKP (PDF/Word) shares the English DSKP output structure:
  // week and date are independent columns, followed by the six original
  // Malay content columns. KP2027 Tingkatan 1 remains on its dedicated profile.
  if (!isKP2027 && isBahasaMelayuDskpSubjectSchema(input,records,subject)) {
    return buildSourceDrivenSubjectSchema(input,records);
  }

  // Sejarah KSSM PDF T2–T5 keeps the seven source columns, but uses the
  // same separated WEEK/DATE structure as the other subject-specific PDFs.
  if (!isKP2027 && isSejarahDskpSubjectSchema(input,records,subject)) {
    return buildSourceDrivenSubjectSchema(input,records);
  }

  // Older v1.2.10 records may have been saved with forced TAJUK/SK columns.
  // Remove those columns when their recovered data is empty.
  input = input.filter(column => columnHasValues(column,records));

  const find = key => input.find(column => column.key === key);
  const sourceWeek = find('week');
  const sourceDates = find('dates');
  const prefix = [
    sourceWeek ? { ...cloneColumn(sourceWeek), label:sourceWeekLabel(sourceWeek), kind:'number' } : cloneColumn(FIXED_PREFIX[0]),
    sourceDates ? cloneColumn(sourceDates) : { ...cloneColumn(FIXED_PREFIX[1]), label:sourceWeek ? sourceDateLabel(sourceWeek) : FIXED_PREFIX[1].label },
    find('event') ? cloneColumn(find('event')) : cloneColumn(FIXED_PREFIX[2])
  ];
  const consumed = new Set(['week','dates','event']);
  const middle = input.filter(column => !consumed.has(column.key)).map(cloneColumn);

  const hasActivity = middle.some(column => column.key === 'activity');
  const hasEmk = middle.some(column => EMK_KEYS.has(column.key));
  const hasNotes = middle.some(column => column.key === 'notes');
  const hasRawText = middle.some(column => column.key === 'rawText') ||
    (records || []).some(record => text(record.rawText));

  if (hasRawText && !middle.some(column => column.key === 'rawText')) middle.push(makeSystemColumn('rawText','TEKS ASAL'));
  if (!hasActivity) {
    const insertIndex = middle.findIndex(column => EMK_KEYS.has(column.key) || column.key === 'notes');
    middle.splice(insertIndex < 0 ? middle.length : insertIndex,0,makeSystemColumn('activity','AKTIVITI'));
  }
  if (!hasEmk) {
    const notesIndex = middle.findIndex(column => column.key === 'notes');
    middle.splice(notesIndex < 0 ? middle.length : notesIndex,0,makeSystemColumn('emk','EMK'));
  }
  if (!hasNotes) middle.push(makeSystemColumn('notes','CATATAN'));

  return [...prefix,...middle];
}

export function outputColumnValue(record = {}, column = {}) {
  if (column.key === 'dates') return record.targetDates ?? record.dates ?? '';
  if (column.key === 'week') return record.week ?? record.originalWeek ?? '';
  if (column.key === 'emkBbm') return record.emkBbm ?? ''; 
  if (column.extra || String(column.key).startsWith('extra_')) return record.extraFields?.[column.key] ?? '';
  if (column.key === 'bbmEmkKbat') {
    const values = [
      record.bbmEmkKbat,
      record.emkKbat,
      text(record.bbm) ? `BBM: ${text(record.bbm)}` : '',
      text(record.emk) ? `EMK: ${text(record.emk)}` : '',
      text(record.kbat) ? `KBAT: ${text(record.kbat)}` : ''
    ];
    return [...new Set(values.map(text).filter(Boolean))].join('\n');
  }
  return record[column.key] ?? '';
}

export function outputValueForWeek(records = [], column = {}) {
  const output = [];
  const seenMergedValues = new Set();
  const materialKey = ['bbm','emkKbat','bbmEmkKbat','emkBbm','emk','kbat'].includes(column.key);
  for (const record of (Array.isArray(records) ? records : [])) {
    const value = text(outputColumnValue(record,column));
    if (!value) continue;
    const continued = Array.isArray(record.sourceMergedContinuations) && record.sourceMergedContinuations.includes(column.key);
    const repeatedMaterial = materialKey && seenMergedValues.has(value);
    if ((continued || repeatedMaterial) && seenMergedValues.has(value)) continue;
    output.push(value);
    if (materialKey || (Array.isArray(record.sourceMergedFields) && record.sourceMergedFields.includes(column.key))) {
      seenMergedValues.add(value);
    }
  }
  return output.join('\n\n');
}

export function templateStyleColumnForKey(key, isPJPK = false) {
  const base = isPJPK
    ? { week:1,dates:2,event:3,domain:4,title:5,sk:6,sp:7,activity:8,bbmEmkKbat:9,notes:10 }
    : { week:1,dates:2,event:3,title:4,sk:5,sp:6,activity:7,bbmEmkKbat:8,notes:9 };
  if (['field','subField','skill','subTitle','project','learningContent'].includes(key)) return base.title || 4;
  if (key === 'sk') return base.sk || 5;
  if (key === 'sp' || key === 'objective' || key === 'competency') return base.sp || 6;
  if (['bbm','emkKbat','bbmEmkKbat','emkBbm','emk','kbat'].includes(key)) return base.bbmEmkKbat || 8;
  return base[key] || 4;
}

export function outputColumnWidth(column = {}) {
  const key = column.key;
  if (key === 'week') return 9;
  if (key === 'dates') return 22;
  if (key === 'notes') return 26;
  if (key === 'sp' || key === 'activity' || String(key).startsWith('extra_sp_')) return 34;
  if (['sk','title','field','subField','skill','subTitle'].includes(key)) return 28;
  if (['bbm','emkKbat','bbmEmkKbat','emkBbm','emk','kbat'].includes(key)) return 27;
  if (key === 'event') return 24;
  if (key === 'domain') return 12;
  return 24;
}

export function recordsToCsv(records = [], sourceSchema = [], subject = '') {
  const normalizedRecords = (Array.isArray(records) ? records : []).map(record => normalizeTemplateRecord(record,subject,sourceSchema));
  const outputSchema = buildRPTOutputSchema(sourceSchema,normalizedRecords,subject);
  const quote = value => `"${String(value ?? '').replace(/"/g,'""')}"`;
  const groups = new Map();
  normalizedRecords.forEach((record,index) => {
    const week = record.week ?? record.originalWeek;
    const numeric = Number(week);
    const key = Number.isFinite(numeric) && String(week).trim() !== '' ? `week:${numeric}` : `row:${index}`;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(record);
  });
  const rows = [...groups.values()].filter(group => group.some(record => outputSchema.some(column =>
    !['week','dates'].includes(column.key) && text(outputColumnValue(record,column))
  ))).map(group => outputSchema.map(column => {
    const values = [...new Set(group.map(record => text(outputColumnValue(record,column))).filter(Boolean))];
    return quote(values.join('\n'));
  }).join(','));
  return [outputSchema.map(column => quote(column.label)).join(','),...rows].join('\r\n');
}

export function isPJPKOutputSchema(sourceSchema = [], subject = '') {
  return String(subject).toLocaleLowerCase('ms').includes('pjpk') ||
    (Array.isArray(sourceSchema) && sourceSchema.some(column => column?.key === 'domain'));
}

/** ePBD-specific export: intentionally independent of the RPT output schema. */
export function recordsToEpbdCsv(records = [], { level = '', subject = '' } = {}) {
  const headers = ['TINGKATAN','SUBJEK','TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF'];
  const quote = value => `"${String(value ?? '').replace(/"/g,'""')}"`;
  const seen = new Set();
  const rows = [];
  for (const sourceRecord of (Array.isArray(records) ? records : [])) {
    const extraSchema = Object.keys(sourceRecord?.extraFields || {}).map(key => ({key,label:key,kind:'textarea',extra:true}));
    const record = normalizeTemplateRecord(sourceRecord,subject,extraSchema);
    const title = [...new Set([record.title,record.subTitle,
      record.field ? `Bidang: ${record.field}` : '',
      record.subField ? `Subbidang: ${record.subField}` : '',
      record.skill ? `Kemahiran: ${record.skill}` : ''
    ].map(text).filter(Boolean))].join('\n');
    const extraSP = Object.entries(record.extraFields || {})
      .filter(([key,value]) => /^extra_sp_/.test(key) && text(value))
      .map(([key,value]) => `${key.replace(/^extra_sp_/,'SP ').replace(/_/g,' ').toUpperCase()}: ${text(value)}`);
    const sp = [...new Set([record.sp,...extraSP].map(text).filter(Boolean))].join('\n');
    const values = [level || record.level || '',subject || record.subject || '',title,record.sk || '',sp,record.objective || ''];
    if (!values.slice(2).some(value => text(value))) continue;
    const identity = JSON.stringify(values.map(value => text(value)));
    if (seen.has(identity)) continue;
    seen.add(identity);
    rows.push(values.map(quote).join(','));
  }
  return [headers.map(quote).join(','),...rows].join('\r\n');
}
