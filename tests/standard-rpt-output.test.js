import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStandardRPTRows, STANDARD_RPT_OUTPUT_COLUMNS, formatStandardRPTDateRange, formatRPTTermBreakLabel } from '../server/services/standard-rpt-output.js';

test('RPT output standard memisahkan MINGGU dan TARIKH dalam sembilan header', () => {
  assert.deepEqual(STANDARD_RPT_OUTPUT_COLUMNS.map(column=>column.label), [
    'MINGGU','TARIKH','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN',
    'OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN'
  ]);
});

test('MINGGU dan TARIKH dipaparkan dalam dua kolum berasingan untuk semua subjek PDF', () => {
  assert.equal(formatStandardRPTDateRange('04.01.2027 – 08.01.2027'),'04/01 – 08/01');
  const rows=buildStandardRPTRows([{week:1,targetDates:'04.01.2027 – 08.01.2027',title:'1.0 PENGENALAN',sp:'1.1.1 Standard',rowIndex:1}]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].cells[0],'M1');
  assert.equal(rows[0].cells[1],'04/01/2027 – 08/01/2027');
  assert.equal(rows[0].cells[2],'1.0 PENGENALAN');
});

test('label cuti penggal menggabungkan nama cuti dan julat tarikh dalam satu sel', () => {
  assert.equal(
    formatRPTTermBreakLabel('CUTI PERTENGAHAN TAHUN 2027','22.05.2027 – 06.06.2027'),
    'CUTI PERTENGAHAN TAHUN 2027\n22.05.2027 – 06.06.2027'
  );
});

test('rekod program atau UASA dijana sebagai baris PERKARA yang digabungkan', () => {
  const rows=buildStandardRPTRows([
    {week:1,targetDates:'04.01.2027 – 08.01.2027',event:'PROGRAM MINGGU PERTAMA PERSEKOLAHAN',rowIndex:1},
    {week:41,targetDates:'22.11.2027 – 26.11.2027',event:'ULANG KAJI & UJIAN AKHIR SESI AKADEMIK (UASA)',notes:'Minggu Sivik: KASIH SAYANG',rowIndex:2}
  ]);
  assert.equal(rows.length,2);
  assert.equal(rows[0].eventOnly,true);
  assert.equal(rows[0].cells[2],'PROGRAM MINGGU PERTAMA PERSEKOLAHAN');
  assert.equal(rows[0].cells[1],'04/01/2027 – 08/01/2027');
  assert.equal(rows[1].eventOnly,true);
  assert.equal(rows[1].cells[8],'Minggu Sivik: KASIH SAYANG');
});

test('rekod minggu yang sama digabung tanpa menggandakan nilai berulang', () => {
  const rows=buildStandardRPTRows([
    {week:2,targetDates:'11.01.2027 – 15.01.2027',title:'1.0 TAJUK',sk:'1.1 SK',sp:'1.1.1 SP A',rowIndex:1},
    {week:2,targetDates:'11.01.2027 – 15.01.2027',title:'1.0 TAJUK',sk:'1.1 SK',sp:'1.1.2 SP B',rowIndex:2}
  ]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].cells[2],'1.0 TAJUK');
  assert.equal(rows[0].cells[3],'1.1 SK');
  assert.equal(rows[0].cells[4],'1.1.1 SP A\n1.1.2 SP B');
});


test('cuti penggal takwim sasaran tanpa minggu dijana sebagai baris PERKARA bertarikh', () => {
  const rows=buildStandardRPTRows([
    {week:1,targetDates:'04.01.2027 – 08.01.2027',title:'Tajuk 1',sp:'SP 1'},
    {week:null,originalWeek:null,targetCalendarWeek:null,calendarEventType:'TERM_BREAK',targetDates:'06.03.2027 – 14.03.2027',dates:'06.03.2027 – 14.03.2027',event:'CUTI PENGGAL I TAHUN 2027'}
  ]);
  assert.equal(rows.length,2);
  assert.equal(rows[1].week,null);
  assert.equal(rows[1].eventOnly,true);
  assert.equal(rows[1].termBreak,true);
  assert.equal(rows[1].fullWidthEvent,true);
  assert.equal(rows[1].cells[0],'');
  assert.equal(rows[1].cells[1],'06/03/2027 – 14/03/2027');
  assert.equal(rows[1].cells[2],'CUTI PENGGAL I TAHUN 2027');
});

