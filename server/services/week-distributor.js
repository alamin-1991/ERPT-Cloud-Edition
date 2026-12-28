const SP_CODE = /(?:^|\n)\s*(\d+(?:\.\d+){1,3})\s+/g;
const CUTI_PATTERN = /^\s*(?:\d{1,2}(?:\s*[-–—]\s*\d{1,2})?[./-]\d{1,2}(?:[./-]\d{2,4})?\s*[:：-]\s*)?CUTI\b/i;
const HOLIDAY_NAME_PATTERN = /^\s*(?:HARI\s+(?:RAYA(?:\s+[A-Z]+)?|THAIPUSAM|KEPUTERAAN(?:\s+(?:SULTAN\s+JOHOR|YDPA|AGONG))?|BURUH|WESAK|HOL|MALAYSIA|KEBANGSAAN)|TAHUN\s+BARU\s+CINA|DEEPAVALI|KRISMAS|AWAL\s+RAMADAN|AWAL\s+MUHARAM|MAULIDUR\s+RASUL|NUZUL\s+AL[- ]QURAN|GOOD\s+FRIDAY)\b/i;
const ENGLISH_HOLIDAY_LINE_PATTERN = /^\s*(?:(?:MOE|KPM)\s+)?(?:ADDITIONAL|PUBLIC|SCHOOL)\s+HOLIDAY\b/i;
function isHolidayLine(value) {
  const line=String(value||'').trim();
  if (/^(?:PROGRAM|UJIAN|PEPERIKSAAN|KARNIVAL|AKTIVITI|MAJLIS|PROJEK|SAMBUTAN)\b/i.test(line)) return false;
  const withoutDatePrefix = line.replace(/^\d{1,2}(?:\s*[-–—]\s*\d{1,2})?[./-]\d{1,2}(?:[./-]\d{2,4})?\s*[:：-]\s*/i, '');
  return CUTI_PATTERN.test(line) || HOLIDAY_NAME_PATTERN.test(withoutDatePrefix) || ENGLISH_HOLIDAY_LINE_PATTERN.test(withoutDatePrefix);
}
function containsHolidayLine(value) {
  const text=String(value||'');
  return cleanLines(text).some(isHolidayLine) || /\([^)]*CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR|TAMBAHAN|UMUM|SEKOLAH|TAHUN\s+BARU\s+CINA|AWAL\s+RAMADAN)[^)]*\)/i.test(text);
}
const TEXT_FIELDS = ['event', 'notes', 'activity', 'rawText', 'objective', 'extraNotes'];

function cleanLines(value) {
  return String(value ?? '').replace(/\r/g, '').split('\n').map(line => line.trim()).filter(Boolean);
}

/** Split SP text into ordered units without rewriting the source wording. */
export function splitStandardLearningItems(value) {
  const text = String(value ?? '').replace(/\r/g, '').trim();
  if (!text) return { prefix: '', items: [] };

  const matches = [...text.matchAll(SP_CODE)];
  if (matches.length) {
    const starts = matches.map(match => match.index + match[0].indexOf(match[1]));
    const prefix = text.slice(0, starts[0]).trim();
    const items = starts.map((start, index) => text.slice(start, starts[index + 1] ?? text.length).trim()).filter(Boolean);
    return { prefix, items };
  }

  const lines = cleanLines(text);
  const prefixLines = [];
  while (lines.length && /^(?:murid\s+boleh\s*:?)$/i.test(lines[0])) prefixLines.push(lines.shift());
  const items = lines.length > 1 ? lines : (lines.length ? [lines.join('\n')] : []);
  return { prefix: prefixLines.join('\n'), items };
}

function distributeContiguously(items, count) {
  const groups = Array.from({ length: count }, () => []);
  if (!items.length || count < 1) return groups;
  const base = Math.floor(items.length / count);
  const remainder = items.length % count;
  let cursor = 0;
  for (let index = 0; index < count; index += 1) {
    const size = base + (index < remainder ? 1 : 0);
    groups[index] = items.slice(cursor, cursor + size);
    cursor += size;
  }
  return groups;
}

/**
 * Recover merged-week metadata from v1.2.7 records. Earlier builds retained
 * merged-cell flags and row indexes but did not persist week-sequence indexes.
 * Only infer when the same merged SP cell is demonstrably repeated across weeks.
 */
