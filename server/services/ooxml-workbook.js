import JSZip from 'jszip';
import { normalizeExcelNamespaceXml } from './ooxml-tags.js';

/**
 * Return an ExcelJS-compatible XLSX buffer without changing the source file.
 * Only OOXML XML entries using an x: SpreadsheetML element prefix are
 * normalized. The source archive, cell values, styles, relationships, and
 * worksheet names remain intact.
 */
export async function normalizeExcelJSWorkbookBuffer(input) {
  const source = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const zip = await JSZip.loadAsync(source);
  let changed = false;

  for (const [entryName, entry] of Object.entries(zip.files)) {
    if (entry.dir || !/\.xml$/i.test(entryName)) continue;
    const xml = await entry.async('string');
    const normalized = normalizeExcelNamespaceXml(xml);
    if (normalized !== xml) {
      zip.file(entryName, normalized);
      changed = true;
    }
  }

  if (!changed) return source;
  return zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });
}
