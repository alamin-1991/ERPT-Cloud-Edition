function normalizeDomain(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('ms')
    .replace(/[./_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/** Recognise the PJPK subject even when the school catalog uses an expanded
 * label (for example, "Pendidikan Jasmani & Kesihatan") instead of "PJPK". */
export function isPJPKSubjectName(subject = '') {
  const value = String(subject ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('ms')
    .replace(/&/g, ' dan ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /\bpjpk\b/.test(value) || value === 'pj pk' ||
    (value.includes('pendidikan jasmani') && value.includes('kesihatan'));
}

/**
 * PJPK plan detection uses both the selected subject label and the source
 * schema/data. This avoids falling through to the generic one-row exporter
 * when a school subject catalog uses a non-standard PJPK label.
 */
export function isPJPKPlan({ subject = '', sourceSchema = [], records = [] } = {}) {
  if (isPJPKSubjectName(subject)) return true;
  const hasDomainColumn = Array.isArray(sourceSchema) && sourceSchema.some(column =>
    String(column?.key || '').trim().toLocaleLowerCase('ms') === 'domain'
  );
  if (!hasDomainColumn) return false;
  return (Array.isArray(records) ? records : []).some(record => {
    const domain = String(record?.domain ?? record?.pjpkLesson ?? record?.lessonType ?? '')
      .normalize('NFKC').trim().toLocaleUpperCase('ms');
    return domain === 'PJ' || domain === 'PK' ||
      domain.includes('PENDIDIKAN JASMANI') || domain.includes('PENDIDIKAN KESIHATAN');
  });
}


/**
 * True only for the legacy PJPK source structure that contains an explicit
 * PJ/PK lesson-domain column. KP2027 PJPK uses BIDANG/SUBBIDANG/SP headers and
 * should keep the normal source-driven rows instead of the two-slot PJ/PK grid.
 */
export function usesPJPKLessonRows({ sourceSchema = [], records = [] } = {}) {
  const hasDomain = Array.isArray(sourceSchema) && sourceSchema.some(column =>
    String(column?.key || '').trim().toLocaleLowerCase('ms') === 'domain'
  );
  if (hasDomain) return true;
  return Array.isArray(records) && records.some(record => {
    const domain = String(record?.domain ?? record?.pjpkLesson ?? record?.lessonType ?? '')
      .normalize('NFKC').trim().toUpperCase();
    return domain === 'PJ' || domain === 'PK';
  });
}

/** Identify the PJPK-specific worksheet parser from its two-tier/domain header
 * and actual PJ/PK values, without changing the handling of other subjects. */
/**
 * The PJPK T1–T5 source workbook stores term-break rows without a week number.
 * Those rows have a date range and a PERKARA value such as CUTI PENGGAL I,
 * CUTI PERTENGAHAN TAHUN, CUTI PENGGAL II or CUTI AKHIR PERSEKOLAHAN.
 * They must remain unnumbered event rows; they are not the next teaching week.
 */
export function isPJPKTermBreakSourceRow({ isPJPKSource = false, event = '', dates = '', explicitWeeks = [] } = {}) {
  if (!isPJPKSource || (Array.isArray(explicitWeeks) && explicitWeeks.length)) return false;
  const label = String(event ?? '').normalize('NFKC').trim();
  const dateText = String(dates ?? '').normalize('NFKC');
  const dateCount = [...dateText.matchAll(/\b\d{1,2}[./-]\d{1,2}(?:[./-]20\d{2})?\b/g)].length;
  const isTermBreak = /\bCUTI\s+(?:PENGGAL(?:\s+[IVX0-9]+)?|PERTENGAHAN\s+TAHUN|AKHIR\s+PERSEKOLAHAN)\b/i.test(label);
  return isTermBreak && dateCount >= 2;
}

export function isPJPKSourceLayout({ subject = '', sourceSchema = [], rows = [] } = {}) {
  const domainColumn = (Array.isArray(sourceSchema) ? sourceSchema : []).find(column =>
    String(column?.key || '').trim().toLocaleLowerCase('ms') === 'domain'
  );
  if (!domainColumn) return false;
  if (isPJPKSubjectName(subject)) return true;
  const sourceIndex = Number(domainColumn.sourceIndex);
  if (!Number.isInteger(sourceIndex) || sourceIndex < 0) return false;
  return (Array.isArray(rows) ? rows : []).some(row => {
    const value = String(Array.isArray(row) ? row[sourceIndex] ?? '' : '').normalize('NFKC').trim().toLocaleUpperCase('ms');
    return value === 'PJ' || value === 'PK';
  });
}

export function classifyPJPKRecord(record = {}) {
  const value = normalizeDomain(record.domain ?? record.pjpkLesson ?? record.lessonType ?? '');
  if (/^(pj|pendidikan jasmani)(\b|\s)/.test(value) || value === 'pj' || value.includes('pendidikan jasmani')) return 'pj';
  if (/^(pk|pendidikan kesihatan)(\b|\s)/.test(value) || value === 'pk' || value.includes('pendidikan kesihatan')) return 'pk';
  return 'other';
}

/**
 * PJPK export layout: one source lesson must occupy one template content row.
 * Keep the source order (PJ, PK, PJ or PJ, PJ) instead of grouping all PJ
 * lessons into one cell and all PK lessons into another. The school template
 * provides two content rows per week; if an unusual source has more lessons,
 * retain overflow in the last available row rather than silently dropping it.
 */
export function buildPJPKLessonRows(records = [], rowCapacity = 2) {
  const source = Array.isArray(records) ? records : [];
  if (!source.length) return [];

  const capacity = Math.max(1, Math.floor(Number(rowCapacity) || 1));
  if (source.length <= capacity) return source.map(record => [record]);

  const rows = source.slice(0, capacity).map(record => [record]);
  rows[capacity - 1].push(...source.slice(capacity));
  return rows;
}


/**
 * The PJPK school template stores each teaching week in two physical rows.
 * Most template files vertically merge MINGGU/TARIKH; some imported or
 * re-saved templates lose those merge definitions while keeping the same
 * row structure. In that case, infer the second lesson slot from the next
 * week's anchor row (exactly two rows after the current week).
 */
export function hasPJPKSecondLessonSlot(rowNumber, weekRowMap) {
  const current = Number(rowNumber);
  if (!Number.isInteger(current) || !(weekRowMap instanceof Map)) return false;
  const nextAnchor = [...weekRowMap.values()]
    .map(Number)
    .filter(value => Number.isInteger(value) && value > current)
    .sort((a,b) => a-b)[0];
  return nextAnchor === current + 2;
}

/**
 * PJPK previews use a two-row lesson block with MINGGU and TARIKH vertically
 * merged in the school template. The continuation row must omit both cells;
 * emitting empty placeholders after the master cells shifts every lesson
 * field one/two columns to the right in HTML and DOCX output.
 */
export function buildPJPKPreviewContinuationMetadata(isContinuation = false) {
  const continuation = Boolean(isContinuation);
  return {
    continuation,
    continuationColumns: continuation ? [0, 1] : []
  };
}

/**
 * Legacy helper retained for existing callers/tests that need PJ/PK category
 * summaries. It is no longer used to construct the RPT display rows because
 * grouping by domain merges two separate PJ lessons into one line.
 */
export function splitPJPKRecordsByLesson(records = []) {
  const pj = [];
  const pk = [];
  const other = [];
  for (const record of Array.isArray(records) ? records : []) {
    const category = classifyPJPKRecord(record);
    if (category === 'pj') pj.push(record);
    else if (category === 'pk') pk.push(record);
    else other.push(record);
  }
  if (!pj.length && !pk.length) return [other, []];
  for (const record of other) {
    (pj.length <= pk.length ? pj : pk).push(record);
  }
  return [pj, pk];
}

/** Detect the secondary summary table below the PJPK weekly lesson table. */
export function isPJPKSummaryHeaderRow(values = []) {
  const headers = (Array.isArray(values) ? values : []).map(value =>
    String(value ?? '').normalize('NFKC').toLocaleUpperCase('ms').replace(/\s+/g, ' ').trim()
  );
  const hasAspect = headers.some(value => value === 'ASPEK');
  const hasSubfield = headers.some(value => value === 'SUB BIDANG' || value === 'SUBBIDANG');
  const hasHours = headers.some(value => value === 'BILANGAN JAM');
  return hasAspect && hasSubfield && hasHours;
}
