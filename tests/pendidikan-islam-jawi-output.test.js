import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDocxDocumentXml } from '../server/services/docx-document-xml.js';
import { buildRPTPrintDocument } from '../client/src/rpt-print-layout.js';

const headers=['ميڠݢو','تاجوق / تيما','ستندرد كاندوڠن','ستندرد ڤمبالجرن','أوبجيكتيف','چادڠن اكتيۏيتي','چاتنت'];
const preview={
  title:'رنچڠن ڤڠاجرن تاهونن 2027',subtitle:'Pendidikan Islam · Tingkatan 2',school:'NAMA SEKOLAH: Sekolah Contoh',subjectInfo:'Pendidikan Islam',
  layoutType:'PENDIDIKAN_ISLAM_JAWI',headers,columnWidths:[16,27,26,30,30,34,24],
  rows:[
    {rowNumber:6,cells:['M2\n11/01/2027 – 15/01/2027','القرءان','حفظن دان باچاءن ايات','ممباچ دڠن تجويد','موريد بوليه','ݢورو ممباچ','BERTANGGUNGJAWAB'],rowSpan:2,rowSpanColumns:[{index:0,rowSpan:2}]},
    {rowNumber:7,cells:['','حديث','كفهمن دان باچاءن حديث','حديث ممباچ دڠن بتول','موريد ممهمي','موريد ممباچ','BERTANGGUNGJAWAB'],continuation:true,weekOnlyContinuation:true,continuationColumns:[0],rowSpan:1,rowSpanColumns:[]}
  ]
};

test('Cetak/PDF Pendidikan Islam menggunakan jadual RTL dan header Jawi sahaja',()=>{
  const html=buildRPTPrintDocument({preview,plan:{subject:'Pendidikan Islam',level:2,targetYear:2027}});
  assert.match(html,/rpt-table-rtl/);
  for(const header of headers) assert.ok(html.includes(header));
  assert.match(html,/القرءان/);
  assert.match(html,/حديث/);
  assert.doesNotMatch(html,/STANDARD KANDUNGAN/);
});

test('DOCX Pendidikan Islam mengekalkan arah RTL dan merge minggu sahaja',()=>{
  const xml=buildDocxDocumentXml({preview,plan:{subject:'Pendidikan Islam',level:2,targetYear:2027},settings:{schoolName:'Sekolah Contoh'}});
  assert.match(xml,/<w:bidiVisual\/>/);
  assert.match(xml,/<w:rtl\/>/);
  for(const header of headers) assert.ok(xml.includes(header));
  assert.equal((xml.match(/<w:vMerge w:val="restart"\/>/g)||[]).length,1);
  assert.equal((xml.match(/<w:vMerge w:val="continue"\/>/g)||[]).length,1);
});
