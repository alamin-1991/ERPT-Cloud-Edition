import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeExcelNamespaceXml } from '../server/services/ooxml-tags.js';

test('normalizes prefixed SpreadsheetML workbook and sheets tags', () => {
  const input = '<?xml version="1.0"?><x:workbook xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><x:sheets><x:sheet name="TINGKATAN 1" sheetId="1" r:id="R1" /></x:sheets></x:workbook>';
  const result = normalizeExcelNamespaceXml(input);
  assert.match(result, /<workbook xmlns="http:\/\/schemas\.openxmlformats\.org\/spreadsheetml\/2006\/main"/);
  assert.match(result, /<sheets><sheet name="TINGKATAN 1"/);
  assert.match(result, /r:id="R1"/);
  assert.doesNotMatch(result, /<\/?x:/);
});

test('does not rewrite standard unprefixed SpreadsheetML XML', () => {
  const input = '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="S"/></sheets></workbook>';
  assert.equal(normalizeExcelNamespaceXml(input), input);
});

test('removes only the x alias when default SpreadsheetML namespace already exists', () => {
  const input = '<x:workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><x:sheets/></x:workbook>';
  const result = normalizeExcelNamespaceXml(input);
  assert.match(result, /xmlns="http:\/\/schemas\.openxmlformats\.org\/spreadsheetml\/2006\/main"/);
  assert.doesNotMatch(result, /xmlns:x=/);
  assert.match(result, /<workbook/);
});
