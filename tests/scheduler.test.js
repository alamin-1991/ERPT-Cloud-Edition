import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getInstructionWeek, applyCalendarSchedule, buildGeneratedRecords } from '../server/services/scheduler.js';

const here=path.dirname(fileURLToPath(import.meta.url));
const calendar=JSON.parse(fs.readFileSync(path.join(here,'../server/data/takwim-johor-2027.json'),'utf8'));
const teachingCalendar={year:2027,weeks:Array.from({length:10},(_,index)=>({week:index+1,start:`W${index+1}-START`,end:`W${index+1}-END`,schoolDays:5}))};

 test('takwim seed mengandungi 44 minggu dan 4 sela cuti',()=>{
  assert.equal(calendar.weeks.length,44);
  assert.equal(calendar.termBreaks.length,4);
  assert.equal(calendar.publicHolidays.length,16);
});

test('minggu sifar hari dikenal pasti dalam takwim sasaran',()=>{
  assert.equal(getInstructionWeek(calendar,6).week,7);
  assert.equal(getInstructionWeek(calendar,19).week,20);
  assert.equal(getInstructionWeek(calendar,5).week,5);
});

test('semua sumber dipadankan semula mengikut turutan minggu pengajaran sasaran',()=>{
  const target={year:2027,weeks:[
    {week:1,start:'04.01.2027',end:'08.01.2027',schoolDays:5},
    {week:2,start:'11.01.2027',end:'15.01.2027',schoolDays:5},
    {week:3,start:'18.01.2027',end:'22.01.2027',schoolDays:0},
    {week:4,start:'25.01.2027',end:'29.01.2027',schoolDays:5},
    {week:5,start:'01.02.2027',end:'05.02.2027',schoolDays:5}
  ]};
  const rows=[1,2,3,7].map(week=>({week,originalWeek:week,dates:'2026 source date',title:`Topik ${week}`}));
  const scheduled=applyCalendarSchedule(rows,target);
  assert.deepEqual(scheduled.map(row=>row.week),[1,2,4,5]);
  assert.equal(scheduled[3].sourceWeek,7);
  assert.equal(scheduled[3].targetDates,'01.02.2027 – 05.02.2027');
  assert.equal(scheduled[3].dates,'2026 source date');
});

test('cuti dalam RPT lama dibuang dan topik selepas cuti dimampatkan ke takwim sasaran',()=>{
  const result=buildGeneratedRecords({
    processMode:'previous',level:3,subject:'Geografi',calendar:teachingCalendar,
    directRecords:[
      {id:'m1',week:1,title:'Program pembukaan'},
      {id:'m2',week:2,title:'Tajuk 1',sp:'1.1.1 SP 1'},
      {id:'m3',week:3,title:'Tajuk 2',sp:'1.1.2 SP 2'},
      {id:'old-holiday',week:6,event:'CUTI PENGGAL 1 – 2026'},
      {id:'m7',week:7,title:'Tajuk selepas cuti',sp:'1.2.1 SP 3',dates:'2026-02-22'}
    ]
  });
  assert.equal(result.records.some(row=>row.id==='old-holiday'),false);
  assert.equal(result.records.find(row=>row.id==='m7').week,4);
  assert.equal(result.records.find(row=>row.id==='m7').targetDates,'W4-START – W4-END');
  assert.ok(result.warnings.some(message=>message.includes('1 rekod cuti')));
});

test('RPT tahun semasa juga menggunakan tarikh takwim sasaran, bukan tarikh sumber',()=>{
  const result=buildGeneratedRecords({processMode:'current',level:3,subject:'Geografi',calendar:teachingCalendar,directRecords:[
    {id:'a',week:6,dates:'01.02.2027 – 05.02.2027',title:'Kandungan kekal'}
  ]});
  assert.equal(result.records[0].week,6);
  assert.equal(result.records[0].targetDates,'W6-START – W6-END');
  assert.equal(result.records[0].dates,'01.02.2027 – 05.02.2027');
  assert.equal(result.records[0].moved,false);
});

test('RPT tahun sebelumnya melangkau minggu sasaran tanpa hari persekolahan',()=>{
  const result=buildGeneratedRecords({processMode:'previous',level:3,subject:'Geografi',calendar,directRecords:[
    {id:'m1',week:1,title:'Topik 1'},
    {id:'m2',week:2,title:'Topik 2'},
    {id:'m3',week:3,title:'Topik 3'},
    {id:'m4',week:4,title:'Topik 4'},
    {id:'m5',week:5,title:'Topik 5'},
    {id:'old-holiday',week:6,event:'CUTI TAMBAHAN KPM – 2026'},
    {id:'m7',week:7,title:'Topik selepas cuti'}
  ]});
  const last=result.records.find(row=>row.id==='m7');
  assert.equal(last.week,7);
  assert.equal(last.sourceWeek,7);
  assert.equal(last.targetDates,calendar.weeks.find(week=>week.week===7).start+' – '+calendar.weeks.find(week=>week.week===7).end);
  assert.equal(result.records.some(row=>row.id==='old-holiday'),false);
});

