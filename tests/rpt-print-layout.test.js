import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRPTPrintDocument, normalizeStandardPdfMeetingRows, shouldOmitRPTContinuationCell } from '../client/src/rpt-print-layout.js';

const preview = {
  title: 'RANCANGAN PENGAJARAN TAHUNAN',
  subtitle: 'RPT SEKOLAH | TINGKATAN 1 | TAHUN 2027 | TAKWIM JOHOR',
  school: 'NAMA SEKOLAH: SMK Contoh & Rakan',
  subjectInfo: 'MATA PELAJARAN: Sejarah',
  headers: ['MINGGU', 'TARIKH', 'BIDANG', 'SUBBIDANG', 'STANDARD PEMBELAJARAN'],
  columnWidths: [9, 22, 28, 28, 34],
  rows: [
    { rowNumber: 6, cells: ['1', '11.01.2027 – 15.01.2027', 'Sejarah dan Kita', 'Pengenalan', 'Murid mengenal sejarah'], continuation: false, rowSpan: 2 },
    { rowNumber: 7, cells: ['', '', '', 'Sambungan', 'Murid menerangkan konsep'], continuation: true, rowSpan: 1 }
  ]
};

test('PDF RPT uses the same premium navy and academic planner layout', () => {
  const html = buildRPTPrintDocument({ preview, plan: { level: 1, targetYear: 2027, subject: 'Sejarah' } });
  assert.match(html, /RANCANGAN PENGAJARAN TAHUNAN/);
  assert.match(html, /--navy:#203B55/);
  assert.match(html, /background:var\(--navy\)/);
  assert.match(html, /@page\{size:A4 landscape/);
  assert.match(html, /display:table-header-group/);
  assert.match(html, /Nama Sekolah/);
  assert.match(html, /Mata Pelajaran/);
  assert.match(html, /TINGKATAN 1/);
});

test('PDF RPT keeps the dynamic subject-specific columns without adding fixed empty columns', () => {
  const html = buildRPTPrintDocument({ preview, plan: { level: 1, targetYear: 2027, subject: 'Sejarah' } });
  for (const heading of preview.headers) assert.ok(html.includes(`<th>${heading}</th>`));
  assert.doesNotMatch(html, /<th>STANDARD KANDUNGAN<\/th>/);
  assert.doesNotMatch(html, /<th>TAJUK<\/th>/);
});

test('PDF RPT escapes school and subject content before injecting it into HTML', () => {
  const html = buildRPTPrintDocument({ preview, plan: { level: 1, targetYear: 2027, subject: '<script>alert(1)</script>' } });
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<meta name="x"/);
});

test('PDF RPT uses row spans correctly and does not emit continuation placeholders for merged cells', () => {
  const html = buildRPTPrintDocument({ preview, plan: { level: 1, targetYear: 2027, subject: 'Sejarah' } });
  assert.match(html, /rowspan="2"/);
  assert.match(html, /<tr class="continuation-row"><td class=""><\/td><td class="">Sambungan<\/td><td class="">Murid menerangkan konsep<\/td><\/tr>/);
});

test('PDF standard menggabungkan sel PERKARA untuk program dan UASA seperti template sumber', () => {
  const preview = {
    subtitle:'Kurikulum: KP2027',
    school:'NAMA SEKOLAH: SMK Contoh',
    headers:['MINGGU','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN'],
    columnWidths:[12,23,24,30,25,35,19,24],
    layoutType:'STANDARD_PDF',
    rows:[{cells:['M1\\n04/01 – 08/01','PROGRAM MINGGU PERTAMA PERSEKOLAHAN','','','','','',''],eventRow:true}]
  };
  const html=buildRPTPrintDocument({preview,plan:{level:1,targetYear:2027,subject:'Teknologi dan Digital',sourceFramework:'KP2027'}});
  assert.match(html,/colspan="6"/);
  assert.match(html,/PROGRAM MINGGU PERTAMA PERSEKOLAHAN/);
  assert.match(html,/M1/);
  assert.match(html,/04\/01/);
});


test('PDF RPT omits optional template annotations requested for removal', () => {
  const html = buildRPTPrintDocument({ preview, plan: { level: 1, targetYear: 2027, subject: 'Bahasa Inggeris' } });
  assert.match(html, /RPT SEKOLAH \| TINGKATAN 1/);
  assert.doesNotMatch(html, /TAHUN 2027 \| TAKWIM JOHOR/);
  assert.doesNotMatch(html, /Dokumen Kurikulum|Guru Mata Pelajaran|Ketua Panitia|Guru Besar \/ Pengetua/);
  assert.equal((html.match(/Jawatan:<\/span>/g) || []).length, 3);
});

test('PDF Bahasa Inggeris memaparkan cuti penggal sebagai baris khas dengan ruang kandungan digabungkan', () => {
  const englishPreview = {
    title:'RANCANGAN PENGAJARAN TAHUNAN',
    subtitle:'RPT SEKOLAH | TINGKATAN 1',
    school:'NAMA SEKOLAH: SMK Contoh',
    subjectInfo:'MATA PELAJARAN: Bahasa Inggeris',
    headers:['WEEK','DATES','SKILL','CONTENT STANDARD','LEARNING STANDARD','SUGGESTED ACTIVITIES','EMK & BBM','NOTES'],
    rows:[{
      rowNumber:26,
      cells:['','22.05.2027 – 06.06.2027','CUTI PERTENGAHAN TAHUN 2027','','','','',''],
      eventRow:true
    }]
  };
  const html=buildRPTPrintDocument({preview:englishPreview,plan:{level:1,targetYear:2027,subject:'Bahasa Inggeris'}});
  assert.match(html,/22\.05\.2027 – 06\.06\.2027/);
  assert.match(html,/CUTI PERTENGAHAN TAHUN 2027/);
  assert.match(html,/colspan="6"/);
  assert.match(html,/<td class="week-cell"><\/td>/);
});


test('PDF DSKP baharu memaparkan MINGGU dan TARIKH secara berasingan serta kolum CATATAN di hujung', () => {
  const standardPreview = {
    title:'RANCANGAN PENGAJARAN TAHUNAN',
    subtitle:'Kurikulum: KSSM',
    school:'NAMA SEKOLAH: SMK Contoh',
    subjectInfo:'MATA PELAJARAN: Matematik',
    layoutType:'STANDARD_PDF',
    headers:['MINGGU','TARIKH','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN'],
    columnWidths:[12,22,28,30,32,27,34,20,24],
    rows:[
      {cells:['M2','11/01/2027 – 15/01/2027','NOMBOR DAN OPERASI','1.1 Pola','1.1.1 Mengenal pola','Objektif','Aktiviti','','Minggu Sivik: BERTANGGUNGJAWAB'],eventRow:false},
      {cells:['M5','01/02/2027 – 05/02/2027','CUTI TAMBAHAN KPM','','','','','','Catatan cuti'],eventRow:true,eventColSpan:6}
    ]
  };
  const html=buildRPTPrintDocument({preview:standardPreview,plan:{level:2,targetYear:2027,subject:'Matematik'}});
  assert.match(html,/<th>TARIKH<\/th>/);
  assert.match(html,/<td class="week-cell">M2<\/td><td class="date-cell">11\/01\/2027 – 15\/01\/2027<\/td>/);
  assert.match(html,/<td class="week-cell">M5<\/td><td class="date-cell">01\/02\/2027 – 05\/02\/2027<\/td><td class="event-cell" colspan="6">CUTI TAMBAHAN KPM<\/td><td>Catatan cuti<\/td>/);
});


test('Sains Tingkatan 1 KP2027 shows a clear divider between two meeting rows and skips merged shared cells', () => {
  const sainsPreview = {
    title:'RANCANGAN PENGAJARAN TAHUNAN',
    subtitle:'KP2027',
    school:'NAMA SEKOLAH: SMK Contoh',
    subjectInfo:'MATA PELAJARAN: Sains',
    headers:['MINGGU','TARIKH','BIDANG / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','CADANGAN AKTIVITI','EMK & BBM','CATATAN'],
    rows:[
      {rowNumber:14,cells:['5','01.02.2027 – 05.02.2027','1.0 PENGENALAN SAINS','1.2 Makmal Sains','1.2.10 dan 1.2.11','Aktiviti perjumpaan 1','EMK perjumpaan 1','Catatan dikongsi'],rowSpanColumns:[{index:0,rowSpan:2},{index:1,rowSpan:2},{index:7,rowSpan:2}]},
      {rowNumber:15,cells:['','','1.0 PENGENALAN SAINS','1.3 Kuantiti Fizik','1.3.1 hingga 1.3.4','Aktiviti perjumpaan 2','EMK perjumpaan 2',''],continuation:true,sainsT1MeetingContinuation:true,continuationColumns:[7]}
    ]
  };
  const html=buildRPTPrintDocument({preview:sainsPreview,plan:{level:1,targetYear:2027,subject:'Sains'}});
  assert.match(html,/sains-t1-meeting-continuation/);
  assert.match(html,/border-top-color:#8796A0/);
  assert.match(html,/<tr class="continuation-row sains-t1-meeting-continuation"><td class="">1\.0 PENGENALAN SAINS<\/td><td class="">1\.3 Kuantiti Fizik<\/td>/);
  assert.doesNotMatch(html,/<td class=""><\/td><\/tr>/);
});


test('PDF standard perjumpaan kedua mengekalkan TARIKH pada kolum kedua dan tidak mengalihkan kandungan', () => {
  const date = '01/02/2027 – 05/02/2027';
  const standardPreview = {
    title:'RANCANGAN PENGAJARAN TAHUNAN',
    subtitle:'Kurikulum: KSSM',
    school:'NAMA SEKOLAH: SMK Contoh',
    subjectInfo:'MATA PELAJARAN: Kimia',
    layoutType:'STANDARD_PDF',
    headers:['MINGGU','TARIKH','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN'],
    columnWidths:[12,22,28,30,32,27,34,20,24],
    rows:[
      {cells:['M5',date,'Tema 1 Kepentingan Kimia','1.1 Perkembangan bidang kimia','1.1.1 SP pertama','Objektif pertama','Aktiviti pertama','','Catatan'],rowSpanColumns:[{index:0,rowSpan:2},{index:1,rowSpan:2}]},
      {cells:['',date,'Tema 1 Kepentingan Kimia','1.2 Penyiasatan saintifik','1.2.1 SP kedua','Objektif kedua','Aktiviti kedua','','Catatan'],continuation:true,continuationColumns:[0,1]}
    ]
  };
  const html=buildRPTPrintDocument({preview:standardPreview,plan:{level:4,targetYear:2027,subject:'Kimia'}});
  assert.match(html, new RegExp(`<td class=\"date-cell\">${date.replaceAll('/','\\/').replaceAll('–','–')}</td><td class=\"\">Tema 1 Kepentingan Kimia</td><td class=\"\">1\.2 Penyiasatan saintifik</td>`));
  assert.match(html, /standardPdfMeetingContinuation/ === null ? /NEVER/ : /Tema 1 Kepentingan Kimia/);
  // Only the first physical column (MINGGU) may carry rowspan in standard PDF.
  assert.match(html, /<td class=\"week-cell\" rowspan=\"2\">M5<\/td><td class=\"date-cell\">/);
  assert.doesNotMatch(html, /<td class=\"date-cell\" rowspan=\"2\">/);
  // The second meeting row must still render all nine physical columns.
  const secondMeetingRow = html.match(/<tr class=\"continuation-row\">([\s\S]*?)<\/tr>/)?.[1] || '';
  assert.equal((secondMeetingRow.match(/<td\b/g) || []).length, 8);
  assert.match(secondMeetingRow, /date-cell/);
  assert.match(secondMeetingRow, /1\.2 Penyiasatan saintifik/);
  assert.equal(shouldOmitRPTContinuationCell(standardPreview.rows[1],0,'STANDARD_PDF'),true);
  assert.equal(shouldOmitRPTContinuationCell(standardPreview.rows[1],1,'STANDARD_PDF'),false);
  assert.equal(shouldOmitRPTContinuationCell(standardPreview.rows[1],2,'STANDARD_PDF'),false);
});


test('PDF standard menapis metadata merge lama: TARIKH dan semua kolum kandungan kekal fizikal', () => {
  const date='25/01/2027 – 29/01/2027';
  const rows=normalizeStandardPdfMeetingRows([
    {cells:['M4',date,'2. FISIOLOGI MANUSIA','10.1 Sistem Peredaran','10.1.1 SP pertama','Objektif 1','Aktiviti 1','','Catatan'],rowSpanColumns:[{index:0,rowSpan:2},{index:1,rowSpan:2},{index:8,rowSpan:2}]},
    {cells:['','', '2. FISIOLOGI MANUSIA','10.2 Mekanisme Denyutan Jantung','10.2.1 SP kedua','Objektif 2','Aktiviti 2','','Catatan'],continuation:true,continuationColumns:[0,1,8]}
  ],'STANDARD_PDF');

  assert.deepEqual(rows[0].rowSpanColumns,[{index:0,rowSpan:2}]);
  assert.deepEqual(rows[1].continuationColumns,[0]);
  assert.equal(rows[1].standardPdfMeetingContinuation,true);
  assert.equal(rows[1].cells[1],date);
  const html=buildRPTPrintDocument({preview:{
    layoutType:'STANDARD_PDF',headers:['MINGGU','TARIKH','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN'],rows
  },plan:{level:4,targetYear:2027,subject:'Biologi'}});
  assert.match(html,/rowspan="2">M4<\/td><td class="date-cell">25\/01\/2027 – 29\/01\/2027/);
  assert.match(html, new RegExp(`<td class="date-cell">${date.replaceAll('/','\\/')}</td><td class="">2\. FISIOLOGI MANUSIA</td><td class="">10\.2 Mekanisme Denyutan Jantung</td>`));
  assert.doesNotMatch(html,/date-cell" rowspan=/);
  assert.doesNotMatch(html,/10\.2 Mekanisme Denyutan Jantung<\/td><td class="">10\.2 Mekanisme Denyutan Jantung/);
});

test('PDF standard fallback continuation explicitly hides WEEK only while Word vertical merge rules remain intact', () => {
  assert.equal(shouldOmitRPTContinuationCell({continuation:true,standardPdfMeetingContinuation:true},0),true);
  assert.equal(shouldOmitRPTContinuationCell({continuation:true,standardPdfMeetingContinuation:true},1),false);
  assert.equal(shouldOmitRPTContinuationCell({continuation:true},0),true);
  assert.equal(shouldOmitRPTContinuationCell({continuation:true},1),true);
  assert.equal(shouldOmitRPTContinuationCell({continuation:true,continuationColumns:[7]},7),true);
  assert.equal(shouldOmitRPTContinuationCell({continuation:true,continuationColumns:[7]},2),false);
});
