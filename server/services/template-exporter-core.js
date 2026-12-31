import ExcelJS from 'exceljs';
import { normalizeExcelJSWorkbookBuffer } from './ooxml-workbook.js';
import { getWeekContinuationRows, hideWeekContinuationRows, isMergedContinuationCell, registerWeekAnchor } from './merged-cell-utils.js';
import { buildPJPKLessonRows, buildPJPKPreviewContinuationMetadata, hasPJPKSecondLessonSlot, isPJPKPlan, usesPJPKLessonRows } from './pjpk-row-layout.js';
import {
  buildRPTOutputSchema,
  outputColumnValue,
  outputValueForWeek,
  templateStyleColumnForKey,
  outputColumnWidth
} from './rpt-output-schema.js';
import { normalizeTemplateRecord } from './template-record.js';
import { buildCalendarPrintRows } from '../../shared/calendar-print-layout.js';
import { ensureTargetCalendarEventRecords } from './target-calendar-events.js';
import { STANDARD_RPT_OUTPUT_COLUMNS, buildStandardRPTRows, getStandardRPTEventMergeEndColumn, formatRPTTermBreakLabel } from './standard-rpt-output.js';
import { buildEnglishWeekBlocks } from './english-output-layout.js';
import {
  usesSainsT1KP2027WordOutput,
  prepareSainsT1KP2027WordOutputRecords,
  usesSejarahT1KP2027WordOutput,
  prepareSejarahT1KP2027WordOutputRecords,
  getKP2027T1SharedSourceFields,
  getKP2027T1MeetingDividerColumnIndexes
} from './sains-t1-output-layout.js';
import { writeFullWidthTermBreakCell } from './term-break-merge.js';
import { shouldUseEnglishTemplateForStandardPdf, shouldUseBahasaMelayuTemplateForStandardPdf, shouldUseSejarahTemplateForStandardPdf, shouldUsePendidikanIslamJawiTemplateForStandardPdf, PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_7, PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_8 } from './standard-pdf-template-profile.js';

// Shared browser/server core: produce workbook bytes without filesystem access.
async function writeWorkbookBuffer(workbook) {
  const writeStartedAt=Date.now();
  console.log('[ERPT_PREVIEW] workbook.writeBuffer:start', { sheets:workbook.worksheets?.length || 0 });
  const buffer = await workbook.xlsx.writeBuffer();
  console.log('[ERPT_PREVIEW] workbook.writeBuffer:done', { bytes:buffer?.byteLength || buffer?.length || 0, elapsedMs:Date.now()-writeStartedAt });
  return buffer;
}



const RPT_THEME = {
  navy: 'FF203B55', navyDeep: 'FF172F45', teal: 'FF2F7D80',
  pale: 'FFEAF1F5', paleBlue: 'FFF3F7FA', border: 'FFCAD6DF',
  text: 'FF253746', muted: 'FF617484', white: 'FFFFFFFF', week: 'FFDCE8F0'
};

function columnLetter(number) {
  let value = number;
  let result = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function configureDynamicHeaderMerges(worksheet, columnCount) {
  const existingMerges = Object.entries(worksheet._merges || {});
  for (const [masterAddress, merge] of existingMerges) {
    const top = Number(merge?.top ?? masterAddress.match(/\d+/)?.[0] ?? 0);
    const bottom = Number(merge?.bottom ?? top);
    const left = Number(merge?.left ?? 1);
    const right = Number(merge?.right ?? left);
    if (top === bottom && [1, 2, 3].includes(top) && right > left) {
      const range = `${columnLetter(left)}${top}:${columnLetter(right)}${bottom}`;
      try { worksheet.unMergeCells(range); } catch { /* Ignore malformed legacy merges and continue with the template. */ }
    }
  }
  const last = columnLetter(columnCount);
  const split = Math.max(2, Math.min(columnCount - 1, Math.ceil(columnCount / 2)));
  const subjectStart = split + 1;
  if (columnCount > 1) {
    worksheet.mergeCells(`A1:${last}1`);
    worksheet.mergeCells(`A2:${last}2`);
  }
  if (columnCount >= 3) {
    worksheet.mergeCells(`A3:${columnLetter(split)}3`);
    worksheet.mergeCells(`${columnLetter(subjectStart)}3:${last}3`);
  }
  return { subjectCellAddress: `${columnLetter(subjectStart)}3`, lastColumnLetter: last };
}

function applyPremiumWorksheetLayout(worksheet, { columnCount, subjectCellAddress, plan, settings }) {
  const lastColumn = columnLetter(columnCount);
  const lastRow = Math.max(worksheet.rowCount || 95, 95);
  const border = {
    top: { style: 'thin', color: { argb: RPT_THEME.border } },
    left: { style: 'thin', color: { argb: RPT_THEME.border } },
    bottom: { style: 'thin', color: { argb: RPT_THEME.border } },
    right: { style: 'thin', color: { argb: RPT_THEME.border } }
  };
  const solid = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

  for (let col = 1; col <= columnCount; col += 1) {
    const title = worksheet.getCell(1, col);
    title.fill = solid(RPT_THEME.navy);
    title.font = { name: 'Arial', size: 15, bold: true, color: { argb: RPT_THEME.white } };
    title.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    const subtitle = worksheet.getCell(2, col);
    subtitle.fill = solid(RPT_THEME.pale);
    subtitle.font = { name: 'Arial', size: 9, bold: true, color: { argb: RPT_THEME.navy } };
    subtitle.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    const metadata = worksheet.getCell(3, col);
    metadata.fill = solid('FFF4F7F9');
    metadata.font = { name: 'Arial', size: 9, bold: true, color: { argb: RPT_THEME.navy } };
    metadata.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    metadata.border = {
      bottom: { style: 'medium', color: { argb: RPT_THEME.teal } }
    };

    const header = worksheet.getCell(5, col);
    header.fill = solid(RPT_THEME.navy);
    header.font = { name: 'Arial', size: 9, bold: true, color: { argb: RPT_THEME.white } };
    header.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    header.border = border;
  }

  worksheet.getRow(1).height = 30;
  worksheet.getRow(2).height = 22;
  worksheet.getRow(3).height = 27;
  worksheet.getRow(4).height = 9;
  worksheet.getRow(5).height = 36;

  for (let rowNumber = 6; rowNumber <= lastRow; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    if (row.hidden) continue;
    const week = Number(displayExcelValue(worksheet.getCell(rowNumber, 1).value));
    if (!Number.isInteger(week) || week < 1 || week > 60) continue;
    const background = week % 2 === 0 ? RPT_THEME.paleBlue : RPT_THEME.white;
    for (let columnNumber = 1; columnNumber <= columnCount; columnNumber += 1) {
      const cell = worksheet.getCell(rowNumber, columnNumber);
      if (isMergedContinuationCell(cell)) continue;
      cell.fill = solid(background);
      cell.font = { name: 'Arial', size: 9, color: { argb: RPT_THEME.text } };
      cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      cell.border = border;
      if (columnNumber === 1) {
        cell.fill = solid(RPT_THEME.week);
        cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: RPT_THEME.navy } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      } else if (columnNumber === 2) {
        cell.fill = solid('FFF0F5F8');
        cell.font = { name: 'Arial', size: 8, bold: true, color: { argb: RPT_THEME.muted } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      }
    }
  }

  worksheet.pageSetup = {
    ...(worksheet.pageSetup || {}),
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printArea: `A1:${lastColumn}${lastRow}`,
    printTitlesRow: '1:5',
    margins: { left: 0.25, right: 0.25, top: 0.45, bottom: 0.5, header: 0.2, footer: 0.2 }
  };
  worksheet.headerFooter = {
    ...(worksheet.headerFooter || {}),
    oddFooter: `&L${String(settings.schoolName || 'RPT Sekolah').replace(/[&]/g, '&&')}&RHalaman &P / &N`
  };
  worksheet.views = [{ ...(worksheet.views?.[0] || {}), state: 'frozen', ySplit: 5 }];
  return { subjectCellAddress, lastColumnLetter: lastColumn };
}

function weekRowMap(worksheet) {
  const map = new Map();
  worksheet.eachRow((row, rowNumber) => {
    // Register only the top-left master cell. ExcelJS exposes merged master
    // values on child cells too; without this guard week 1 at A6:A7 is
    // overwritten with row 7 and content is placed one line too low.
    registerWeekAnchor(map, row.getCell(1), rowNumber);
  });
  return map;
}

function copyExcelCellStyle(sourceCell, targetCell) {
  targetCell.style = structuredClone(sourceCell?.style || {});
  if (sourceCell?.numFmt) targetCell.numFmt = sourceCell.numFmt;
  if (sourceCell?.protection) targetCell.protection = structuredClone(sourceCell.protection);
}

/**
 * Create a clean source-row worksheet shell from the school template's styles.
 * Presentation styles are copied without inherited data-row merges. Every
 * source record is then written as its own physical row and week/date plus
 * source-confirmed vertical merges are rebuilt on the clean worksheet.
 */
function createSourceRowWorksheetFromTemplate(workbook, sourceWorksheet, sheetName, outputSchema) {
  const temporaryName = `${sheetName.slice(0, 18)}_EN_BUILD`;
  const worksheet = workbook.addWorksheet(temporaryName);
  const sourceColumnCount = Math.max(sourceWorksheet.columnCount || 0, sourceWorksheet.getRow(5).cellCount || 0, 9);
  const sourceRowCount = Math.max(sourceWorksheet.rowCount || 0, 95);

  for (let columnNumber = 1; columnNumber <= sourceColumnCount; columnNumber += 1) {
    const sourceColumn = sourceWorksheet.getColumn(columnNumber);
    const targetColumn = worksheet.getColumn(columnNumber);
    if (sourceColumn.width) targetColumn.width = sourceColumn.width;
    if (sourceColumn.hidden) targetColumn.hidden = sourceColumn.hidden;
    if (sourceColumn.outlineLevel) targetColumn.outlineLevel = sourceColumn.outlineLevel;
    if (sourceColumn.style) targetColumn.style = structuredClone(sourceColumn.style);
  }

  for (let rowNumber = 1; rowNumber <= sourceRowCount; rowNumber += 1) {
    const sourceRow = sourceWorksheet.getRow(rowNumber);
    const targetRow = worksheet.getRow(rowNumber);
    if (sourceRow.height) targetRow.height = sourceRow.height;
    targetRow.hidden = false;
    for (let columnNumber = 1; columnNumber <= sourceColumnCount; columnNumber += 1) {
      copyExcelCellStyle(sourceRow.getCell(columnNumber), targetRow.getCell(columnNumber));
    }
  }

  worksheet.properties = { ...(sourceWorksheet.properties || {}) };
  worksheet.pageSetup = structuredClone(sourceWorksheet.pageSetup || {});
  worksheet.pageMargins = structuredClone(sourceWorksheet.pageMargins || {});
  worksheet.headerFooter = structuredClone(sourceWorksheet.headerFooter || {});
  worksheet.views = [{ ...(sourceWorksheet.views?.[0] || {}), state:'frozen', ySplit:5 }];

  const schemaLayout = applyDynamicWorksheetSchema(worksheet, outputSchema, false);
  // This is a clean worksheet: even when the schema has the same number of
  // columns as the template, none of the template's title-row merges were
  // copied. Recreate those header merges unconditionally.
  const headerLayout = configureDynamicHeaderMerges(worksheet, outputSchema.length);

  return { worksheet, schemaLayout, headerLayout, sourceRowCount, sourceColumnCount };
}

function styleSourceOutputRow(sourceWorksheet, targetWorksheet, targetRowNumber, sourceRowNumber, columnCount) {
  const safeSourceRow = Math.max(6, Math.min(Number(sourceRowNumber) || 6, sourceWorksheet.rowCount || 95));
  const sourceRow = sourceWorksheet.getRow(safeSourceRow);
  const targetRow = targetWorksheet.getRow(targetRowNumber);
  targetRow.height = Math.max(Number(sourceRow.height) || 0, 54);
  targetRow.hidden = false;
  for (let columnNumber = 1; columnNumber <= columnCount; columnNumber += 1) {
    copyExcelCellStyle(sourceRow.getCell(columnNumber), targetRow.getCell(columnNumber));
  }
}

function estimatedSourceRowHeight(values, schema, minimum = 54) {
  let visualLines = 1;
  for (let index = 0; index < schema.length; index += 1) {
    const value = String(values[index] ?? '');
    const columnWidth = Math.max(8, Number(outputColumnWidth(schema[index])) || 24);
    const lines = value.split(/\r?\n/).reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / Math.max(12, columnWidth * 1.15))), 0);
    visualLines = Math.max(visualLines, lines);
  }
  return Math.max(minimum, Math.min(190, 12 + visualLines * 13));
}

