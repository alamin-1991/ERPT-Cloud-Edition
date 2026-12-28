/**
 * Hide repeated week/date labels in the review grid without dropping lesson
 * records. Some KP2027 DOCX files repeat the same week label on each lesson
 * row, while other DOCX files use a true vertical merge. Both are one weekly
 * group for display/export purposes.
 */
export function isWeekGroupContinuation(record, previousRecord, columnKey) {
  const continued = Array.isArray(record?.sourceMergedContinuations)
    ? record.sourceMergedContinuations
    : [];

  if (columnKey === 'week' || columnKey === 'dates') {
    if (continued.includes('week')) return true;
    if (!previousRecord) return false;

    const currentWeek = Number(record?.originalWeek ?? record?.week);
    const previousWeek = Number(previousRecord?.originalWeek ?? previousRecord?.week);
    const currentDates = String(record?.targetDates ?? record?.dates ?? '').trim();
    const previousDates = String(previousRecord?.targetDates ?? previousRecord?.dates ?? '').trim();
    const sameSource = String(record?.sourceId ?? '') === String(previousRecord?.sourceId ?? '');

    return sameSource
      && Number.isInteger(currentWeek)
      && currentWeek === previousWeek
      && currentDates === previousDates;
  }

  if (continued.includes(columnKey)) return true;
  if (columnKey === 'bbmEmkKbat' && previousRecord) {
    const sameSource = String(record?.sourceId ?? '') === String(previousRecord?.sourceId ?? '');
    const currentWeek = Number(record?.originalWeek ?? record?.week);
    const previousWeek = Number(previousRecord?.originalWeek ?? previousRecord?.week);
    const currentValue = String(record?.bbmEmkKbat ?? '').trim();
    const previousValue = String(previousRecord?.bbmEmkKbat ?? '').trim();
    return sameSource && Number.isInteger(currentWeek) && currentWeek === previousWeek &&
      Boolean(currentValue) && currentValue === previousValue;
  }
  return false;
}

/**
 * Suppress source continuation rows that contain nothing except a repeated
 * week-level BBM/EMK/KBAT value. The underlying record is retained for audit;
 * only the redundant visual row is omitted from the review grid.
 */
export function isRedundantWeekMaterialRow(record, previousRecords = []) {
  const material = [record?.bbmEmkKbat,record?.emkKbat,record?.bbm,record?.emk,record?.kbat]
    .map(value=>String(value??'').trim()).filter(Boolean).join('\n');
  if (!material) return false;
  const otherKeys = ['event','domain','field','subField','skill','title','subTitle','project','learningContent','sk','sp','activity','notes','objective','rawText'];
  if (otherKeys.some(key => String(record?.[key] ?? '').trim())) return false;
  const week = Number(record?.originalWeek ?? record?.week);
  if (!Number.isInteger(week)) return false;
  const sourceId = String(record?.sourceId ?? '');
  return previousRecords.some(previous =>
    String(previous?.sourceId ?? '') === sourceId &&
    Number(previous?.originalWeek ?? previous?.week) === week &&
    [previous?.bbmEmkKbat,previous?.emkKbat,previous?.bbm,previous?.emk,previous?.kbat]
      .map(value=>String(value??'').trim()).filter(Boolean).join('\n') === material
  );
}
