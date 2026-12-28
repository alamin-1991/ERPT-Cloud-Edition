/**
 * Weekly RPT rows must carry a complete date interval, not a lone start date.
 * Examples kept: 04.01.2027 – 08.01.2027, 04/01/2027 - 08/01/2027.
 * Example removed (when tied to a numbered week): 04.01.2027.
 */
const DATE_PATTERNS = [
  /\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b/g,
  /\b\d{4}-\d{1,2}-\d{1,2}\b/g
];

export function dateTokenCount(value) {
  const text = String(value ?? '').trim();
  if (!text) return 0;
  const tokens = new Set();
  for (const pattern of DATE_PATTERNS) {
    for (const match of text.matchAll(pattern)) tokens.add(match[0]);
  }
  return tokens.size;
}

export function isSingleDateOnly(value) {
  return dateTokenCount(value) === 1;
}

export function shouldDropParsedRPTRow({ week, previousWeek = null, date, hasContent = false }) {
  const associatedWeek = (week !== null && week !== undefined && String(week).trim() !== '') ||
    (previousWeek !== null && previousWeek !== undefined && String(previousWeek).trim() !== '');
  return isSingleDateOnly(date) && (associatedWeek || !hasContent);
}

export function isIncompleteWeekStartDateRow(record) {
  if (!record || typeof record !== 'object') return false;
  const weekValue = record.week ?? record.originalWeek;
  if (weekValue === null || weekValue === undefined || String(weekValue).trim() === '') return false;
  const week = Number(weekValue);
  if (!Number.isFinite(week) || week < 1) return false;

  // Consider both the imported date and the scheduled/target date. An older
  // generated plan may already have a target date added while retaining the
  // invalid one-date source value in `dates`.
  return [record.dates, record.targetDates].some(value => isSingleDateOnly(value));
}

export function removeIncompleteWeekStartDateRows(records = []) {
  const kept = [];
  const removed = [];
  for (const record of records) {
    (isIncompleteWeekStartDateRow(record) ? removed : kept).push(record);
  }
  return { kept, removed };
}