function populateSourceRowWorksheet({ worksheet, sourceWorksheet, outputSchema, blocks, plan, settings, subjectCellAddress = 'E3', mergeSourceColumns = [], mergeDateColumn = true, repeatDatePerMeeting = false }) {
  worksheet.getCell('A1').value = 'RANCANGAN PENGAJARAN TAHUNAN';
  worksheet.getCell('A2').value = `RPT SEKOLAH  |  ${plan.level === 'peralihan' ? 'PERALIHAN' : `TINGKATAN ${plan.level}`}`;
  worksheet.getCell('A3').value = `NAMA SEKOLAH: ${settings.schoolName || 'Belum ditetapkan'}`;
  worksheet.getCell(subjectCellAddress).value = `MATA PELAJARAN: ${plan.subject}`;
  outputSchema.forEach((column,index) => { worksheet.getCell(5,index + 1).value = column.label; });

  const sourceWeekMap = weekRowMap(sourceWorksheet);
  const fallbackSourceRow = sourceWeekMap.get(1) || 6;
  let nextTargetRow = 6;

  for (const block of blocks) {
    const startRow = nextTargetRow;
    const blockRows = block.rows || [];
    const sourceRows = blockRows.map(item => item.record).filter(Boolean);
    const sharedFields = getKP2027T1SharedSourceFields(sourceRows);
    const dividerColumnIndexes = mergeSourceColumns.length
      ? getKP2027T1MeetingDividerColumnIndexes(outputSchema, sourceRows, mergeSourceColumns)
      : [];
    for (let index = 0; index < blockRows.length; index += 1) {
      const rowInfo = blockRows[index];
      const sourceAnchor = sourceWeekMap.get(block.week) || fallbackSourceRow;
      const nextSourceAnchor = [...sourceWeekMap.entries()]
        .filter(([week,row]) => week > block.week && row > sourceAnchor)
        .sort((a,b)=>a[1]-b[1])[0]?.[1] || sourceWorksheet.rowCount + 1;
      const sourceStyleRow = Math.min(sourceAnchor + (index > 0 ? 1 : 0), nextSourceAnchor - 1);
      const targetRowNumber = nextTargetRow++;
      styleSourceOutputRow(sourceWorksheet, worksheet, targetRowNumber, sourceStyleRow, outputSchema.length);

      const record = rowInfo.record;
      const values = Array.from({length:outputSchema.length},()=> '');
      const weekColumn = outputSchema.findIndex(column => column.key === 'week');
      const dateColumn = outputSchema.findIndex(column => column.key === 'dates');
      if (index === 0 && weekColumn >= 0 && !block.termBreak) values[weekColumn] = block.week;
      if (dateColumn >= 0 && (index === 0 || repeatDatePerMeeting)) values[dateColumn] = block.dates;

      if (block.termBreak) {
        // A term break is not an instructional week. Keep week column A blank
        // and combine the break name + date in one merged content cell B:last.
        const contentStart = dateColumn >= 0 ? dateColumn : 0;
        values[contentStart] = formatRPTTermBreakLabel(block.eventText,block.dates);
      } else if (record) {
        outputSchema.forEach((column,columnIndex) => {
          if (column.key === 'week' || column.key === 'dates') return;
          const value = outputValueForWeek([record],column);
          if (value !== undefined && value !== null && String(value).trim() !== '') values[columnIndex] = value;
        });
      } else {
        const eventText = block.eventText || 'CUTI PERSEKOLAHAN';
        const eventColumnIndex = outputSchema.findIndex(column => ['event','skill','title','theme','topic','field','subField','project'].includes(column.key));
        if (eventColumnIndex >= 0) values[eventColumnIndex] = eventText;
        const activityColumnIndex = outputSchema.findIndex(column => column.key === 'activity');
        if (activityColumnIndex >= 0) values[activityColumnIndex] = 'Tiada PdP.';
        const notesColumnIndex = outputSchema.findIndex(column => column.key === 'notes');
        if (notesColumnIndex >= 0) values[notesColumnIndex] = 'CUTI MENGIKUT TAKWIM TAHUN SASARAN (TIADA PdP).';
        const skIndex = outputSchema.findIndex(column => column.key === 'sk');
        const spIndex = outputSchema.findIndex(column => column.key === 'sp');
        if (skIndex >= 0) values[skIndex] = '— (Minggu cuti)';
        if (spIndex >= 0) values[spIndex] = '— (Tiada PdP)';
      }

      // Partial holiday/event notes remain visible alongside that week's lessons.
      if (index === 0 && block.eventText && record) {
        const notesIndex = outputSchema.findIndex(column => column.key === 'notes');
        if (notesIndex >= 0) values[notesIndex] = [values[notesIndex],block.eventText].filter(Boolean).join('\n');
      }

      values.forEach((value,columnIndex) => {
        if (value === undefined || value === null || String(value).trim() === '') return;
        const cell = worksheet.getCell(targetRowNumber,columnIndex + 1);
        cell.value = value;
        cell.alignment = { ...(cell.alignment || {}), vertical:'top', wrapText:true };
      });
      // The school template uses two physical content rows for two meetings
      // in the same week. Its week/date and shared-note cells are merged, so
      // explicitly draw the meeting separator only across the independent
      // content cells. This is scoped to the Sains T1 KP2027 DOCX route because
      // mergeSourceColumns is supplied only for that route.
      if (index > 0 && dividerColumnIndexes.length) {
        for (const zeroBasedColumn of dividerColumnIndexes) {
          const cell = worksheet.getCell(targetRowNumber,zeroBasedColumn + 1);
          cell.border = {
            ...(cell.border || {}),
            top:{ style:'thin', color:{ argb:'FF171717' } }
          };
        }
      }
      if (block.termBreak) {
        for (let columnNumber = 1; columnNumber <= outputSchema.length; columnNumber += 1) {
          const cell = worksheet.getCell(targetRowNumber,columnNumber);
          cell.fill = { type:'pattern', pattern:'solid', fgColor:{argb:'FFEAF1F5'} };
          cell.alignment = { ...(cell.alignment || {}), vertical:'middle', wrapText:true };
        }
        const contentStartColumn = outputSchema.findIndex(column => column.key === 'dates') + 1 || 1;
        writeFullWidthTermBreakCell(
          worksheet,
          targetRowNumber,
          contentStartColumn,
          outputSchema.length,
          formatRPTTermBreakLabel(block.eventText,block.dates),
          { paleFill:true }
        );
      }
      worksheet.getRow(targetRowNumber).height = estimatedSourceRowHeight(values,outputSchema,worksheet.getRow(targetRowNumber).height || 54);
    }

    const endRow = nextTargetRow - 1;
    if (endRow > startRow) {
      // The worksheet is newly created without inherited vertical merges.
      // Each week/date span is applied once, after all lesson rows exist.
      worksheet.mergeCells(startRow,1,endRow,1);
      if (mergeDateColumn) worksheet.mergeCells(startRow,2,endRow,2);
      const mergedWeekCell = worksheet.getCell(startRow,1);
      mergedWeekCell.alignment = { ...(mergedWeekCell.alignment || {}), vertical:'middle', horizontal:'center', wrapText:true };
      if (mergeDateColumn) {
        const mergedDateCell = worksheet.getCell(startRow,2);
        mergedDateCell.alignment = { ...(mergedDateCell.alignment || {}), vertical:'middle', horizontal:'center', wrapText:true };
      }
      // Sains T1 KP2027 DOCX also contains shared vertically merged source
      // cells (notably CATATAN). Recreate only those source-confirmed merges;
      // never merge ordinary content columns just because values look alike.
      for (const key of mergeSourceColumns) {
        const columnIndex = outputSchema.findIndex(column => column.key === key);
        if (columnIndex < 0 || !sharedFields.includes(key)) continue;
        worksheet.mergeCells(startRow,columnIndex + 1,endRow,columnIndex + 1);
        const mergedCell = worksheet.getCell(startRow,columnIndex + 1);
        mergedCell.alignment = { ...(mergedCell.alignment || {}), vertical:'top', wrapText:true };
      }

      // Restore vertical merges explicitly recorded by the original Word
      // parser for every subject. Never infer content merges from equal text:
      // only sourceMergedFields/sourceMergedContinuations are authoritative.
      const manuallyMergedKeys = new Set(mergeSourceColumns);
      for (const [columnIndex,column] of outputSchema.entries()) {
        const key = String(column?.key || '');
        if (!key || key === 'week' || key === 'dates' || manuallyMergedKeys.has(key)) continue;
        let index = 0;
        while (index < blockRows.length) {
          const masterRecord = blockRows[index]?.record;
          const isMaster = Array.isArray(masterRecord?.sourceMergedFields) && masterRecord.sourceMergedFields.includes(key);
          if (!isMaster) { index += 1; continue; }
          let lastIndex = index;
          while (lastIndex + 1 < blockRows.length) {
            const nextRecord = blockRows[lastIndex + 1]?.record;
            if (!Array.isArray(nextRecord?.sourceMergedContinuations) || !nextRecord.sourceMergedContinuations.includes(key)) break;
            lastIndex += 1;
          }
          if (lastIndex > index) {
            worksheet.mergeCells(startRow + index,columnIndex + 1,startRow + lastIndex,columnIndex + 1);
            const mergedCell = worksheet.getCell(startRow + index,columnIndex + 1);
            mergedCell.alignment = { ...(mergedCell.alignment || {}), vertical:'top', wrapText:true };
          }
          index = lastIndex + 1;
        }
      }
    }
  }

  const lastRow = Math.max(5,nextTargetRow - 1);
  const lastColumn = columnLetter(outputSchema.length);
  worksheet.pageSetup = {
    ...(worksheet.pageSetup || {}),
    orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:0,
    printArea:`A1:${lastColumn}${lastRow}`, printTitlesRow:'1:5'
  };
  worksheet.autoFilter = { from:{row:5,column:1}, to:{row:5,column:outputSchema.length} };
  worksheet.views = [{ ...(worksheet.views?.[0] || {}), state:'frozen', ySplit:5 }];
  return { lastRow };
}

function mergedVerticalSpan(worksheet, rowNumber, columnNumber) {
  const cell = worksheet.getCell(rowNumber,columnNumber);
  if (!cell?.isMerged || cell.master?.address !== cell.address) return 1;
  let span = 1;
  for (let row = rowNumber + 1; row <= worksheet.rowCount; row += 1) {
    const candidate = worksheet.getCell(row,columnNumber);
    if (!candidate?.isMerged || candidate.master?.address !== cell.address) break;
    span += 1;
  }
  return span;
}

function displayExcelValue(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toLocaleDateString('en-GB');
  if (typeof value === 'object') {
    if (value.result !== undefined) return displayExcelValue(value.result);
    if (Array.isArray(value.richText)) return value.richText.map(part => part.text || '').join('');
    if (value.text !== undefined) return String(value.text);
    if (value.hyperlink && value.text) return String(value.text);
    return '';
  }
  return String(value);
}

function displayWorksheetRow(worksheet,rowNumber,columnCount) {
  return Array.from({length:columnCount},(_,index)=>{
    const cell = worksheet.getCell(rowNumber,index + 1);
    return isMergedContinuationCell(cell) ? '' : displayExcelValue(cell.value);
  });
}


/**
 * Reuses the school workbook's approved fixed columns, typography, borders and row layout.
 * The template is loaded fresh for every export; the original file is untouched.
 */
