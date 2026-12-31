import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { toMarkdown as legacyDocToMarkdown } from '@mdgate/doc';
import { parse as parseCsv } from 'csv-parse/browser/esm/sync';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { parseDocxRPT } from '../../../server/services/docx-parser.js';
import { parseWordDateRange } from '../../../server/services/word-xml-parser.js';
import { buildCurriculumContext, detectCurriculumFramework } from '../../../server/services/curriculum-transition.js';
import { parseLegacyWeekValue, parseLegacyWeekEntries, combineLegacyHeaderRows } from '../../../server/services/legacy-week.js';
import { normalizeHeader as normHeader, definitionForHeader, buildColumnSchema, selectRelevantSheets, resolvePrimaryContent } from '../../../server/services/column-schema.js';
import { parseStandardRPTPageLayouts, pdfPageWidth, STANDARD_RPT_PDF_START_PAGE } from '../../../server/services/standard-rpt-pdf.js';
import { buildStandardPdfSourceProfile } from '../../../server/services/standard-pdf-template-profile.js';
import { splitPJPKSourceRow } from '../../../server/services/pjpk-source-splitter.js';
import { isPJPKSummaryHeaderRow, isPJPKSourceLayout, isPJPKTermBreakSourceRow, isPJPKSubjectName } from '../../../server/services/pjpk-row-layout.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function fileExtension(fileName) {
  const name = String(fileName || '');
  const index = name.lastIndexOf('.');
  return index >= 0 ? name.slice(index).toLowerCase() : '';
}
function asArrayBuffer(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength);
}

function decodeXmlEntities(value) {
  return String(value ?? '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_match, digits) => String.fromCodePoint(Number(digits)))
    .replace(/&#x([\da-f]+);/gi, (_match, digits) => String.fromCodePoint(parseInt(digits, 16)));
}
async function extractDocxRawText(bytes) {
  const archive = await JSZip.loadAsync(bytes);
  const documentXml = await archive.file('word/document.xml')?.async('string');
  if (!documentXml) return '';
  return [...documentXml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)]
    .map(paragraph => [...paragraph[1].matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)]
      .map(item => decodeXmlEntities(item[1])).join(''))
    .filter(Boolean)
    .join('\n');
}


function cellText(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toLocaleDateString('en-GB');
  if (typeof value === 'object') {
    if (value.text) return String(value.text);
    if (value.richText) return value.richText.map(x => x.text || '').join('');
    if (value.result !== undefined) return String(value.result);
  }
  return String(value).trim();
}
function detectHeaderRow(matrix) {
  let best = { index:-1, score:0, headers:[] };
  matrix.slice(0, 20).forEach((row, index) => {
    const headers = row.map(normHeader);
    const hits = headers.filter(header => definitionForHeader(header)).length;
    if (hits > best.score) best = { index, score:hits, headers };
  });
  return best;
}
function getLevel(value) {
  const match = String(value ?? '').match(/(?:tingkatan|form|level)?\s*([1-5])\b/i);
  return match ? Number(match[1]) : null;
}
function getWeek(value) {
  return parseLegacyWeekValue(value);
}
function createRecord(rowObject, meta, rowIndex, parserWarnings = [], columnSchema = []) {
  const schemaHasSk = columnSchema.some(column => column.key === 'sk');
  const schemaHasSp = columnSchema.some(column => column.key === 'sp');
  const record = {
    id: globalThis.crypto.randomUUID(), sourceId: meta.sourceId,
    sourceRole: meta.role || meta.processMode, processMode: meta.processMode || meta.role, level: getLevel(rowObject.level) || Number(meta.level), subject: meta.subject,
    sourceYear: Number(meta.sourceYear), targetYear: Number(meta.targetYear),
    sourceFramework: meta.sourceFramework || null, targetFramework: meta.targetFramework || null,
    originalWeek: getWeek(rowObject.week), week: getWeek(rowObject.week),
    dates: rowObject.dates || '', event: rowObject.event || '', domain: rowObject.domain || '',
    field: rowObject.field || '', subField: rowObject.subField || '', skill: rowObject.skill || '',
    title: rowObject.title || '', subTitle: rowObject.subTitle || '',
    project: rowObject.project || '', learningContent: rowObject.learningContent || '',
    sk: rowObject.sk || '', sp: rowObject.sp || '', objective: rowObject.objective || '',
    standardPerformanceLevel: rowObject.standardPerformanceLevel || '',
    performanceInterpretation: rowObject.performanceInterpretation || '',
    standardPerformance: rowObject.standardPerformance || '',
    criteria: rowObject.criteria || '', workProcess: rowObject.workProcess || '', strategy: rowObject.strategy || '',
    activity: rowObject.activity || '', competency: rowObject.competency || '', bbm: rowObject.bbm || '', emkKbat: rowObject.emkKbat || '',
    bbmEmkKbat: rowObject.bbmEmkKbat || '', emk: rowObject.emk || '', kbat: rowObject.kbat || '',
    notes: rowObject.notes || '', extraFields: rowObject.extraFields || {},
    rawText: rowObject.rawText || '', rowIndex,
    sourceHasSkColumn:schemaHasSk, sourceHasSpColumn:schemaHasSp,
    reviewStatus:'NEEDS_REVIEW', reviewNotes:[], parserWarnings:[...parserWarnings],
    createdAt:new Date().toISOString()
  };
  const primary = resolvePrimaryContent(record, columnSchema);
  record.primaryContent = primary.value;
  record.primaryContentField = primary.field;
  record.primaryContentLabel = primary.label;

  const hasStructuralContext = !!record.field || !!record.subField || !!record.skill || !!record.title || !!record.subTitle;
  const hasAnyContent = ['event','domain','field','subField','skill','title','subTitle','project','learningContent','sk','sp','standardPerformanceLevel','performanceInterpretation','standardPerformance','criteria','workProcess','strategy','activity','competency','bbm','emkKbat','bbmEmkKbat','emk','kbat','notes','rawText']
    .some(key => String(record[key] || '').trim());
  if (hasAnyContent && record.primaryContent) record.reviewStatus = 'READY_TO_REVIEW';

  if (!record.week) record.reviewNotes.push('Minggu tidak dikenal pasti. Tetapkan minggu secara manual.');
  if (!hasStructuralContext && !record.primaryContent) record.reviewNotes.push('Medan struktur kandungan tidak dikenal pasti. Semak dokumen asal.');
  // No SP column is a valid source-format variation. Use Tajuk as primary content.
  // Only flag a row when neither SP nor Tajuk/subtajuk can provide its main content.
  if (!record.primaryContent) {
    record.reviewNotes.push(schemaHasSp
      ? 'SP dan Tajuk belum dikenal pasti dalam baris ini. Semak dokumen asal.'
      : 'Kolum SP tiada dan Tajuk juga tidak dapat dikenal pasti. Semak dokumen asal.');
  }
  if (schemaHasSk && !record.sk) record.reviewNotes.push('Standard Kandungan belum diisi dalam baris ini.');
  return record;
}

