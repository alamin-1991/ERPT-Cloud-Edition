import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEnglishWeekBlocks } from '../server/services/english-output-layout.js';

test('English keeps each skill as an individual row in source order', () => {
  const blocks = buildEnglishWeekBlocks([
    { id:'l', week:2, rowIndex:1, skill:'1.0 Listening' },
    { id:'s', week:2, rowIndex:2, skill:'2.0 Speaking' },
    { id:'r', week:2, rowIndex:3, skill:'3.0 Reading' },
    { id:'w', week:2, rowIndex:4, skill:'4.0 Writing' }
  ], { year:2027, weeks:[{week:2,start:'11.01.2027',end:'15.01.2027'}] });
  assert.equal(blocks.length,1);
  assert.equal(blocks[0].week,2);
  assert.equal(blocks[0].dates,'11.01.2027 – 15.01.2027');
  assert.deepEqual(blocks[0].rows.map(row=>row.record.skill),[
    '1.0 Listening','2.0 Speaking','3.0 Reading','4.0 Writing'
  ]);
});

test('full-week target-calendar closure is retained even when legacy week is null', () => {
  const blocks = buildEnglishWeekBlocks([
    { id:'holiday', week:null, originalWeek:null, targetCalendarWeek:6, targetCalendarEvent:true, event:'CUTI TBC / AWAL RAMADHAN' }
  ], { year:2027, weeks:[{week:6,start:'08.02.2027',end:'12.02.2027',schoolDays:0}] });
  assert.equal(blocks.length,1);
  assert.equal(blocks[0].week,6);
  assert.equal(blocks[0].dates,'08.02.2027 – 12.02.2027');
  assert.equal(blocks[0].rows.length,1);
  assert.equal(blocks[0].rows[0].eventOnly,true);
  assert.equal(blocks[0].eventText,'CUTI TBC / AWAL RAMADHAN');
});

test('same target-week dates override old source dates', () => {
  const blocks = buildEnglishWeekBlocks([
    { id:'skill', week:6, dates:'08.02.2026 – 12.02.2026', skill:'Listening' }
  ], { year:2027, weeks:[{week:6,start:'08.02.2027',end:'12.02.2027'}] });
  assert.equal(blocks[0].dates,'08.02.2027 – 12.02.2027');
});

test('English inserts all unnumbered target-calendar term breaks between their dated academic weeks', async () => {
  const fs = await import('node:fs');
  const { ensureTargetCalendarEventRecords } = await import('../server/services/target-calendar-events.js');
  const calendar = JSON.parse(fs.readFileSync(new URL('../server/data/takwim-johor-2027.json', import.meta.url), 'utf8'));
  const enriched = ensureTargetCalendarEventRecords([
    { id:'m19', week:19, targetDates:'17.05.2027 – 21.05.2027', skill:'Holiday week' },
    { id:'m20', week:20, targetDates:'07.06.2027 – 11.06.2027', skill:'1.0 Listening' }
  ], calendar);
  const blocks = buildEnglishWeekBlocks(enriched, calendar);
  const breaks = blocks.filter(block => block.termBreak);
  assert.equal(breaks.length, 4, 'tiga cuti penggal dan cuti akhir persekolahan mesti dimasukkan');
  assert.deepEqual(breaks.map(block => block.dates), [
    '06.03.2027 – 14.03.2027',
    '22.05.2027 – 06.06.2027',
    '28.08.2027 – 05.09.2027',
    '04.12.2027 – 31.12.2027'
  ]);
  const index19 = blocks.findIndex(block => block.week === 19);
  const indexBreak = blocks.findIndex(block => block.termBreak && /CUTI PERTENGAHAN TAHUN/i.test(block.eventText));
  const index20 = blocks.findIndex(block => block.week === 20);
  assert.ok(index19 >= 0 && indexBreak > index19 && index20 > indexBreak,
    'CUTI PERTENGAHAN TAHUN mesti berada selepas Minggu 19 dan sebelum Minggu 20');
  assert.equal(blocks[indexBreak].weekLabel, '—');
  assert.equal(blocks[indexBreak].rows.length, 1);
  assert.equal(blocks[indexBreak].rows[0].termBreak, true);
});


test('source-only programme row remains visible as an event block, not a blank teaching row', () => {
  const blocks = buildEnglishWeekBlocks([
    { id:'orientation', week:1, rowIndex:1, dates:'04.01.2027 – 08.01.2027', event:'PROGRAM MINGGU PERTAMA PERSEKOLAHAN' },
    { id:'lesson', week:2, rowIndex:2, dates:'11.01.2027 – 15.01.2027', title:'1.0 Mendengar', sk:'1.1 SK', sp:'1.1.1 SP' }
  ], { year:2027, weeks:[
    {week:1,start:'04.01.2027',end:'08.01.2027'},
    {week:2,start:'11.01.2027',end:'15.01.2027'}
  ] });
  const orientation = blocks.find(block=>block.week===1);
  assert.ok(orientation);
  assert.equal(orientation.lessons.length,0);
  assert.equal(orientation.rows.length,1);
  assert.equal(orientation.rows[0].record,null);
  assert.equal(orientation.eventText,'PROGRAM MINGGU PERTAMA PERSEKOLAHAN');
});
