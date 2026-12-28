export const RPT_AVAILABILITY_LEVELS = [1, 2, 3, 4, 5];

function normalizeSubject(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ms');
}

function normalizeLevel(value) {
  if (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 5) return Number(value);
  const match = String(value || '').match(/(?:tingkatan|ting\.?|t)\s*([1-5])/i);
  return match ? Number(match[1]) : null;
}

/**
 * Build a subject × level availability matrix from RPT plans actually saved in
 * Bank RPT. Source files that are only archived/imported are intentionally not
 * counted as completed RPTs.
 */
export function buildRPTAvailability(subjects = [], plans = [], targetYear = 2027) {
  const selectedYear = Number(targetYear);
  const index = new Map();

  for (const plan of Array.isArray(plans) ? plans : []) {
    if (Number(plan?.targetYear) !== selectedYear) continue;
    const subjectKey = normalizeSubject(plan?.subject);
    const level = normalizeLevel(plan?.level);
    if (!subjectKey || !level) continue;
    const key = `${subjectKey}::${level}`;
    const list = index.get(key) || [];
    list.push({
      id: plan.id || '',
      status: String(plan.status || 'DRAFT').toUpperCase(),
      recordCount: Math.max(0, Number(plan.recordCount) || 0),
      title: String(plan.title || '')
    });
    index.set(key, list);
  }

  return (Array.isArray(subjects) ? subjects : []).map(subject => {
    const subjectKey = normalizeSubject(subject);
    return {
      subject,
      levels: RPT_AVAILABILITY_LEVELS.map(level => {
        const matches = index.get(`${subjectKey}::${level}`) || [];
        return {
          level,
          exists: matches.length > 0,
          duplicate: matches.length > 1,
          plans: matches,
          recordCount: matches.reduce((sum, item) => sum + item.recordCount, 0)
        };
      })
    };
  });
}

export function countRPTAvailability(rows = []) {
  let available = 0;
  let missing = 0;
  let duplicates = 0;
  for (const row of rows) {
    for (const cell of row.levels || []) {
      if (cell.exists) available += 1;
      else missing += 1;
      if (cell.duplicate) duplicates += 1;
    }
  }
  return { available, missing, duplicates, total: available + missing };
}