function duplicatePJPKSourceColumns(headers = []) {
  const seen = new Map();
  const duplicates = new Map();
  headers.forEach((header,index) => {
    const definition = definitionForHeader(normHeader(header));
    if (!definition || ['level','standardPerformanceLevel','performanceInterpretation','standardPerformance','criteria','workProcess','strategy'].includes(definition.key)) return;
    if (seen.has(definition.key)) {
      if (!duplicates.has(definition.key)) duplicates.set(definition.key,[]);
      duplicates.get(definition.key).push(index);
    } else {
      seen.set(definition.key,index);
    }
  });
  return duplicates;
}

function matrixToRecords(matrix, meta, sourceLabel) {
  const headerInfo = detectHeaderRow(matrix);
  const warnings = [];
  if (headerInfo.index < 0 || headerInfo.score < 3) {
    warnings.push(`${sourceLabel}: tajuk kolum tidak dapat dikenal pasti. Baris diekstrak sebagai teks mentah untuk semakan manual.`);
    const records = matrix.map(row => row.map(cellText).filter(Boolean).join(' | ')).filter(Boolean).map((line, index) => createRecord({rawText:line}, meta, index + 1, warnings, []));
    return { records, warnings, headerRow:null, headerNames:[], columnSchema:[] };
  }

  const rawHeaders = matrix[headerInfo.index].map(cellText);
  const nextHeaderValues = matrix[headerInfo.index + 1]?.map(cellText) || [];
  const combinedHeader = combineLegacyHeaderRows(rawHeaders, nextHeaderValues);
  const headers = combinedHeader.headers;
  const allColumnSchema = buildColumnSchema(headers);
  const columnSchema = allColumnSchema.filter(column => column.key !== 'level');
  const sourceRows = matrix.slice(headerInfo.index + combinedHeader.consumedRows);
  const isPJPKSource = isPJPKSourceLayout({ subject:meta.subject, sourceSchema:allColumnSchema, rows:sourceRows });
  const duplicatePJPKColumns = isPJPKSource ? duplicatePJPKSourceColumns(headers) : new Map();
  // Some PJPK workbooks append an ASPEK/BIDANG/BILANGAN JAM summary below the
  // weekly lesson table. It is not lesson data and must not inherit the last
  // week number from the main RPT table.
  const summaryStart = isPJPKSource
    ? sourceRows.findIndex(row => isPJPKSummaryHeaderRow(row.map(cellText)))
    : -1;
  const rowsToParse = summaryStart >= 0 ? sourceRows.slice(0,summaryStart) : sourceRows;
  const output = [];
  let lastWeek = null;
  let lastDates = '';
  rowsToParse.forEach((row, dataIndex) => {
    const values = row.map(cellText);
    if (!values.some(value => value.trim())) return;
    const object = { extraFields:{} };
    allColumnSchema.forEach(column => {
      const value = values[column.sourceIndex] || '';
      if (column.extra) object.extraFields[column.key] = value;
      else object[column.key] = value;
    });
    // Some XLSX/CSV sources keep the week number and date range together in
    // one cell (e.g. 'M1 04/01 – 08/01'). Split the date value into its own
    // canonical field before the scheduler applies the target-year calendar.
    if (!String(object.dates || '').trim() && String(object.week || '').trim()) {
      const combinedDates = parseWordDateRange(object.week, Number(meta.sourceYear) || 2027);
      if (combinedDates) object.dates = combinedDates;
    }

    // The PERALIHAN PJPK sheet has two source columns with the same
    // BBM/EMK/KBAT heading. Keep both values in the one school-template field
    // instead of silently dropping the duplicate header.
    for (const [key,indexes] of duplicatePJPKColumns.entries()) {
      const duplicateValues = indexes.map(index => String(values[index] || '').trim()).filter(Boolean);
      if (duplicateValues.length) object[key] = [object[key],...duplicateValues].map(value=>String(value||'').trim()).filter(Boolean).join('\n');
    }

    const explicitWeeks = parseLegacyWeekEntries(object.week);
    const hasDateValue = !!String(object.dates || '').trim();
    const isUnnumberedPJPKTermBreak = isPJPKTermBreakSourceRow({
      isPJPKSource,
      event:object.event,
      dates:object.dates,
      explicitWeeks
    });
    if (isUnnumberedPJPKTermBreak) {
      // A term-break row sits between two numbered teaching weeks. Do not
      // infer lastWeek + 1 here: the next real anchor already carries its own
      // week number, and assigning the break that number causes it to collide
      // with the following PJ/PK teaching lessons. The target calendar will
      // render this break as its own unnumbered full-width row.
      object.week = '';
      object.sourceHolidayOnly = true;
    } else if (explicitWeeks.length) {
      lastWeek = explicitWeeks[explicitWeeks.length - 1];
      if (hasDateValue) lastDates = object.dates;
    } else if (lastWeek) {
      const normalizeDateKey = value => String(value||'').replace(/[–—]/g,'-').replace(/\s+/g,'').replace(/[^0-9-]/g,'');
      const currentDateKey = normalizeDateKey(object.dates);
      const previousDateKey = normalizeDateKey(lastDates);
      if (hasDateValue && currentDateKey && previousDateKey && currentDateKey !== previousDateKey) {
        object.week = lastWeek + 1;
        object.sourceWeekInferred = true;
        lastWeek = object.week;
        lastDates = object.dates;
      } else {
        object.week = lastWeek;
        object.dates = object.dates || lastDates;
      }
    }

    const rowHasContent = ['event','domain','field','subField','skill','title','subTitle','project','learningContent','sk','sp','standardPerformanceLevel','performanceInterpretation','standardPerformance','criteria','workProcess','strategy','objective','activity','competency','bbm','emkKbat','bbmEmkKbat','emk','kbat','notes','rawText'].some(key => String(object[key] || '').trim())
      || Object.values(object.extraFields).some(value => String(value || '').trim());
    if (!rowHasContent) return;

    const rowHeaderText = normHeader(values.join(' '));
    if (rowHeaderText.includes('MINGGU') && (rowHeaderText.includes('STANDARD PEMBELAJARAN') || rowHeaderText.includes('AKTIVITI'))) return;

    const weekEntries = explicitWeeks.length ? explicitWeeks : (object.week ? [parseLegacyWeekValue(object.week)] : []);
    const cleanWeekEntries = weekEntries.filter(value => Number.isInteger(Number(value)) && Number(value) > 0);
    const entries = cleanWeekEntries.length ? cleanWeekEntries : [null];
    const rowLevel = getLevel(object.level) || (Number.isInteger(Number(meta.level)) ? Number(meta.level) : null);

    const lessonObjects = isPJPKSource ? splitPJPKSourceRow(object) : [object];

    lessonObjects.forEach((lessonObject, lessonIndex) => {
      entries.forEach((week, sequenceIndex) => {
        const recordObject = { ...lessonObject, week:week ?? lessonObject.week ?? null };
        const recordMeta = { ...meta, level:rowLevel || 0 };
        const record = createRecord(recordObject, recordMeta, headerInfo.index + dataIndex + 2, warnings, columnSchema);
        if (isUnnumberedPJPKTermBreak) {
          // Expected calendar-only row: it is not a lesson requiring manual
          // week/SK/SP completion. Preserve it for same-year holiday handling,
          // while the target calendar remains authoritative for final output.
          record.week = null;
          record.originalWeek = null;
          record.sourceHolidayOnly = true;
          record.sourceTermBreakCalendarRow = true;
          record.sourceHolidayLabel = record.event;
          record.reviewStatus = 'READY_TO_REVIEW';
          record.reviewNotes = [];
        }
        if (!rowLevel) record.level = null;
        record.sourceRowIndex = headerInfo.index + dataIndex + 2;
        record.sourceWeekInferred = Boolean(object.sourceWeekInferred);
        record.sourceWeekSequenceIndex = sequenceIndex + 1;
        record.sourceWeekSequenceCount = entries.length;
        if (entries.length > 1 && record.sp) record.sourceMergedFields = ['sp'];
        if (lessonObjects.length > 1) {
          record.sourcePJPKSplit = true;
          record.sourcePJPKLessonIndex = lessonIndex + 1;
          record.sourcePJPKLessonCount = lessonObjects.length;
          const unsplitFields = lessonObject.sourcePJPKUnsplitFields || [];
          if (unsplitFields.length) {
            record.reviewStatus = 'NEEDS_REVIEW';
            record.reviewNotes.push(`Medan PJPK berikut tidak mempunyai penanda pemisah pelajaran dan diletakkan pada rekod pertama untuk mengelakkan kandungan hilang: ${unsplitFields.join(', ')}. Sila semak kedua-dua pelajaran.`);
          }
        }
        output.push(record);
      });
    });
  });

  if (!output.length) warnings.push(`${sourceLabel}: header dikesan tetapi tiada baris data selepas header.`);
  return { records:output, warnings, headerRow:headerInfo.index + 1, headerNames:headers, columnSchema, droppedStartDateRows:0 };
}

