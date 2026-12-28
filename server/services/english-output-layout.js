const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

function dateRangeForWeek(week, calendar) {
  const target = (calendar?.weeks || []).find(item => Number(item.week) === Number(week));
  if (target) return `${target.start || ''} – ${target.end || ''}`.trim();
  return '';
}

function sourceDateRange(records = []) {
  const values = [...new Set(records
    .map(record => clean(record?.targetDates || record?.dates))
    .filter(Boolean))];
  return values.join('\n');
}

function targetEventText(records = []) {
  return [...new Set(records
    .map(record => clean(record?.event || record?.notes || record?.sourceHolidayLabel || ''))
    .filter(Boolean))].join('\n');
}

function calendarBreakDateOrder(value) {
  const match = String(value ?? '').match(/(\d{1,2})[./-](\d{1,2})[./-](20\d{2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
}

function isUnnumberedCalendarBreak(record) {
  const rawWeek = record?.week ?? record?.originalWeek ?? record?.targetCalendarWeek;
  const hasWeek = rawWeek !== null && rawWeek !== undefined && rawWeek !== '' && Number.isFinite(Number(rawWeek));
  if (hasWeek || !record?.targetCalendarEvent) return false;
  const type = String(record.calendarEventType || '').toUpperCase();
  return type === 'TERM_BREAK' || type === 'SCHOOL_BREAK' || /CUTI\s+(PENGGAL|PERTENGAHAN|AKHIR PERSEKOLAHAN)/i.test(
    clean(record.event || record.notes || record.sourceHolidayLabel)
  );
}

/**
 * Builds physical output blocks for Bahasa Inggeris without touching Excel
 * merged cells. One teaching record (one skill) becomes one output row.
 * Numbered full-week closures stay on their target week. Unnumbered term and
 * end-of-school-year breaks become their own dated rows between academic weeks.
 */
export function buildEnglishWeekBlocks(records = [], calendar = null) {
  const grouped = new Map();
  const breakRecords = [];
  for (const [index, record] of (Array.isArray(records) ? records : []).entries()) {
    if (isUnnumberedCalendarBreak(record)) {
      breakRecords.push({ ...record, __sourceOrder:index });
      continue;
    }
    const rawWeek = record?.week ?? record?.originalWeek ??
      (record?.targetCalendarEvent ? record?.targetCalendarWeek : null);
    const week = Number(rawWeek);
    if (!Number.isInteger(week) || week < 1 || week > 60) continue;
    if (!grouped.has(week)) grouped.set(week, []);
    grouped.get(week).push({ ...record, __sourceOrder:index });
  }

  const weekBlocks = [...grouped.entries()].map(([week, weekRecords]) => {
    const ordered = [...weekRecords].sort((a,b) =>
      (Number(a.rowIndex) || a.__sourceOrder) - (Number(b.rowIndex) || b.__sourceOrder)
    );
    const hasLessonContent = record => ['title','subTitle','skill','field','subField','project','sk','sp','objective','activity']
      .some(key => clean(record?.[key]));
    const sourceEventOnly = record => !record.targetCalendarEvent && clean(record.event) && !hasLessonContent(record);
    const lessons = ordered.filter(record => !record.targetCalendarEvent && !sourceEventOnly(record));
    const events = ordered.filter(record => record.targetCalendarEvent || clean(record.event));
    const dates = dateRangeForWeek(week, calendar) || sourceDateRange(ordered);
    return {
      week,
      weekLabel:String(week),
      dates,
      lessons,
      eventText:targetEventText(events),
      eventRecords:events,
      termBreak:false,
      // Source programme rows and full-week closures remain visible even when
      // they do not contain ordinary PdP fields.
      rows:lessons.length ? lessons.map(record => ({ record, eventOnly:false })) : [{ record:null, eventOnly:true }]
    };
  });

  const breakBlocks = breakRecords.map(record => {
    const eventText = targetEventText([record]) || 'CUTI PERSEKOLAHAN';
    return {
      week:null,
      weekLabel:'—',
      dates:clean(record.targetDates || record.dates),
      lessons:[],
      eventText,
      eventRecords:[record],
      termBreak:true,
      calendarEventType:record.calendarEventType || 'TERM_BREAK',
      rows:[{ record:null, eventOnly:true, termBreak:true }],
      sortKey:calendarBreakDateOrder(record.targetDates || record.dates),
      sourceOrder:record.__sourceOrder
    };
  });

  return [...weekBlocks, ...breakBlocks].sort((a,b) => {
    const aDate = calendarBreakDateOrder(a.dates);
    const bDate = calendarBreakDateOrder(b.dates);
    if (aDate !== bDate) return aDate - bDate;
    return Number(a.week ?? 999) - Number(b.week ?? 999) || Number(a.sourceOrder || 0) - Number(b.sourceOrder || 0);
  });
}
