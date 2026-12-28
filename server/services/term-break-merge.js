function columnLetter(number) {
  let value = Number(number);
  let result = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

/** Remove only horizontal merges that overlap the target content row. */
export function unmergeHorizontalRangesOverlappingRow(worksheet, rowNumber, startColumn, endColumn) {
  const merges = Object.entries(worksheet?._merges || {});
  for (const [masterAddress, merge] of merges) {
    const top = Number(merge?.top ?? masterAddress.match(/\d+/)?.[0] ?? 0);
    const bottom = Number(merge?.bottom ?? top);
    const left = Number(merge?.left ?? 1);
    const right = Number(merge?.right ?? left);
    if (top !== rowNumber || bottom !== rowNumber || right < startColumn || left > endColumn) continue;
    const address = `${columnLetter(left)}${top}:${columnLetter(right)}${bottom}`;
    try { worksheet.unMergeCells(address); } catch { /* Validate the replacement merge below. */ }
  }
}

/** Make the term-break name and date a single horizontally merged content cell. */
export function writeFullWidthTermBreakCell(worksheet, rowNumber, startColumn, endColumn, text, {
  paleFill = false,
  borderColor = 'FFCAD6DF'
} = {}) {
  unmergeHorizontalRangesOverlappingRow(worksheet,rowNumber,startColumn,endColumn);
  for (let column = startColumn; column <= endColumn; column += 1) {
    const cell = worksheet.getCell(rowNumber,column);
    if (column !== startColumn) cell.value = null;
    if (paleFill) cell.fill = { type:'pattern', pattern:'solid', fgColor:{argb:'FFEAF1F5'} };
  }
  if (endColumn > startColumn) worksheet.mergeCells(rowNumber,startColumn,rowNumber,endColumn);
  const master = worksheet.getCell(rowNumber,startColumn);
  master.value = text;
  master.font = { ...(master.font || {}), bold:true };
  master.alignment = { ...(master.alignment || {}), horizontal:'center', vertical:'middle', wrapText:true };
  master.border = {
    ...(master.border || {}),
    top:{ style:'thin', color:{argb:borderColor} },
    bottom:{ style:'thin', color:{argb:borderColor} },
    left:{ style:'thin', color:{argb:borderColor} },
    right:{ style:'thin', color:{argb:borderColor} }
  };
  return master;
}
