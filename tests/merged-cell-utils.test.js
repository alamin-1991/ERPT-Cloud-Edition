import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getWeekContinuationRows, hideWeekContinuationRows,
  isMergedContinuationCell, isMergedMasterCell, registerWeekAnchor
} from '../server/services/merged-cell-utils.js';

function mergedCell(address, masterAddress) {
  const master = { address: masterAddress, isMerged: true };
  return { address, isMerged: true, master };
}

function fakeWorksheet(rows) {
  return {
    eachRow(_options, callback) { rows.forEach((row, index) => callback(row, index + 1)); },
    getRow(number) { return rows[number - 1]; }
  };
}

function fakeRow(number, week, date) {
  return {
    number,
    hidden:false,
    height:58,
    getCell(column) { return column === 1 ? week : column === 2 ? date : { value:null, isMerged:false }; }
  };
}

test('merged week master is kept as the week anchor', () => {
  const cell = mergedCell('A6', 'A6');
  assert.equal(isMergedContinuationCell(cell), false);
  assert.equal(isMergedMasterCell(cell), true);
});

test('merged continuation row is not treated as a second week', () => {
  const cell = mergedCell('A7', 'A6');
  assert.equal(isMergedContinuationCell(cell), true);
  assert.equal(isMergedMasterCell(cell), false);
});

test('ordinary cells are not treated as merged continuations', () => {
  const cell = { address:'A8', value:2, isMerged:false };
  assert.equal(isMergedContinuationCell(cell), false);
  assert.equal(isMergedMasterCell(cell), false);
});

test('merged continuation cannot override the template week anchor', () => {
  const map = new Map();
  const master = mergedCell('A6', 'A6');
  const continuation = { ...mergedCell('A7', 'A6'), value:1 };
  master.value = 1;
  assert.equal(registerWeekAnchor(map, master, 6), true);
  assert.equal(registerWeekAnchor(map, continuation, 7), false);
  assert.equal(map.get(1), 6);
});

test('each distinct week maps to its first/master template row', () => {
  const map = new Map();
  const week1 = { address:'A6', value:1, isMerged:false };
  const week2 = { address:'A8', value:2, isMerged:false };
  assert.equal(registerWeekAnchor(map, week1, 6), true);
  assert.equal(registerWeekAnchor(map, week2, 8), true);
  assert.deepEqual([...map.entries()], [[1,6],[2,8]]);
});

test('continuation rows are detected only when both week and date cells continue the same merge', () => {
  const rows = [
    fakeRow(1,{address:'A1',isMerged:false},{address:'B1',isMerged:false}),
    fakeRow(2,mergedCell('A2','A1'),mergedCell('B2','B1')),
    fakeRow(3,{address:'A3',isMerged:false},{address:'B3',isMerged:false})
  ];
  const worksheet = fakeWorksheet(rows);
  assert.deepEqual(getWeekContinuationRows(worksheet), [2]);
});

test('non-PJPK layout hides only weekly continuation rows and preserves anchor rows', () => {
  const rows = [
    fakeRow(1,{address:'A1',isMerged:false},{address:'B1',isMerged:false}),
    fakeRow(2,mergedCell('A2','A1'),mergedCell('B2','B1')),
    fakeRow(3,{address:'A3',isMerged:false},{address:'B3',isMerged:false})
  ];
  const worksheet = fakeWorksheet(rows);
  assert.deepEqual(hideWeekContinuationRows(worksheet), [2]);
  assert.equal(rows[1].hidden,true);
  assert.equal(rows[1].height,0);
  assert.equal(rows[0].height,116); // combine the original two 58pt rows
  assert.equal(rows[0].hidden,false);
});