test('baris dengan tarikh sumber tidak lengkap dikekalkan dan dijadualkan semula',()=>{
  const result=buildGeneratedRecords({level:3,subject:'Sejarah',calendar:teachingCalendar,directRecords:[
    {id:'single-date',week:2,dates:'11.01.2026',title:'Rekod sah walaupun tarikh lama tidak lengkap',sp:'SP sah'}
  ]});
  assert.equal(result.records.length,1);
  assert.equal(result.records[0].id,'single-date');
  assert.equal(result.records[0].targetDates,'W1-START – W1-END');
});

test('Tingkatan 1 hanya memindahkan maklumat jika tajuk dan subtajuk sepadan tepat',()=>{
  const result=buildGeneratedRecords({
    level:1,subject:'Geografi',calendar,
    baseRecords:[{id:'b1',title:'Arah',subTitle:'Arah Mata Angin',week:1,sk:'SK 1',sp:'SP 1'}],
    previousRecords:[{id:'p1',title:'Arah',subTitle:'Arah Mata Angin',activity:'Aktiviti lama',bbm:'Kompas'}]
  });
  assert.equal(result.records[0].activity,'Aktiviti lama');
  assert.equal(result.records[0].bbmEmkKbat,'BBM: Kompas');
  const noMatch=buildGeneratedRecords({
    level:1,subject:'Geografi',calendar,
    baseRecords:[{id:'b1',title:'Arah',subTitle:'Arah Mata Angin',week:1}],
    previousRecords:[{id:'p1',title:'Arah',subTitle:'Kompas',activity:'Jangan pindah'}]
  });
  assert.equal(noMatch.records[0].activity,'');
  assert.equal(noMatch.records[0].transferStatus,'NO_EXACT_MATCH');
});

test('Tingkatan 2 hingga 5 menggunakan sumber DIRECT tanpa mereka kandungan dan memulihkan cuti takwim sasaran',()=>{
  const result=buildGeneratedRecords({level:3,subject:'Sejarah',calendar,directRecords:[{id:'x',week:1,title:'Kandungan asal',sp:'SP asal'}]});
  const lesson=result.records.find(record=>record.id==='x');
  assert.ok(lesson);
  assert.equal(lesson.title,'Kandungan asal');
  assert.equal(lesson.sp,'SP asal');
  assert.ok(result.records.some(record=>record.targetCalendarEvent && /THAIPUSAM/i.test(`${record.event||''} ${record.notes||''}`)));
  assert.ok(result.records.some(record=>record.targetCalendarEvent && /CUTI PENGGAL I/i.test(record.event||'')));
  assert.ok(result.records.some(record=>record.targetCalendarEvent && /CUTI AKHIR PERSEKOLAH/i.test(record.event||'')));
  assert.equal(result.records.some(record=>record.id==='old-holiday'),false);
});

test('cuti RPT sumber lama dibuang, tetapi cuti takwim tahun sasaran dibina semula',()=>{
  const target={year:2027,weeks:[
    {week:1,start:'04.01.2027',end:'08.01.2027',schoolDays:4,holidayRaw:'05.01.2027 : CUTI UMUM SASARAN'},
    {week:2,start:'11.01.2027',end:'15.01.2027',schoolDays:0,holidayRaw:'11-15.01.2027 : CUTI PENGGAL'}
  ],termBreaks:[{startRaw:'16.01.2027',endRaw:'20.01.2027',holidayRaw:'CUTI PERTENGAHAN TAHUN 2027',type:'TERM_BREAK'}],publicHolidays:[]};
  const result=buildGeneratedRecords({processMode:'previous',level:3,subject:'Geografi',calendar:target,directRecords:[
    {id:'lesson',week:1,title:'Topik sumber tahun lepas',sp:'SP 1'},
    {id:'old-cut',week:2,event:'CUTI PENGGAL 2026'}
  ]});
  assert.equal(result.records.some(record=>record.id==='old-cut'),false);
  assert.ok(result.records.some(record=>record.targetCalendarEvent && /CUTI UMUM SASARAN/i.test(record.notes||'')));
  assert.ok(result.records.some(record=>record.targetCalendarEvent && /CUTI PENGGAL/i.test(record.event||'')));
  assert.ok(result.records.some(record=>record.targetCalendarEvent && /CUTI PERTENGAHAN TAHUN 2027/i.test(record.event||'')));
  assert.ok(result.records.some(record=>record.id==='lesson' && record.title==='Topik sumber tahun lepas'));
});

test('perubahan minggu manual dalam editor digunakan semasa penjadualan',()=>{
  const result=buildGeneratedRecords({level:3,subject:'Geografi',calendar:teachingCalendar,directRecords:[
    {id:'manual-week',originalWeek:7,week:4,manualWeekOverride:true,title:'Topik dipinda'}
  ]});
  assert.equal(result.records[0].sourceWeek,4);
  assert.equal(result.records[0].week,1);
});

