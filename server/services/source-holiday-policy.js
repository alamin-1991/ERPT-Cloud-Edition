/**
 * Source holidays are obsolete only when the source RPT belongs to an earlier
 * year than the requested target year. If year metadata is unavailable, retain
 * the legacy processMode fallback for older saved sources.
 */
export function shouldRemovePreviousYearSourceHolidays(sourceYear, targetYear, processMode = '') {
  const source = Number(sourceYear);
  const target = Number(targetYear);
  if (Number.isInteger(source) && source >= 2000 && source <= 2100 && Number.isInteger(target) && target >= 2000 && target <= 2100) {
    return source < target;
  }
  return String(processMode || '').toLowerCase() === 'previous';
}


/**
 * Prefer the year explicitly printed in source RPT week/date cells over the
 * import-form default. Many source files contain their own year in every
 * weekly date range, while the UI's remembered source-year value may be stale.
 * If the dates are compact and carry no year, retain the supplied fallback.
 */
export function inferSourceYearFromRecords(records = [], fallbackYear = null) {
  const counts = new Map();
  let datedRecords = 0;
  for (const record of Array.isArray(records) ? records : []) {
    const value = String(record?.dates ?? record?.sourceWeekLabel ?? '').trim();
    const years = [...new Set([...value.matchAll(/\b(20\d{2})\b/g)].map(match => Number(match[1])))];
    if (!years.length) continue;
    datedRecords += 1;
    for (const year of years) counts.set(year,(counts.get(year)||0)+1);
  }
  if (!counts.size || !datedRecords) return Number(fallbackYear) || null;
  const ranked = [...counts.entries()].sort((a,b)=>b[1]-a[1] || a[0]-b[0]);
  const [year,count] = ranked[0];
  // Require a clear majority when documents contain mixed academic-year dates.
  if (count / datedRecords < 0.6) return Number(fallbackYear) || null;
  return year;
}
