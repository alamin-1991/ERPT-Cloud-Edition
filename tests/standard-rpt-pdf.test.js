import test from 'node:test';
import assert from 'node:assert/strict';
import { groupPdfTextItems, parseStandardRPTPageLayouts } from '../server/services/standard-rpt-pdf.js';

const width = 842.88;
const x = [37.42,92.2,176.37,261.21,376.11,491.69,629.97,722.16,806.33];
const centre = (index, textWidth = 20) => ((x[index] + x[index + 1]) / 2) - textWidth / 2;
function item(text, col, y, widthEstimate = Math.max(8, text.length * 3.1)) {
  return { text, x:centre(col,widthEstimate), y, width:widthEstimate };
}

function samplePage(pageNumber, rows) {
  const items = [];
  const headerY = 480;
  const headers = ['MINGGU','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN'];
  headers.forEach((value,index) => items.push(item(value,index,headerY,Math.max(20,value.length*3.5))));
  let y = 465;
  for (const row of rows) {
    for (let col=0; col<row.length; col++) {
      if (row[col]) items.push(item(row[col],col,y,Math.max(10,row[col].length*2.8)));
    }
    y -= 10;
  }
  return { pageNumber, width, items };
}

test('PDF standard: abaikan muka surat sebelum 9 dan halaman bukan jadual', () => {
  const result = parseStandardRPTPageLayouts([
    samplePage(8,[['M1','','','','','','','']]),
    {pageNumber:16,width,items:[item('PENGESAHAN',3,480)]}
  ]);
  assert.deepEqual(result.rows, []);
  assert.deepEqual(result.pagesRead, []);
});

test('PDF standard: baca minggu, tarikh pada baris berasingan dan lapan kolum RPT', () => {
  const result = parseStandardRPTPageLayouts([samplePage(9,[
    ['M1','PROGRAM MINGGU PERTAMA PERSEKOLAHAN','','','','','',''],
    ['04/01 – 08/01','','','','','','',''],
    ['M2','1.0 PENYIASAT MUDA','1.1 Pengenalan teknologi dan kelestarian','1.1.1 Menerangkan maksud teknologi dan kelestarian.','Pada akhir PdP, murid dapat:','1. Guru memperkenalkan SP melalui kuiz.','Fasih Digital','Catatan minggu Sivik']
  ])]);
  assert.equal(result.rows.length,2);
  assert.equal(result.rows[0].week,'M1');
  assert.equal(result.rows[0].dates,'04/01 – 08/01');
  assert.equal(result.rows[0].event,'PROGRAM MINGGU PERTAMA PERSEKOLAHAN');
  assert.equal(result.rows[1].week,'M2');
  assert.equal(result.rows[1].title,'1.0 PENYIASAT MUDA');
  assert.equal(result.rows[1].sk,'1.1 Pengenalan teknologi dan kelestarian');
  assert.equal(result.rows[1].sp,'1.1.1 Menerangkan maksud teknologi dan kelestarian.');
  assert.equal(result.rows[1].competency,'Fasih Digital');
  assert.equal(result.rows[1].notes,'Catatan minggu Sivik');
});

test('PDF standard: baris cuti tanpa nombor minggu disimpan sebagai PERKARA', () => {
  const result = parseStandardRPTPageLayouts([samplePage(9,[
    ['M1','1.0 PENYIASAT MUDA','1.1 Pengenalan','1.1.1 Standard pembelajaran','','','',''],
    ['04/01 – 08/01','','','','','','',''],
    ['08/03 – 12/03','Cuti Penggal 1','','','','','','']
  ])]);
  assert.equal(result.rows.length,2);
  assert.equal(result.rows[1].week,'');
  assert.equal(result.rows[1].event,'Cuti Penggal 1');
});

test('PDF standard: minggu julat disimpan sebagai julat untuk dipecahkan oleh parser RPT', () => {
  const result = parseStandardRPTPageLayouts([samplePage(9,[
    ['M11 – M12','1.0 PENYIASAT MUDA','1.4 Inovasi','1.4.1 Mencadangkan inovasi','','','','']
  ])]);
  assert.equal(result.rows[0].week,'M11–M12');
});