test('takwim tahun sasaran mengekalkan cuti separa minggu, minggu tanpa sekolah dan semua cuti penggal',()=>{
  const result=buildGeneratedRecords({
    processMode:'previous',level:3,subject:'Geografi',calendar,
    directRecords:[{id:'lesson',week:1,title:'Topik sumber',sp:'SP 1'}]
  });
  const targetEvents=result.records.filter(record=>record.targetCalendarEvent);
  const byWeek=week=>targetEvents.find(record=>Number(record.targetCalendarWeek ?? record.week)===week);
  const weekText=week=>`${byWeek(week)?.event||''} ${byWeek(week)?.notes||''}`;
  assert.match(weekText(3),/THAIPUSAM/i);
  assert.match(weekText(5),/CUTI TBC/i);
  assert.match(weekText(6),/CUTI TBC|AWAL RAMADHAN/i);
  assert.match(weekText(11),/SULTAN JOHOR/i);
  assert.match(weekText(19),/HARI RAYA KORBAN|HARI WESAK/i);
  assert.match(weekText(20),/KEPUTERAAN AGONG/i);
  assert.match(weekText(30),/MAULIDUL RASUL/i);
  assert.match(weekText(33),/HARI MALAYSIA/i);
  assert.match(weekText(39),/DEEPAVALI/i);
  assert.equal(targetEvents.filter(record=>record.week==null).length,4);
  assert.ok(targetEvents.some(record=>record.week===6 && Number(record.targetCalendarWeek)===6));
  assert.ok(targetEvents.some(record=>record.week===19 && Number(record.targetCalendarWeek)===19));
  assert.ok(targetEvents.some(record=>/CUTI PENGGAL I/i.test(record.event||'')));
  assert.ok(targetEvents.some(record=>/CUTI PERTENGAHAN TAHUN/i.test(record.event||'')));
  assert.ok(targetEvents.some(record=>/CUTI PENGGAL II/i.test(record.event||'')));
  assert.ok(targetEvents.some(record=>/CUTI AKHIR PERSEKOLAH/i.test(record.event||'')));
  assert.equal(result.warnings.some(message=>/belum dapat dipadankan dengan minggu/i.test(message)),false);
});


test('RPT tahun sasaran tidak membuang cuti sumber tahun yang sama dan minggu selepasnya tidak dianjak',()=>{
  const result=buildGeneratedRecords({
    processMode:'current',sourceYear:2027,targetYear:2027,level:3,subject:'Geografi',calendar,
    directRecords:[
      {id:'m5',week:5,title:'Topik minggu 5',sp:'SP 5'},
      {id:'same-year-holiday',week:6,event:'08-12.02.2027 : CUTI KHAS SEKOLAH 2027'},
      {id:'m7',week:7,title:'Topik minggu 7',sp:'SP 7'}
    ]
  });
  const m7=result.records.find(record=>record.id==='m7');
  assert.equal(m7.week,7);
  assert.equal(m7.targetDates,calendar.weeks.find(week=>week.week===7).start+' – '+calendar.weeks.find(week=>week.week===7).end);
  assert.equal(result.records.some(record=>record.id==='same-year-holiday'),false);
  assert.ok(result.records.some(record=>record.targetCalendarEvent && record.week===6 && Number(record.targetCalendarWeek)===6 && /CUTI KHAS SEKOLAH 2027/i.test(record.event||'')));
});

test('RPT tahun sebelumnya hanya membuang cuti sumber lama dan kekalkan cuti takwim sasaran',()=>{
  const result=buildGeneratedRecords({
    processMode:'previous',sourceYear:2026,targetYear:2027,level:3,subject:'Geografi',calendar,
    directRecords:[
      {id:'lesson',week:1,title:'Topik tahun lepas',sp:'SP 1'},
      {id:'old-holiday',week:2,event:'CUTI PENGGAL I TAHUN 2026'}
    ]
  });
  assert.equal(result.records.some(record=>record.id==='old-holiday'),false);
  assert.ok(result.records.some(record=>record.targetCalendarEvent && record.week===6 && Number(record.targetCalendarWeek)===6 && /CUTI TBC|AWAL RAMADHAN/i.test(record.event||'')));
  assert.ok(result.records.some(record=>record.targetCalendarEvent && record.week===19 && Number(record.targetCalendarWeek)===19 && /HARI RAYA KORBAN|HARI WESAK/i.test(record.event||'')));
  assert.ok(result.records.some(record=>record.targetCalendarEvent && record.week===null && /CUTI PENGGAL I/i.test(record.event||'')));
});

test('cuti nama khas bertarikh pada RPT lama dikenal pasti tanpa membuang frasa PdP yang mengandungi perkataan cuti',()=>{
  const result=buildGeneratedRecords({
    processMode:'previous',sourceYear:2026,targetYear:2027,level:3,subject:'Geografi',calendar,
    directRecords:[
      {id:'old-thaipusam',week:3,event:'22.01.2026 : HARI THAIPUSAM'},
      {id:'old-custom-holiday',week:4,event:'CUTI KHAS SEKOLAH 2026'},
      {id:'lesson',week:5,title:'Aktiviti selepas cuti umum',sp:'SP 5'}
    ]
  });
  assert.equal(result.records.some(record=>record.id==='old-thaipusam'||record.id==='old-custom-holiday'),false);
  assert.ok(result.records.some(record=>record.id==='lesson'));
});