test('cuti akhir persekolahan tanpa nombor minggu juga ditandakan sebagai baris lebar penuh', () => {
  const rows=buildStandardRPTRows([
    {week:null,originalWeek:null,targetCalendarWeek:null,calendarEventType:'SCHOOL_BREAK',targetCalendarEvent:true,targetCalendarYear:2027,targetDates:'04.12.2027 – 31.12.2027',event:'CUTI AKHIR PERSEKOLAHAN 2027'}
  ]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].termBreak,true);
  assert.equal(rows[0].fullWidthEvent,true);
  assert.equal(rows[0].cells[2],'CUTI AKHIR PERSEKOLAHAN 2027');
});

test('baris program biasa mengekalkan tarikh berasingan dan merge kandungan C:H/C:I', async () => {
  const { getStandardRPTEventMergeEndColumn } = await import('../server/services/standard-rpt-output.js');
  assert.equal(getStandardRPTEventMergeEndColumn(['','08/02/2027 – 12/02/2027','Cuti Tambahan KPM','','','','','','']), 'I');
  assert.equal(getStandardRPTEventMergeEndColumn(['M5','01/02/2027 – 05/02/2027','Program','','','','','','Catatan lain']), 'H');
});

test('PDF dua perjumpaan dalam minggu sama: kandungan berasingan, hanya kolum MINGGU digabung', () => {
  const dates = '11.01.2027 – 15.01.2027';
  const rows = buildStandardRPTRows([
    {
      sourceFormat:'PDF_STANDARD_RPT', week:2, targetYear:2027, targetDates:dates, rowIndex:1,
      title:'1.0 PENGENALAN SAINS', sk:'1.1 Peralatan perlindungan diri',
      sp:'1.1.1 Menjelaskan fungsi peralatan perlindungan diri',
      objective:'Objektif perjumpaan pertama', activity:'Aktiviti perjumpaan pertama', notes:'Catatan minggu'
    },
    {
      sourceFormat:'PDF_STANDARD_RPT', week:2, targetYear:2027, targetDates:dates, rowIndex:2,
      title:'1.0 PENGENALAN SAINS', sk:'1.2 Pembuangan bahan sisa',
      sp:'1.2.1 Menjelaskan pembuangan bahan sisa',
      objective:'Objektif perjumpaan kedua', activity:'Aktiviti perjumpaan kedua', notes:'Catatan minggu'
    }
  ]);

  assert.equal(rows.length,2);
  assert.equal(rows[0].cells[0],'M2');
  assert.equal(rows[1].cells[0],'');
  assert.equal(rows[0].cells[1],'11/01/2027 – 15/01/2027');
  assert.equal(rows[1].cells[1],'11/01/2027 – 15/01/2027');
  assert.equal(rows[0].cells[3],'1.1 Peralatan perlindungan diri');
  assert.equal(rows[1].cells[3],'1.2 Pembuangan bahan sisa');
  assert.equal(rows[0].cells[4],'1.1.1 Menjelaskan fungsi peralatan perlindungan diri');
  assert.equal(rows[1].cells[4],'1.2.1 Menjelaskan pembuangan bahan sisa');
  assert.equal(rows[0].cells[5],'Objektif perjumpaan pertama');
  assert.equal(rows[1].cells[5],'Objektif perjumpaan kedua');
  assert.equal(rows[0].cells[6],'Aktiviti perjumpaan pertama');
  assert.equal(rows[1].cells[6],'Aktiviti perjumpaan kedua');
  assert.equal(rows[0].cells[8],'Catatan minggu');
  assert.equal(rows[1].cells[8],'Catatan minggu');
  assert.equal(rows[0].weekMergeStart,true);
  assert.equal(rows[0].weekMergeSpan,2);
  assert.equal(rows[1].weekMergeSpan,0);
});