function applyDynamicWorksheetSchema(worksheet, outputSchema, isPJPK = false) {
  const templateColumnCount = Math.max(
    worksheet.columnCount || 0,
    worksheet.getRow(5).cellCount || 0,
    9
  );

  // When the subject schema fits the existing school template exactly, only
  // replace the header text. Do not resize columns, re-style cells, clear
  // template columns or alter its borders/merges/row geometry.
  if (outputSchema.length === templateColumnCount) {
    outputSchema.forEach((column,index) => {
      worksheet.getCell(5,index + 1).value = column.label;
    });
    return { columnCount:outputSchema.length, preserveTemplateLayout:true };
  }

  const lastRow = Math.max(worksheet.rowCount || 95, 95);
  const styleSnapshots = new Map();

  // Snapshot the original template styles first, so one dynamically-added
  // column cannot accidentally become the style source for another column.
  for (let rowNumber = 5; rowNumber <= lastRow; rowNumber += 1) {
    for (let columnNumber = 1; columnNumber <= templateColumnCount; columnNumber += 1) {
      styleSnapshots.set(`${rowNumber}:${columnNumber}`, structuredClone(
        worksheet.getCell(rowNumber, columnNumber).style || {}
      ));
    }
  }

  outputSchema.forEach((column, index) => {
    const columnNumber = index + 1;
    const styleColumn = Math.min(templateStyleColumnForKey(column.key, isPJPK), templateColumnCount);
    const targetColumn = worksheet.getColumn(columnNumber);
    if (columnNumber > templateColumnCount) targetColumn.width = outputColumnWidth(column);

    for (let rowNumber = 5; rowNumber <= lastRow; rowNumber += 1) {
      const target = worksheet.getCell(rowNumber, columnNumber);
      const style = styleSnapshots.get(`${rowNumber}:${styleColumn}`) || {};
      // Do not rewrite merged child cells; keep the template's merged range
      // and master style intact.
      if (!isMergedContinuationCell(target)) target.style = structuredClone(style);
    }

    const header = worksheet.getCell(5, columnNumber);
    header.value = column.label;
    header.alignment = {
      ...(header.alignment || {}),
      horizontal: 'center',
      vertical: 'middle',
      wrapText: true
    };
  });

  // Remove old template headings/data from columns that are not used by this
  // subject. This ensures preview and export contain the same schema only.
  for (let columnNumber = outputSchema.length + 1; columnNumber <= templateColumnCount; columnNumber += 1) {
    for (let rowNumber = 5; rowNumber <= lastRow; rowNumber += 1) {
      const target = worksheet.getCell(rowNumber, columnNumber);
      if (!isMergedContinuationCell(target)) target.value = null;
    }
  }

  const lastColumnLetter = columnLetter(outputSchema.length);
  worksheet.pageSetup = {
    ...(worksheet.pageSetup || {}),
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printArea: `A1:${lastColumnLetter}${lastRow}`
  };
  // Styles, borders, row heights, fonts and existing column widths were copied
  // from the approved workbook template. Do not repaint this sheet with the
  // generic premium layout when a subject has a different number of columns.
  return { columnCount: outputSchema.length, usedTemplateStyles:true };
}

function uniqueWeekDates(records, column) {
  const values = records
    .map(record => String(outputColumnValue(record, column) ?? '').trim())
    .filter(Boolean);
  return [...new Set(values)].join('\n');
}

function hasPairedWeekContinuation(worksheet, rowNumber) {
  const weekAnchor = worksheet.getCell(rowNumber, 1);
  const dateAnchor = worksheet.getCell(rowNumber, 2);
  const weekContinuation = worksheet.getCell(rowNumber + 1, 1);
  const dateContinuation = worksheet.getCell(rowNumber + 1, 2);
  return isMergedContinuationCell(weekContinuation) &&
    isMergedContinuationCell(dateContinuation) &&
    weekContinuation.master?.address === weekAnchor.address &&
    dateContinuation.master?.address === dateAnchor.address;
}

function hasPJPKContentContinuation(worksheet, rowNumber, rowMap) {
  return hasPairedWeekContinuation(worksheet,rowNumber) || hasPJPKSecondLessonSlot(rowNumber,rowMap);
}

function getPJPKContinuationRows(worksheet, rowMap) {
  const rows = new Set(getWeekContinuationRows(worksheet));
  for (const rowNumber of rowMap.values()) {
    if (hasPJPKContentContinuation(worksheet,rowNumber,rowMap)) rows.add(Number(rowNumber) + 1);
  }
  return rows;
}

function writeTemplateCell(worksheet, rowNumber, columnNumber, value) {
  if (!value) return;
  const cell = worksheet.getCell(rowNumber, columnNumber);
  if (isMergedContinuationCell(cell)) {
    // Some event/note cells in the school template are vertically merged.
    // Keep all PJ/PK text by appending a lower-row value to its master cell.
    const master = cell.master;
    const current = displayExcelValue(master.value).trim();
    master.value = [current, value].filter(Boolean).join('\n\n');
    master.alignment = { ...(master.alignment || {}), vertical:'top', wrapText:true };
    return;
  }
  cell.value = value;
  cell.alignment = { ...(cell.alignment || {}), vertical:'top', wrapText:true };
}

function appendTemplateCell(worksheet, rowNumber, columnNumber, value) {
  if (!value) return;
  const cell = worksheet.getCell(rowNumber, columnNumber);
  const target = isMergedContinuationCell(cell) ? cell.master : cell;
  const current = displayExcelValue(target.value).trim();
  target.value = [current,String(value).trim()].filter(Boolean).join('\n\n');
  target.alignment = { ...(target.alignment || {}), vertical:'top', wrapText:true };
}


function weekHasExportableContent(records, outputSchema) {
  return records.some(record => outputSchema.some(column => {
    if (column.key === 'week' || column.key === 'dates') return false;
    return String(outputColumnValue(record, column) ?? '').trim().length > 0;
  }));
}

function calendarDayMonthParts(value) {
  return [...String(value ?? '').matchAll(/(\d{1,2})[./-](\d{1,2})/g)]
    .slice(0,2).map(match => `${Number(match[1])}/${Number(match[2])}`);
}

function sameCalendarRange(left, right) {
  const a = calendarDayMonthParts(left);
  const b = calendarDayMonthParts(right);
  return a.length === 2 && b.length === 2 && a.every((value,index) => value === b[index]);
}

function fullCalendarDateRange(value, year) {
  const parts = calendarDayMonthParts(value);
  if (parts.length !== 2) return displayExcelValue(value);
  return parts.map(part => {
    const [day,month] = part.split('/').map(Number);
    return `${String(day).padStart(2,'0')}.${String(month).padStart(2,'0')}.${year}`;
  }).join(' – ');
}

/** Replace the template's prefilled week dates/holiday cells with the imported target calendar. */
function syncTargetCalendarWeekRows(worksheet, calendar, rowMap, outputSchema) {
  if (!calendar?.weeks?.length) return;
  const dateColumn = outputSchema.findIndex(column => column.key === 'dates') + 1;
  const eventColumn = outputSchema.findIndex(column => column.key === 'event') + 1;
  const notesColumn = outputSchema.findIndex(column => column.key === 'notes') + 1;
  for (const [weekNumber,rowNumber] of rowMap.entries()) {
    const week = calendar.weeks.find(item => Number(item.week) === Number(weekNumber));
    if (!week) continue;
    const row = worksheet.getRow(rowNumber);
    if (dateColumn > 0) row.getCell(dateColumn).value = `${week.start || ''} – ${week.end || ''}`.trim();
    for (const column of [eventColumn,notesColumn]) {
      if (column <= 0) continue;
      const cell = row.getCell(column);
      if (!isMergedContinuationCell(cell)) cell.value = null;
    }
  }
}

/** Refill unnumbered term-break rows from the selected calendar, not from a fixed template year. */
function syncTargetCalendarBreakRows(worksheet, calendar, rowMap, outputColumnCount = null) {
  if (!calendar?.weeks?.length) return;
  const year = Number(calendar.year) || new Date().getFullYear();
  const layout = buildCalendarPrintRows(calendar);
  const breakEntries = (layout.entries || []).filter(entry => {
    if (!['TERM_BREAK','SCHOOL_BREAK'].includes(String(entry.type || '').toUpperCase())) return false;
    if (entry.week !== '—') return false;
    return !(calendar.weeks || []).some(week => sameCalendarRange(entry.dates, `${week.start} – ${week.end}`));
  });
  const breakRows = [];
  worksheet.eachRow((row,rowNumber) => {
    if (rowNumber < 6) return;
    const weekValue = displayExcelValue(row.getCell(1).value).trim();
    if (weekValue && Number.isFinite(Number(weekValue))) return;
    const dateValue = displayExcelValue(row.getCell(2).value).trim();
    const eventValue = displayExcelValue(row.getCell(3).value).trim();
    if (dateValue || eventValue) breakRows.push(rowNumber);
  });
  breakRows.sort((a,b)=>a-b);
  if (breakEntries.length > breakRows.length) {
    throw new Error(`Template sekolah hanya menyediakan ${breakRows.length} baris Cuti Penggal/Cuti Akhir, tetapi Takwim mempunyai ${breakEntries.length} rekod. Sediakan slot baris cuti tambahan dalam template sebelum eksport.`);
  }
  breakRows.forEach((rowNumber,index) => {
    const row = worksheet.getRow(rowNumber);
    const entry = breakEntries[index];
    row.hidden = false;
    if (entry) {
      const dates = fullCalendarDateRange(entry.dates,year);
      const label = formatRPTTermBreakLabel(entry.note || 'CUTI PERSEKOLAHAN',dates);
      const lastColumn = Math.max(2,Number(outputColumnCount) || 0,worksheet.columnCount || 0,worksheet.getRow(5).cellCount || 0,9);
      writeFullWidthTermBreakCell(worksheet,rowNumber,2,lastColumn,label);
      row.height = Math.max(30,Math.min(60,20 + Math.ceil(label.length / 100) * 14));
    } else {
      row.getCell(2).value = null;
      row.getCell(3).value = null;
      row.hidden = true;
      row.height = 0;
    }
  });
}

function hideEmptyWeekRows(worksheet, rowMap, byWeek, outputSchema, isPJPK) {
  const continuationRows = getWeekContinuationRows(worksheet);
  const continuationSet = new Set(continuationRows);
  for (const [week, rowNumber] of rowMap.entries()) {
    const records = byWeek.get(week) || [];
    // A target-calendar holiday/break is itself exportable RPT content. Do not
    // hide its school-template row merely because there is no teaching topic.
    if (weekHasExportableContent(records, outputSchema)) continue;
    const masterRow = worksheet.getRow(rowNumber);
    masterRow.hidden = true;
    masterRow.height = 0;
    // PJPK may use a two-row lesson block; hide its continuation as well.
    // For other subjects continuation rows are hidden by the normal layout.
    const nextRow = rowNumber + 1;
    if (isPJPK && (continuationSet.has(nextRow) || hasPJPKSecondLessonSlot(rowNumber,rowMap))) {
      const continuation = worksheet.getRow(nextRow);
      continuation.hidden = true;
      continuation.height = 0;
    }
  }
}

