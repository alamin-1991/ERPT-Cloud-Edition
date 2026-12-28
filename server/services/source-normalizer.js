import { resolvePrimaryContent } from './column-schema.js';
import { filterTemplateSourceSchema, normalizeTemplateRecord } from './template-record.js';
import { buildRPTOutputSchema } from './rpt-output-schema.js';
import { getKP2027LayoutProfile } from '../../shared/kp2027-layout.js';

const LEGACY_OPTIONAL_SK_WARNING = /sumber ini tidak mempunyai kolum SK/i;
const LEGACY_MISSING_SP_NOTE = /^Standard Pembelajaran belum dikenal pasti\./i;

function withoutLegacyOptionalColumnWarnings(warnings) {
  return (Array.isArray(warnings) ? warnings : [])
    .filter(message => !LEGACY_OPTIONAL_SK_WARNING.test(String(message || '')));
}

/**
 * Expose only recognised RPT columns. For newly imported sources, the stored
 * columnSchema already reflects the actual non-empty source fields. Older
 * v1.2.10 sources are repaired when their records are opened by the editor.
 */
export function normalizeSourceMeta(source) {
  if (!source || typeof source !== 'object') return source;
  const sourceSchema = filterTemplateSourceSchema(source.sourceSchema || source.columnSchema || []);
  const storedOutput = Array.isArray(source.columnSchema) ? filterTemplateSourceSchema(source.columnSchema) : [];
  const isKP2027Profile = Boolean(getKP2027LayoutProfile(sourceSchema)) || String(source.sourceFramework || source.curriculum?.sourceFramework || '').toUpperCase() === 'KP2027';
  const schema = isKP2027Profile
    ? buildRPTOutputSchema(sourceSchema,[{sourceFramework:'KP2027'}],source.subject || '')
    : (storedOutput.length ? storedOutput : buildRPTOutputSchema(sourceSchema,[],source.subject || ''));
  const sheetSummaries = (source.sheetSummaries || []).map(summary => ({
    ...summary,
    columnSchema:schema,
    warnings:withoutLegacyOptionalColumnWarnings(summary.warnings)
  }));
  return {
    ...source,
    sourceSchema,
    columnSchema:schema,
    warnings:withoutLegacyOptionalColumnWarnings(source.warnings),
    sheetSummaries
  };
}

/**
 * Migrate legacy records without flattening KP2027 source fields. Assessment
 * columns (TP/Tafsiran/Standard Prestasi) and unknown extras are discarded;
 * recognised source columns, including Bidang/Subbidang/Kemahiran, survive.
 */
export function normalizeImportedRecords(records, columnSchema = [], subject = '') {
  const schema = filterTemplateSourceSchema(columnSchema);
  return (Array.isArray(records) ? records : []).map(record => {
    const normalized = {
      ...record,
      extraFields:record.extraFields && typeof record.extraFields === 'object' ? { ...record.extraFields } : {}
    };
    // Drop assessment-only fields before the canonical record normaliser runs.
    delete normalized.standardPerformanceLevel;
    delete normalized.performanceInterpretation;
    delete normalized.standardPerformance;
    delete normalized.criteria;
    delete normalized.workProcess;
    delete normalized.strategy;

    const clean = normalizeTemplateRecord(normalized,subject,schema);
    const primary = resolvePrimaryContent(clean,schema);
    const reviewNotes = (clean.reviewNotes || []).filter(note =>
      !(primary.value && LEGACY_MISSING_SP_NOTE.test(String(note || '')))
    );
    const reviewStatus = clean.reviewStatus === 'NEEDS_REVIEW' && primary.value && reviewNotes.length === 0
      ? 'READY_TO_REVIEW'
      : clean.reviewStatus;
    return {
      ...clean,
      primaryContent:primary.value,
      primaryContentField:primary.field,
      primaryContentLabel:primary.label,
      sourceHasSkColumn:schema.some(column => column.key === 'sk'),
      sourceHasSpColumn:schema.some(column => column.key === 'sp'),
      reviewNotes,
      reviewStatus
    };
  });
}