test('group PDF text items menggabungkan perkataan pada baseline yang sama', () => {
  const grouped = groupPdfTextItems([
    {text:'KANDUNGAN',x:20,y:100,width:30},
    {text:'STANDARD',x:1,y:100.5,width:18}
  ]);
  assert.equal(grouped.length,1);
  assert.match(grouped[0].text,/STANDARD.*KANDUNGAN/);
});


test('PDF standard: baris UASA yang terpecah antara SP dan Objektif dipulihkan sebagai PERKARA', () => {
  const result = parseStandardRPTPageLayouts([samplePage(15,[
    ['M41 – M42','','','ULANG KAJI &','UJIAN AKHIR SESI AKADEMIK (UASA)','','','Minggu Sivik: KASIH SAYANG']
  ])]);
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].event,'ULANG KAJI & UJIAN AKHIR SESI AKADEMIK (UASA)');
  assert.equal(result.rows[0].sp,'');
  assert.equal(result.rows[0].objective,'');
  assert.equal(result.rows[0].notes,'Minggu Sivik: KASIH SAYANG');
});


const sevenColEdges = [38.09,99.55,191.74,291.27,429.56,552.48,706.13,806.33];
const sevenCentre = (index, textWidth = 20) => ((sevenColEdges[index] + sevenColEdges[index + 1]) / 2) - textWidth / 2;
function sevenItem(text, col, y, widthEstimate = Math.max(8,text.length*3.1)) {
  return { text, x:sevenCentre(col,widthEstimate), y, width:widthEstimate };
}
function sevenColumnPage(pageNumber, rows, language='ms') {
  const headers = language === 'en'
    ? ['WEEK','THEME / TOPIC','CONTENT STANDARD','LEARNING STANDARD','OBJECTIVES','SUGGESTED ACTIVITIES','NOTES']
    : ['MINGGU','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','CATATAN'];
  const items = [];
  headers.forEach((value,index)=>items.push(sevenItem(value,index,480,Math.max(20,value.length*3.5))));
  let y=465;
  for (const row of rows) {
    for (let col=0; col<row.length; col++) {
      if (row[col]) items.push(sevenItem(row[col],col,y,Math.max(10,row[col].length*2.8)));
    }
    y-=10;
  }
  return {pageNumber,width,items};
}

test('PDF standard 2027: detect header Bahasa Melayu tujuh kolum dan letak CATATAN pada kolum terakhir',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(9,[
    ['M1','PROGRAM MINGGU PERTAMA PERSEKOLAHAN','','','','',''],
    ['04/01 – 08/01','','','','','',''],
    ['M2','NOMBOR DAN OPERASI','1.1 Pola','1.1.1 Mengenal pola','Pada akhir PdP, murid dapat:','Guru menjalankan aktiviti.','Minggu Sivik: BERTANGGUNGJAWAB']
  ])]);
  assert.equal(result.detectedStartPage,9);
  assert.equal(result.detectedProfiles[0].columnCount,7);
  assert.equal(result.detectedProfiles[0].language,'ms');
  assert.equal(result.rows.length,2);
  assert.equal(result.rows[0].event,'PROGRAM MINGGU PERTAMA PERSEKOLAHAN');
  assert.equal(result.rows[0].dates,'04/01 – 08/01');
  assert.equal(result.rows[1].title,'NOMBOR DAN OPERASI');
  assert.equal(result.rows[1].sk,'1.1 Pola');
  assert.equal(result.rows[1].sp,'1.1.1 Mengenal pola');
  assert.equal(result.rows[1].notes,'Minggu Sivik: BERTANGGUNGJAWAB');
  assert.equal(result.rows[1].competency,'');
});

