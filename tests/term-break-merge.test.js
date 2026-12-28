import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRPTTermBreakLabel } from '../server/services/standard-rpt-output.js';
import { writeFullWidthTermBreakCell } from '../server/services/term-break-merge.js';

function columnLetter(number) {
  let n = number;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function createMockWorksheet(existingMerge) {
  const cells = new Map();
  const getCell = (row,column) => {
    const key = `${row}:${column}`;
    if (!cells.has(key)) cells.set(key,{value:null,fill:{},font:{},alignment:{},border:{}});
    return cells.get(key);
  };
  const merges = {};
  if (existingMerge) merges[`${columnLetter(existingMerge.left)}${existingMerge.row}`] = {
    top:existingMerge.row,bottom:existingMerge.row,left:existingMerge.left,right:existingMerge.right
  };
  return {
    _merges:merges,
    getCell,
    unmerged:[],
    merged:[],
    unMergeCells(address) {
      this.unmerged.push(address);
      const match = address.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
      if (!match) throw new Error('Invalid range');
      delete this._merges[`${match[1]}${match[2]}`];
    },
    mergeCells(row,startColumn,endRow,endColumn) {
      this.merged.push({row,startColumn,endRow,endColumn});
      this._merges[`${columnLetter(startColumn)}${row}`] = {
        top:row,bottom:endRow,left:startColumn,right:endColumn
      };
    }
  };
}

test('standard template cuti penggal replaces C:I merge with one B:I cell', () => {
  const worksheet = createMockWorksheet({row:23,left:3,right:9});
  worksheet.getCell(23,2).value = '06.03.2027 – 14.03.2027';
  worksheet.getCell(23,3).value = 'CUTI PENGGAL I TAHUN 2027';
  writeFullWidthTermBreakCell(
    worksheet,23,2,9,
    formatRPTTermBreakLabel('CUTI PENGGAL I TAHUN 2027','06.03.2027 – 14.03.2027')
  );
  assert.deepEqual(worksheet.unmerged,['C23:I23']);
  assert.deepEqual(worksheet.merged,[{row:23,startColumn:2,endRow:23,endColumn:9}]);
  assert.equal(worksheet.getCell(23,1).value,null,'kolum minggu kekal kosong');
  assert.equal(worksheet.getCell(23,2).value,'CUTI PENGGAL I TAHUN 2027\n06.03.2027 – 14.03.2027');
  for (let column=3;column<=9;column+=1) assert.equal(worksheet.getCell(23,column).value,null);
});

test('PJPK cuti penggal uses the wider B:J span without altering the week column', () => {
  const worksheet = createMockWorksheet({row:43,left:3,right:10});
  worksheet.getCell(43,2).value = '22.05.2027 – 06.06.2027';
  worksheet.getCell(43,3).value = 'CUTI PERTENGAHAN TAHUN 2027';
  writeFullWidthTermBreakCell(
    worksheet,43,2,10,
    formatRPTTermBreakLabel('CUTI PERTENGAHAN TAHUN 2027','22.05.2027 – 06.06.2027')
  );
  assert.deepEqual(worksheet.unmerged,['C43:J43']);
  assert.deepEqual(worksheet.merged,[{row:43,startColumn:2,endRow:43,endColumn:10}]);
  assert.equal(worksheet.getCell(43,1).value,null);
  assert.equal(worksheet.getCell(43,2).alignment.horizontal,'center');
});

test('English term break merges B:H and keeps the academic week cell separate', () => {
  const worksheet = createMockWorksheet(null);
  writeFullWidthTermBreakCell(
    worksheet,25,2,8,
    formatRPTTermBreakLabel('CUTI PENGGAL I TAHUN 2027','06.03.2027 – 14.03.2027'),
    {paleFill:true}
  );
  assert.deepEqual(worksheet.merged,[{row:25,startColumn:2,endRow:25,endColumn:8}]);
  assert.equal(worksheet.getCell(25,1).value,null);
  assert.equal(worksheet.getCell(25,2).fill.fgColor.argb,'FFEAF1F5');
});
