const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

function parseDatePart(value) {
  const match = String(value ?? '').match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{4}))?$/);
  if (!match) return null;
  return { day:Number(match[1]), month:Number(match[2]), year:match[3] ? Number(match[3]) : null };
}

function parseDateRange(value, fallbackYear) {
  const text = clean(value).replace(/\s+/g, ' ');
  let match = text.match(/^(\d{1,2})\s*[-–—]\s*(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (match) {
    return {
      start:new Date(Number(match[4]), Number(match[3]) - 1, Number(match[1])).getTime(),
      end:new Date(Number(match[4]), Number(match[3]) - 1, Number(match[2])).getTime(),
      startLabel:`${Number(match[1])}/${Number(match[3])}`,
      endLabel:`${Number(match[2])}/${Number(match[3])}`
    };
  }
  match = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})\s*[-–—]\s*(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (match) {
    return {
      start:new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])).getTime(),
      end:new Date(Number(match[6]), Number(match[5]) - 1, Number(match[4])).getTime(),
      startLabel:`${Number(match[1])}/${Number(match[2])}`,
      endLabel:`${Number(match[4])}/${Number(match[5])}`
    };
  }
  const single = parseDatePart(text);
  if (single) {
    const year = single.year || fallbackYear;
    const time = new Date(year, single.month - 1, single.day).getTime();
    const label = `${single.day}/${single.month}`;
    return { start:time, end:time, startLabel:label, endLabel:label };
  }
  return null;
}

function dateSort(value, fallbackYear) {
  const parsed = parseDateRange(value, fallbackYear);
  return parsed?.start ?? Number.MAX_SAFE_INTEGER;
}

function cleanHoliday(value) {
  return clean(value)
    .replace(/^\d{1,2}(?:\s*[-–—]\s*\d{1,2})?[./-]\d{1,2}[./-]20\d{2}\s*[:：-]\s*/i, '')
    .replace(/^\d{1,2}[./-]\d{1,2}[./-]20\d{2}\s*[:：-]\s*/i, '')
    .replace(/^\d{1,2}[./-]\d{1,2}\s*[:：-]\s*/i, '')
    .trim();
}

function noteKey(value) {
  return clean(value).toLocaleUpperCase('ms').replace(/[^A-Z0-9]+/g, '');
}

function appendUniqueNote(current, incoming) {
  const addition = clean(incoming);
  if (!addition) return clean(current);
  const existing = clean(current);
  if (!existing) return addition;
  const existingKey = noteKey(existing);
  const additionKey = noteKey(addition);
  if (additionKey && (existingKey.includes(additionKey) || additionKey.includes(existingKey))) return existing;
  return `${existing}; ${addition}`;
}

function rangeOverlap(a, b) {
  return Boolean(a && b && a.start <= b.end && b.start <= a.end);
}

/** Build the two-table calendar layout from the imported calendar data. */
export function buildCalendarPrintRows(calendar = {}) {
  const year = Number(calendar.year) || new Date().getFullYear();
  const entries = [];
  for (const week of (calendar.weeks || [])) {
    const range = parseDateRange(`${week.start || ''} – ${week.end || ''}`, year);
    if (!range) continue;
    entries.push({
      sort:range.start,
      _range:range,
      week:Number(week.schoolDays) > 0 ? `M${week.week}` : '—',
      dates:`${range.startLabel} – ${range.endLabel}`,
      note:cleanHoliday(week.holidayRaw),
      shaded:Number(week.schoolDays) === 0,
      type:Number(week.schoolDays) === 0 ? 'SCHOOL_BREAK' : 'WEEK'
    });
  }
  for (const item of (calendar.termBreaks || [])) {
    const startValue = item.startRaw || item.start || '';
    const endValue = item.endRaw || item.end || '';
    const range = parseDateRange(`${startValue} – ${endValue}`, year);
    if (!range) continue;
    entries.push({
      sort:range.start,
      _range:range,
      week:'—',
      dates:`${range.startLabel} – ${range.endLabel}`,
      note:clean(item.holidayRaw || item.name || 'Cuti persekolahan'),
      shaded:true,
      type:item.type || 'TERM_BREAK'
    });
  }

  // Public holidays are a separate section in many uploaded school calendars.
  // Attach them to an overlapping week/term-break row where possible, otherwise
  // add a date-only row just like the school's sample calendar page.
  for (const holiday of (calendar.publicHolidays || [])) {
    const range = parseDateRange(holiday.dateRaw || holiday.date || '', year);
    if (!range) continue;
    const name = clean(holiday.name || holiday.title || 'Cuti umum');
    const noteRaw = cleanHoliday(holiday.noteRaw || holiday.note || '');
    const additions = [name, noteRaw].filter(Boolean);
    const matches = entries.filter(entry => rangeOverlap(entry._range, range));
    if (matches.length) {
      for (const entry of matches) {
        for (const addition of additions) entry.note = appendUniqueNote(entry.note, addition);
      }
    } else {
      entries.push({
        sort:range.start,
        _range:range,
        week:'—',
        dates:`${range.startLabel} – ${range.endLabel}`,
        note:additions.join(' · '),
        shaded:true,
        type:'PUBLIC_HOLIDAY'
      });
    }
  }

  entries.sort((a, b) => a.sort - b.sort || a.dates.localeCompare(b.dates));
  const publicEntries = entries.map(({ _range, ...entry }) => entry);
  const splitAt = Math.ceil(publicEntries.length / 2);
  return {
    year,
    title:`TAKWIM PERSEKOLAHAN ${year}`,
    left:publicEntries.slice(0, splitAt),
    right:publicEntries.slice(splitAt),
    entries:publicEntries
  };
}
