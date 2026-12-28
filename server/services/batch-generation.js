import crypto from 'node:crypto';

/**
 * Build all plan documents before any of them are saved. This keeps validation
 * and scheduling failures from leaving a half-generated batch in the Bank RPT.
 */
export function buildBatchPlanDrafts({
  sources,
  recordsBySource,
  calendarsByYear,
  existingPlans = [],
  buildGeneratedRecords,
  filterTemplateSourceSchema,
  buildRPTOutputSchema,
  createId = () => crypto.randomUUID(),
  now = () => new Date().toISOString()
}) {
  if (!Array.isArray(sources) || !sources.length) throw new Error('Tiada sumber RPT dipilih untuk dijana.');
  if (typeof buildGeneratedRecords !== 'function' || typeof filterTemplateSourceSchema !== 'function' || typeof buildRPTOutputSchema !== 'function') {
    throw new Error('Konfigurasi penjanaan pukal tidak lengkap.');
  }

  const drafts = [];
  for (const source of sources) {
    const sourceId = String(source?.id || '');
    const level = Number(source?.level);
    const subject = String(source?.subject || '').trim();
    const targetYear = Number(source?.targetYear);
    if (!sourceId || !subject || !Number.isInteger(level) || level < 1 || level > 5) {
      throw new Error(`Maklumat sumber tidak lengkap: ${source?.fileName || sourceId || 'sumber tanpa nama'}.`);
    }
    if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100) {
      throw new Error(`Tahun sasaran tidak sah untuk ${subject} Tingkatan ${level}.`);
    }
    const calendar = calendarsByYear instanceof Map
      ? calendarsByYear.get(targetYear)
      : calendarsByYear?.[String(targetYear)];
    if (!calendar) throw new Error(`Takwim tahun ${targetYear} belum dimuat naik. Sumber ${subject} Tingkatan ${level} tidak dijana.`);

    const records = recordsBySource instanceof Map
      ? recordsBySource.get(sourceId)
      : recordsBySource?.[sourceId];
    if (!Array.isArray(records) || !records.length) {
      throw new Error(`Tiada rekod untuk dijana: ${subject} Tingkatan ${level}.`);
    }

    const processMode = source.processMode || (source.role === 'previous' ? 'previous' : 'current');
    const activeSourceSchema = filterTemplateSourceSchema(source.sourceSchema || source.columnSchema || []);
    const built = buildGeneratedRecords({
      level,
      subject,
      processMode,
      sourceYear:Number(source.sourceYear),
      targetYear,
      directRecords:records,
      columnSchema:activeSourceSchema,
      calendar
    });
    const outputSchema = buildRPTOutputSchema(activeSourceSchema, built.records, subject);
    const existing = existingPlans.find(plan => plan.sourceId === sourceId);
    const stamp = now();
    drafts.push({
      id:existing?.id || createId(),
      title:`RPT ${subject} Tingkatan ${level} ${targetYear}`,
      level,
      subject,
      targetYear,
      sourceYear:Number(source.sourceYear),
      processMode,
      sourceId,
      sourceFramework:source.sourceFramework || null,
      targetFramework:source.targetFramework || null,
      curriculumStatus:source.curriculumStatus || null,
      status:existing?.status || 'DRAFT',
      createdAt:existing?.createdAt || stamp,
      columnSchema:outputSchema,
      sourceSchema:activeSourceSchema,
      sourceFileName:source.fileName || '',
      warnings:[...new Set([...(source.warnings || []), ...(built.warnings || [])])],
      records:built.records
    });
  }

  return drafts;
}
