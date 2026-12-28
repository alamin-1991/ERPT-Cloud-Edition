import JSZip from 'jszip';
import { buildDocxDocumentXml, DOCX_PACKAGE_PARTS } from './docx-document-xml.js';

/** Builds an editable Word document that follows the browser print/PDF visual layout. */
export async function createRPTDocxBuffer({ preview = {}, plan = {}, settings = {} } = {}) {
  const zip = new JSZip();
  zip.file('word/document.xml', buildDocxDocumentXml({ preview, plan, settings }));
  for (const [filePath, createContent] of Object.entries(DOCX_PACKAGE_PARTS)) {
    zip.file(filePath, createContent());
  }
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>RPT ${String(plan.subject || '')}</dc:title><dc:subject>Rancangan Pengajaran Tahunan</dc:subject><dc:creator>Sistem Analisis RPT</dc:creator></cp:coreProperties>`);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