test('PDF standard 2027: detect header English tujuh kolum dan program SCHOOL PROGRAMME',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(9,[
    ['M1','FIRST WEEK OF SCHOOL PROGRAMME','','','','',''],
    ['04/01 – 08/01','','','','','',''],
    ['M2','1.0 Listening Skills','1.1 Understand meaning','1.1.1 Understand independently','Pupils can understand','Teacher introduces the lesson','Civic Week: RESPONSIBILITY']
  ],'en')]);
  assert.equal(result.detectedProfiles[0].language,'en');
  assert.equal(result.rows[0].event,'FIRST WEEK OF SCHOOL PROGRAMME');
  assert.equal(result.rows[1].title,'1.0 Listening Skills');
  assert.equal(result.rows[1].notes,'Civic Week: RESPONSIBILITY');
});

test('PDF standard: mula imbas pada halaman 9 tetapi kesan jadual sebenar pada halaman berikutnya',()=>{
  const result=parseStandardRPTPageLayouts([
    {pageNumber:8,width,items:[item('MINGGU',0,480)]},
    {pageNumber:9,width,items:[item('KEMENTERIAN PENDIDIKAN MALAYSIA',0,480)]},
    sevenColumnPage(10,[['M1','PROGRAM MINGGU PERTAMA','','','','',''],['04/01 – 08/01','','','','','','']])
  ]);
  assert.equal(result.detectedStartPage,10);
  assert.deepEqual(result.pagesRead,[10]);
  assert.equal(result.rows.length,1);
});

test('PDF English Forms 2–5: split each skill into its own aligned record while preserving wrapped lines',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(9,[
    ['M2','1.0 Listening Skills','1.1 Understand meaning in a variety','1.1.1 Understand independently the main ideas','By the end of the lesson pupils can listen','Teacher introduces LS 1.1.1 through riddles','Civic Week: RESPONSIBILITY'],
    ['','', 'of familiar contexts','in simple longer texts on familiar topics','and understand the main ideas correctly','and pupils complete a listening quiz',''],
    ['','2.0 Speaking Skills','2.1 Communicate information and ideas','2.1.1 Ask and explain key information','Pupils can ask and explain information','Teacher uses Fan-N-Pick','Civic Week: RESPONSIBILITY'],
    ['','3.0 Reading Skills','3.1 Understand a variety of texts','3.1.1 Understand the main points','Pupils can identify main points','Teacher uses Bubble Map','Civic Week: RESPONSIBILITY'],
    ['','4.0 Writing Skills','4.1 Communicate intelligibly','4.1.1 Explain simple content','Pupils can explain content','Teacher uses short writing task','Civic Week: RESPONSIBILITY'],
    ['','5.0 Literature in Action','5.1 Engage with literary texts','5.1.1 Explain connections','Pupils explain connections','Teacher uses group discussion','Civic Week: RESPONSIBILITY'],
    ['','Language Awareness','Grammar focused lesson','Grammar focused lesson','Pupils identify grammar patterns','Teacher uses Think-Pair-Share','Civic Week: RESPONSIBILITY']
  ],'en')],{subject:'English'});
  assert.equal(result.rows.length,6);
  assert.deepEqual(result.rows.map(row=>row.title),[
    '1.0 Listening Skills','2.0 Speaking Skills','3.0 Reading Skills',
    '4.0 Writing Skills','5.0 Literature in Action','Language Awareness'
  ]);
  assert.ok(result.rows.every(row=>row.week==='M2'));
  assert.match(result.rows[0].sk,/of familiar contexts/);
  assert.match(result.rows[0].sp,/simple longer texts/);
  assert.match(result.rows[0].objective,/understand the main ideas correctly/);
  assert.match(result.rows[0].activity,/listening quiz/);
  assert.equal(result.rows[1].sk,'2.1 Communicate information and ideas');
  assert.equal(result.rows[1].sp,'2.1.1 Ask and explain key information');
});

test('PDF subjek bukan bahasa: blok Standard Kandungan yang bermula semula dipisahkan sebagai perjumpaan',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(9,[
    ['M2','1.0 Listening Skills','1.1 Content A','1.1.1 Standard A','Objective A','Activity A','Notes A'],
    ['','2.0 Speaking Skills','2.1 Content B','2.1.1 Standard B','Objective B','Activity B','Notes B']
  ],'en')],{subject:'Biologi'});
  assert.equal(result.rows.length,2);
  assert.match(result.rows[0].title,/1.0 Listening Skills/);
  assert.match(result.rows[1].title,/2.0 Speaking Skills/);
  assert.equal(result.rows[0].week,'M2');
  assert.equal(result.rows[1].week,'M2');
});