function applyCalendarWorksheet(workbook, calendar) {
  if (!calendar?.weeks?.length) return null;
  const layout = buildCalendarPrintRows(calendar);
  const sheetName = `TAKWIM ${layout.year}`;
  const existing = workbook.getWorksheet(sheetName);
  if (existing) workbook.removeWorksheet(existing.id);
  const worksheet = workbook.addWorksheet(sheetName, { properties:{ tabColor:'2F7D80' } });
  const widths = [10, 20, 49, 3, 10, 20, 49];
  widths.forEach((width,index) => { worksheet.getColumn(index + 1).width = width; });
  worksheet.mergeCells('A1:G1');
  worksheet.mergeCells('A2:G2');
  worksheet.getCell('A1').value = layout.title;
  worksheet.getCell('A2').value = ''; // Maklumat nama fail sumber takwim tidak dipaparkan.
  const headers = [
    { start:1, values:['MINGGU','TARIKH','CUTI / CATATAN'] },
    { start:5, values:['MINGGU','TARIKH','CUTI / CATATAN'] }
  ];
  headers.forEach(group => group.values.forEach((value,index) => {
    worksheet.getCell(4, group.start + index).value = value;
  }));
  const rowCount = Math.max(layout.left.length, layout.right.length);
  for (let index=0; index<rowCount; index+=1) {
    const rowNumber = index + 5;
    const left = layout.left[index];
    const right = layout.right[index];
    for (const [start,entry] of [[1,left],[5,right]]) {
      if (!entry) continue;
      worksheet.getCell(rowNumber,start).value = entry.week;
      worksheet.getCell(rowNumber,start+1).value = entry.dates;
      worksheet.getCell(rowNumber,start+2).value = entry.note;
      const fill = entry.shaded ? 'FFE8ECEF' : (index % 2 ? 'FFF3F7FA' : 'FFFFFFFF');
      for (let column=start; column<start+3; column+=1) {
        const cell = worksheet.getCell(rowNumber,column);
        cell.fill = { type:'pattern', pattern:'solid', fgColor:{argb:fill} };
        cell.font = { name:'Arial', size:9, color:{argb:'FF253746'}, bold:column===start };
        cell.alignment = { vertical:'middle', horizontal:column===start?'center':'left', wrapText:true };
        cell.border = {
          top:{style:'thin',color:{argb:'FFCAD6DF'}},
          bottom:{style:'thin',color:{argb:'FFCAD6DF'}},
          left:{style:'thin',color:{argb:'FFCAD6DF'}},
          right:{style:'thin',color:{argb:'FFCAD6DF'}}
        };
      }
      worksheet.getRow(rowNumber).height = Math.max(20, Math.min(42, 18 + Math.ceil(String(entry.note||'').length / 76) * 12));
    }
  }
  const lastRow = Math.max(4, rowCount + 4);
  worksheet.getCell('A1').fill = { type:'pattern', pattern:'solid', fgColor:{argb:RPT_THEME.navy} };
  worksheet.getCell('A1').font = { name:'Arial', size:16, bold:true, color:{argb:RPT_THEME.white} };
  worksheet.getCell('A1').alignment = { horizontal:'center', vertical:'middle' };
  worksheet.getRow(1).height = 32;
  worksheet.getCell('A2').fill = { type:'pattern', pattern:'solid', fgColor:{argb:RPT_THEME.pale} };
  worksheet.getCell('A2').font = { name:'Arial', size:9, color:{argb:RPT_THEME.muted}, italic:true };
  worksheet.getCell('A2').alignment = { horizontal:'center', vertical:'middle', wrapText:true };
  worksheet.getRow(2).height = 24;
  for (const group of headers) for (let column=group.start; column<group.start+3; column+=1) {
    const cell = worksheet.getCell(4,column);
    cell.fill = { type:'pattern', pattern:'solid', fgColor:{argb:RPT_THEME.navy} };
    cell.font = { name:'Arial', size:9, bold:true, color:{argb:RPT_THEME.white} };
    cell.alignment = { horizontal:'center', vertical:'middle', wrapText:true };
    cell.border = {
      top:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      bottom:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      left:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      right:{style:'thin',color:{argb:RPT_THEME.navyDeep}}
    };
  }
  worksheet.getRow(4).height = 25;
  worksheet.pageSetup = {
    paperSize:9, orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:1,
    printArea:`A1:G${lastRow}`, printTitlesRow:'4:4',
    margins:{left:0.25,right:0.25,top:0.4,bottom:0.4,header:0.15,footer:0.15}
  };
  worksheet.views = [{ state:'frozen', ySplit:4 }];
  worksheet.headerFooter = { oddFooter:`&LTAKWIM PERSEKOLAHAN ${layout.year}&RHalaman &P / &N` };
  return { sheetName, rowCount, layout };
}



function estimateStandardRowHeight(cells, eventOnly = false) {
  const widths = [12, 22, 28, 30, 32, 27, 34, 20, 24];
  const maxLines = cells.reduce((maximum,value,index) => {
    if (eventOnly && index >= 3 && index <= 7) return maximum;
    const text = String(value || '');
    const width = widths[index] || 24;
    const lines = text.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length / width)),0);
    return Math.max(maximum,lines);
  },1);
  return Math.max(32, Math.min(150, 12 + maxLines * 11));
}

function applyStandardPdfRPTWorksheet(workbook, { plan, records, settings = {} }) {
  const worksheet = workbook.addWorksheet('RPT', { properties:{ tabColor:'203B55' } });
  const headers = STANDARD_RPT_OUTPUT_COLUMNS.map(column=>column.label);
  const widths = [12, 22, 28, 30, 32, 27, 34, 20, 24];
  widths.forEach((width,index)=>{ worksheet.getColumn(index+1).width=width; });
  worksheet.mergeCells('A1:I1');
  worksheet.mergeCells('A2:I2');
  worksheet.mergeCells('A3:I3');
  worksheet.mergeCells('A4:D4');
  worksheet.mergeCells('E4:I4');
  const topRows = [
    {cell:'A1',value:'KEMENTERIAN PENDIDIKAN MALAYSIA',size:9,bold:true,color:RPT_THEME.navy,height:20},
    {cell:'A2',value:`RANCANGAN PENGAJARAN TAHUNAN ${plan.targetYear || ''}`,size:14,bold:true,color:RPT_THEME.navy,height:28},
    {cell:'A3',value:`${String(plan.subject || '').toLocaleUpperCase('ms')} · ${plan.level === 'peralihan' ? 'PERALIHAN' : `TINGKATAN ${plan.level}`}`,size:12,bold:true,color:RPT_THEME.teal,height:24},
    {cell:'A4',value:`Kumpulan: ${settings.schoolGroup || '—'}`,size:8,bold:true,color:RPT_THEME.text,height:20},
    {cell:'E4',value:`Kurikulum: ${plan.sourceFramework || plan.targetFramework || 'Dokumen Kurikulum'}`,size:8,bold:true,color:RPT_THEME.text,height:20}
  ];
  for (const item of topRows) {
    const cell=worksheet.getCell(item.cell);
    cell.value=item.value;
    cell.font={name:'Arial',size:item.size,bold:item.bold,color:{argb:item.color}};
    cell.alignment={horizontal:'center',vertical:'middle',wrapText:true};
    worksheet.getRow(cell.row).height=item.height;
  }
  headers.forEach((header,index)=>{
    const cell=worksheet.getCell(5,index+1);
    cell.value=header;
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:RPT_THEME.navy}};
    cell.font={name:'Arial',size:8,bold:true,color:{argb:RPT_THEME.white}};
    cell.alignment={horizontal:'center',vertical:'middle',wrapText:true};
    cell.border={
      top:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      bottom:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      left:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      right:{style:'thin',color:{argb:RPT_THEME.navyDeep}}
    };
  });
  worksheet.getRow(5).height=32;

  const rows=buildStandardRPTRows(records);
  for (const [index,entry] of rows.entries()) {
    const rowNumber=index+6;
    entry.cells.forEach((value,columnIndex)=>{
      const cell=worksheet.getCell(rowNumber,columnIndex+1);
      if (entry.eventOnly && columnIndex>=3 && columnIndex<=7) return;
      cell.value=value;
    });
    if (entry.eventOnly && !entry.termBreak) {
      const mergeEndColumn = getStandardRPTEventMergeEndColumn(entry.cells);
      worksheet.mergeCells(`C${rowNumber}:${mergeEndColumn}${rowNumber}`);
      const eventCell=worksheet.getCell(rowNumber,3);
      eventCell.alignment={horizontal:'center',vertical:'middle',wrapText:true};
      eventCell.font={name:'Arial',size:9,bold:true,color:{argb:RPT_THEME.navy}};
    }
    for (let column=1;column<=9;column++) {
      const cell=worksheet.getCell(rowNumber,column);
      const isWeek=column===1;
      cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:entry.eventOnly?'FFEAF1F5':(index%2?'FFF3F7FA':'FFFFFFFF')}};
      if (isWeek) cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:RPT_THEME.week}};
      cell.font=cell.font || {name:'Arial',size:8,color:{argb:RPT_THEME.text}};
      if (!entry.eventOnly || column===1 || column===2 || column===9) {
        cell.alignment={vertical:entry.eventOnly?'middle':'top',horizontal:isWeek?'center':'left',wrapText:true};
      }
      cell.border={
        top:{style:'thin',color:{argb:RPT_THEME.border}},
        bottom:{style:'thin',color:{argb:RPT_THEME.border}},
        left:{style:'thin',color:{argb:RPT_THEME.border}},
        right:{style:'thin',color:{argb:RPT_THEME.border}}
      };
    }
    if (entry.termBreak) {
      const dates = entry.cells[1] || '';
      const event = entry.cells[2] || 'CUTI PENGGAL';
      writeFullWidthTermBreakCell(
        worksheet,
        rowNumber,
        1,
        9,
        formatRPTTermBreakLabel(event,dates),
        { paleFill:true }
      );
    }
    worksheet.getRow(rowNumber).height=estimateStandardRowHeight(entry.cells,entry.eventOnly);
  }
  // PDF RPT tables may vertically merge WEEK while retaining independent
  // teaching rows across every other content column. Merge column A only;
  // repeat TARIKH in column B for each meeting row as requested.
  for (let index=0; index<rows.length; index+=1) {
    const entry = rows[index];
    const span = Number(entry.weekMergeSpan || 0);
    if (!entry.weekMergeStart || span < 2) continue;
    const startRow = index + 6;
    const endRow = startRow + span - 1;
    worksheet.mergeCells(startRow,1,endRow,1);
    const weekCell = worksheet.getCell(startRow,1);
    weekCell.alignment = { ...(weekCell.alignment || {}), vertical:'middle', horizontal:'center', wrapText:true };
  }
  const lastRow=Math.max(5,rows.length+5);
  worksheet.views=[{showGridLines:false,state:'frozen',ySplit:5}];
  worksheet.pageSetup={
    paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,
    printArea:`A1:I${lastRow}`,printTitlesRow:'1:5',
    margins:{left:0.18,right:0.18,top:0.35,bottom:0.4,header:0.12,footer:0.12}
  };
  worksheet.headerFooter={oddFooter:`&LRPT ${plan.targetYear || ''}&C${plan.subject || ''}&RHalaman &P / &N`};
  return {worksheet,rows,headers,columnWidths:widths};
}

