import { buildCalendarPrintRows } from '../../shared/calendar-print-layout.js';
import { isLegacyHolidayOnlyRecord } from './week-distributor.js';
import { inferSourceYearFromRecords } from './source-holiday-policy.js';

const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

function dateParts(value) {
  const matches = [...String(value ?? '').matchAll(/(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?/g)];
  return matches.slice(0, 2).map(match => ({ day:Number(match[1]), month:Number(match[2]), year:match[3] ? Number(match[3]) : null }));
}

function sameDateRange(left, right) {
  const a = dateParts(left);
  const b = dateParts(right);
  return a.length === 2 && b.length === 2 && a.every((part,index) => part.day === b[index].day && part.month === b[index].month);
}

function fullDateRange(value, year) {
  const parts = dateParts(value);
  if (parts.length !== 2) return clean(value);
  return parts.map(part => `${String(part.day).padStart(2,'0')}.${String(part.month).padStart(2,'0')}.${part.year || year}`).join(' – ');
}

function entryCalendarWeek(entry, calendar) {
  const labelMatch = String(entry.week || '').match(/^M\s*(\d+)$/i);
  if (labelMatch) return (calendar.weeks || []).find(week => Number(week.week) === Number(labelMatch[1])) || null;
  return (calendar.weeks || []).find(week => sameDateRange(entry.dates, `${week.start} – ${week.end}`)) || null;
}

function comparisonKey(value) {
  return clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleUpperCase('ms').replace(/[^A-Z0-9]+/g, '');
}

function splitNoteParts(value) {
  return String(value ?? '').split(/[\n;]+/).map(clean).filter(Boolean);
}

function appendUniqueText(current, incoming) {
  const parts = splitNoteParts(current);
  const seen = parts.map(comparisonKey);
  for (const part of splitNoteParts(incoming)) {
    const key = comparisonKey(part);
    if (!key || seen.some(existing => existing.includes(key) || key.includes(existing))) continue;
    parts.push(part);
    seen.push(key);
  }
  return parts.join('; ');
}

function sourceHolidayTextForWeek(records, weekNumber) {
  if (!Number.isFinite(Number(weekNumber))) return '';
  const keys = ['event','notes','rawText','title','subTitle','field','subField','skill','sk','sp','objective','activity','bbm','bbmEmkKbat','emkKbat','emk','kbat','competency','project','learningContent'];
  const holidayPattern = /\bCUTI\b|THAIPUSAM|AIDILFITRI|AIDILADHA|AIDILADHA|MAULID|DEEPAVALI|WESAK|KEPUTERAAN|HARI MALAYSIA|HARI KEBANGSAAN|AGONG|YDPA|RAMADHAN|RAMADAN|KRISMAS|NUZUL|TAHUN BARU/i;
  const lines = [];
  for (const record of records || []) {
    if (Number(record.week ?? record.originalWeek) !== Number(weekNumber) || record.targetCalendarEvent) continue;
    for (const key of keys) {
      for (const part of splitNoteParts(record?.[key])) {
        if (holidayPattern.test(part)) lines.push(part);
      }
    }
  }
  return [...new Set(lines)].join('; ');
}

function calendarOnlyParts(calendarNote, existingSourceNote) {
  const sourceParts = splitNoteParts(existingSourceNote).map(comparisonKey);
  return splitNoteParts(calendarNote).filter(part => {
    const key = comparisonKey(part);
    return key && !sourceParts.some(existing => existing.includes(key) || key.includes(existing));
  }).join('; ');
}

function sourceHolidayText(record) {
  if (clean(record?.sourceHolidayLabel)) return clean(record.sourceHolidayLabel);
  const keys = ['event','notes','rawText','title','subTitle','field','subField','skill','sk','sp','objective','activity','bbm','bbmEmkKbat','emkKbat','emk','kbat','competency','project','learningContent'];
  return keys.map(key => clean(record?.[key])).filter(Boolean).join('; ');
}


function isSameYearStandardPdf(records, calendar) {
  const year = Number(calendar?.year);
  if (!Number.isInteger(year)) return false;
  return (records || []).some(record =>
    record?.sourceFormat === 'PDF_STANDARD_RPT' &&
    Number(record.sourceYear || year) === year &&
    Number(record.targetYear || year) === year
  );
}

function hasEnglishStandardPdf(records = []) {
  return (records || []).some(record =>
    record?.sourceFormat === 'PDF_STANDARD_RPT' &&
    /bahasa\s+inggeris|english/i.test(String(record.subject || ''))
  );
}

function buildStandardPdfSourceHolidayRecords(calendar, sourceHolidayRecords = []) {
  const year = Number(calendar?.year) || new Date().getFullYear();
  const records = [];
  for (const [index, sourceRecord] of (sourceHolidayRecords || []).entries()) {
    const text = sourceHolidayText(sourceRecord);
    const rawDates = sourceRecord?.targetDates || sourceRecord?.dates || '';
    if (!text || !rawDates) continue;
    const sourceWeekValue = sourceRecord?.week ?? sourceRecord?.originalWeek;
    const sourceWeek = sourceWeekValue === null || sourceWeekValue === undefined || sourceWeekValue === ''
      ? null
      : Number(sourceWeekValue);
    const matchedCalendarWeek = (calendar.weeks || []).find(week => sameDateRange(rawDates, `${week.start || ''} – ${week.end || ''}`));
    const validSourceWeek = matchedCalendarWeek
      ? Number(matchedCalendarWeek.week)
      : (Number.isInteger(sourceWeek) && sourceWeek > 0 ? sourceWeek : null);
    const dates = fullDateRange(rawDates, year);
    records.push({
      id:sourceRecord.id || `source-rpt-holiday-${year}-${index + 1}`,
      week:validSourceWeek,
      originalWeek:validSourceWeek,
      dates,
      targetDates:dates,
      event:text,
      notes:'',
      targetCalendarEvent:true,
      targetCalendarYear:year,
      targetCalendarWeek:matchedCalendarWeek ? Number(matchedCalendarWeek.week) : null,
      calendarEventType:'SAME_YEAR_SOURCE_HOLIDAY',
      sourceFormat:'PDF_STANDARD_RPT_HOLIDAY',
      sourceYear:year,
      targetYear:year,
      rowIndex:Number(sourceRecord.rowIndex || 0) || 110000 + index
    });
  }
  return records;
}

function normalizeStandardPdfHolidayDate(record, year) {
  if (!record?.targetCalendarEvent || record.calendarEventType !== 'SAME_YEAR_SOURCE_HOLIDAY') return { ...record };
  const dates = fullDateRange(record.targetDates || record.dates, year);
  return {
    ...record,
    week:record.week ?? null,
    originalWeek:record.originalWeek ?? record.week ?? null,
    dates,
    targetDates:dates,
    targetCalendarYear:year,
    sourceFormat:'PDF_STANDARD_RPT_HOLIDAY'
  };
}

function hasLessonForWeek(records, week) {
  if (!week) return false;
  return (records || []).some(record => Number(record.week) === Number(week) && !record.targetCalendarEvent && (
    ['title','field','subField','skill','sk','sp','objective','activity','competency','learningContent','project']
      .some(key => clean(record[key])) || Object.values(record.extraFields || {}).some(clean)
  ));
}

/**
 * Rebuild holiday/event rows from the TARGET calendar only.
 * Source-RPT holiday rows are filtered before scheduling; these records are
 * appended afterwards so target-year holidays cannot be removed as legacy data.
 */
export function buildTargetCalendarEventRecords(calendar, scheduledTeachingRecords = [], preservedSourceHolidayRecords = [], options = {}) {
  if (!calendar?.weeks?.length) return [];
  // For same-year standard RPT PDFs, the uploaded RPT itself is the authority
  // for holiday wording and placement. The separate Takwim sheet still comes
  // from the imported calendar, but its raw event labels must not replace the
  // holiday text printed in the source RPT.
  const allSourceRecords = [...(scheduledTeachingRecords || []), ...(preservedSourceHolidayRecords || [])];
  if (isSameYearStandardPdf(allSourceRecords, calendar) && !hasEnglishStandardPdf(allSourceRecords)) {
    return buildStandardPdfSourceHolidayRecords(calendar, preservedSourceHolidayRecords);
  }
  const layout = buildCalendarPrintRows(calendar);
  const year = Number(calendar.year) || new Date().getFullYear();
  const entries = layout.entries || [];
  const records = [];
  const seen = new Set();

  entries.forEach((entry, index) => {
    const week = entryCalendarWeek(entry, calendar);
    const zeroSchoolWeek = Boolean(week && Number(week.schoolDays) === 0);
    const isSchoolBreak = ['TERM_BREAK','SCHOOL_BREAK'].includes(String(entry.type || '').toUpperCase());
    // Holidays outside a school week (e.g. a Saturday holiday) remain in the
    // printed Takwim sheet; only holidays attached to school weeks and actual
    // term/school breaks are inserted into the teaching-plan table.
    if (!week && !isSchoolBreak) return;
    const calendarNote = clean(entry.note) || (zeroSchoolWeek ? 'CUTI PERSEKOLAHAN' : (isSchoolBreak ? 'CUTI PERSEKOLAHAN' : ''));
    const sourceNote = options.authoritativeCalendarNotes
      ? ''
      : sourceHolidayTextForWeek(scheduledTeachingRecords, week ? Number(week.week) : null);
    const note = options.authoritativeCalendarNotes
      ? calendarNote
      : (calendarOnlyParts(calendarNote, sourceNote) || (sourceNote && !calendarNote ? sourceNote : ''));
    if (!note) return;

    const dates = week
      ? `${week.start || ''} – ${week.end || ''}`.trim()
      : fullDateRange(entry.dates, year);
    const type = String(entry.type || (zeroSchoolWeek ? 'SCHOOL_BREAK' : 'CALENDAR_EVENT'));
    const targetWeek = week ? Number(week.week) : null;
    const hasLesson = hasLessonForWeek(scheduledTeachingRecords, targetWeek);
    const key = `${targetWeek ?? 'NO_WEEK'}|${dates}|${note}`.toLocaleUpperCase('ms');
    if (seen.has(key)) return;
    seen.add(key);

    // A full-week school closure still occupies its numbered school-calendar
    // week in the RPT. Keep that week visible; it must not disappear between
    // the previous and next teaching weeks.
    const displayWeek = targetWeek;
    records.push({
      id:`target-calendar-${year}-${index + 1}`,
      week:displayWeek,
      originalWeek:displayWeek,
      targetCalendarWeek:targetWeek,
      dates,
      targetDates:dates,
      event:zeroSchoolWeek || !week || !hasLesson ? note : '',
      notes:!zeroSchoolWeek && week && hasLesson ? note : '',
      targetCalendarEvent:true,
      targetCalendarYear:year,
      calendarEventType:type,
      sourceFormat:'TARGET_CALENDAR',
      rowIndex:100000 + index
    });
  });

  // Same-year source RPT holidays must survive. Merge them into the target
  // calendar event for that week (or create a dated event if the calendar has
  // no corresponding note). These rows are not sent through lesson scheduling.
  for (const sourceRecord of (preservedSourceHolidayRecords || [])) {
    // PJPK T1–T5 source workbooks contain unnumbered term-break rows between
    // teaching weeks. The selected target calendar already generates these
    // TERM_BREAK/SCHOOL_BREAK rows above. Do not append the same source row a
    // second time; the target calendar remains authoritative for break dates
    // and labels, while the source row is retained only as parser metadata.
    if (sourceRecord?.sourceTermBreakCalendarRow === true) continue;
    const text = sourceHolidayText(sourceRecord);
    if (!text) continue;
    const rawSourceWeek = sourceRecord.week ?? sourceRecord.originalWeek;
    const parsedSourceWeek = rawSourceWeek === null || rawSourceWeek === undefined || rawSourceWeek === ''
      ? null
      : Number(rawSourceWeek);
    const sourceWeek = Number.isInteger(parsedSourceWeek) && parsedSourceWeek > 0 ? parsedSourceWeek : null;
    const sourceDates = sourceRecord.targetDates || sourceRecord.dates || '';
    // For same-year sources, the actual date range is more reliable than the
    // printed week label. Match dates first so an unnumbered holiday row (or
    // an RPT whose M-label skipped a closure) still lands on its numbered
    // target-calendar week.
    const matchedByDates = (calendar.weeks || []).find(item =>
      sameDateRange(sourceDates, `${item.start || ''} – ${item.end || ''}`)
    );
    const matchedByNumber = sourceWeek
      ? (calendar.weeks || []).find(item => Number(item.week) === sourceWeek)
      : null;
    const matchedWeek = matchedByDates || matchedByNumber;
    const calendarFullWeek = Boolean(matchedWeek && Number(matchedWeek.schoolDays) === 0);
    const targetWeek = matchedWeek ? Number(matchedWeek.week) : sourceWeek;
    // Full-week closure remains a numbered week in the RPT body.
    const displayWeek = targetWeek;
    const dates = matchedWeek
      ? `${matchedWeek.start || ''} – ${matchedWeek.end || ''}`.trim()
      : fullDateRange(sourceRecord.targetDates || sourceRecord.dates, year);
    const existing = records.find(record => record.week === displayWeek && displayWeek !== null);
    if (existing) {
      const hasLesson = hasLessonForWeek(scheduledTeachingRecords, targetWeek);
      const key = hasLesson ? 'notes' : 'event';
      existing[key] = appendUniqueText(existing[key], text);
      continue;
    }
    const hasLesson = !calendarFullWeek && hasLessonForWeek(scheduledTeachingRecords, targetWeek);
    const sourceDateRange = dates || fullDateRange(sourceRecord.targetDates || sourceRecord.dates, year);
    if (displayWeek === null && !sourceDateRange) continue;
    const key = `${displayWeek ?? 'NO_WEEK'}|${sourceDateRange}|${comparisonKey(text)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    records.push({
      id:`target-calendar-source-holiday-${year}-${records.length + 1}`,
      week:displayWeek,
      originalWeek:displayWeek,
      targetCalendarWeek:targetWeek,
      dates:sourceDateRange,
      targetDates:sourceDateRange,
      event:hasLesson ? '' : text,
      notes:hasLesson ? text : '',
      targetCalendarEvent:true,
      targetCalendarYear:year,
      calendarEventType:'SAME_YEAR_SOURCE_HOLIDAY',
      sourceFormat:'TARGET_CALENDAR',
      rowIndex:110000 + records.length
    });
  }

  return records;
}


function normalizeFullWeekTargetEvent(record, calendar, year) {
  if (!record || (!record.targetCalendarEvent && !isLegacyHolidayOnlyRecord(record))) return { ...record };
  const matchedWeek = (calendar?.weeks || []).find(week =>
    Number(week.schoolDays) === 0 && sameDateRange(record.targetDates || record.dates, `${week.start || ''} – ${week.end || ''}`)
  );
  if (!matchedWeek) return { ...record };
  const holidayText = clean(record.event || record.notes || record.rawText || record.title);
  return {
    ...record,
    week:Number(matchedWeek.week),
    originalWeek:Number(matchedWeek.week),
    targetCalendarWeek:Number(matchedWeek.week),
    dates:fullDateRange(record.targetDates || record.dates || `${matchedWeek.start} – ${matchedWeek.end}`, year),
    targetDates:fullDateRange(record.targetDates || record.dates || `${matchedWeek.start} – ${matchedWeek.end}`, year),
    event:holidayText || clean(record.event) || 'CUTI PERSEKOLAHAN',
    notes:'',
    targetCalendarEvent:true,
    targetCalendarYear:year
  };
}

/**
 * For a source RPT whose own week dates belong to the selected calendar year,
 * align the displayed week number to the target calendar date range. This
 * repairs previously saved plans where a source instructional label skipped a
 * full closure (for example source M6 dated 15–19 Feb becoming target M7).
 */
function mapSameYearTeachingRecordsToCalendar(records, calendar, year) {
  return (records || []).map(record => {
    if (record?.targetCalendarEvent) return { ...record };
    const sourceYear = inferSourceYearFromRecords([record], null) || Number(record?.sourceYear) || null;
    if (sourceYear !== Number(year)) return { ...record };
    const matchedWeek = (calendar?.weeks || []).find(week =>
      sameDateRange(record.targetDates || record.dates, `${week.start || ''} – ${week.end || ''}`)
    );
    if (!matchedWeek) return { ...record };
    const targetWeek = Number(matchedWeek.week);
    return {
      ...record,
      sourceWeek:record.sourceWeek ?? record.originalWeek ?? record.week ?? null,
      originalWeek:record.originalWeek ?? record.week ?? null,
      week:targetWeek,
      targetCalendarWeek:targetWeek,
      targetDates:`${matchedWeek.start || ''} – ${matchedWeek.end || ''}`.trim()
    };
  });
}

/**
 * Ensure stored/legacy RPT plans display every dated holiday from the selected
 * target calendar. Earlier plans may have been generated before target-calendar
 * rows were consistently injected; enrich only the export/preview copy so the
 * saved plan and source records remain untouched.
 */
export function ensureTargetCalendarEventRecords(records = [], calendar = null, sourceRecords = []) {
  const original = Array.isArray(records) ? records : [];
  if (!calendar?.weeks?.length) return original.map(record => ({ ...record }));

  const year = Number(calendar.year) || new Date().getFullYear();
  // Older saved plans may still contain source-only holiday rows. Ignore only
  // those whose actual printed/source year is earlier than this target year;
  // target-calendar events are preserved, and same-year source holidays stay.
  const isPreviousYearSourceHoliday = record => {
    if (!record || record.targetCalendarEvent || !isLegacyHolidayOnlyRecord(record)) return false;
    const sourceYear = inferSourceYearFromRecords([record],record.sourceYear);
    return Number.isInteger(Number(sourceYear)) && Number(sourceYear) < year;
  };
  const filteredOriginal = original.filter(record => !isPreviousYearSourceHoliday(record));
  const sourceRows = (Array.isArray(sourceRecords) ? sourceRecords : []).filter(record => !isPreviousYearSourceHoliday(record));
  const standardPdfSourceRows = sourceRows.filter(record => record?.sourceFormat === 'PDF_STANDARD_RPT');
  if (isSameYearStandardPdf([...filteredOriginal, ...standardPdfSourceRows], calendar)) {
    // A legacy plan may contain both (a) the correct holiday row copied from
    // its PDF source and (b) a conflicting synthetic row from the Takwim JSON.
    // Keep only source-RPT holiday rows for the RPT body and add the year to
    // their dates. The imported Takwim remains separately available.
    const kept = mapSameYearTeachingRecordsToCalendar(filteredOriginal,calendar,year)
      .filter(record => {
        if (isLegacyHolidayOnlyRecord(record) && !record.targetCalendarEvent) return false;
        return !record.targetCalendarEvent || record.calendarEventType === 'SAME_YEAR_SOURCE_HOLIDAY' || record.sourceFormat === 'PDF_STANDARD_RPT_HOLIDAY';
      })
      .map(record => normalizeStandardPdfHolidayDate(record, year));

    // A plan saved by an earlier version may no longer contain the full-week
    // holiday row even though the imported source file and its parsed records
    // are still in the source bank. Restore only holiday-only rows from that
    // same-year standard PDF; partial-day notes inside lesson rows are kept in
    // their original lesson record and are not duplicated here.
    const sourceHolidayRows = [
      ...filteredOriginal.filter(record => isLegacyHolidayOnlyRecord(record) && !record.targetCalendarEvent),
      ...standardPdfSourceRows.filter(record => isLegacyHolidayOnlyRecord(record))
    ];
    const restored = buildStandardPdfSourceHolidayRecords(calendar, sourceHolidayRows);
    const keyForHoliday = record => `${comparisonKey(record.targetDates || record.dates)}|${comparisonKey(sourceHolidayText(record))}`;
    const existingHolidayKeys = new Set(kept
      .filter(record => record.targetCalendarEvent || record.sourceFormat === 'PDF_STANDARD_RPT_HOLIDAY')
      .map(keyForHoliday));
    for (const record of restored) {
      const key = keyForHoliday(record);
      if (!existingHolidayKeys.has(key)) {
        kept.push(record);
        existingHolidayKeys.add(key);
      }
    }

    // Normalise legacy full-week closure rows to their target-calendar week
    // number so the row remains visible between its neighbouring weeks.
    const normalised = kept.map(record => normalizeFullWeekTargetEvent(record, calendar, year));
    return normalised.sort((a,b) => {
      const dateA = dateParts(a.targetDates || a.dates)[0];
      const dateB = dateParts(b.targetDates || b.dates)[0];
      const timeA = dateA ? Date.UTC(dateA.year || year, dateA.month - 1, dateA.day) : Number.MAX_SAFE_INTEGER;
      const timeB = dateB ? Date.UTC(dateB.year || year, dateB.month - 1, dateB.day) : Number.MAX_SAFE_INTEGER;
      return timeA - timeB || Number(a.week ?? 999) - Number(b.week ?? 999) || Number(a.rowIndex || 0) - Number(b.rowIndex || 0);
    });
  }

  const output = mapSameYearTeachingRecordsToCalendar(
    filteredOriginal.map(record => normalizeFullWeekTargetEvent(record, calendar, year)), calendar, year
  );
  const teachingRecords = output.filter(record => !record.targetCalendarEvent);
  const generated = buildTargetCalendarEventRecords(
    calendar,
    teachingRecords,
    [],
    { authoritativeCalendarNotes:true }
  );
  const eventKey = record => {
    const week = record?.week ?? record?.originalWeek;
    if (week !== null && week !== undefined && week !== '' && Number.isFinite(Number(week))) {
      return `${year}|W${Number(week)}`;
    }
    return `${year}|D${comparisonKey(record?.targetDates || record?.dates)}`;
  };

  for (const candidate of generated) {
    const key = eventKey(candidate);
    const existing = output.find(record => record.targetCalendarEvent && eventKey(record) === key);
    if (existing) {
      existing.event = appendUniqueText(existing.event, candidate.event);
      existing.notes = appendUniqueText(existing.notes, candidate.notes);
      existing.targetCalendarYear = year;
      existing.targetCalendarEvent = true;
      if (!existing.dates) existing.dates = candidate.dates;
      if (!existing.targetDates) existing.targetDates = candidate.targetDates;
      continue;
    }
    output.push(candidate);
  }

  return output.sort((a,b) => {
    const dateA = dateParts(a.targetDates || a.dates)[0];
    const dateB = dateParts(b.targetDates || b.dates)[0];
    const timeA = dateA ? Date.UTC(dateA.year || year, dateA.month - 1, dateA.day) : Number.MAX_SAFE_INTEGER;
    const timeB = dateB ? Date.UTC(dateB.year || year, dateB.month - 1, dateB.day) : Number.MAX_SAFE_INTEGER;
    return timeA - timeB || Number(a.week ?? 999) - Number(b.week ?? 999) || Number(a.rowIndex || 0) - Number(b.rowIndex || 0);
  });
}
