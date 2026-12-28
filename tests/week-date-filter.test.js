import test from 'node:test';
import assert from 'node:assert/strict';
import { dateTokenCount, isSingleDateOnly, isIncompleteWeekStartDateRow, removeIncompleteWeekStartDateRows, shouldDropParsedRPTRow } from '../server/services/week-date-filter.js';

test('tarikh julat penuh tidak dianggap sebagai tarikh mula sahaja', () => {
  assert.equal(dateTokenCount('11.01.2027 – 15.01.2027'), 2);
  assert.equal(isSingleDateOnly('11.01.2027 – 15.01.2027'), false);
  assert.equal(isSingleDateOnly('11/01/2027 - 15/01/2027'), false);
});

test('baris minggu bernombor dengan satu tarikh dibuang semasa import', () => {
  assert.equal(shouldDropParsedRPTRow({week:2,date:'11.01.2027',hasContent:false}), true);
  assert.equal(shouldDropParsedRPTRow({week:2,date:'11.01.2027',hasContent:true}), true);
  assert.equal(shouldDropParsedRPTRow({week:null,previousWeek:2,date:'11.01.2027',hasContent:true}), true);
});

test('baris cuti tanpa minggu dengan nota dikekalkan, baris tarikh kosong dibuang', () => {
  assert.equal(shouldDropParsedRPTRow({week:null,date:'06.03.2027',hasContent:true}), false);
  assert.equal(shouldDropParsedRPTRow({week:null,date:'06.03.2027',hasContent:false}), true);
});

test('rekod sumber dan RPT lama dengan minggu + tarikh tunggal dikenal pasti untuk pembersihan', () => {
  assert.equal(isIncompleteWeekStartDateRow({week:2,dates:'11.01.2027'}), true);
  assert.equal(isIncompleteWeekStartDateRow({week:2,dates:'11.01.2027',targetDates:'11.01.2027 – 15.01.2027'}), true);
  assert.equal(isIncompleteWeekStartDateRow({week:2,dates:'11.01.2027 – 15.01.2027'}), false);
  assert.equal(isIncompleteWeekStartDateRow({week:null,dates:'11.01.2027'}), false);
});

test('pembersihan membuang rekod tarikh mula sahaja dan mengekalkan julat lengkap', () => {
  const input=[
    {id:'bad',week:2,dates:'11.01.2027'},
    {id:'good',week:2,dates:'11.01.2027 – 15.01.2027'},
    {id:'event',week:null,dates:'22.01.2027',notes:'Hari Thaipusam'}
  ];
  const result=removeIncompleteWeekStartDateRows(input);
  assert.deepEqual(result.removed.map(x=>x.id),['bad']);
  assert.deepEqual(result.kept.map(x=>x.id),['good','event']);
});
