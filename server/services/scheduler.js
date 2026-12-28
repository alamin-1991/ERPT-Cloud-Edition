import { inferMergedWeekSequences, distributeMergedWeekStandards, removeLegacyHolidayRecords, isLegacyHolidayOnlyRecord } from './week-distributor.js';
import { normalizeTemplateRecord } from './template-record.js';
import { buildTargetCalendarEventRecords } from './target-calendar-events.js';
import { shouldRemovePreviousYearSourceHolidays, inferSourceYearFromRecords } from './source-holiday-policy.js';

export function getInstructionWeek(calendar, originalWeek) {
  const weeks = [...(calendar?.weeks || [])].sort((a,b) => Number(a.week)-Number(b.week));
  const source = weeks.find(w => Number(w.week) === Number(originalWeek));
  if (!source) return { week: null, moved: false, warning: 'Minggu tiada dalam takwim sasaran.' };
  if (Number(source.schoolDays) > 0) return { week: Number(source.week), moved: false, weekData: source };
  const next = weeks.find(w => Number(w.week) > Number(source.week) && Number(w.schoolDays) > 0);
  if (!next) return { week: null, moved: false, warning: 'Tiada minggu pengajaran seterusnya dalam takwim sasaran.' };
  return {
    week: Number(next.week), moved: true, movedFromWeek: Number(source.week), weekData: next,
    warning: `Minggu ${source.week} tiada hari persekolahan; kandungan perlu dialihkan ke Minggu ${next.week}.`
  };
}

function numericWeek(value) {
  const match = String(value ?? '').match(/\d+/);
  return match ? Number(match[0]) : null;
}
function sourceWeekValue(record) {
  return record?.manualWeekOverride ? record.week : (record?.originalWeek ?? record?.week);
}

function getTeachingWeeks(calendar) {
  return [...(calendar?.weeks || [])]
    .filter(week => Number.isFinite(Number(week.week)) && (week.schoolDays === undefined || Number(week.schoolDays) > 0))
    .sort((a,b) => Number(a.week)-Number(b.week));
}

/**
 * Rebuild every source week against the selected target-year calendar.
 * Old source dates and old source holiday gaps are never used as schedule data.
 * Source teaching weeks are compacted in order, then assigned to target
 * calendar weeks with at least one school day.
 */
export function applyCalendarSchedule(records, calendar) {
  const sourceWeeks = [...new Set((records || []).map(record => numericWeek(sourceWeekValue(record))).filter(Number.isFinite))].sort((a,b)=>a-b);
  const teachingWeeks = getTeachingWeeks(calendar);
  const targetBySource = new Map(sourceWeeks.map((sourceWeek,index)=>[sourceWeek,teachingWeeks[index] || null]));
  const hasCalendar = teachingWeeks.length > 0;

  return (records || []).map(record => {
    const sourceWeek = numericWeek(sourceWeekValue(record));
    if (!Number.isFinite(sourceWeek)) {
      return {
        ...record, sourceWeek: record.originalWeek ?? record.week ?? null,
        week: null, weekStart: '', weekEnd: '', targetDates: '', moved: false,
        movedFromWeek: null, schoolDays: null,
        schedulingWarning: 'Minggu sumber tidak dapat dikenal pasti.'
      };
    }
    if (!hasCalendar) {
      return {
        ...record, sourceWeek, week: sourceWeek, weekStart: '', weekEnd: '', targetDates: '',
        moved: false, movedFromWeek: null, schoolDays: null,
        schedulingWarning: 'Takwim tahun sasaran belum dimuat naik. Tarikh sumber tidak digunakan.'
      };
    }

    const target = targetBySource.get(sourceWeek);
    if (!target) {
      return {
        ...record, sourceWeek, week: null, weekStart: '', weekEnd: '', targetDates: '',
        moved: false, movedFromWeek: null, schoolDays: null,
        schedulingWarning: 'Bilangan minggu pengajaran dalam takwim sasaran tidak mencukupi untuk semua kandungan sumber.'
      };
    }

    const targetWeek = Number(target.week);
    const moved = targetWeek !== sourceWeek;
    return {
      ...record,
      sourceWeek,
      week: targetWeek,
      moved,
      movedFromWeek: moved ? sourceWeek : null,
      weekStart: target.start || '',
      weekEnd: target.end || '',
      targetDates: target.start && target.end ? `${target.start} – ${target.end}` : '',
      schoolDays: target.schoolDays ?? null,
      targetHolidayRaw: target.holidayRaw || '',
      schedulingWarning: ''
    };
  });
}