function parsePdfTextToMatrix(text) {
  const lines = String(text || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean);
  return lines.map(line => {
    if (line.includes('|')) return line.split('|').map(value => value.trim());
    if (/\t/.test(line)) return line.split(/\t+/).map(value => value.trim());
    return line.split(/\s{2,}/).map(value => value.trim());
  });
}

function plainWordBodyToMatrix(text) {
  const lines = String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return lines.map(line => {
    if (line.includes('\t')) return line.split(/\t+/).map(value => value.trim());
    if (line.includes('|')) return line.split('|').map(value => value.trim());
    return line.split(/\s{3,}/).map(value => value.trim());
  });
}

function levelFromSheetName(sheetName) {
  const match = String(sheetName || '').match(/(?:TINGKATAN|FORM|LEVEL)\s*([1-5])/i);
  return match ? Number(match[1]) : null;
}

function groupParsedRecords(records, summaries, warnings, parser, droppedStartDateRows = 0) {
  const byLevel = new Map();
  records.forEach(record => {
    const level = Number(record.level);
    if (!Number.isInteger(level) || level < 1 || level > 5) return;
    if (!byLevel.has(level)) byLevel.set(level, []);
    byLevel.get(level).push(record);
  });
  const groups = [...byLevel.entries()].sort((a,b)=>a[0]-b[0]).map(([level, groupRecords]) => {
    const groupSheets = summaries.filter(summary => summary.level === level || groupRecords.some(record => record.sheetName === summary.sheetName && summary.level == null));
    const schema = groupSheets.find(summary => summary.columnSchema?.length)?.columnSchema || [];
    const groupWarnings = [...new Set(groupSheets.flatMap(summary => summary.warnings || []))];
    return {
      level,
      records:groupRecords,
      sheetNames:[...new Set(groupRecords.map(record=>record.sheetName).filter(Boolean))],
      sheetSummaries:groupSheets,
      columnSchema:schema,
      curriculum:{
        sourceFramework:groupRecords[0]?.sourceFramework || null,
        targetFramework:groupRecords[0]?.targetFramework || null,
        status:groupRecords[0]?.curriculumStatus || null
      },
      warnings:[...new Set([...groupWarnings, ...groupRecords.flatMap(record=>record.curriculumWarnings||[])])],
      statistics: {
        totalRecords:groupRecords.length,
        withWeek:groupRecords.filter(record=>record.week).length,
        withSK:groupRecords.filter(record=>record.sk).length,
        withSP:groupRecords.filter(record=>record.sp).length,
        withPrimaryContent:groupRecords.filter(record=>record.primaryContent).length,
        usingTitleFallback:groupRecords.filter(record=>record.primaryContentField==='title').length,
        needReview:groupRecords.filter(record=>record.reviewStatus==='NEEDS_REVIEW').length,
        droppedStartDateRows
      },
      parser
    };
  });
  return groups;
}