test('PDF English: baris tarikh tanpa minggu dengan MOE Additional Holiday dikesan sebagai rekod cuti',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(11,[
    ['M5','1.0 Listening Skills','1.1 Understand meaning','1.1.1 Understand independently','Pupils understand','Teacher introduces LS','Civic Week'],
    ['01/02 – 05/02','','','','','',''],
    ['08/02 – 12/02','','','','MOE Additional Holiday (Tahun Baharu Cina)','',''],
    ['M6','1.0 Listening Skills','1.1 Understand meaning','1.1.1 Understand independently','Pupils understand','Teacher introduces LS','Civic Week'],
    ['15/02 – 19/02','','','','','','']
  ],'en')],{subject:'English'});

  assert.equal(result.rows.length,3);
  assert.equal(result.rows[1].week,'');
  assert.equal(result.rows[1].dates,'08/02 – 12/02');
  assert.match(result.rows[1].event,/MOE Additional Holiday \(Tahun Baharu Cina\)/i);
  assert.equal(result.rows[2].week,'M6');
  assert.equal(result.rows[2].dates,'15/02 – 19/02');
});

test('PDF standard semua subjek: minggu dan tarikh yang bercantum dipisahkan kepada medan berasingan',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(9,[
    ['M2 11/01/2027 – 15/01/2027','TEMA 1','SK 1','SP 1','Objektif 1','Aktiviti 1','Catatan 1']
  ])]);
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].week,'M2');
  assert.equal(result.rows[0].dates,'11/01/2027 – 15/01/2027');
  assert.equal(result.rows[0].title,'TEMA 1');
});

test('PDF Bahasa Melayu DSKP: setiap baris kemahiran menjadi rekod berasingan seperti English',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(9,[
    ['M2','Mendengar dan Bertutur','1.1 Mendengar','1.1.1 Mengenal pasti maklumat','Objektif mendengar','Aktiviti mendengar','Catatan M2'],
    ['','','daripada pelbagai bahan','dalam pelbagai ujaran','','',''],
    ['','Membaca','2.1 Membaca','2.1.1 Membaca teks','Objektif membaca','Aktiviti membaca','Catatan M2'],
    ['','Menulis','3.1 Menulis','3.1.1 Menulis ayat','Objektif menulis','Aktiviti menulis','Catatan M2'],
    ['','Aspek Seni Bahasa / Aspek Tatabahasa','4.1 Memahami karya','4.1.1 Mengapresiasi karya','Objektif seni bahasa','Aktiviti seni bahasa','Catatan M2'],
    ['','(PKJR) 1. Penggunaan Jalan Raya','(PKJR) 1.1 Risiko','(PKJR) 1.1.1 Mengenal pasti risiko','Objektif PKJR','Aktiviti PKJR','Catatan M2'],
    ['M3','Mendengar dan Bertutur','1.1 Mendengar','1.1.1 Mengenal pasti maklumat','Objektif M3','Aktiviti M3','Catatan M3']
  ])],{subject:'Bahasa Melayu'});
  assert.equal(result.rows.length,6);
  assert.deepEqual(result.rows.slice(0,5).map(row=>row.title),[
    'Mendengar dan Bertutur','Membaca','Menulis',
    'Aspek Seni Bahasa / Aspek Tatabahasa','(PKJR) 1. Penggunaan Jalan Raya'
  ]);
  assert.ok(result.rows.slice(0,5).every(row=>row.week==='M2'));
  assert.equal(result.rows[5].week,'M3');
  assert.match(result.rows[0].sk,/daripada pelbagai bahan/);
});