export function applySameYearCalendarSchedule(records, calendar) {
  const weeks = [...(calendar?.weeks || [])].sort((a,b)=>Number(a.week)-Number(b.week));
  const weekMap = new Map(weeks.map(week=>[Number(week.week),week]));
  const teachingWeeks = weeks.filter(week=>Number(week.schoolDays)>0);
  return (records || []).map(record=>{
    const sourceWeek = numericWeek(sourceWeekValue(record));
    if (!Number.isFinite(sourceWeek)) {
      return { ...record, sourceWeek:record.originalWeek ?? record.week ?? null, week:null, weekStart:'', weekEnd:'', targetDates:'', moved:false, movedFromWeek:null, schoolDays:null, schedulingWarning:'Minggu sumber tidak dapat dikenal pasti.' };
    }
    const exact = weekMap.get(sourceWeek);
    if (!exact) {
      return { ...record, sourceWeek, week:null, weekStart:'', weekEnd:'', targetDates:'', moved:false, movedFromWeek:null, schoolDays:null, schedulingWarning:'Minggu sumber tiada dalam takwim tahun yang sama.' };
    }
    const target = Number(exact.schoolDays)>0 ? exact : teachingWeeks.find(week=>Number(week.week)>sourceWeek);
    if (!target) {
      return { ...record, sourceWeek, week:null, weekStart:'', weekEnd:'', targetDates:'', moved:false, movedFromWeek:null, schoolDays:null, schedulingWarning:'Tiada minggu pengajaran seterusnya dalam takwim sasaran.' };
    }
    const targetWeek=Number(target.week);
    const moved=targetWeek!==sourceWeek;
    return {
      ...record, sourceWeek, week:targetWeek, moved, movedFromWeek:moved?sourceWeek:null,
      weekStart:target.start||'', weekEnd:target.end||'',
      targetDates:target.start&&target.end?`${target.start} – ${target.end}`:'',
      schoolDays:target.schoolDays??null, targetHolidayRaw:target.holidayRaw||'', schedulingWarning:''
    };
  });
}