function pjpkDocxArchiveLevel(entryName) {
  const base = String(entryName || '').split(/[\\/]/).pop() || '';
  const match = base.match(/^RPT[_\s-]*PJPK[_\s-]*TINGKATAN[_\s-]*([1-5])(?:[_\s-]*20\d{2})?\.docx$/i);
  return match ? Number(match[1]) : null;
}

function samePjpkDocxSchema(left = [], right = []) {
  const signature = schema => (Array.isArray(schema) ? schema : []).map(column => `${column.key}|${String(column.label || '').trim().toUpperCase()}`);
  const a = signature(left);
  const b = signature(right);
  return a.length === 10 && a.length === b.length && a.every((value,index) => value === b[index]);
}

async function parsePJPKDocxArchive(buffer, originalName, meta) {
  if (!isPJPKSubjectName(meta.subject)) {
    throw new Error('Fail ZIP hanya diterima untuk import subjek PJPK. Pilih mata pelajaran PJPK sebelum membaca pakej ini.');
  }

  const archive = await JSZip.loadAsync(buffer, { checkCRC32:true });
  const candidates = Object.values(archive.files || {})
    .filter(entry => !entry.dir && /\.docx$/i.test(entry.name))
    .map(entry => ({ entry, level:pjpkDocxArchiveLevel(entry.name) }))
    .filter(item => Number.isInteger(item.level))
    .sort((a,b) => a.level - b.level);

  if (!candidates.length) {
    throw new Error('ZIP tidak mengandungi fail RPT_PJPK_Tingkatan_1_2027.docx hingga Tingkatan_5. Fail Peralihan tidak diproses.');
  }

  const duplicateLevels = candidates.map(item => item.level).filter((level,index,list) => list.indexOf(level) !== index);
  if (duplicateLevels.length) {
    throw new Error(`ZIP mengandungi lebih daripada satu fail PJPK bagi Tingkatan ${[...new Set(duplicateLevels)].join(', ')}. Kekalkan satu fail bagi setiap tingkatan.`);
  }

  const declaredSizes = candidates.reduce((sum,item) => sum + Number(item.entry?._data?.uncompressedSize || 0),0);
  if (declaredSizes > 180 * 1024 * 1024) {
    throw new Error('Jumlah kandungan DOCX dalam ZIP melebihi had 180 MB selepas dinyahmampat.');
  }

  const expectedHeaders = [
    'MINGGU','TARIKH','PERKARA','PJ / PK','TAJUK',
    'STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI',
    'BBM / EMK / KBAT','CATATAN'
  ];
  const records = [];
  const warnings = [];
  const sheetSummaries = [];
  let columnSchema = [];
  const parsedLevels = [];

  for (const { entry, level } of candidates) {
    const size = Number(entry?._data?.uncompressedSize || 0);
    if (size > 40 * 1024 * 1024) {
      throw new Error(`Fail Tingkatan ${level} dalam ZIP melebihi had 40 MB selepas dinyahmampat.`);
    }
    const childBuffer = await entry.async('uint8array');
    const childName = entry.name.split(/[\\/]/).pop();
    const childMeta = { ...meta, level };
    const child = await parseRPTFile(childBuffer, childName, childMeta);
    const childSchema = child.columnSchema || [];
    const childLabels = childSchema.map(column => String(column.label || '').trim().toUpperCase());

    if (childLabels.length !== expectedHeaders.length || !expectedHeaders.every((header,index) => childLabels[index] === header)) {
      throw new Error(`Header DOCX PJPK Tingkatan ${level} tidak sepadan dengan format yang ditetapkan. Semak susunan 10 kolum dalam fail ${childName}.`);
    }
    if (!columnSchema.length) columnSchema = childSchema;
    else if (!samePjpkDocxSchema(columnSchema,childSchema)) {
      throw new Error(`Susunan kolum DOCX PJPK Tingkatan ${level} berbeza daripada tingkatan lain dalam ZIP.`);
    }

    const levelRecords = (child.records || []).filter(record => Number(record.level) === level);
    if (!levelRecords.length) {
      throw new Error(`Tiada rekod RPT dapat dibaca daripada DOCX PJPK Tingkatan ${level}.`);
    }
    levelRecords.forEach(record => {
      records.push({
        ...record,
        level,
        sheetName:`PJPK Tingkatan ${level}`,
        sourceDocxName:childName,
        sourceFormat:'DOCX_PJPK_PROFILE'
      });
    });
    parsedLevels.push(level);
    warnings.push(...(child.warnings || []).map(message => `Tingkatan ${level}: ${message}`));
    (child.sheetSummaries || []).forEach((summary,index) => sheetSummaries.push({
      ...summary,
      sheetName:`PJPK T${level} · Jadual Word ${summary.tableIndex || index + 1}`,
      level,
      sourceFormat:'DOCX_PJPK_PROFILE',
      columnSchema:childSchema
    }));
  }

  const missingLevels = [1,2,3,4,5].filter(level => !parsedLevels.includes(level));
  if (missingLevels.length) warnings.push(`ZIP tidak mengandungi fail bagi Tingkatan ${missingLevels.join(', ')}. Peralihan sengaja diabaikan.`);
  warnings.push('Fail Peralihan dalam ZIP tidak diproses. Hanya DOCX PJPK Tingkatan 1–5 dibaca.');

  const statistics = {
    totalRecords:records.length,
    withWeek:records.filter(record => record.week).length,
    withSK:records.filter(record => record.sk).length,
    withSP:records.filter(record => record.sp).length,
    withPrimaryContent:records.filter(record => record.primaryContent).length,
    usingTitleFallback:records.filter(record => record.primaryContentField === 'title').length,
    needReview:records.filter(record => record.reviewStatus === 'NEEDS_REVIEW').length,
    droppedStartDateRows:0,
    levels:parsedLevels
  };
  return {
    records,
    warnings:[...new Set(warnings)],
    parser:'pjpk-docx-zip',
    pages:null,
    sheetSummaries,
    columnSchema,
    droppedStartDateRows:0,
    statistics,
    groups:groupParsedRecords(records,sheetSummaries,warnings,'pjpk-docx-zip',0)
  };
}

