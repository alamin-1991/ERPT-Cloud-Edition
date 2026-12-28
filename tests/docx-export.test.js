import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildDocxDocumentXml, DOCX_LAYOUT } from '../server/services/docx-document-xml.js';

function standardPdfPreview() {
  return {
    layoutType: 'STANDARD_PDF',
    title: 'RANCANGAN PENGAJARAN TAHUNAN',
    subtitle: 'KSSM · TAHUN 2027',
    school: 'NAMA SEKOLAH: SMK CONTOH',
    headers: ['MINGGU','TARIKH','TEMA / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','OBJEKTIF','CADANGAN AKTIVITI','KOMPETENSI','CATATAN'],
    rows: [
      { cells: ['M2','11/01/2027 – 15/01/2027','Tema 1','1.1 Asas','1.1.1 SP pertama','Objektif pertama','Aktiviti pertama','Kompetensi pertama','Catatan pertama'], rowSpanColumns: [{ index:0, rowSpan:2 }] },
      { cells: ['','11/01/2027 – 15/01/2027','Tema 1','1.2 Kaedah','1.2.1 SP kedua','Objektif kedua','Aktiviti kedua','Kompetensi kedua','Catatan kedua'], continuation:true, weekOnlyContinuation:true, standardPdfMeetingContinuation:true, continuationColumns:[0,1] }
    ]
  };
}

test('DOCX uses landscape A4 page geometry and includes a styled cover, RPT table and approval page', () => {
  const xml = buildDocxDocumentXml({
    preview: standardPdfPreview(),
    plan: { subject:'Biologi', level:4, targetYear:2027 },
    settings: { schoolName:'SMK CONTOH' }
  });
  assert.match(xml, /w:orient="landscape"/);
  assert.match(xml, /w:w="16838" w:h="11906"/);
  assert.match(xml, /RANCANGAN PENGAJARAN TAHUNAN/);
  assert.match(xml, /Biologi/);
  assert.match(xml, /PENGESAHAN/);
  assert.match(xml, /SMK CONTOH/);
});

test('DOCX standard PDF meeting rows merge only MINGGU and repeat TARIKH in the second meeting', () => {
  const xml = buildDocxDocumentXml({
    preview: standardPdfPreview(),
    plan: { subject:'Biologi', level:4, targetYear:2027 }
  });
  const merges = [...xml.matchAll(/<w:vMerge w:val="(restart|continue)"\/>/g)].map(match => match[1]);
  assert.deepEqual(merges, ['restart','continue']);
  assert.match(xml, /11\/01\/2027 – 15\/01\/2027/);
  assert.match(xml, /1\.2 Kaedah/);
  assert.match(xml, /1\.2\.1 SP kedua/);
  assert.match(xml, /Objektif kedua/);
  assert.match(xml, /Catatan kedua/);
  assert.match(xml, /<w:tblHeader w:val="true"\/>/);
});

test('DOCX PJPK continuation skips only the already-merged MINGGU and TARIKH cells', () => {
  const preview = {
    title:'RANCANGAN PENGAJARAN TAHUNAN',
    subtitle:'PJPK · TINGKATAN 1 · 2027',
    headers:['MINGGU','TARIKH','PERKARA','PJ / PK','TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','AKTIVITI','BBM / EMK / KBAT','CATATAN'],
    rows:[
      {cells:['2','11.01.2027 – 15.01.2027','1.0 ASAS PERGERAKAN','PJ','1.1 Pergerakan Berirama','1.0 Asas Pergerakan','K1.1.1 SP pertama','Joget dan Sumazau','Buku teks','Kompetensi'],rowSpan:2},
      {cells:['','','','PJ','1.1 Pergerakan Berirama (Sambungan)','1.0 Asas Pergerakan','K1.1.2 SP kedua','Aktiviti perjumpaan kedua','Buku teks',''],continuation:true,continuationColumns:[0,1]}
    ]
  };
  const xml = buildDocxDocumentXml({ preview, plan:{subject:'PJPK',level:1,targetYear:2027} });
  const merges = [...xml.matchAll(/<w:vMerge w:val="(restart|continue)"\/>/g)].map(match=>match[1]);
  assert.deepEqual(merges,['restart','restart','continue','continue']);
  assert.match(xml,/PJ \/ PK/);
  assert.match(xml,/1\.1 Pergerakan Berirama \(Sambungan\)/);
  assert.match(xml,/K1\.1\.2 SP kedua/);
  assert.match(xml,/Aktiviti perjumpaan kedua/);
});

test('DOCX covers curriculum calendar when preview provides it', () => {
  const preview = standardPdfPreview();
  preview.calendar = {
    title:'TAKWIM PERSEKOLAHAN 2027',
    year:2027,
    entries:[{ week:'M1', dates:'4/1 – 8/1', note:'', shaded:false }],
    left:[{ week:'M1', dates:'4/1 – 8/1', note:'', shaded:false }],
    right:[]
  };
  const xml = buildDocxDocumentXml({ preview, plan:{ subject:'Biologi', level:4, targetYear:2027 } });
  assert.match(xml, /TAKWIM PERSEKOLAHAN 2027/);
  assert.match(xml, /CUTI \/ CATATAN/);
});

test('DOCX layout constants describe A4 landscape in twips', () => {
  assert.equal(DOCX_LAYOUT.orientation, 'landscape');
  assert.ok(DOCX_LAYOUT.pageWidth > DOCX_LAYOUT.pageHeight);
});


test('Paparan RPT menyediakan tindakan Muat Turun Word dan backend mempunyai endpoint DOCX', () => {
  const app = fs.readFileSync(new URL('../client/src/App.jsx', import.meta.url), 'utf8');
  const server = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
  assert.match(app, /Muat Turun Word \(\.docx\)/);
  assert.match(app, /exportFile\('docx'\)/);
  assert.match(server, /app\.get\('\/api\/plans\/:id\/export\/docx'/);
  assert.match(server, /application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document/);
});
