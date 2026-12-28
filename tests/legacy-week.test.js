import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLegacyWeekValue, parseLegacyWeekEntries, combineLegacyHeaderRows } from '../server/services/legacy-week.js';

test('legacy DSKP Excel week values 1.0 to 44.0 are parsed as whole week numbers', () => {
  assert.equal(parseLegacyWeekValue('1.0'), 1);
  assert.equal(parseLegacyWeekValue(2), 2);
  assert.equal(parseLegacyWeekValue('M10'), 10);
  assert.equal(parseLegacyWeekValue('WEEK 44'), 44);
  assert.equal(parseLegacyWeekValue('1.1'), null, 'subtopik 1.1 bukan minggu');
  assert.equal(parseLegacyWeekValue(''), null);
});

test('split PJ and PK legacy spreadsheet header rows are combined and skipped as header', () => {
  const result = combineLegacyHeaderRows(
    ['MINGGU','TARIKH','PERKARA','PJ','TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI','BBM / EMK / KBAT','BULAN'],
    ['', '', '', 'PK', '', '', '', '', '', '']
  );
  assert.equal(result.headers[3], 'PJ / PK');
  assert.equal(result.consumedRows, 2);
});

test('ordinary single-row headers are not changed by the legacy PJ/PK normalizer', () => {
  const result = combineLegacyHeaderRows(['MINGGU','TAJUK','STANDARD PEMBELAJARAN'], ['1','2','3']);
  assert.deepEqual(result.headers, ['MINGGU','TAJUK','STANDARD PEMBELAJARAN']);
  assert.equal(result.consumedRows, 1);
});

test('week range labels are expanded into individual weeks in source order',()=>{
  assert.deepEqual(parseLegacyWeekEntries('M2-M4'),[2,3,4]);
  assert.deepEqual(parseLegacyWeekEntries('M2 / M3'),[2,3]);
  assert.deepEqual(parseLegacyWeekEntries('MINGGU 7'),[7]);
});


test('combined English WEEK/DATES labels still expose the numeric source week', () => {
  assert.deepEqual(parseLegacyWeekEntries('WEEK 2 11/01 – 15/01'),[2]);
  assert.deepEqual(parseLegacyWeekEntries('M1 04/01 – 08/01'),[1]);
});
