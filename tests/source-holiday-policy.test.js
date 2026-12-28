import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldRemovePreviousYearSourceHolidays, inferSourceYearFromRecords } from '../server/services/source-holiday-policy.js';

test('cuti sumber dibuang hanya apabila tahun sumber lebih lama daripada tahun sasaran',()=>{
  assert.equal(shouldRemovePreviousYearSourceHolidays(2026,2027,'previous'),true);
  assert.equal(shouldRemovePreviousYearSourceHolidays(2027,2027,'previous'),false);
  assert.equal(shouldRemovePreviousYearSourceHolidays(2027,2027,'current'),false);
  assert.equal(shouldRemovePreviousYearSourceHolidays(2028,2027,'current'),false);
});

test('metadata tahun yang tiada menggunakan processMode lama sebagai fallback',()=>{
  assert.equal(shouldRemovePreviousYearSourceHolidays(null,null,'previous'),true);
  assert.equal(shouldRemovePreviousYearSourceHolidays(null,null,'current'),false);
});


test('tahun eksplisit pada tarikh minggu RPT mengatasi tahun sumber borang yang tersimpan',()=>{
  const records = [
    { dates:'04.01.2027 – 08.01.2027' },
    { dates:'11.01.2027 – 15.01.2027' },
    { dates:'08.02.2027 – 12.02.2027' },
    { dates:'15.02.2027 – 19.02.2027' }
  ];
  assert.equal(inferSourceYearFromRecords(records,2026),2027);
});

test('tahun sumber borang digunakan apabila tarikh minggu tidak mencetak tahun',()=>{
  const records = [{dates:'04.01 – 08.01'},{dates:'11.01 – 15.01'}];
  assert.equal(inferSourceYearFromRecords(records,2026),2026);
});

test('tarikh sumber bercampur tanpa majoriti jelas tidak menukar tahun sumber secara senyap',()=>{
  const records = [{dates:'04.01.2026 – 08.01.2026'},{dates:'11.01.2027 – 15.01.2027'}];
  assert.equal(inferSourceYearFromRecords(records,2026),2026);
});
