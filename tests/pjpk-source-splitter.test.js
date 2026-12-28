import test from 'node:test';
import assert from 'node:assert/strict';
import { splitPJPKSourceRow } from '../server/services/pjpk-source-splitter.js';

const separator = '──────────';

test('PJPK gabungan PJ + PK dipecahkan kepada dua rekod dengan kandungan setiap pelajaran', () => {
  const source = {
    week:27,
    dates:'26.07.2027 – 30.07.2027',
    domain:'PJ + PK',
    title:'1. PJ — SEPAK TAKRAW (5)\n2. PK — PEMAKANAN - Kualiti Makanan (2)',
    sk:[
      '1. SEPAK TAKRAW (5)','KEMAHIRAN ASAS SEPAK TAKRAW','1.5 Melakukan kemahiran asas sepak takraw dengan lakuan yang betul.',separator,
      '2. PEMAKANAN - Kualiti Makanan (2)','8.0 PEMAKANAN','8.1 Amalan pemakanan sihat dan selamat'
    ].join('\n'),
    sp:[
      '1. SEPAK TAKRAW (5)','Murid boleh:','1.5.4 Melakukan kemahiran bertahan dalam situasi permainan.',separator,
      '2. PEMAKANAN - Kualiti Makanan (2)','Murid boleh:','8.1.2 Mengaplikasikan cara memilih makanan yang selamat.'
    ].join('\n'),
    activity:[
      '1. SEPAK TAKRAW (5)','JOM BERTAHAN','1) Murid melakukan kemahiran bertahan.','2. Murid bermain sepak takraw.',separator,
      '2. PEMAKANAN - Kualiti Makanan (2)','KESELAMATAN DAN KUALITI MAKANAN','1. Murid mengenal pasti nutrien makanan.'
    ].join('\n'),
    bbmEmkKbat:[
      '1. SEPAK TAKRAW (5)','BBB:','Bola takraw, kon','KBAT: Mengaplikasi',separator,
      '2. PEMAKANAN - Kualiti Makanan (2)','BBB:','Buku teks, buku nota','EMK: Kreativiti dan Inovasi'
    ].join('\n'),
    notes:'Catatan minggu bersama'
  };

  const [pj,pk] = splitPJPKSourceRow(source);
  assert.equal(pj.domain,'PJ');
  assert.equal(pk.domain,'PK');
  assert.equal(pj.title,'SEPAK TAKRAW (5)');
  assert.equal(pk.title,'PEMAKANAN - Kualiti Makanan (2)');
  assert.match(pj.sk,/KEMAHIRAN ASAS SEPAK TAKRAW/);
  assert.doesNotMatch(pj.sk,/8\.0 PEMAKANAN/);
  assert.match(pk.sk,/8\.0 PEMAKANAN/);
  assert.doesNotMatch(pk.sk,/KEMAHIRAN ASAS SEPAK TAKRAW/);
  assert.match(pj.sp,/1\.5\.4/);
  assert.doesNotMatch(pj.sp,/8\.1\.2/);
  assert.match(pk.sp,/8\.1\.2/);
  assert.match(pj.activity,/JOM BERTAHAN/);
  assert.doesNotMatch(pj.activity,/KESELAMATAN DAN KUALITI/);
  assert.match(pk.activity,/KESELAMATAN DAN KUALITI/);
  assert.match(pj.bbmEmkKbat,/Bola takraw/);
  assert.match(pk.bbmEmkKbat,/Buku teks/);
  assert.equal(pj.notes,'Catatan minggu bersama');
  assert.equal(pk.notes,'');
  assert.equal(pj.week,27);
  assert.equal(pk.dates,source.dates);
});

