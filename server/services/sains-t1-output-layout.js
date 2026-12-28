const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

/**
 * Sains Tingkatan 1 KP2027 DOCX only: the source Word table already stores
 * separate meeting rows, but the generic school-template output used to
 * collapse them into a single weekly row. Keep this route deliberately
 * narrow so Sains T2-T5 PDFs and every other subject retain their old path.
 */
export function usesSainsT1KP2027WordOutput({ records = [], subject = '', level = null } = {}) {
  const normalizedSubject = clean(subject).replace(/\s+tingkatan\s+1$/i, '');
  if (!/^sains$/i.test(normalizedSubject)) return false;
  const input = Array.isArray(records) ? records : [];
  if (!input.length) return false;
  const levels = input.map(record => Number(record?.level)).filter(Number.isFinite);
  const effectiveLevel = Number(level) || (levels.length ? levels[0] : null);
  if (effectiveLevel !== 1 || levels.some(value => value !== 1)) return false;
  return input.some(record =>
    String(record?.sourceFramework || '').toUpperCase() === 'KP2027' &&
    ['DOCX_WORD_TABLE', 'DOCX_KP2027_PROFILE'].includes(String(record?.sourceFormat || '').toUpperCase())
  );
}

/** Sejarah Tingkatan 1 KP2027 DOCX uses its own exact source profile. */
export function usesSejarahT1KP2027WordOutput({ records = [], subject = '', level = null } = {}) {
  const normalizedSubject = clean(subject).replace(/\s+tingkatan\s+1$/i, '');
  if (!/^sejarah$/i.test(normalizedSubject)) return false;
  const input = Array.isArray(records) ? records : [];
  if (!input.length) return false;
  const levels = input.map(record => Number(record?.level)).filter(Number.isFinite);
  const effectiveLevel = Number(level) || (levels.length ? levels[0] : null);
  if (effectiveLevel !== 1 || levels.some(value => value !== 1)) return false;
  return input.some(record =>
    String(record?.sourceFramework || '').toUpperCase() === 'KP2027' &&
    String(record?.sourceFormat || '').toUpperCase() === 'DOCX_KP2027_PROFILE' &&
    String(record?.kp2027Profile || '') === 'kp2027-sejarah-t1'
  );
}

/**
 * Sains/Sejarah Tingkatan 1 KP2027 Word sources may print a bidang heading
 * once at the beginning of a curriculum section. Carry it down to any
 * continuation meeting rows, without mutating imported source records.
 */
function compactScienceFieldLabel(value) {
  const raw = String(value ?? '').replace(/\r/g, '').trim();
  if (!raw) return '';
  const lines = raw.split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  for (let index = 0; index < lines.length; index += 1) {
    const standalone = lines[index].match(/^(\d+(?:\.\d+)?)\.?$/);
    if (standalone) {
      const heading = lines.slice(index + 1).find(line => line && !/^Buku\s+teks\b/i.test(line));
      if (heading) return `${standalone[1]} ${heading}`;
    }
    const inline = lines[index].match(/^(\d+(?:\.\d+)?)\.?\s+(.+)$/);
    if (inline) return `${inline[1]} ${inline[2]}`;
  }
  return clean(raw);
}

function prepareKP2027T1WordOutputRecords(records = []) {
  const input = (Array.isArray(records) ? records : []).map((record, index) => ({ record, index }));
  input.sort((a, b) => {
    const left = Number(a.record?.rowIndex ?? a.record?.sourceRowIndex ?? a.index);
    const right = Number(b.record?.rowIndex ?? b.record?.sourceRowIndex ?? b.index);
    return left - right || a.index - b.index;
  });

  let currentField = '';
  const preparedByIndex = new Map();
  for (const item of input) {
    const record = item.record || {};
    const explicitField = String(record.field ?? '').trim();
    if (explicitField) currentField = compactScienceFieldLabel(explicitField);
    const hasLessonFields = ['subField','skill','title','subTitle','project','learningContent','sk','sp','objective','activity']
      .some(key => String(record?.[key] ?? '').trim());
    const eventOnly = Boolean(String(record.event ?? '').trim()) && !explicitField && !hasLessonFields;
    preparedByIndex.set(item.index, {
      ...record,
      ...(currentField && !explicitField && !eventOnly ? { field:currentField } : {}),
      ...(explicitField && currentField ? { field:currentField } : {})
    });
  }
  return (Array.isArray(records) ? records : []).map((_record, index) => preparedByIndex.get(index));
}

export function prepareSainsT1KP2027WordOutputRecords(records = []) {
  return prepareKP2027T1WordOutputRecords(records);
}

export function prepareSejarahT1KP2027WordOutputRecords(records = []) {
  return prepareKP2027T1WordOutputRecords(records);
}

/**
 * Return source fields whose Word cells were vertically merged across all
 * lesson rows in this week. They should be rendered as one vertically merged
 * cell, not copied into every meeting row. Week/date are merged separately.
 */
export function getKP2027T1SharedSourceFields(records = []) {
  const input = (Array.isArray(records) ? records : []).filter(Boolean);
  if (input.length < 2) return [];
  const candidateKeys = new Set();
  for (const record of input) {
    for (const key of [
      ...(Array.isArray(record.sourceMergedFields) ? record.sourceMergedFields : []),
      ...(Array.isArray(record.sourceMergedContinuations) ? record.sourceMergedContinuations : [])
    ]) {
      if (key && key !== 'week' && key !== 'dates') candidateKeys.add(key);
    }
  }
  return [...candidateKeys].filter(key => {
    const values = input.map(record => String(record?.[key] ?? '').trim());
    return Boolean(values[0]) && values.every(value => value === values[0]);
  });
}

export function getSainsT1SharedSourceFields(records = []) {
  return getKP2027T1SharedSourceFields(records);
}

/**
 * Output column indexes (zero-based) that need a visible horizontal divider
 * between two source meeting rows. Week/date are vertically merged by the
 * worksheet builder. Source-confirmed shared columns such as CATATAN are also
 * merged and must not receive an internal divider.
 */
export function getKP2027T1MeetingDividerColumnIndexes(outputSchema = [], records = [], mergeSourceColumns = ['notes']) {
  const schema = Array.isArray(outputSchema) ? outputSchema : [];
  const sharedFields = new Set(getKP2027T1SharedSourceFields(records));
  const mergedKeys = new Set((Array.isArray(mergeSourceColumns) ? mergeSourceColumns : [])
    .filter(key => sharedFields.has(key)));
  return schema
    .map((column, index) => ({ column, index }))
    .filter(({ column, index }) => index >= 2 && column?.key && !mergedKeys.has(column.key))
    .map(({ index }) => index);
}

export function getSainsT1MeetingDividerColumnIndexes(outputSchema = [], records = [], mergeSourceColumns = ['notes']) {
  return getKP2027T1MeetingDividerColumnIndexes(outputSchema, records, mergeSourceColumns);
}

export function getSejarahT1MeetingDividerColumnIndexes(outputSchema = [], records = [], mergeSourceColumns = ['notes']) {
  return getKP2027T1MeetingDividerColumnIndexes(outputSchema, records, mergeSourceColumns);
}

export function getSejarahT1SharedSourceFields(records = []) {
  return getKP2027T1SharedSourceFields(records);
}