function applyPendidikanIslamJawiRPTWorksheet(workbook, { plan, records, settings = {}, columnCount = 7 }) {
  const worksheet = workbook.addWorksheet('RPT', { properties:{ tabColor:'203B55' } });
  const isT1 = Number(columnCount) === 8;
  const headers = isT1 ? PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_8 : PENDIDIKAN_ISLAM_JAWI_PDF_OUTPUT_HEADERS_7;
  const count = headers.length;
  const last = columnLetter(count);
  const widths = isT1 ? [16,25,24,28,28,32,24,22] : [16,27,26,30,30,34,24];
  widths.forEach((width,index)=>{ worksheet.getColumn(index+1).width=width; });
  worksheet.mergeCells(`A1:${last}1`); worksheet.mergeCells(`A2:${last}2`);
  worksheet.mergeCells(`A3:${last}3`); worksheet.mergeCells(`A4:${last}4`);
  const topRows = [
    {cell:'A1',value:'KEMENTERIAN PENDIDIKAN MALAYSIA',size:9,bold:true,color:RPT_THEME.navy,height:20},
    {cell:'A2',value:`رنچڠن ڤڠاجرن تاهونن ${plan.targetYear || ''}`,size:14,bold:true,color:RPT_THEME.navy,height:28},
    {cell:'A3',value:`ڤنديديقن اسلام · تيڠكتن ${plan.level} · ${plan.targetYear || ''}`,size:12,bold:true,color:RPT_THEME.teal,height:25},
    {cell:'A4',value:`Kumpulan: ${settings.schoolGroup || '—'}     Sekolah: ${settings.schoolName || '—'}`,size:8,bold:true,color:RPT_THEME.text,height:20}
  ];
  for (const item of topRows) {
    const cell=worksheet.getCell(item.cell); cell.value=item.value;
    cell.font={name:'Arial',size:item.size,bold:item.bold,color:{argb:item.color}};
    cell.alignment={horizontal:'center',vertical:'middle',wrapText:true,readingOrder:'rtl'};
    worksheet.getRow(cell.row).height=item.height;
  }
  headers.forEach((header,index)=>{
    const cell=worksheet.getCell(5,index+1); cell.value=header;
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:RPT_THEME.navy}};
    cell.font={name:'Arial',size:9,bold:true,color:{argb:RPT_THEME.white}};
    cell.alignment={horizontal:'center',vertical:'middle',wrapText:true,readingOrder:'rtl'};
    cell.border={top:{style:'thin',color:{argb:RPT_THEME.navyDeep}},bottom:{style:'thin',color:{argb:RPT_THEME.navyDeep}},left:{style:'thin',color:{argb:RPT_THEME.navyDeep}},right:{style:'thin',color:{argb:RPT_THEME.navyDeep}}};
  });
  worksheet.getRow(5).height=34;
  const rows=buildStandardRPTRows(records);
  for (const [index,entry] of rows.entries()) {
    const rowNumber=index+6;
    const source=entry.cells || [];
    const weekDate=[source[0],source[1]].filter(Boolean).join('\n');
    const values=isT1
      ? [weekDate,source[2],source[3],source[4],source[5],source[6],source[7],source[8]]
      : [weekDate,source[2],source[3],source[4],source[5],source[6],source[8]];
    values.forEach((value,columnIndex)=>{
      const cell=worksheet.getCell(rowNumber,columnIndex+1);
      if (entry.eventOnly && columnIndex>0 && columnIndex<count-1) return;
      cell.value=value || '';
      cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:entry.eventOnly?'FFEAF1F5':(index%2?'FFF3F7FA':'FFFFFFFF')}};
      cell.font={name:'Arial',size:8,color:{argb:RPT_THEME.text}};
      cell.alignment={horizontal:columnIndex===0?'center':'right',vertical:'top',wrapText:true,readingOrder:'rtl'};
      cell.border={top:{style:'thin',color:{argb:RPT_THEME.border}},bottom:{style:'thin',color:{argb:RPT_THEME.border}},left:{style:'thin',color:{argb:RPT_THEME.border}},right:{style:'thin',color:{argb:RPT_THEME.border}}};
    });
    if (entry.eventOnly) {
      const hasTrailingNote=Boolean(String(values[count-1]||'').trim());
      worksheet.mergeCells(rowNumber,2,rowNumber,hasTrailingNote?count-1:count);
      worksheet.getCell(rowNumber,2).alignment={horizontal:'center',vertical:'middle',wrapText:true,readingOrder:'rtl'};
    }
    worksheet.getRow(rowNumber).height=Math.max(34,Math.min(180,16+values.reduce((sum,v)=>sum+Math.max(1,String(v||'').split('\n').length)*9,0)));
  }
  for (let index=0;index<rows.length;index+=1) {
    const entry=rows[index]; const span=Number(entry.weekMergeSpan||0);
    if (!entry.weekMergeStart || span<2) continue;
    worksheet.mergeCells(index+6,1,index+5+span,1);
    worksheet.getCell(index+6,1).alignment={horizontal:'center',vertical:'middle',wrapText:true};
  }
  const lastRow=Math.max(5,rows.length+5);
  worksheet.views=[{showGridLines:false,rightToLeft:true,state:'frozen',ySplit:5}];
  worksheet.pageSetup={paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printArea:`A1:${last}${lastRow}`,printTitlesRow:'1:5',margins:{left:0.18,right:0.18,top:0.35,bottom:0.4,header:0.12,footer:0.12}};
  worksheet.headerFooter={oddFooter:`&LRPT ${plan.targetYear||''}&Cڤنديديقن اسلام · تيڠكتن ${plan.level}&RHalaman &P / &N`};
  return {worksheet,rows,headers,columnWidths:widths,outputSchema:headers.map((label,index)=>({label,key:['weekDates','title','sk','sp','objective','activity',...(isT1?['competency']:[]),'notes'][index]}))};
}

function applyWorkbookCover(workbook, { plan, settings = {} }) {
  const worksheet = workbook.addWorksheet('MUKA HADAPAN', { properties:{ tabColor:'203B55' } });
  ['A','B','C','D','E','F'].forEach(column => { worksheet.getColumn(column).width = 18; });
  const year = plan.targetYear || '—';
  const level = plan.level === 'peralihan' ? 'PERALIHAN' : `TINGKATAN ${plan.level}`;
  const school = settings.schoolName || '';
  const rows = [
    { address:'A2:F2', value:'KEMENTERIAN PENDIDIKAN MALAYSIA', size:12, bold:true, color:RPT_THEME.navy, height:28 },
    { address:'A4:F4', value:'RANCANGAN PENGAJARAN TAHUNAN', size:16, bold:true, color:RPT_THEME.navy, height:34 },
    { address:'A5:F5', value:`(RPT) SESI ${year}`, size:22, bold:true, color:RPT_THEME.navy, height:42 },
    { address:'A8:F8', value:String(plan.subject || '').toLocaleUpperCase('ms'), size:19, bold:true, color:RPT_THEME.teal, height:34 },
    { address:'A9:F9', value:level, size:15, bold:true, color:RPT_THEME.text, height:28 },
  ];
  for (const row of rows) {
    worksheet.mergeCells(row.address);
    const cell = worksheet.getCell(row.address.split(':')[0]);
    cell.value = row.value;
    cell.font = { name:'Arial', size:row.size, bold:row.bold || false, italic:row.italic || false, color:{argb:row.color} };
    cell.alignment = { horizontal:'center', vertical:'middle', wrapText:true };
    worksheet.getRow(cell.row).height = row.height;
  }
  worksheet.mergeCells('A13:B13'); worksheet.mergeCells('C13:F13');
  worksheet.mergeCells('A15:B15'); worksheet.mergeCells('C15:F15');
  worksheet.mergeCells('A17:B17'); worksheet.mergeCells('C17:F17');
  const fields = [
    { label:'NAMA GURU', row:13, value:settings.teacherName || '' },
    { label:'KELAS', row:15, value:settings.className || '' },
    { label:'SEKOLAH', row:17, value:school }
  ];
  for (const field of fields) {
    const label = worksheet.getCell(`A${field.row}`);
    label.value = field.label;
    label.font = { name:'Arial', size:10, bold:true, color:{argb:RPT_THEME.navy} };
    label.alignment = { vertical:'middle' };
    const value = worksheet.getCell(`C${field.row}`);
    value.value = field.value;
    value.font = { name:'Arial', size:10, color:{argb:RPT_THEME.text} };
    value.alignment = { vertical:'middle', wrapText:true };
    value.border = { bottom:{style:'thin',color:{argb:RPT_THEME.border}} };
    worksheet.getRow(field.row).height = 30;
  }
  worksheet.getColumn('A').width = 20; worksheet.getColumn('B').width = 8;
  worksheet.views = [{ showGridLines:false }];
  worksheet.pageSetup = {
    paperSize:9, orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:1,
    printArea:'A1:F20', margins:{left:0.35,right:0.35,top:0.45,bottom:0.45,header:0.15,footer:0.15}
  };
  worksheet.headerFooter = { oddFooter:`&LRPT ${year}&C${plan.subject || ''}&RHalaman &P` };
  return worksheet;
}

function applyApprovalWorksheet(workbook, { plan }) {
  const worksheet = workbook.addWorksheet('PENGESAHAN', { properties:{ tabColor:'2F7D80' } });
  ['A','B','C','D','E','F'].forEach(column => { worksheet.getColumn(column).width = 18; });
  worksheet.mergeCells('A2:F2');
  const title = worksheet.getCell('A2');
  title.value = 'PENGESAHAN';
  title.font = { name:'Arial', size:18, bold:true, color:{argb:RPT_THEME.navy} };
  title.alignment = { horizontal:'center', vertical:'middle' };
  worksheet.getRow(2).height = 38;
  const groups = [
    { start:'A', end:'B', heading:'Disediakan oleh:' },
    { start:'C', end:'D', heading:'Disemak oleh:' },
    { start:'E', end:'F', heading:'Disahkan oleh:' }
  ];
  for (const group of groups) {
    worksheet.mergeCells(`${group.start}5:${group.end}5`);
    const head = worksheet.getCell(`${group.start}5`);
    head.value = group.heading;
    head.font = { name:'Arial', size:11, bold:true, color:{argb:RPT_THEME.navy} };
    head.alignment = { vertical:'middle' };
    worksheet.mergeCells(`${group.start}7:${group.end}9`);
    const signature = worksheet.getCell(`${group.start}7`);
    signature.value = '';
    signature.border = { bottom:{style:'thin',color:{argb:'FF8797A3'}} };
    worksheet.mergeCells(`${group.start}11:${group.end}11`);
    worksheet.mergeCells(`${group.start}12:${group.end}12`);
    worksheet.mergeCells(`${group.start}13:${group.end}13`);
    worksheet.getCell(`${group.start}11`).value = 'Nama:';
    worksheet.getCell(`${group.start}12`).value = 'Jawatan:';
    worksheet.getCell(`${group.start}13`).value = 'Tarikh:';
    for (const row of [11,12,13]) {
      const cell = worksheet.getCell(`${group.start}${row}`);
      cell.font = { name:'Arial', size:9, color:{argb:RPT_THEME.text} };
      cell.alignment = { vertical:'middle', wrapText:true };
      worksheet.getRow(row).height = 22;
    }
  }
  worksheet.views = [{ showGridLines:false }];
  worksheet.pageSetup = {
    paperSize:9, orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:1,
    printArea:'A1:F15', margins:{left:0.4,right:0.4,top:0.55,bottom:0.55,header:0.15,footer:0.15}
  };
  worksheet.headerFooter = { oddFooter:`&LRPT ${plan.targetYear || ''}&C${plan.subject || ''}&RHalaman &P` };
  return worksheet;
}

function setWorkbookSheetOrder(workbook, orderedSheets) {
  orderedSheets.filter(Boolean).forEach((worksheet,index) => { worksheet.orderNo = index + 1; });
  workbook.views = [{ ...(workbook.views?.[0] || {}), activeTab:0, firstSheet:0 }];
}

function kp2027ProfileMergeSpans(records, outputSchema) {
  const spans = [];
  const sameWeekGroup = (a,b) => {
    if (!a || !b || String(a.sourceId || '') !== String(b.sourceId || '')) return false;
    const aw = a.originalWeek ?? a.week ?? null;
    const bw = b.originalWeek ?? b.week ?? null;
    const ad = String(a.targetDates || a.dates || '').trim();
    const bd = String(b.targetDates || b.dates || '').trim();
    return aw !== null && aw !== undefined && aw !== '' && String(aw) === String(bw) && ad === bd;
  };

  outputSchema.forEach((column,columnIndex) => {
    let index = 0;
    while (index < records.length) {
      const record = records[index];
      const key = column.key;
      const mergedMaster = Array.isArray(record.sourceMergedFields) && record.sourceMergedFields.includes(key);
      let end = index;
      if (column.layoutRole === 'weekDates') {
        while (end + 1 < records.length && sameWeekGroup(record,records[end + 1])) end += 1;
      } else if (mergedMaster) {
        while (end + 1 < records.length &&
          Array.isArray(records[end + 1].sourceMergedContinuations) &&
          records[end + 1].sourceMergedContinuations.includes(key)) end += 1;
      } else if (index > 0 && Array.isArray(record.sourceMergedContinuations) && record.sourceMergedContinuations.includes(key)) {
        index += 1;
        continue;
      }
      if (end > index) spans.push({ columnIndex, startIndex:index, endIndex:end, key });
      index = end + 1;
    }
  });
  return spans;
}