test('PDF Bahasa Melayu DSKP: sambung tajuk yang terbalut tanpa mencipta rekod palsu',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(9,[
    ['M2','1.0 Kemahiran mendengar dan','1.1 Mendengar dan memahami','1.1.1 Mendengar maklumat','Objektif mendengar','Aktiviti mendengar','Catatan M2'],
    ['','Bertutur','daripada pelbagai bahan','dengan betul','','',''],
    ['','2.0 Kemahiran membaca','2.1 Membaca bahan','2.1.1 Membaca dengan betul','Objektif membaca','Aktiviti membaca','Catatan M2'],
    ['','3.0 Kemahiran menulis','3.1 Menulis ayat','3.1.1 Menulis dengan betul','Objektif menulis','Aktiviti menulis','Catatan M2'],
    ['','4.0 Aspek Seni Bahasa / Aspek','4.1 Memahami karya','4.1.1 Mengapresiasi karya','Objektif seni','Aktiviti seni','Catatan M2'],
    ['','Tatabahasa','4.2 Memahami tatabahasa','4.2.1 Menggunakan tatabahasa','Objektif tatabahasa','Aktiviti tatabahasa','Catatan M2'],
    ['','(PKJR) 1. Penggunaan Jalan Raya','(PKJR) 1.1 Risiko','(PKJR) 1.1.1 Mengenal pasti risiko','Objektif PKJR','Aktiviti PKJR','Catatan M2']
  ])],{subject:'Bahasa Melayu'});

  assert.equal(result.rows.length,5);
  assert.equal(result.rows[0].title,'1.0 Kemahiran mendengar dan Bertutur');
  assert.equal(result.rows[1].title,'2.0 Kemahiran membaca');
  assert.equal(result.rows[2].title,'3.0 Kemahiran menulis');
  assert.equal(result.rows[3].title,'4.0 Aspek Seni Bahasa / Aspek Tatabahasa');
  assert.equal(result.rows[4].title,'(PKJR) 1. Penggunaan Jalan Raya');
});

test('PDF Sains Tingkatan 4: blok Standard Kandungan kedua dalam minggu sama menjadi perjumpaan kedua', async()=>{
  const fixture = JSON.parse(await (await import('node:fs/promises')).readFile(
    new URL('./fixtures/sains-t4-pdf-week2-two-meetings.json',import.meta.url),'utf8'
  ));
  const result = parseStandardRPTPageLayouts([fixture],{startPage:9,subject:'Sains'});
  const week2 = result.rows.filter(row=>row.week==='M2');
  assert.equal(week2.length,2);
  assert.equal(week2[0].dates,'11/01 – 15/01');
  assert.equal(week2[1].dates,'11/01 – 15/01');
  assert.match(week2[0].sk,/^1\.1 Peralatan perlindungan diri/);
  assert.match(week2[1].sk,/^1\.2 Pembuangan bahan sisa/);
  assert.match(week2[0].sp,/1\.1\.1 Menjelaskan/);
  assert.match(week2[1].sp,/1\.2\.1 Menjelaskan/);
  assert.match(week2[0].activity,/kaedah Kuiz/);
  assert.match(week2[1].activity,/kaedah Teka-Teki/);
  assert.equal(week2[0].notes,'Minggu Sivik: BERTANGGUNGJAWAB');
  assert.equal(week2[1].notes,'Minggu Sivik: BERTANGGUNGJAWAB');
});

test('PDF semua subjek: blok SK bernombor baharu memulakan perjumpaan, baris balutan tanpa kod kekal bersama rekod',()=>{
  const result=parseStandardRPTPageLayouts([sevenColumnPage(9,[
    ['M2','1.0 PENGENALAN SAINS','1.1 Sains dan Kehidupan','1.1.1 Menjelaskan maksud sains','Objektif pertama','Aktiviti pertama','Catatan'],
    ['','', 'dan kepentingan sains','dengan contoh','', 'sambungan aktiviti',''],
    ['','1.0 PENGENALAN SAINS','1.2 Makmal Sains','1.2.1 Menjelaskan peraturan makmal','Objektif kedua','Aktiviti kedua','Catatan']
  ])],{subject:'Biologi'});
  const week2=result.rows.filter(row=>row.week==='M2');
  assert.equal(week2.length,2);
  assert.match(week2[0].sk,/dan kepentingan sains/);
  assert.match(week2[0].activity,/sambungan aktiviti/);
  assert.equal(week2[1].sk,'1.2 Makmal Sains');
});