function parseDateRangeParts(value, fallbackYear) {
  const matches = [...String(value || '').matchAll(/(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?/g)].slice(0,2);
  if (matches.length !== 2) return null;
  const parts = matches.map(match => ({
    day:Number(match[1]),
    month:Number(match[2]),
    year:Number(match[3] || fallbackYear)
  }));
  if (parts.some(part => !Number.isInteger(part.year) || part.month < 1 || part.month > 12 || part.day < 1 || part.day > 31)) return null;
  const start = Date.UTC(parts[0].year,parts[0].month-1,parts[0].day);
  const end = Date.UTC(parts[1].year,parts[1].month-1,parts[1].day);
  return end >= start ? { start, end } : null;
}

function applySameYearStandardPdfSchedule(records, calendar) {
  const year = Number(calendar?.year);
  const weeks = [...(calendar?.weeks || [])].sort((a,b)=>Number(a.week)-Number(b.week));
  const parseWeekRange = week => {
    const start = parseDateRangeParts(`${week.start || ''} – ${week.start || ''}`,year);
    const end = parseDateRangeParts(`${week.end || ''} – ${week.end || ''}`,year);
    if (!start || !end) return null;
    const startDate = start.start;
    const endDate = end.start;
    return endDate >= startDate ? { start:startDate,end:endDate } : null;
  };

  return (records || []).map(record => {
    const sourceWeek = numericWeek(sourceWeekValue(record));
    const sourceRange = parseDateRangeParts(record.dates || record.targetDates,year);
    if (!sourceRange) return applySameYearCalendarSchedule([record],calendar)[0];

    // A merged PDF row such as M11–M12 is duplicated by the parser with a
    // sequence index. Map each copy to the matching calendar date interval,
    // while preserving the M-label printed in the source RPT.
    const candidates = weeks.filter(week => {
      if (week.schoolDays !== undefined && Number(week.schoolDays) <= 0) return false;
      const range = parseWeekRange(week);
      return range && range.start <= sourceRange.end && range.end >= sourceRange.start;
    });
    const sequenceCount = Math.max(1,Number(record.sourceWeekSequenceCount || 1));
    const sequenceIndex = Math.max(1,Number(record.sourceWeekSequenceIndex || 1));
    const target = candidates.length > 1 ? (candidates[sequenceIndex - 1] || candidates[0]) : candidates[0];
    if (!target) return applySameYearCalendarSchedule([record],calendar)[0];

    const moved = false;
    return {
      ...record,
      sourceWeek:sourceWeek ?? record.originalWeek ?? record.week ?? null,
      // The output follows the target calendar's numbered week sequence.
      // A full closure remains M6; the next dated lesson is therefore M7.
      week:Number(target.week),
      moved,
      movedFromWeek:null,
      targetCalendarWeek:Number(target.week),
      weekStart:target.start || '',
      weekEnd:target.end || '',
      targetDates:target.start && target.end ? `${target.start} – ${target.end}` : '',
      schoolDays:target.schoolDays ?? null,
      // Do not copy target-calendar holiday labels into a same-year standard PDF RPT;
      // the holiday wording comes from the uploaded RPT source for this path.
      targetHolidayRaw:'',
      schedulingWarning:''
    };
  });
}

function scheduleForSourceYear(records, calendar, sourceYear, targetYear) {
  return Number(sourceYear) < Number(targetYear)
    ? applyCalendarSchedule(records, calendar)
    : applySameYearCalendarSchedule(records, calendar);
}

export function normalizeTextKey(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function exactPreviousMatch(baseRecord, previousRecords) {
  const baseTitle = baseRecord.title || baseRecord.field || baseRecord.skill || '';
  const baseSubTitle = baseRecord.subTitle || baseRecord.subField || '';
  const key = `${normalizeTextKey(baseTitle)}|${normalizeTextKey(baseSubTitle)}`;
  if (key === '|') return null;
  const matches = previousRecords.filter(candidate => {
    const candidateTitle = candidate.title || candidate.field || candidate.skill || '';
    const candidateSubTitle = candidate.subTitle || candidate.subField || '';
    return `${normalizeTextKey(candidateTitle)}|${normalizeTextKey(candidateSubTitle)}` === key;
  });
  return matches.length === 1 ? matches[0] : null;
}

function dateOrder(record) {
  const text = String(record?.targetDates || record?.dates || '');
  const match = text.match(/(\d{1,2})[./-](\d{1,2})[./-](20\d{2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
}

function sortScheduled(records) {
  return [...records].sort((a,b) => {
    const dateDiff = dateOrder(a) - dateOrder(b);
    if (dateDiff) return dateDiff;
    const weekDiff = Number(a.week ?? 999) - Number(b.week ?? 999);
    if (weekDiff) return weekDiff;
    const sourceDiff = Number(a.targetCalendarEvent ? 1 : 0) - Number(b.targetCalendarEvent ? 1 : 0);
    return sourceDiff || Number(a.rowIndex || 0) - Number(b.rowIndex || 0);
  });
}

function appendTargetCalendarEvents(records, calendar, preservedSourceHolidayRecords = []) {
  const events = buildTargetCalendarEventRecords(calendar, records, preservedSourceHolidayRecords);
  return sortScheduled([...(records || []), ...events]);
}

function resolveSourceYear(sourceYear, targetYear, calendar, mode) {
  const target = Number(targetYear ?? calendar?.year);
  const supplied = Number(sourceYear);
  if (Number.isInteger(supplied) && supplied >= 2000 && supplied <= 2100) return supplied;
  return mode === 'current' ? target : target - 1;
}

function prepareSourceRecords(records, sourceYear, targetYear, mode) {
  const isPreviousYearSource = shouldRemovePreviousYearSourceHolidays(sourceYear, targetYear, mode);
  if (isPreviousYearSource) {
    const cleaned = removeLegacyHolidayRecords(records);
    return { teachingRecords:cleaned.kept, preservedHolidayRecords:[], removed:cleaned.removed };
  }
  // For a same-year/current source, keep its holiday-only rows, but take them
  // out of the teaching sequence so they do not shift the lesson-week mapping.
  const preservedHolidayRecords = (records || []).filter(isLegacyHolidayOnlyRecord);
  const teachingRecords = (records || []).filter(record => !isLegacyHolidayOnlyRecord(record));
  return { teachingRecords, preservedHolidayRecords, removed:[] };
}


function schedulingWarnings(records, { removedHolidays = 0, calendar, distributionReviewCount = 0, rawText = false } = {}) {
  const warnings = [];
  if (removedHolidays) warnings.push(`${removedHolidays} rekod cuti daripada RPT sumber diabaikan.`);
  if (!calendar?.weeks?.length) warnings.push('Takwim tahun sasaran belum dimuat naik. Muat naik takwim sebelum mengesahkan RPT.');
  const moved = records.filter(record => record.moved);
  if (moved.length) warnings.push(`${moved.length} rekod disusun semula mengikut minggu pengajaran dalam takwim sasaran.`);
  const unscheduled = records.filter(record => !record.week && !record.targetCalendarEvent);
  if (unscheduled.length) warnings.push(`${unscheduled.length} rekod belum dapat dipadankan dengan minggu pengajaran. Semak dalam editor.`);
  if (distributionReviewCount) warnings.push(`${distributionReviewCount} rekod mempunyai SP yang tidak dapat dibahagikan dengan jelas. Semak agihan automatik dalam editor.`);
  if (rawText) warnings.push('Sebahagian kandungan masih dalam bentuk TEKS ASAL kerana struktur jadual tidak dapat dipadankan dengan yakin.');
  return warnings;
}

export function buildGeneratedRecords({ level, subject, role, processMode, sourceYear, targetYear, baseSourceYear, previousSourceYear, baseRecords = [], previousRecords = [], directRecords = [], columnSchema = [], baseColumnSchema = [], calendar }) {
  const mode = processMode || (['base','previous','direct'].includes(role) ? role : (directRecords.length ? 'calendar' : 'base'));
  const effectiveTargetYear = Number(targetYear ?? calendar?.year);
  const inferredDirectYear = inferSourceYearFromRecords(directRecords,sourceYear);
  const effectiveSourceYear = resolveSourceYear(inferredDirectYear, effectiveTargetYear, calendar, mode);
  if (['current','previous','calendar','direct'].includes(mode)) {
    const inferred = inferMergedWeekSequences(directRecords);
    const distributed = distributeMergedWeekStandards(inferred, columnSchema);
    const prepared = prepareSourceRecords(distributed, effectiveSourceYear, effectiveTargetYear, mode);
    if (!prepared.teachingRecords.length && !prepared.preservedHolidayRecords.length) throw new Error('Sumber RPT belum mempunyai rekod pembelajaran yang boleh dijana.');
    const templateRecords = prepared.teachingRecords.map(record => normalizeTemplateRecord(record, subject, columnSchema));
    const sameYearStandardPdf = effectiveSourceYear === effectiveTargetYear &&
      [...templateRecords, ...(prepared.preservedHolidayRecords || [])].some(record => record.sourceFormat === 'PDF_STANDARD_RPT');
    const scheduledRows = sameYearStandardPdf
      ? applySameYearStandardPdfSchedule(templateRecords,calendar)
      : scheduleForSourceYear(templateRecords, calendar, effectiveSourceYear, effectiveTargetYear);
    const scheduled = sortScheduled(scheduledRows);
    const selected = appendTargetCalendarEvents(scheduled, calendar, prepared.preservedHolidayRecords);
    const distributionReviewCount = selected.filter(record => record.weekDistributionStatus === 'NEEDS_REVIEW').length;
    return {
      records: selected,
      warnings: schedulingWarnings(selected, {
        removedHolidays: prepared.removed.length,
        calendar,
        distributionReviewCount,
        rawText: selected.some(record => record.rawText)
      })
    };
  }

  // Compatibility for RPTs saved by v1.1.x: preserve exact-title transfer
  // from previous-year sources, but always schedule the resulting rows using
  // the selected target-year calendar.
  const preparedBase = prepareSourceRecords(
    distributeMergedWeekStandards(inferMergedWeekSequences(baseRecords), baseColumnSchema),
    resolveSourceYear(inferSourceYearFromRecords(baseRecords,baseSourceYear ?? sourceYear), effectiveTargetYear, calendar, mode), effectiveTargetYear, mode
  );
  const preparedDirect = prepareSourceRecords(
    distributeMergedWeekStandards(inferMergedWeekSequences(directRecords), columnSchema),
    resolveSourceYear(inferSourceYearFromRecords(directRecords,sourceYear), effectiveTargetYear, calendar, mode), effectiveTargetYear, mode
  );
  const cleanBase = { kept:preparedBase.teachingRecords, removed:preparedBase.removed };
  const cleanDirect = { kept:preparedDirect.teachingRecords, removed:preparedDirect.removed };
  const cleanPrevious = removeLegacyHolidayRecords(previousRecords).kept;
  let selected = [];
  let removedHolidays = cleanBase.removed.length + cleanDirect.removed.length;
  let preservedSourceHolidayRecords = [];

  if (Number(level) === 1) {
    if (!cleanBase.kept.length && !preparedBase.preservedHolidayRecords.length) throw new Error('Sumber BASE KP2027 belum dimuat naik untuk subjek ini.');
    preservedSourceHolidayRecords = preparedBase.preservedHolidayRecords;
    selected = cleanBase.kept.map(base => {
      const previous = exactPreviousMatch(base, cleanPrevious);
      return {
        ...base,
        activity: previous?.activity || base.activity || '',
        bbm: previous?.bbm || base.bbm || '',
        bbmEmkKbat: previous?.bbmEmkKbat || base.bbmEmkKbat || '',
        emkKbat: previous?.emkKbat || base.emkKbat || '',
        emk: previous?.emk || base.emk || '',
        kbat: previous?.kbat || base.kbat || '',
        transferSourceId: previous?.sourceId || null,
        transferStatus: previous ? 'EXACT_MATCH' : 'NO_EXACT_MATCH',
        transferNote: previous ? 'Aktiviti/BBM/EMK/KBAT dipindahkan melalui padanan tajuk dan subtajuk tepat.' : 'Tiada padanan tajuk dan subtajuk tepat daripada RPT terdahulu. Medan pemindahan dibiarkan kosong.'
      };
    });
  } else {
    if (!cleanDirect.kept.length && !preparedDirect.preservedHolidayRecords.length) throw new Error('Sumber RPT DIRECT belum dimuat naik untuk tingkatan dan subjek ini.');
    preservedSourceHolidayRecords = preparedDirect.preservedHolidayRecords;
    selected = cleanDirect.kept.map(record => ({ ...record }));
  }

  const combinedSchema = [...(Array.isArray(baseColumnSchema) ? baseColumnSchema : []), ...(Array.isArray(columnSchema) ? columnSchema : [])];
  selected = selected.map(record => normalizeTemplateRecord(record, subject, combinedSchema));
  const compatibilitySourceYear = Number(level) === 1 ? resolveSourceYear(inferSourceYearFromRecords(baseRecords,baseSourceYear ?? sourceYear), effectiveTargetYear, calendar, mode) : effectiveSourceYear;
  selected = appendTargetCalendarEvents(sortScheduled(scheduleForSourceYear(selected, calendar, compatibilitySourceYear, effectiveTargetYear)), calendar, preservedSourceHolidayRecords);
  return {
    records: selected,
    warnings: schedulingWarnings(selected, {
      removedHolidays,
      calendar,
      distributionReviewCount: selected.filter(record => record.weekDistributionStatus === 'NEEDS_REVIEW').length,
      rawText: selected.some(record => record.rawText)
    })
  };
}