function estimateProfileRowHeight(cells, outputSchema) {
  const lines = cells.reduce((maximum,value,index) => {
    const text = String(value || '');
    const width = Math.max(8,outputColumnWidth(outputSchema[index]));
    const estimated = text.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length / Math.max(10,width * 1.15))),0);
    return Math.max(maximum,estimated);
  },1);
  return Math.max(28,Math.min(180,12 + lines * 10));
}

function applyKP2027ProfileWorksheet(workbook, { plan, records, settings = {}, outputSchema, profile }) {
  const worksheet = workbook.addWorksheet('RPT', { properties:{ tabColor:'203B55' } });
  const columnCount = outputSchema.length;
  const lastColumn = columnLetter(columnCount);
  outputSchema.forEach((column,index) => {
    const width = column.layoutRole === 'weekDates' ? 17 : outputColumnWidth(column);
    worksheet.getColumn(index + 1).width = width;
  });

  for (const address of [`A1:${lastColumn}1`,`A2:${lastColumn}2`,`A3:${lastColumn}3`,`A4:${lastColumn}4`]) worksheet.mergeCells(address);
  const headerRows = [
    { address:'A1', value:'KURIKULUM PERSEKOLAHAN 2027 (KP2027) — RANCANGAN PENGAJARAN TAHUNAN', size:13, bold:true, color:RPT_THEME.navy, fill:'FFEAF1F5', height:28 },
    { address:'A2', value:`${String(plan.subject || profile.subjectLabel).toLocaleUpperCase('ms')} · TINGKATAN ${plan.level} · TAHUN ${plan.targetYear} · KP2027`, size:11, bold:true, color:RPT_THEME.navy, fill:'FFF4F7F9', height:24 },
    { address:'A3', value:`NAMA SEKOLAH: ${settings.schoolName || 'Belum ditetapkan'}     NAMA GURU: ${settings.teacherName || '—'}`, size:9, bold:true, color:RPT_THEME.text, fill:'FFF8FAFB', height:22 },
    { address:'A4', value:`FORMAT SUMBER: ${profile.id} · SUSUNAN KOLUM MENGIKUT DOKUMEN WORD KP2027`, size:8, bold:true, color:RPT_THEME.muted, fill:'FFF8FAFB', height:20 }
  ];
  for (const item of headerRows) {
    const cell = worksheet.getCell(item.address);
    cell.value = item.value;
    cell.fill = { type:'pattern', pattern:'solid', fgColor:{argb:item.fill} };
    cell.font = { name:'Arial', size:item.size, bold:item.bold, color:{argb:item.color} };
    cell.alignment = { horizontal:'center', vertical:'middle', wrapText:true };
    worksheet.getRow(cell.row).height = item.height;
  }

  outputSchema.forEach((column,index) => {
    const cell = worksheet.getCell(5,index + 1);
    cell.value = column.label;
    cell.fill = { type:'pattern', pattern:'solid', fgColor:{argb:RPT_THEME.navy} };
    cell.font = { name:'Arial', size:8, bold:true, color:{argb:RPT_THEME.white} };
    cell.alignment = { horizontal:'center', vertical:'middle', wrapText:true };
    cell.border = {
      top:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      bottom:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      left:{style:'thin',color:{argb:RPT_THEME.navyDeep}},
      right:{style:'thin',color:{argb:RPT_THEME.navyDeep}}
    };
  });
  worksheet.getRow(5).height = 34;

  const previewRows = [];
  const spans = kp2027ProfileMergeSpans(records,outputSchema);
  const spanByStart = new Map();
  const continuationByRow = new Map();
  for (const span of spans) {
    const count = span.endIndex - span.startIndex + 1;
    if (!spanByStart.has(span.startIndex)) spanByStart.set(span.startIndex,[]);
    spanByStart.get(span.startIndex).push({ columnIndex:span.columnIndex, rowSpan:count, key:span.key });
    for (let rowIndex=span.startIndex + 1; rowIndex<=span.endIndex; rowIndex+=1) {
      if (!continuationByRow.has(rowIndex)) continuationByRow.set(rowIndex,[]);
      continuationByRow.get(rowIndex).push(span.columnIndex);
    }
  }

  records.forEach((record,index) => {
    const rowNumber = index + 6;
    const cells = outputSchema.map(column => String(outputColumnValue(record,column) ?? ''));
    const row = worksheet.getRow(rowNumber);
    const group = records.slice(0,index).filter(item =>
      String(item.sourceId || '') === String(record.sourceId || '') &&
      String(item.originalWeek ?? item.week ?? '') === String(record.originalWeek ?? record.week ?? '') &&
      String(item.targetDates || item.dates || '') === String(record.targetDates || record.dates || '')
    ).length;
    const shade = group % 2 === 0 ? 'FFFFFFFF' : 'FFF3F7FA';

    cells.forEach((value,columnIndex) => {
      const cell = worksheet.getCell(rowNumber,columnIndex + 1);
      cell.value = value;
      cell.fill = { type:'pattern', pattern:'solid', fgColor:{argb:columnIndex===0?'FFDCE8F0':shade} };
      cell.font = { name:'Arial', size:8, bold:columnIndex===0, color:{argb:columnIndex===0?RPT_THEME.navy:RPT_THEME.text} };
      cell.alignment = { horizontal:columnIndex===0?'center':'left', vertical:'top', wrapText:true };
      cell.border = {
        top:{style:'thin',color:{argb:RPT_THEME.border}},
        bottom:{style:'thin',color:{argb:RPT_THEME.border}},
        left:{style:'thin',color:{argb:RPT_THEME.border}},
        right:{style:'thin',color:{argb:RPT_THEME.border}}
      };
    });
    row.height = estimateProfileRowHeight(cells,outputSchema);
    previewRows.push({
      rowNumber,
      cells,
      rowSpanColumns:(spanByStart.get(index) || []).map(item=>({index:item.columnIndex,rowSpan:item.rowSpan})),
      continuationColumns:continuationByRow.get(index) || []
    });
  });

  for (const span of spans) {
    const startRow = span.startIndex + 6;
    const endRow = span.endIndex + 6;
    const column = span.columnIndex + 1;
    worksheet.mergeCells(startRow,column,endRow,column);
    worksheet.getCell(startRow,column).alignment = { ...(worksheet.getCell(startRow,column).alignment || {}), vertical:'middle', wrapText:true };
    for (let rowIndex=span.startIndex + 1;rowIndex<=span.endIndex;rowIndex+=1) {
      previewRows[rowIndex].cells[span.columnIndex] = '';
    }
  }

  const lastRow = Math.max(5,records.length + 5);
  worksheet.views = [{ showGridLines:false, state:'frozen', ySplit:5 }];
  worksheet.autoFilter = { from:{row:5,column:1}, to:{row:5,column:columnCount} };
  worksheet.pageSetup = {
    paperSize:9, orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:0,
    printArea:`A1:${lastColumn}${lastRow}`, printTitlesRow:'1:5',
    margins:{left:0.18,right:0.18,top:0.35,bottom:0.4,header:0.12,footer:0.12}
  };
  worksheet.headerFooter = { oddFooter:`&LRPT KP2027 ${plan.targetYear || ''}&C${plan.subject || ''}&RHalaman &P / &N` };
  return { worksheet, outputSchema, previewRows, columnCount, headers:outputSchema.map(column=>column.label), columnWidths:outputSchema.map(column=>column.layoutRole==='weekDates'?17:outputColumnWidth(column)) };
}