test('PJPK satu baris yang mempunyai dua pelajaran PJ diasingkan sebagai dua rekod PJ', () => {
  const source = {
    domain:'PJ + PJ',
    title:'1. PJ — TARIAN - Zapin (1)\n2. PJ — TARIAN - Ngajat (1)',
    sk:[
      '1. TARIAN - Zapin (1)','PERGERAKAN BERIRAMA','1.2 Melakukan corak pergerakan.',separator,
      '2. TARIAN - Ngajat (1)','PERGERAKAN BERIRAMA','1.2 Melakukan corak pergerakan.'
    ].join('\n'),
    sp:[
      '1. TARIAN - Zapin (1)','1.2.1 Mereka cipta pergerakan Zapin.',separator,
      '2. TARIAN - Ngajat (1)','1.2.3 Mereka cipta pergerakan Ngajat.'
    ].join('\n'),
    activity:[
      '1. TARIAN - Zapin (1)','PERGERAKAN KREATIF','1) Murid menonton video.',separator,
      '2. TARIAN - Ngajat (1)','TABOH NGAJAT','1) Murid menonton video.'
    ].join('\n'),
    bbmEmkKbat:[
      '1. TARIAN - Zapin (1)','BBB: LCD, kon','KBAT: Mengaplikasi',separator,
      '2. TARIAN - Ngajat (1)','BBB: LCD, wisel','KBAT: Mengaplikasi'
    ].join('\n')
  };
  const [first,second] = splitPJPKSourceRow(source);
  assert.equal(first.domain,'PJ');
  assert.equal(second.domain,'PJ');
  assert.equal(first.title,'TARIAN - Zapin (1)');
  assert.equal(second.title,'TARIAN - Ngajat (1)');
  assert.match(first.sp,/Zapin/);
  assert.doesNotMatch(first.sp,/Ngajat/);
  assert.match(second.sp,/Ngajat/);
  assert.doesNotMatch(second.sp,/Zapin/);
});

test('PJPK rekod biasa dengan satu pelajaran tidak disentuh', () => {
  const source = { domain:'PJ', title:'REKREASI - Dodgeball (1)', sk:'1.9 Rekreasi', sp:'1.9.2 Melakukan kemahiran', activity:'Permainan dodgeball' };
  const result = splitPJPKSourceRow(source);
  assert.equal(result.length,1);
  assert.deepEqual(result[0],source);
});

test('PJPK data bernombor aktiviti tidak dianggap sebagai pelajaran kedua tanpa heading tajuk sepadan', () => {
  const source = {
    domain:'PJ + PK',
    title:'1. PJ — TENNIS (1)\n2. PK — PEERS (1)',
    activity:'1. TENNIS (1)\n1) Pemanasan badan.\n2) Murid berlatih servis.\n2. PEERS (1)\n1) Perbincangan.'
  };
  const [pj,pk] = splitPJPKSourceRow(source);
  assert.match(pj.activity,/Pemanasan badan/);
  assert.doesNotMatch(pj.activity,/Perbincangan/);
  assert.match(pk.activity,/Perbincangan/);
});

test('hasil pecahan PJ + PK masuk ke baris PJ dan PK yang betul pada layout template', async () => {
  const { splitPJPKRecordsByLesson } = await import('../server/services/pjpk-row-layout.js');
  const source = {
    domain:'PJ + PK',
    title:'1. PJ — Bola Jaring (1)\n2. PK — Pemakanan (1)',
    sk:'1. Bola Jaring\n1.1 Kemahiran bola jaring\n──────────\n2. Pemakanan (1)\n2.1 Amalan pemakanan sihat'
  };
  const [pjRecords,pkRecords] = splitPJPKRecordsByLesson(splitPJPKSourceRow(source));
  assert.equal(pjRecords.length,1);
  assert.equal(pkRecords.length,1);
  assert.equal(pjRecords[0].title,'Bola Jaring (1)');
  assert.equal(pkRecords[0].title,'Pemakanan (1)');
});

test('medan gabungan yang tidak mempunyai sempadan jelas dikekalkan dan ditandakan untuk semakan', () => {
  const source = {
    domain:'PJ + PK',
    title:'1. PJ — Bola Jaring (1)\n2. PK — Pemakanan (1)',
    sp:'SP PJ dan SP PK bercampur tanpa tajuk pemisah',
    notes:'Catatan umum minggu'
  };
  const [first,second] = splitPJPKSourceRow(source);
  assert.equal(first.sp,source.sp);
  assert.equal(second.sp,'');
  assert.ok(first.sourcePJPKUnsplitFields.includes('sp'));
  assert.ok(second.sourcePJPKUnsplitFields.includes('sp'));
  assert.equal(first.notes,'Catatan umum minggu');
  assert.equal(second.notes,'');
});


test('PJPK sumber berhenti pada jadual ringkasan ASPEK/BIDANG/BILANGAN JAM', async () => {
  const { isPJPKSummaryHeaderRow } = await import('../server/services/pjpk-row-layout.js');
  assert.equal(isPJPKSummaryHeaderRow(['ASPEK','BIDANG','SUB BIDANG','BILANGAN JAM']),true);
  assert.equal(isPJPKSummaryHeaderRow(['MINGGU','TARIKH','PERKARA','PJ / PK','TAJUK']),false);
});