export async function parseRPTFile(buffer, originalName, meta) {
  const ext = fileExtension(originalName);
  const label = originalName;
  let records = [];
  let warnings = [];
  let parser = '';
  let columnSchema = [];
  let sheetSummaries = [];
  let droppedStartDateRows = 0;
  let pages = null;
  let parsedDocumentText = '';

  if (ext === '.zip') {
    const bundled = await parsePJPKDocxArchive(buffer, originalName, meta);
    return bundled;
  } else if (ext === '.xlsx' || ext === '.xls') {
    const workbook = XLSX.read(buffer, { type:'array', cellDates:true, raw:false });
    let selectedSheets;
    if (String(meta.level) === 'all') {
      const candidates = workbook.SheetNames.filter(name => !/RUJUKAN TAKWIM|CUTI UMUM/i.test(name));
      const levelSheets = candidates.filter(name => levelFromSheetName(name));
      selectedSheets = levelSheets.length ? levelSheets : candidates.filter(name => !/PERALIHAN/i.test(name));
    } else {
      selectedSheets = selectRelevantSheets(workbook.SheetNames, meta.level);
    }
    if (!selectedSheets.length) throw new Error(`Tiada helaian RPT yang boleh dibaca. Helaian RUJUKAN TAKWIM/CUTI UMUM tidak diproses sebagai rekod PdP.`);
    for (const sheetName of selectedSheets) {
      const sheetLevel = levelFromSheetName(sheetName);
      const sheetMeta = { ...meta, level:sheetLevel || meta.level };
      const ws = workbook.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json(ws, { header:1, defval:'', raw:false, blankrows:false });
      const parsed = matrixToRecords(matrix, sheetMeta, `${label} / ${sheetName}`);
      parsed.records.forEach(record => { record.sheetName = sheetName; records.push(record); });
      warnings.push(...parsed.warnings);
      droppedStartDateRows += parsed.droppedStartDateRows || 0;
      if (!columnSchema.length && parsed.columnSchema.length) columnSchema = parsed.columnSchema;
      sheetSummaries.push({ sheetName, level:sheetLevel, rowCount:parsed.records.length, headerRow:parsed.headerRow || null, columnSchema:parsed.columnSchema, warnings:parsed.warnings });
    }
    parser = 'excel';
  } else if (ext === '.csv') {
    const rows = parseCsv(new TextDecoder('utf-8').decode(buffer).replace(/^\uFEFF/, ''), { bom:true, relax_quotes:true, skip_empty_lines:true });
    const detectedLevel = String(meta.level) === 'all' ? getLevel(originalName) : meta.level;
    if (!detectedLevel) throw new Error('CSV hanya mempunyai satu jadual. Pilih Tingkatan secara manual atau gunakan fail Excel berhelaian Tingkatan 1–5.');
    const parsed = matrixToRecords(rows, { ...meta, level:detectedLevel }, label);
    records = parsed.records; warnings = parsed.warnings; columnSchema = parsed.columnSchema; droppedStartDateRows = parsed.droppedStartDateRows || 0;
    parser = 'csv';
  } else if (ext === '.docx') {
    const detectedLevel = String(meta.level) === 'all' ? getLevel(originalName) : meta.level;
    if (!detectedLevel) throw new Error('Dokumen Word tunggal memerlukan pilihan Tingkatan secara manual.');
    const docMeta = { ...meta, level:detectedLevel };
    const parsed = await parseDocxRPT(buffer, originalName, docMeta);
    if (parsed.found) {
      const curriculum = buildCurriculumContext({
        sourceYear:meta.sourceYear,
        targetYear:meta.targetYear,
        level:detectedLevel,
        detectedSourceFramework:parsed.sourceFramework
      });
      const recordMeta = { ...docMeta, sourceFramework:parsed.sourceFramework, targetFramework:curriculum.targetFramework };
      const isKP2027Profile = Boolean(parsed.kp2027Profile);
      records = parsed.records.map((row, index) => {
        const base = createRecord(row, recordMeta, row.sourceRowIndex || index + 1, [], parsed.columnSchema);
        if (!isKP2027Profile) return base;
        // Preserve every profile-specific cell from the dedicated KP2027
        // Word reader. The generic createRecord path intentionally remains
        // untouched for all previously supported DOCX/DSKP layouts.
        return {
          ...base,
          ...row,
          id:base.id,
          sourceId:recordMeta.sourceId,
          sourceRole:recordMeta.role || recordMeta.processMode,
          processMode:recordMeta.processMode || recordMeta.role,
          level:Number(row.level || detectedLevel),
          subject:recordMeta.subject,
          sourceYear:Number(recordMeta.sourceYear),
          targetYear:Number(recordMeta.targetYear),
          sourceFramework:parsed.sourceFramework,
          targetFramework:curriculum.targetFramework,
          primaryContent:row.sp || row.skill || row.project || '',
          primaryContentField:row.sp ? 'sp' : (row.skill ? 'skill' : (row.project ? 'project' : '')),
          primaryContentLabel:row.sp ? 'STANDARD PEMBELAJARAN' : (row.skill ? 'SKILL' : (row.project ? 'PROJEK / TAJUK' : '')),
          reviewStatus:(row.sp || row.skill || row.project) ? 'READY_TO_REVIEW' : 'NEEDS_REVIEW',
          reviewNotes:[],
          parserWarnings:[]
        };
      });
      records.forEach((record, index) => {
        record.sheetName = `Jadual Utama (${parsed.selectedTableIndexes.join(', ')})`;
        record.sourceRowIndex = parsed.records[index].sourceRowIndex;
        record.sourceTableIndex = parsed.records[index].sourceTableIndex;
        if (!isKP2027Profile) record.sourceFormat = parsed.pjpkDocxProfile ? 'DOCX_PJPK_PROFILE' : 'DOCX_WORD_TABLE';
        if (parsed.pjpkDocxProfile && parsed.records[index].sourceHolidayOnly) {
          record.sourceHolidayOnly = true;
          record.sourceHolidayLabel = parsed.records[index].sourceHolidayLabel || parsed.records[index].event || '';
          record.sourceTermBreakCalendarRow = Boolean(parsed.records[index].sourceTermBreakCalendarRow);
          record.week = null;
          record.originalWeek = null;
        }
        record.sourceWeekSequenceIndex = parsed.records[index].sourceWeekSequenceIndex || 1;
        record.sourceWeekSequenceCount = parsed.records[index].sourceWeekSequenceCount || 1;
        record.sourceWeekInferred = Boolean(parsed.records[index].sourceWeekInferred);
        record.sourceMergedFields = parsed.records[index].sourceMergedFields || [];
        record.sourceMergedContinuations = parsed.records[index].sourceMergedContinuations || [];
        record.curriculumStatus = curriculum.status;
        record.curriculumWarnings = curriculum.warnings;
      });
      warnings = [...parsed.warnings, ...curriculum.warnings];
      columnSchema = parsed.columnSchema;
      sheetSummaries = parsed.tableSummaries.map(summary => ({
        sheetName:`Jadual Word ${summary.tableIndex}`,
        level:Number(detectedLevel),
        rowCount:summary.rowCount,
        headerRow:summary.headerRow,
        columnSchema:summary.columnSchema,
        warnings:summary.warnings,
        sourceFormat:'DOCX_WORD_TABLE'
      }));
      parser = 'docx-ooxml';
    } else {
      const rawText = await extractDocxRawText(buffer);
      records = rawText.split(/\r?\n/).map(value => value.trim()).filter(Boolean)
        .map((line,index)=>createRecord({rawText:line},{...docMeta},index+1,parsed.warnings,[]));
      warnings = [...parsed.warnings, 'Dokumen Word tidak mempunyai jadual RPT yang boleh dikenal pasti. Kandungan disimpan sebagai teks asal untuk semakan manual.'];
      parser = 'docx-rawtext';
    }
  } else if (ext === '.doc') {
    const detectedLevel = String(meta.level) === 'all' ? getLevel(originalName) : meta.level;
    if (!detectedLevel) throw new Error('Dokumen Word lama .doc memerlukan pilihan Tingkatan secara manual.');
    const markdown = await legacyDocToMarkdown(new Uint8Array(buffer));
    const body = String(markdown || '').split(/\r?\n/).filter(line => !/^\s*\|?\s*:?-{3,}[-|:\s]*\|?\s*$/.test(line)).join('\n');
    const matrix = plainWordBodyToMatrix(body);
    const parsed = matrixToRecords(matrix,{...meta,level:detectedLevel},label);
    records = parsed.records; warnings = [...parsed.warnings,'Fail Word .doc dibaca sebagai teks berbaris. Semak semula pemisahan lajur, khususnya jadual kompleks dan sel gabungan.'];
    columnSchema=parsed.columnSchema; droppedStartDateRows=parsed.droppedStartDateRows||0; parser='doc';
  } else if (ext === '.pdf') {
    // Read PDF text items with their page positions. The standard school RPT
    // layout starts at page 9; pages 1-8 are front matter and the calendar.
    const pdfPageLayouts = [];
    const pdfPageTexts = [];
    const pdfDocument = await pdfjsLib.getDocument({ data:new Uint8Array(buffer), isEvalSupported:false }).promise;
    pages = pdfDocument.numPages;
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      const pageData = await pdfDocument.getPage(pageNumber);
      const content = await pageData.getTextContent({ normalizeWhitespace:false, disableCombineTextItems:false });
      const pageItems = (content?.items || []).filter(item => String(item?.str || '').trim() && Array.isArray(item?.transform) && item.transform.length >= 6)
        .map(item => ({ text:item.str, x:Number(item.transform[4]), y:Number(item.transform[5]), width:Number(item.width || 0) }));
      const pageText = pageItems.map(item => item.text).join(' ');
      pdfPageTexts.push({ pageNumber, text:pageText });
      if (pageNumber >= STANDARD_RPT_PDF_START_PAGE) {
        pdfPageLayouts.push({ pageNumber, width:pdfPageWidth({ view:pageData.view }), items:pageItems });
      }
    }
    const standard = parseStandardRPTPageLayouts(pdfPageLayouts, { startPage:STANDARD_RPT_PDF_START_PAGE, subject:meta.subject });
    const textFromPdf = String(pdfPageTexts.map(page => page.text).join('\n'));
    const frontMatterText = pdfPageTexts.filter(page => page.pageNumber < STANDARD_RPT_PDF_START_PAGE).map(page => page.text).join('\n');
    const isSchoolRPTFrontMatter = /ISI\s+KANDUNGAN/i.test(frontMatterText) &&
      /RUKUN\s+NEGARA/i.test(frontMatterText) &&
      /RANCANGAN\s+PENGAJARAN\s+TAHUNAN/i.test(frontMatterText) &&
      /MAKLUMAT\s+GURU/i.test(frontMatterText);
    const postFrontMatterText = pdfPageTexts.filter(page => page.pageNumber >= STANDARD_RPT_PDF_START_PAGE).map(page => page.text).join('\n');
    // For the known school-RPT book layout, never let pages 1-8 (cover,
    // contents, school information and calendar) enter the generic parser.
    const fallbackPdfText = isSchoolRPTFrontMatter ? postFrontMatterText : textFromPdf;
    parsedDocumentText = textFromPdf;
    const detectedLevel = String(meta.level) === 'all'
      ? (getLevel(originalName) || getLevel(textFromPdf))
      : meta.level;
    if (!detectedLevel) throw new Error('PDF tunggal memerlukan pilihan Tingkatan secara manual atau nama fail/halaman RPT mesti menyatakan Tingkatan.');

    if (standard.rows.length) {
      const detectedProfile = standard.detectedProfiles?.[0] || { language:'ms', columnCount:7 };
      const pdfSourceProfile = buildStandardPdfSourceProfile({
        subject:meta.subject,
        language:detectedProfile.language,
        columnCount:detectedProfile.columnCount
      });
      columnSchema = pdfSourceProfile.columnSchema.filter(column => column.key !== 'level');
      const pdfMeta = { ...meta, level:detectedLevel };
      let rowCounter = 0;
      for (const row of standard.rows) {
        const weeks = parseLegacyWeekEntries(row.week);
        const weekValues = weeks.length ? weeks : [null];
        weekValues.forEach((week, sequenceIndex) => {
          rowCounter += 1;
          const rowObject = { ...row, week:week ?? row.week };
          const record = createRecord(rowObject, pdfMeta, rowCounter, [], columnSchema);
          record.sourceRowIndex = rowCounter;
          record.sourceFormat = 'PDF_STANDARD_RPT';
          record.sourcePdfPageStart = standard.detectedStartPage || STANDARD_RPT_PDF_START_PAGE;
          record.sourcePdfPagesRead = standard.pagesRead;
          record.sourcePdfLayoutProfile = standard.layoutIds?.[0] || 'standard-rpt-unknown';
          record.sourcePdfLanguage = detectedProfile.language || null;
          record.sourcePdfColumnCount = detectedProfile.columnCount || null;
          record.sourcePdfTemplateProfile = pdfSourceProfile.templateProfile;
          record.sourceWeekSequenceIndex = sequenceIndex + 1;
          record.sourceWeekSequenceCount = weekValues.length;
          record.sourceMergedFields = weekValues.length > 1 ? ['sp','sk','objective','activity','competency'] : [];
          records.push(record);
        });
      }
      warnings.push(...standard.pageWarnings);
      if (standard.pagesRead.length) {
        const layouts = (standard.detectedProfiles || []).map(profile => `${profile.columnCount} kolum/${profile.language === 'en' ? 'English' : 'Bahasa Melayu'}`).join(', ');
        warnings.push(`PDF RPT standard dikesan bermula muka surat ${standard.detectedStartPage || STANDARD_RPT_PDF_START_PAGE}; muka surat 1–8 tidak diproses sebagai rekod PdP. ${standard.pagesRead.length} muka surat jadual dikesan${layouts ? ` (${layouts})` : ''}.`);
      }
      sheetSummaries = [{ sheetName:`PDF RPT muka surat ${standard.detectedStartPage || STANDARD_RPT_PDF_START_PAGE} dan seterusnya`, level:Number(detectedLevel), rowCount:records.length, headerRow:standard.detectedStartPage || STANDARD_RPT_PDF_START_PAGE, columnSchema, warnings:standard.pageWarnings, sourceFormat:'PDF_STANDARD_RPT' }];
      parser = 'pdf-standard-rpt';
    } else {
      const matrix = parsePdfTextToMatrix(fallbackPdfText);
      const parsed = matrixToRecords(matrix,{...meta,level:detectedLevel},label);
      records=parsed.records; warnings=[...parsed.warnings]; columnSchema=parsed.columnSchema; droppedStartDateRows=parsed.droppedStartDateRows||0; parser='pdf-generic-fallback';
      if (!textFromPdf.trim()) warnings.push('PDF tidak mempunyai lapisan teks. PDF imbasan memerlukan OCR; kandungan belum dapat dibaca.');
      else if (isSchoolRPTFrontMatter) warnings.push(...standard.pageWarnings, 'Format buku RPT sekolah dikenal pasti. Bacaan fallback dihadkan kepada muka surat 9 dan seterusnya supaya halaman pengenalan serta Takwim tidak menjadi rekod PdP. Semak pemetaan secara manual.');
      else warnings.push(...standard.pageWarnings, 'Format PDF standard tidak dikenal pasti. Laluan bacaan PDF umum digunakan; semak pemetaan kolum secara manual.');
    }
  } else {
    throw new Error('Format tidak disokong. Gunakan DOC, DOCX, XLS, XLSX, CSV, PDF atau ZIP PJPK Tingkatan 1–5.');
  }

  records = records.map((record,index)=>{
    const level = Number(record.level || meta.level);
    const sourceFramework = record.sourceFramework || detectCurriculumFramework({
      filename:originalName,
      documentText:parsedDocumentText,
      year:meta.sourceYear,
      level
    });
    const curriculum = buildCurriculumContext({
      sourceYear:meta.sourceYear,
      targetYear:meta.targetYear,
      level,
      detectedSourceFramework:sourceFramework
    });
    return {
      ...record,
      sourceId:meta.sourceId,
      rowIndex:record.rowIndex||index+1,
      processMode:meta.processMode||meta.role,
      sourceFramework,
      targetFramework:curriculum.targetFramework,
      curriculumStatus:curriculum.status,
      curriculumWarnings:[...new Set([...(record.curriculumWarnings||[]), ...curriculum.warnings])]
    };
  });
  warnings.push(...records.flatMap(record=>record.curriculumWarnings||[]));
  if (!records.length) throw new Error('Tiada baris kandungan dapat diekstrak daripada fail ini.');
  const missingLevel = records.filter(record=>!Number.isInteger(Number(record.level))||Number(record.level)<1||Number(record.level)>5);
  if (missingLevel.length) throw new Error('Sebahagian baris tidak mempunyai Tingkatan yang dapat dikenal pasti. Pilih Tingkatan secara manual atau gunakan helaian bernama TINGKATAN 1 hingga TINGKATAN 5.');
  const statistics = {
    totalRecords:records.length,
    withWeek:records.filter(record=>record.week).length,
    withSK:records.filter(record=>record.sk).length,
    withSP:records.filter(record=>record.sp).length,
    withPrimaryContent:records.filter(record=>record.primaryContent).length,
    usingTitleFallback:records.filter(record=>record.primaryContentField==='title').length,
    needReview:records.filter(record=>record.reviewStatus==='NEEDS_REVIEW').length,
    droppedStartDateRows
  };
  const groups = groupParsedRecords(records,sheetSummaries,warnings,parser,droppedStartDateRows).map(group=>({
    ...group,
    statistics:{...group.statistics, droppedStartDateRows}
  }));
  if (!groups.length) throw new Error('Tidak dapat mengasingkan rekod mengikut Tingkatan 1–5. Semak nama helaian atau nilai kolum TINGKATAN.');
  if (!sheetSummaries.length) {
    groups.forEach(group=>{
      group.columnSchema=columnSchema;
      group.sheetNames=[];
      group.warnings=[...warnings];
    });
  }
  return { records, warnings:[...new Set(warnings)], parser, pages, sheetSummaries, columnSchema, droppedStartDateRows, statistics, groups };
}