export function inferMergedWeekSequences(records = []) {
  const groups = new Map();
  (Array.isArray(records) ? records : []).forEach((record,index) => {
    if (Number(record?.sourceWeekSequenceCount || 1) > 1 || record?.weekDistribution?.method === 'SEQUENTIAL_BALANCED') return;
    const merged = [ ...(record?.sourceMergedFields || []), ...(record?.sourceMergedContinuations || []) ];
    if (!merged.includes('sp')) return;
    const rowIndex = record?.rowIndex ?? record?.sourceRowIndex;
    const week = Number(record?.originalWeek ?? record?.week);
    const sp = String(record?.sourceOriginalSp ?? record?.sp ?? '').trim();
    if (rowIndex == null || !Number.isFinite(week) || !sp) return;
    const key = `${record?.sourceId || 'source'}|${record?.sourceFormat || ''}|${rowIndex}`;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push({ index, week, sp });
  });

  const output = (Array.isArray(records) ? records : []).map(record => ({ ...record }));
  for (const group of groups.values()) {
    const weeks = [...new Set(group.map(item=>item.week))].sort((a,b)=>a-b);
    const spValues = [...new Set(group.map(item=>item.sp))];
    if (weeks.length < 2 || spValues.length !== 1) continue;
    group.forEach(item => {
      output[item.index].sourceWeekSequenceIndex = weeks.indexOf(item.week) + 1;
      output[item.index].sourceWeekSequenceCount = weeks.length;
      output[item.index].sourceWeekSequenceInferred = true;
    });
  }
  return output;
}

/**
 * DOCX and matrix parsers can identify several week labels attached to one
 * merged source cell. Split the SP list into contiguous, balanced groups and
 * assign each group to its matching week sequence index.
 */
export function distributeMergedWeekStandards(records = [], columnSchema = []) {
  const extraSPFields = (Array.isArray(columnSchema) ? columnSchema : [])
    .filter(column => column?.extra && /STANDARD\s+PEMBELAJARAN|\bSP\b/i.test(String(column.label || '')))
    .map(column => ({ key:column.key, label:column.label, extra:true }));
  const fields = [{ key:'sp', label:'STANDARD PEMBELAJARAN', extra:false }, ...extraSPFields];

  return (Array.isArray(records) ? records : []).map(record => {
    const count = Number(record?.sourceWeekSequenceCount || 1);
    const index = Number(record?.sourceWeekSequenceIndex || 1);
    if (record?.weekDistribution?.method === 'SEQUENTIAL_BALANCED') return { ...record };
    if (count <= 1 || index < 1 || index > count) return { ...record };

    const next = { ...record, extraFields:{ ...(record.extraFields || {}) } };
    const distributedFields = {};
    const originalExtraSP = { ...(record.sourceOriginalExtraSP || {}) };
    let needsReview = false;

    for (const field of fields) {
      const original = String(field.extra ? next.extraFields[field.key] ?? '' : next.sp ?? '').trim();
      if (!original) continue;
      const { prefix, items } = splitStandardLearningItems(original);
      if (!items.length) {
        needsReview = true;
        continue;
      }
      const groups = distributeContiguously(items, count);
      const selected = groups[index - 1] || [];
      const assigned = [index === 1 ? prefix : '', ...selected].filter(Boolean).join('\n').trim();
      if (field.extra) {
        next.extraFields[field.key] = assigned;
        originalExtraSP[field.key] = originalExtraSP[field.key] || original;
      } else {
        next.sp = assigned;
        next.sourceOriginalSp = next.sourceOriginalSp || original;
      }
      const fieldNeedsReview = items.length < count;
      needsReview ||= fieldNeedsReview;
      distributedFields[field.key] = {
        label:field.label,
        totalItems:items.length,
        assignedItems:selected.length,
        status:fieldNeedsReview ? 'NEEDS_REVIEW' : 'DISTRIBUTED'
      };
    }

    if (!Object.keys(distributedFields).length) return next;
    const firstExtraSP = extraSPFields.map(field => next.extraFields[field.key]).find(value => String(value || '').trim());
    const firstSP = String(next.sp || firstExtraSP || '').trim();
    const titleFallback = String(next.title || next.subTitle || next.field || next.subField || next.skill || next.learningContent || '').trim();
    const primaryContent = firstSP || titleFallback;
    const primaryContentField = firstSP ? (next.sp ? 'sp' : 'extraSP') : (titleFallback ? (next.title ? 'title' : next.subTitle ? 'subTitle' : next.field ? 'field' : next.subField ? 'subField' : next.skill ? 'skill' : 'learningContent') : '');
    const reviewNotes = [...(Array.isArray(next.reviewNotes) ? next.reviewNotes : [])];
    if (needsReview && !reviewNotes.some(note => /agihan SP/i.test(note))) reviewNotes.push('Agihan SP automatik memerlukan semakan guru.');
    next.sourceOriginalExtraSP = originalExtraSP;
    next.primaryContent = primaryContent;
    next.primaryContentField = primaryContentField;
    next.primaryContentLabel = primaryContentField === 'sp' || primaryContentField === 'extraSP' ? 'Standard Pembelajaran' : (primaryContentField ? 'Tajuk' : '');
    next.reviewStatus = primaryContent ? (record.reviewStatus === 'NEEDS_REVIEW' ? 'NEEDS_REVIEW' : 'READY_TO_REVIEW') : 'NEEDS_REVIEW';
    next.reviewNotes = reviewNotes;
    next.weekDistributionStatus = needsReview ? 'NEEDS_REVIEW' : 'DISTRIBUTED';
    next.weekDistribution = {
      method:'SEQUENTIAL_BALANCED',
      sourceWeekSequenceIndex:index,
      sourceWeekSequenceCount:count,
      fields:distributedFields
    };
    return next;
  });
}

