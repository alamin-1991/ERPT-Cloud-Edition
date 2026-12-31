import { parseRPTFile } from './file-parser.browser.js';
import { filterTemplateSourceSchema } from '../../../server/services/template-record.js';
import { normalizeImportedRecords } from '../../../server/services/source-normalizer.js';
import { buildRPTOutputSchema } from '../../../server/services/rpt-output-schema.js';
import { inferMergedWeekSequences, distributeMergedWeekStandards, removeLegacyHolidayRecords } from '../../../server/services/week-distributor.js';
import { shouldRemovePreviousYearSourceHolidays, inferSourceYearFromRecords } from '../../../server/services/source-holiday-policy.js';

function prepareImportedGroup(group, subject = '', meta = {}) {
  const sourceSchema = filterTemplateSourceSchema(group.columnSchema || []);
  const distributed = distributeMergedWeekStandards(inferMergedWeekSequences(group.records || []), sourceSchema);
  const sourceYear = inferSourceYearFromRecords(distributed, meta.sourceYear);
  const yearAdjusted = distributed.map(record => ({ ...record, sourceYear }));
  const shouldRemoveSourceHolidays = shouldRemovePreviousYearSourceHolidays(sourceYear, meta.targetYear, meta.processMode);
  const cleaned = shouldRemoveSourceHolidays
    ? removeLegacyHolidayRecords(yearAdjusted)
    : { kept:yearAdjusted, removed:[], droppedEmpty:[] };
  const records = normalizeImportedRecords(cleaned.kept, sourceSchema, subject);
  const outputSchema = buildRPTOutputSchema(sourceSchema, records, subject);
  const distributedSP = records.filter(record => record.weekDistributionStatus === 'DISTRIBUTED').length;
  const distributionNeedsReview = records.filter(record => record.weekDistributionStatus === 'NEEDS_REVIEW').length;
  const hasSP = record => Boolean(String(record.sp || '').trim());
  const inferredSourceWeeks = records.filter(record => record.sourceWeekInferred).length;
  const warnings = [...(group.warnings || [])];
  if (Number(sourceYear) !== Number(meta.sourceYear)) warnings.push(`Tahun sumber disahkan sebagai ${sourceYear} berdasarkan tarikh dalam RPT (nilai borang: ${meta.sourceYear}).`);
  if (cleaned.removed.length) warnings.push(`${cleaned.removed.length} rekod cuti daripada RPT sumber tahun ${sourceYear} diabaikan.`);
  if (distributedSP) warnings.push(`${distributedSP} rekod SP diagihkan secara automatik mengikut urutan minggu.`);
  if (distributionNeedsReview) warnings.push(`${distributionNeedsReview} rekod SP memerlukan semakan selepas agihan automatik.`);
  if (inferredSourceWeeks) warnings.push(`${inferredSourceWeeks} rekod minggu dikenal pasti daripada susunan tarikh sumber; tarikh akhir tetap mengikut takwim sasaran.`);
  const statistics = {
    ...(group.statistics || {}),
    totalRecords:records.length,
    withWeek:records.filter(record => record.week).length,
    withSK:records.filter(record => record.sk).length,
    withSP:records.filter(hasSP).length,
    withPrimaryContent:records.filter(record => record.primaryContent).length,
    usingTitleFallback:records.filter(record => record.primaryContentField === 'title').length,
    needReview:records.filter(record => record.reviewStatus === 'NEEDS_REVIEW').length,
    removedLegacyHolidays:cleaned.removed.length,
    droppedEmptyRows:cleaned.droppedEmpty.length,
    distributedSP,
    distributionNeedsReview,
    inferredSourceWeeks
  };
  const sheetSummaries = (group.sheetSummaries || []).map(summary => ({ ...summary, columnSchema:outputSchema }));
  return { ...group, sourceYear, records, sourceSchema, columnSchema:outputSchema, sheetSummaries, warnings:[...new Set(warnings)], statistics };
}

function aggregateGroupStatistics(groups) {
  const keys = ['totalRecords','withWeek','withSK','withSP','withPrimaryContent','usingTitleFallback','needReview','removedLegacyHolidays','droppedEmptyRows','distributedSP','distributionNeedsReview','inferredSourceWeeks'];
  return Object.fromEntries(keys.map(key => [key, groups.reduce((sum, group) => sum + Number(group.statistics?.[key] || 0), 0)]));
}

self.onmessage = async event => {
  const { id, fileName, buffer, meta } = event.data || {};
  try {
    self.postMessage({ id, type:'progress', message:`Membaca ${fileName} dalam pelayar...` });
    const bytes = new Uint8Array(buffer);
    const parsed = await parseRPTFile(bytes, fileName, { ...meta, sourceId:'PREVIEW' });
    self.postMessage({ id, type:'progress', message:'Menyusun rekod, kurikulum dan semakan...' });
    const preparedGroups = parsed.groups.map(group => prepareImportedGroup(group, meta.subject, meta));
    const groups = preparedGroups.map(group => ({
      level:group.level,
      sourceYear:group.sourceYear ?? meta.sourceYear,
      curriculum:group.curriculum,
      sheetNames:group.sheetNames,
      sheetSummaries:group.sheetSummaries,
      columnSchema:group.columnSchema,
      warnings:group.warnings,
      statistics:group.statistics
    }));
    const warnings = [...new Set([...(parsed.warnings || []), ...preparedGroups.flatMap(group => group.warnings || [])])];
    const result = {
      preview:{
        fileName,
        processMode:meta.processMode,
        sourceYear:meta.sourceYear,
        targetYear:meta.targetYear,
        statistics:aggregateGroupStatistics(preparedGroups),
        groups,
        warnings,
        parser:parsed.parser
      },
      preparedGroups
    };
    self.postMessage({ id, type:'done', result });
  } catch (error) {
    self.postMessage({ id, type:'error', error:error?.message || 'Fail tidak dapat dibaca dalam pelayar.' });
  }
};
