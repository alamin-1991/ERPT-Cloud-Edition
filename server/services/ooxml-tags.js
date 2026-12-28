/**
 * ExcelJS expects conventional, unprefixed SpreadsheetML element names in
 * workbook.xml / worksheet XML. Some valid XLSX producers serialize the main
 * SpreadsheetML namespace as x:workbook, x:sheets, x:worksheet, etc. ExcelJS
 * does not resolve that prefix in some versions and can throw while reading
 * workbook.model.sheets. Normalize only the XML element prefix; preserve
 * relationship attributes such as r:id and all cell content.
 */
export function normalizeExcelNamespaceXml(xml) {
  if (typeof xml !== 'string' || !/<\/?x:[A-Za-z_]/.test(xml)) return xml;

  let normalized = xml.replace(/<(\/?)x:/g, '<$1');
  const hasDefaultNamespace = /\sxmlns=(['"])/.test(normalized);
  if (hasDefaultNamespace) {
    // The default SpreadsheetML namespace is already declared; the x alias is
    // no longer needed after removing it from element names.
    normalized = normalized.replace(/\sxmlns:x=(['"])[^'"]*\1/, '');
  } else {
    // Promote xmlns:x to the default namespace so the unprefixed tags remain
    // in the SpreadsheetML namespace (rather than becoming no-namespace XML).
    normalized = normalized.replace(/\sxmlns:x=(['"])(.*?)\1/, (_match, quote, uri) => ` xmlns=${quote}${uri}${quote}`);
  }
  return normalized;
}