export async function buildRPTWorkbookFromBuffer({ templateBuffer, plan, settings = {}, calendar = null, sourceRecords = [] }) {
  const workbook = new ExcelJS.Workbook();
  const allSourceRecords = [...(plan.records || []), ...(sourceRecords || [])];
  const isStandardPdf = allSourceRecords.some(record => record.sourceFormat === 'PDF_STANDARD_RPT');
  const sourceSchema = Array.isArray(plan.sourceSchema) && plan.sourceSchema.length
    ? plan.sourceSchema
    : (plan.columnSchema || []);
  const isEnglishStandardPdf = isStandardPdf && shouldUseEnglishTemplateForStandardPdf({
    subject:plan.subject,
    sourceRecords:allSourceRecords,
    sourceSchema
  });
  const isMalayStandardPdf = isStandardPdf && shouldUseBahasaMelayuTemplateForStandardPdf({
    subject:plan.subject,
    sourceRecords:allSourceRecords,
    sourceSchema
  });
  const isSejarahStandardPdf = isStandardPdf && shouldUseSejarahTemplateForStandardPdf({
    subject:plan.subject,
    sourceRecords:allSourceRecords,
    sourceSchema
  });
  const isPendidikanIslamJawiStandardPdf = isStandardPdf && shouldUsePendidikanIslamJawiTemplateForStandardPdf({
    subject:plan.subject, sourceRecords:allSourceRecords
  });

  if (isPendidikanIslamJawiStandardPdf) {
    const workbookBuildStartedAt=Date.now();
    const enrichedRecords = ensureTargetCalendarEventRecords(plan.records || [], calendar, sourceRecords);
    const records = enrichedRecords.map(record => normalizeTemplateRecord(record, plan.subject, plan.sourceSchema || plan.columnSchema || []));
    const coverWorksheet = applyWorkbookCover(workbook, { plan, settings });
    const calendarExport = applyCalendarWorksheet(workbook, calendar);
    const columnCount = Number(allSourceRecords.find(record => String(record.sourcePdfTemplateProfile || '').startsWith('PENDIDIKAN_ISLAM_JAWI'))?.sourcePdfColumnCount || 7);
    const rptExport = applyPendidikanIslamJawiRPTWorksheet(workbook, { plan, records, settings, columnCount });
    const approvalWorksheet = applyApprovalWorksheet(workbook, { plan });
    setWorkbookSheetOrder(workbook, [coverWorksheet, calendarExport?.sheetName ? workbook.getWorksheet(calendarExport.sheetName) : null, rptExport.worksheet, approvalWorksheet]);
    const safeName = `Pendidikan_Islam_T${plan.level}_RPT_${plan.targetYear}.xlsx`;
    console.log('[ERPT_PREVIEW] workbook.build:done', { subject:plan.subject, records:Number(plan.records?.length||0), elapsedMs:Date.now()-workbookBuildStartedAt });
    const buffer=await writeWorkbookBuffer(workbook);
    return { buffer,fileName:safeName,sheetName:rptExport.worksheet.name,layoutType:'PENDIDIKAN_ISLAM_JAWI',coverSheetName:coverWorksheet.name,calendarSheetName:calendarExport?.sheetName||null,approvalSheetName:approvalWorksheet.name,sheetOrder:workbook.worksheets.map(sheet=>sheet.name),headers:rptExport.headers,columnWidths:rptExport.columnWidths,outputSchema:rptExport.outputSchema,columnCount:rptExport.headers.length,rowCount:rptExport.rows.length };
  }

  // Other standard PDFs use the general template, now with independent week
  // and date columns. English and Bahasa Melayu DSKP use their language-row
  // worksheet route, so every source content row is retained separately.
  if (isStandardPdf && !isEnglishStandardPdf && !isMalayStandardPdf && !isSejarahStandardPdf) {
    const workbookBuildStartedAt=Date.now();
    const enrichedRecords = ensureTargetCalendarEventRecords(plan.records || [], calendar, sourceRecords);
    const records = enrichedRecords.map(record => normalizeTemplateRecord(record, plan.subject, plan.sourceSchema || plan.columnSchema || []));
    const coverWorksheet = applyWorkbookCover(workbook, { plan, settings });
    const calendarExport = applyCalendarWorksheet(workbook, calendar);
    const rptExport = applyStandardPdfRPTWorksheet(workbook, { plan, records, settings });
    const approvalWorksheet = applyApprovalWorksheet(workbook, { plan });
    const calendarWorksheet = calendarExport?.sheetName ? workbook.getWorksheet(calendarExport.sheetName) : null;
    setWorkbookSheetOrder(workbook, [coverWorksheet, calendarWorksheet, rptExport.worksheet, approvalWorksheet]);
    const safeName = `${String(plan.subject).replace(/[^a-zA-Z0-9_-]+/g, '_')}_T${plan.level}_RPT_${plan.targetYear}.xlsx`;
    console.log('[ERPT_PREVIEW] workbook.build:done', { subject:plan.subject, records:Number(plan.records?.length||0), elapsedMs:Date.now()-workbookBuildStartedAt });
    const buffer=await writeWorkbookBuffer(workbook);
    return {
      buffer,fileName:safeName,sheetName:rptExport.worksheet.name,
      layoutType:'STANDARD_PDF',coverSheetName:coverWorksheet.name,
      calendarSheetName:calendarExport?.sheetName || null,approvalSheetName:approvalWorksheet.name,
      sheetOrder:workbook.worksheets.map(sheet=>sheet.name),headers:rptExport.headers,
      columnWidths:rptExport.columnWidths,outputSchema:STANDARD_RPT_OUTPUT_COLUMNS,columnCount:9,
      rowCount:rptExport.rows.length
    };
  }

  console.log('[ERPT_PREVIEW] template.buffer:ready', { bytes:templateBuffer?.byteLength || templateBuffer?.length || 0 });
  const normalizeStartedAt=Date.now();
  const normalizedTemplateBuffer = await normalizeExcelJSWorkbookBuffer(templateBuffer);
  console.log('[ERPT_PREVIEW] template.normalize:done', { elapsedMs:Date.now()-normalizeStartedAt, inputBytes:templateBuffer.length, outputBytes:normalizedTemplateBuffer.length });
  const workbookLoadStartedAt=Date.now();
  console.log('[ERPT_PREVIEW] template.workbookLoad:start', { bytes:normalizedTemplateBuffer.length });
  try {
    await workbook.xlsx.load(normalizedTemplateBuffer);
  } catch (error) {
    console.error('[ERPT_PREVIEW] template.workbookLoad:failed', { elapsedMs:Date.now()-workbookLoadStartedAt, error:error?.message||String(error) });
    throw error;
  }
  console.log('[ERPT_PREVIEW] template.workbookLoad:done', { sheets:workbook.worksheets?.length || 0, elapsedMs:Date.now()-workbookLoadStartedAt, bytes:normalizedTemplateBuffer.length });
  const workbookBuildStartedAt=Date.now();
  const isPJPK = isPJPKPlan({ subject:plan.subject, sourceSchema, records:plan.records || [] });
  const isPJPKLessonLayout = isPJPK && usesPJPKLessonRows({ sourceSchema, records:plan.records || [] });
  const sheetName = plan.level === 'peralihan'
    ? (isPJPK ? 'PJPK PERALIHAN' : 'PERALIHAN')
    : (isPJPK ? `PJPK TINGKATAN ${plan.level}` : `TINGKATAN ${plan.level}`);
  let worksheet = workbook.getWorksheet(sheetName);
  if (!worksheet) throw new Error(`Helaian template '${sheetName}' tidak ditemui.`);

  // One exported workbook represents one RPT only. Keep the selected source
  // worksheet as the style reference; unrelated sheets are removed.
  const sourceTemplateWorksheet = worksheet;
  for (const sheet of [...workbook.worksheets]) {
    if (sheet.id !== sourceTemplateWorksheet.id) workbook.removeWorksheet(sheet.id);
  }

  const enrichedRecords = ensureTargetCalendarEventRecords(plan.records || [], calendar, sourceRecords);
  const outputRecords = enrichedRecords.map(record => normalizeTemplateRecord(record,plan.subject,sourceSchema));
  const outputSchema = buildRPTOutputSchema(sourceSchema,outputRecords,plan.subject);
  const isSainsT1KP2027WordOutput = usesSainsT1KP2027WordOutput({ records:outputRecords, subject:plan.subject, level:plan.level });
  const isSejarahT1KP2027WordOutput = usesSejarahT1KP2027WordOutput({ records:outputRecords, subject:plan.subject, level:plan.level });
  // Every subject now keeps one source record per physical output row. This
  // prevents the former generic path from joining multiple skills/standards
  // into one weekly cell. Legacy PJPK with explicit PJ/PK domain slots keeps
  // its dedicated two-slot template path; KP2027 PJPK without that legacy
  // domain column uses the normal source-row-preserving path.
  const usesSourceRowPreservingLayout = !isPJPK || !isPJPKLessonLayout;
  let schemaLayout;
  let headerLayout;

  if (usesSourceRowPreservingLayout) {
    // Rebuild a clean worksheet from approved template styles without copying
    // pre-existing body merges. Each source record is written to its own row;
    // week/date and source-confirmed merged fields are recreated deliberately.
    const rebuilt = createSourceRowWorksheetFromTemplate(workbook,sourceTemplateWorksheet,sheetName,outputSchema);
    worksheet = rebuilt.worksheet;
    schemaLayout = rebuilt.schemaLayout;
    headerLayout = rebuilt.headerLayout;
    workbook.removeWorksheet(sourceTemplateWorksheet.id);
    worksheet.name = sheetName;
    const rowPreservingRecords = isSainsT1KP2027WordOutput
      ? prepareSainsT1KP2027WordOutputRecords(outputRecords)
      : isSejarahT1KP2027WordOutput
        ? prepareSejarahT1KP2027WordOutputRecords(outputRecords)
        : outputRecords;
    const blocks = buildEnglishWeekBlocks(rowPreservingRecords,calendar,outputSchema);
    const isStandardPdfRowOutput = outputRecords.some(record =>
      String(record?.sourceFormat || '').toUpperCase() === 'PDF_STANDARD_RPT'
    );
    populateSourceRowWorksheet({
      worksheet,
      sourceWorksheet:sourceTemplateWorksheet,
      outputSchema,
      blocks,
      plan,
      settings,
      subjectCellAddress:headerLayout.subjectCellAddress,
      mergeSourceColumns:(isSainsT1KP2027WordOutput || isSejarahT1KP2027WordOutput) ? ['notes'] : [],
      mergeDateColumn:!isStandardPdfRowOutput,
      repeatDatePerMeeting:isStandardPdfRowOutput
    });
  } else {
    schemaLayout = applyDynamicWorksheetSchema(worksheet, outputSchema, isPJPK);
    headerLayout = schemaLayout.preserveTemplateLayout
      ? { subjectCellAddress:isPJPK ? 'F3' : 'E3' }
      : configureDynamicHeaderMerges(worksheet, schemaLayout.columnCount);
    const continuationRows = getWeekContinuationRows(worksheet);
    if (!isPJPKLessonLayout) hideWeekContinuationRows(worksheet, continuationRows);

    worksheet.getCell('A1').value = 'RANCANGAN PENGAJARAN TAHUNAN';
    worksheet.getCell('A2').value = `RPT SEKOLAH  |  ${plan.level === 'peralihan' ? 'PERALIHAN' : `TINGKATAN ${plan.level}`}`;
    const school = settings.schoolName || 'Belum ditetapkan';
    worksheet.getCell('A3').value = `NAMA SEKOLAH: ${school}`;
    worksheet.getCell(headerLayout.subjectCellAddress).value = `MATA PELAJARAN: ${plan.subject}`;

    const rowMap = weekRowMap(worksheet);
    syncTargetCalendarWeekRows(worksheet, calendar, rowMap, outputSchema);
    const byWeek = new Map();
    outputRecords.forEach(record => {
      const rawWeek = record.week ?? record.originalWeek ?? (record.targetCalendarEvent ? record.targetCalendarWeek : null);
      const week = Number(rawWeek);
      if (!Number.isInteger(week)) return;
      if (!byWeek.has(week)) byWeek.set(week, []);
      byWeek.get(week).push(record);
    });

    hideEmptyWeekRows(worksheet, rowMap, byWeek, outputSchema, isPJPKLessonLayout);

    for (const [week, records] of byWeek.entries()) {
      const rowNumber = rowMap.get(week);
      if (!rowNumber) continue;
      const ordered = [...records].sort((a, b) => Number(a.rowIndex || 0) - Number(b.rowIndex || 0));

      if (isPJPKLessonLayout) {
        const hasSecondContentRow = hasPJPKContentContinuation(worksheet, rowNumber, rowMap);
        const rowCapacity = hasSecondContentRow ? 2 : 1;
        const lessonRows = buildPJPKLessonRows(ordered, rowCapacity);
        const datesColumn = outputSchema.find(column => column.key === 'dates');
        if (datesColumn) writeTemplateCell(worksheet, rowNumber, outputSchema.indexOf(datesColumn) + 1, uniqueWeekDates(ordered, datesColumn));

        lessonRows.forEach((lessonRecords, rowIndex) => {
          const targetRow = rowNumber + (hasSecondContentRow ? rowIndex : 0);
          lessonRecords.forEach((record, recordIndex) => {
            outputSchema.forEach((column, columnIndex) => {
              if (column.key === 'week' || column.key === 'dates') return;
              const value = outputValueForWeek([record], column);
              if (!value) return;
              if (recordIndex > 0) appendTemplateCell(worksheet, targetRow, columnIndex + 1, value);
              else writeTemplateCell(worksheet, targetRow, columnIndex + 1, value);
            });
          });
        });
        continue;
      }

      outputSchema.forEach((column, index) => {
        if (column.key === 'week') return;
        const value = column.key === 'dates'
          ? uniqueWeekDates(ordered, column)
          : outputValueForWeek(ordered, column);
        writeTemplateCell(worksheet, rowNumber, index + 1, value);
      });
    }

    syncTargetCalendarBreakRows(worksheet, calendar, rowMap, schemaLayout.columnCount || outputSchema.length);
  }

  const { columnCount, preserveTemplateLayout = false, usedTemplateStyles = false } = schemaLayout;
  if (!usesSourceRowPreservingLayout && !preserveTemplateLayout && !usedTemplateStyles) {
    applyPremiumWorksheetLayout(worksheet, {
      columnCount,
      subjectCellAddress: headerLayout.subjectCellAddress,
      plan,
      settings
    });
  }

  const coverWorksheet = applyWorkbookCover(workbook, { plan, settings });
  const calendarExport = applyCalendarWorksheet(workbook, calendar);
  const approvalWorksheet = applyApprovalWorksheet(workbook, { plan });
  const calendarWorksheet = calendarExport?.sheetName ? workbook.getWorksheet(calendarExport.sheetName) : null;
  setWorkbookSheetOrder(workbook, [coverWorksheet, calendarWorksheet, worksheet, approvalWorksheet]);

  const safeName = `${String(plan.subject).replace(/[^a-zA-Z0-9_-]+/g, '_')}_T${plan.level}_RPT_${plan.targetYear}.xlsx`;
  console.log('[ERPT_PREVIEW] workbook.build:done', { subject:plan.subject, records:Number(plan.records?.length||0), elapsedMs:Date.now()-workbookBuildStartedAt });
  const buffer=await writeWorkbookBuffer(workbook);
  return {
    buffer, fileName: safeName, sheetName,
    coverSheetName:coverWorksheet.name,
    calendarSheetName:calendarExport?.sheetName || null,
    approvalSheetName:approvalWorksheet.name,
    sheetOrder:workbook.worksheets.map(sheet => sheet.name),
    outputSchema, columnCount, subjectCellAddress: headerLayout.subjectCellAddress
  };
}

/**
 * Builds a browser preview from the exact approved school-template workbook produced by the exporter.
 */