export function stripLegacyHolidayMentions(value) {
  let text = String(value ?? '').replace(/\r/g, '');
  if (!text || !containsHolidayLine(text)) return text.trim();
  text = text.replace(/\([^)]*\bCUTI\b[^)]*\)/gi, '');
  return cleanLines(text).filter(line => !isHolidayLine(line)).join('\n').trim();
}

function recordHasTeachingContent(record) {
  const fields = ['field', 'subField', 'skill', 'title', 'subTitle', 'sk', 'sp', 'objective', 'learningContent', 'project', 'domain'];
  return fields.some(key => stripLegacyHolidayMentions(record?.[key]).trim());
}

export function isLegacyHolidayOnlyRecord(record = {}) {
  if (record?.sourceHolidayOnly === true) return true;
  const values = [
    ...TEXT_FIELDS.map(key => String(record?.[key] ?? '')),
    String(record?.title ?? ''), String(record?.subTitle ?? ''),
    ...Object.values(record?.extraFields || {}).map(value => String(value ?? ''))
  ];
  const hasHoliday = values.some(containsHolidayLine);
  if (!hasHoliday || recordHasTeachingContent(record)) return false;
  const remaining = values.map(stripLegacyHolidayMentions).join(' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return !remaining;
}


function hasMeaningfulContent(record) {
  const fields = ['event','domain','field','subField','skill','title','subTitle','project','learningContent','sk','sp','objective','activity','bbm','bbmEmkKbat','emkKbat','emk','emkBbm','kbat','notes','standardPerformanceLevel','performanceInterpretation','criteria','workProcess','strategy','rawText'];
  if (fields.some(key => String(record?.[key] ?? '').trim())) return true;
  return Object.values(record?.extraFields || {}).some(value => String(value ?? '').trim());
}

/** Remove old-year holiday rows and strip old holiday annotations from content. */
export function removeLegacyHolidayRecords(records = []) {
  const kept = [];
  const removed = [];
  const droppedEmpty = [];
  for (const record of (Array.isArray(records) ? records : [])) {
    if (isLegacyHolidayOnlyRecord(record)) {
      removed.push(record);
      continue;
    }
    const next = { ...record };
    for (const key of TEXT_FIELDS) {
      if (typeof next[key] === 'string') next[key] = stripLegacyHolidayMentions(next[key]);
    }
    if (next.extraFields && typeof next.extraFields === 'object') {
      next.extraFields = Object.fromEntries(Object.entries(next.extraFields).map(([key, value]) => [key, typeof value === 'string' ? stripLegacyHolidayMentions(value) : value]));
    }
    if (!hasMeaningfulContent(next)) {
      droppedEmpty.push(next);
      continue;
    }
    kept.push(next);
  }
  return { kept, removed, droppedEmpty };
}
