/**
 * ExcelJS exposes the master cell's value through every cell in a merged range.
 * Treating those continuation cells as independent week rows causes template
 * rows (e.g. A6:A7 and B6:B7) to be exported twice and moves lesson content
 * into the lower half of the merged week block.
 */
export function isMergedContinuationCell(cell) {
  if (!cell?.isMerged) return false;
  const masterAddress = cell.master?.address;
  return Boolean(masterAddress && cell.address && masterAddress !== cell.address);
}

export function isMergedMasterCell(cell) {
  if (!cell?.isMerged) return false;
  const masterAddress = cell.master?.address;
  return !masterAddress || !cell.address || masterAddress === cell.address;
}

function addressRow(address) {
  const match = String(address || '').match(/\d+$/);
  return match ? Number(match[0]) : NaN;
}

/**
 * Find rows that are the lower half of a week/date pair merge (column A and B).
 * These are the second content rows retained for PJPK but hidden for other
 * subjects to make each week a single physical row in the final RPT.
 */
export function getWeekContinuationRows(worksheet) {
  const rows = [];
  if (!worksheet?.eachRow) return rows;
  worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const weekCell = row.getCell(1);
    const dateCell = row.getCell(2);
    if (!isMergedContinuationCell(weekCell) || !isMergedContinuationCell(dateCell)) return;
    const weekMasterRow = addressRow(weekCell.master?.address);
    const dateMasterRow = addressRow(dateCell.master?.address);
    if (Number.isInteger(weekMasterRow) && weekMasterRow === dateMasterRow && weekMasterRow < rowNumber) {
      rows.push(rowNumber);
    }
  });
  return rows;
}

/** Hide continuation rows for non-PJPK subjects without altering the template merges. */
export function hideWeekContinuationRows(worksheet, rows = getWeekContinuationRows(worksheet)) {
  const hidden = [];
  const defaultHeight = Number(worksheet?.properties?.defaultRowHeight) || 15;
  for (const rowNumber of rows) {
    const row = worksheet.getRow(rowNumber);
    const weekCell = row.getCell(1);
    const masterRowNumber = addressRow(weekCell.master?.address);
    const masterRow = Number.isInteger(masterRowNumber) ? worksheet.getRow(masterRowNumber) : null;

    // Retain the original two-row vertical space in one visible row for
    // ordinary subjects. This prevents long SP/notes from being clipped when
    // the continuation row is hidden. PJPK does not call this helper.
    if (masterRow && masterRowNumber < rowNumber) {
      const masterHeight = Number(masterRow.height) || defaultHeight;
      const continuationHeight = Number(row.height) || defaultHeight;
      masterRow.height = masterHeight + continuationHeight;
    }

    row.hidden = true;
    row.height = 0;
    hidden.push(rowNumber);
  }
  return hidden;
}

/** Add a week anchor only from the top-left master cell. */
export function registerWeekAnchor(map, cell, rowNumber) {
  if (!(map instanceof Map) || isMergedContinuationCell(cell)) return false;
  const value = cell?.value && typeof cell.value === 'object' && cell.value.result !== undefined
    ? cell.value.result
    : cell?.value;
  const week = Number(value);
  if (!Number.isInteger(week) || week < 1 || week > 60) return false;
  map.set(week, rowNumber);
  return true;
}