export async function buildRPTPreviewFromBuffer({ templateBuffer, plan, settings = {}, calendar = null, sourceRecords = [] }) {
  const previewStartedAt=Date.now();
  console.log('[ERPT_PREVIEW] preview.start', { subject:plan?.subject || '', records:Number(plan?.records?.length || 0), sourceRecords:Number(sourceRecords?.length || 0) });
  {
    const exported = await buildRPTWorkbookFromBuffer({ templateBuffer, plan, settings, calendar, sourceRecords });
    console.log('[ERPT_PREVIEW] preview.export:done', { layoutType:exported?.layoutType || 'TEMPLATE', rowCount:Number(exported?.rowCount || 0), fileName:exported?.fileName || '' });
    const workbook = new ExcelJS.Workbook();
    const normalizedPreviewBuffer = await normalizeExcelJSWorkbookBuffer(exported.buffer);
    console.log('[ERPT_PREVIEW] preview.normalize:done');
    const previewWorkbookLoadStartedAt=Date.now();
    await workbook.xlsx.load(normalizedPreviewBuffer);
    console.log('[ERPT_PREVIEW] preview.workbookLoad:done', { sheets:workbook.worksheets?.length || 0, elapsedMs:Date.now()-previewWorkbookLoadStartedAt, bytes:normalizedPreviewBuffer.length });
    const worksheet = workbook.getWorksheet(exported.sheetName);
    if (!worksheet) throw new Error(`Helaian template '${exported.sheetName}' tidak ditemui untuk paparan.`);

    if (exported.layoutType === 'PENDIDIKAN_ISLAM_JAWI') {
      const rows = [];
      worksheet.eachRow((row,rowNumber)=>{
        if (rowNumber < 6 || row.hidden) return;
        const weekCell=worksheet.getCell(rowNumber,1);
        const continuation=isMergedContinuationCell(weekCell);
        const cells=displayWorksheetRow(worksheet,rowNumber,exported.columnCount);
        const master=continuation ? displayExcelValue(weekCell.master?.value) : displayExcelValue(weekCell.value);
        const match=master.match(/\bM\s*(\d{1,2})\b/i);
        const week=match?Number(match[1]):null;
        if (!week && !continuation && !cells.some(value=>String(value||'').trim())) return;
        if (continuation) cells[0]='';
        const rowSpan=!continuation?mergedVerticalSpan(worksheet,rowNumber,1):1;
        const eventRow=Boolean(cells[1]) && cells.slice(2).every(value=>!String(value||'').trim());
        rows.push({rowNumber,week,cells,continuation,weekOnlyContinuation:Boolean(continuation),standardPdfMeetingContinuation:Boolean(continuation),continuationColumns:continuation?[0]:[],rowSpan,rowSpanColumns:rowSpan>1?[{index:0,rowSpan}]:[],eventRow,fullWidthEvent:false,islamicJawi:true,eventColSpan:exported.columnCount-2});
      });
      const preview={
        title:displayExcelValue(worksheet.getCell('A2').value),
        subtitle:displayExcelValue(worksheet.getCell('A4').value),
        school:`NAMA SEKOLAH: ${settings.schoolName || 'Belum ditetapkan'}`,
        subjectInfo:`مَادَ ڤلاجرن: ڤنديديقن اسلام`,
        sheetName:exported.sheetName,headers:exported.headers,columnWidths:exported.columnWidths,
        layoutType:'PENDIDIKAN_ISLAM_JAWI',calendar:calendar?buildCalendarPrintRows(calendar):null,rows
      };
      return { ...exported,preview };
    }

    if (exported.layoutType === 'STANDARD_PDF') {
      const rows = [];
      const dateByWeek = new Map();
      worksheet.eachRow((row,rowNumber)=>{
        if (rowNumber < 6 || row.hidden) return;
        const weekCell = worksheet.getCell(rowNumber,1);
        const continuation = isMergedContinuationCell(weekCell);
        const weekMasterText = displayExcelValue(continuation ? weekCell.master?.value : weekCell.value).trim();
        const cells = displayWorksheetRow(worksheet,rowNumber,9);
        const match = weekMasterText.match(/\bM\s*(\d{1,2})\b/i);
        // Standard PDF meeting rows merge WEEK only. A source/template merge
        // affecting DATE must not shift the second meeting's remaining cells:
        // restore the date from the first row in the same merged week group.
        const weekDateKey = match ? Number(match[1]) : 0;
        if (weekDateKey && cells[1]) dateByWeek.set(weekDateKey,cells[1]);
        if (continuation && weekDateKey && !cells[1] && dateByWeek.has(weekDateKey)) {
          cells[1] = dateByWeek.get(weekDateKey);
        }
        const fullWidthEvent = !match && /CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR\s+PERSEKOLAH)/i.test(cells[0]) && cells.slice(1).every(value=>!value);
        const eventRow = fullWidthEvent || (Boolean(cells[2]) && cells.slice(3,8).every(value=>!value));
        if (!match && !continuation && !(eventRow && (cells[0].trim() || cells[1].trim() || cells[2].trim()))) return;
        const weekNumber=match ? Number(match[1]) : null;
        if (continuation) cells[0] = '';
        const weekSpan = !continuation ? mergedVerticalSpan(worksheet,rowNumber,1) : 1;
        const rowSpanColumns = weekSpan > 1 ? [{index:0,rowSpan:weekSpan}] : [];
        const mergeEnd = getStandardRPTEventMergeEndColumn(cells);
        const eventColSpan = fullWidthEvent ? 9 : (eventRow ? mergeEnd.charCodeAt(0) - 'C'.charCodeAt(0) + 1 : 1);
        rows.push({
          rowNumber,week:weekNumber,cells,continuation,weekOnlyContinuation:Boolean(continuation),
          standardPdfMeetingContinuation:Boolean(continuation),
          continuationColumns:continuation ? [0] : [],
          rowSpan:weekSpan,rowSpanColumns,eventRow,fullWidthEvent,eventColSpan
        });
      });
      const preview={
        title:displayExcelValue(worksheet.getCell('A2').value),
        subtitle:displayExcelValue(worksheet.getCell('E4').value),
        school:`NAMA SEKOLAH: ${settings.schoolName || 'Belum ditetapkan'}`,
        subjectInfo:`MATA PELAJARAN: ${plan.subject}`,
        sheetName:exported.sheetName,headers:exported.headers,columnWidths:exported.columnWidths,
        layoutType:'STANDARD_PDF',calendar:calendar?buildCalendarPrintRows(calendar):null,rows
      };
      return { ...exported,preview };
    }

    const columnCount = exported.columnCount;
    const headers = Array.from({ length: columnCount }, (_, index) => displayExcelValue(worksheet.getCell(5, index + 1).value));
    const rows = [];
    const previewSourceSchema = plan.sourceSchema || plan.columnSchema || [];
    const isPJPK = isPJPKPlan({ subject:plan.subject, sourceSchema:previewSourceSchema, records:plan.records || [] });
    const isPJPKLessonLayout = isPJPK && usesPJPKLessonRows({ sourceSchema:previewSourceSchema, records:plan.records || [] });
      const isSainsT1KP2027WordOutput = usesSainsT1KP2027WordOutput({ records:plan.records || [], subject:plan.subject, level:plan.level });
    const isSejarahT1KP2027WordOutput = usesSejarahT1KP2027WordOutput({ records:plan.records || [], subject:plan.subject, level:plan.level });
    const usesSourceRowPreservingLayout = !isPJPK || !isPJPKLessonLayout;
    const continuationRows = isPJPKLessonLayout ? getPJPKContinuationRows(worksheet,weekRowMap(worksheet)) : new Set(getWeekContinuationRows(worksheet));
    const isStandardPdfRowOutput = (plan.records || []).some(record =>
      String(record?.sourceFormat || '').toUpperCase() === 'PDF_STANDARD_RPT'
    );
    const weekOnlyContinuationRows = new Set();
    if (isStandardPdfRowOutput && usesSourceRowPreservingLayout) {
      worksheet.eachRow((_row,rowNumber) => {
        if (rowNumber >= 6 && isMergedContinuationCell(worksheet.getCell(rowNumber,1)) && !isMergedContinuationCell(worksheet.getCell(rowNumber,2))) {
          weekOnlyContinuationRows.add(rowNumber);
        }
      });
    }
    const previewWeekRowMap = weekRowMap(worksheet);
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber < 6 || row.hidden) return;
      const weekCell = row.getCell(1);
      const weekOnlyContinuation = weekOnlyContinuationRows.has(rowNumber);
      const continuation = continuationRows.has(rowNumber) || weekOnlyContinuation;
      // Source-row-preserving outputs retain every physical content row.
      // Only merged week/date and source-confirmed cells continue vertically.
      if (continuation && !isPJPKLessonLayout && !usesSourceRowPreservingLayout) return;
      const weekText = displayExcelValue(weekCell.value).trim();
      const week = Number(weekText);
      const cells = displayWorksheetRow(worksheet,rowNumber,columnCount);
      const isNumberedWeek = Number.isInteger(week) && week >= 1 && week <= 60;
      const isTermBreakEvent = !isNumberedWeek && /CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR\s+PERSEKOLAH)/i.test(cells[1] || '') && cells.slice(2).every(value=>!value.trim());
      const isBreakEvent = isTermBreakEvent || (!isNumberedWeek && Boolean(cells[1].trim() && cells[2]?.trim()));
      if (!isNumberedWeek && !isBreakEvent && !continuation) return;
      if (continuation) {
        cells[0] = '';
        if (!weekOnlyContinuation) cells[1] = '';
      }
      const rowSpanColumns = [];
      const continuationColumns = [];
      if (usesSourceRowPreservingLayout && !continuation) {
        const weekSpan = mergedVerticalSpan(worksheet,rowNumber,1);
        const dateSpan = mergedVerticalSpan(worksheet,rowNumber,2);
        if (weekSpan > 1) rowSpanColumns.push({index:0,rowSpan:weekSpan});
        if (dateSpan > 1) rowSpanColumns.push({index:1,rowSpan:dateSpan});
        // Carry source-confirmed vertical merges for any subject into the
        // browser preview. The clean export sheet contains no inherited body
        // merges, so spans here correspond only to merges built deliberately
        // from source metadata or the existing Sains/Sejarah special profile.
        for (let columnNumber = 3; columnNumber <= columnCount; columnNumber += 1) {
          const span = mergedVerticalSpan(worksheet,rowNumber,columnNumber);
          if (span > 1) rowSpanColumns.push({index:columnNumber - 1,rowSpan:span});
        }
      }
      if (continuation && usesSourceRowPreservingLayout) {
        // Do not emit a placeholder <td> for a merged source cell such as
        // CATATAN: the browser already occupies that grid position through
        // the rowSpan on the first meeting row.
        for (let columnNumber = 3; columnNumber <= columnCount; columnNumber += 1) {
          if (isMergedContinuationCell(worksheet.getCell(rowNumber,columnNumber))) {
            continuationColumns.push(columnNumber - 1);
          }
        }
      }
      const pjpkContinuationMetadata = isPJPKLessonLayout
        ? buildPJPKPreviewContinuationMetadata(continuation)
        : null;
      rows.push({
        rowNumber,
        cells,
        continuation:pjpkContinuationMetadata?.continuation ?? Boolean(continuation && usesSourceRowPreservingLayout),
        weekOnlyContinuation:Boolean(weekOnlyContinuation),
        sainsT1MeetingContinuation:Boolean(continuation && isSainsT1KP2027WordOutput),
        kp2027T1MeetingContinuation:Boolean(continuation && (isSainsT1KP2027WordOutput || isSejarahT1KP2027WordOutput)),
        continuationColumns:pjpkContinuationMetadata?.continuationColumns ?? continuationColumns,
        rowSpanColumns,
        rowSpan: isPJPKLessonLayout && hasPJPKContentContinuation(worksheet,rowNumber,previewWeekRowMap) ? 2 : 1,
        eventRow:isBreakEvent,
        termBreakEvent:isTermBreakEvent,
        eventColSpan:isTermBreakEvent ? Math.max(1,columnCount - 1) : undefined
      });
    });
    const result = {
      title: displayExcelValue(worksheet.getCell('A1').value),
      subtitle: displayExcelValue(worksheet.getCell('A2').value),
      school: displayExcelValue(worksheet.getCell('A3').value),
      subjectInfo: displayExcelValue(worksheet.getCell(exported.subjectCellAddress).value),
      sheetName: exported.sheetName,
      headers,
      columnWidths: exported.outputSchema.map(outputColumnWidth),
      calendar:calendar ? buildCalendarPrintRows(calendar) : null,
      rows
    };
    console.log('[ERPT_PREVIEW] preview.done', { subject:plan?.subject||'', records:Number(plan?.records?.length||0), rows:rows.length, elapsedMs:Date.now()-previewStartedAt });
    return { ...exported, preview:result };
  }
}

