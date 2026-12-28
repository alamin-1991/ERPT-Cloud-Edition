import * as XLSX from 'xlsx';

const txt = v => v === null || v === undefined ? '' : String(v).trim();
const norm = v => txt(v).toUpperCase().replace(/\s+/g,' ').trim();
const dateText = v => {
  if (v instanceof Date) return XLSX.SSF.format('dd.mm.yyyy',v);
  return txt(v);
};

function findHeader(matrix, required) {
  for (let i=0;i<Math.min(matrix.length,20);i++) {
    const row=(matrix[i]||[]).map(norm);
    if(required.every(x=>row.some(cell=>cell===x||cell.includes(x)))) return i;
  }
  return -1;
}

export function parseCalendarWorkbook(buffer, fileName='Takwim.xlsx') {
  const workbook=XLSX.read(buffer,{type:'buffer',cellDates:true,cellFormula:false,raw:false});
  const weekSheet=workbook.Sheets['TAKWIM MINGGUAN JOHOR'];
  const holidaySheet=workbook.Sheets['CUTI UMUM JOHOR'];
  if(!weekSheet||!holidaySheet) throw new Error('Fail takwim mesti mempunyai helaian TAKWIM MINGGUAN JOHOR dan CUTI UMUM JOHOR.');
  const weekMatrix=XLSX.utils.sheet_to_json(weekSheet,{header:1,defval:'',raw:false,blankrows:false});
  const headerIndex=findHeader(weekMatrix,['MINGGU','MULA','HINGGA','CUTI','HARI']);
  if(headerIndex<0) throw new Error('Header takwim mingguan tidak dikenal pasti.');
  const weeks=[],termBreaks=[];
  let lastWeek=0;
  weekMatrix.slice(headerIndex+1).forEach((row,index)=>{
    const sourceRow=headerIndex+index+2;
    const a=row[0],start=dateText(row[1]),end=dateText(row[2]),holiday=txt(row[3]),days=Number(row[4]||0),cumulative=row[5];
    if(!start||!end) return;
    const explicit=Number(a);
    if(!Number.isFinite(explicit)||!a||String(a).startsWith('=')) {
      if(!a||String(a).startsWith('=')) {
        if(!a) {
          termBreaks.push({sourceRow,startRaw:start,endRaw:end,holidayRaw:holiday,days,type:/CUTI PENGGAL|CUTI PERTENGAHAN/i.test(holiday)?'TERM_BREAK':'SCHOOL_BREAK'});
          return;
        }
        lastWeek += 1;
      } else return;
    } else lastWeek=explicit;
    weeks.push({week:lastWeek,start,end,holidayRaw:holiday,schoolDays:days,cumulativeSchoolDays:Number.isFinite(Number(cumulative))?Number(cumulative):null,sourceRow,status:days===0?'NO_SCHOOL':days<5?'PARTIAL':'SCHOOL'});
  });
  if(!weeks.length) throw new Error('Tiada minggu akademik dijumpai dalam fail takwim.');

  const holidayMatrix=XLSX.utils.sheet_to_json(holidaySheet,{header:1,defval:'',raw:false,blankrows:false});
  const holidayHeader=findHeader(holidayMatrix,['BIL','PERKARA','TARIKH','HARI','JUMLAH HARI']);
  if(holidayHeader<0) throw new Error('Header cuti umum tidak dikenal pasti.');
  const publicHolidays=[],schoolEventsSuggested=[];
  let section='PUBLIC_HOLIDAY';
  let sourceSummary={};
  holidayMatrix.slice(holidayHeader+1).forEach((row,index)=>{
    const sourceRow=holidayHeader+index+2;
    const first=txt(row[0]),name=txt(row[1]),dateRaw=dateText(row[2]),dayCode=txt(row[3]),days=Number(row[4]||0),noteRaw=txt(row[5]);
    if(/CUTI PERISTIWA/i.test(first)||/CUTI PERISTIWA/i.test(name)){section='SCHOOL_EVENT';return;}
    if(/JUMLAH HARI CUTI UMUM/i.test(name)) sourceSummary.publicHolidayTotal=Number(row[4]||0);
    if(/JUMLAH HARI CUTI PERISTIWA/i.test(name)) sourceSummary.schoolEventSuggestedTotal=Number(row[4]||0);
    if(/JUMLAH HARI KESELURUHAN CUTI UMUM DAN CUTI PERISTIWA/i.test(name)) sourceSummary.totalHolidayAndEvents=Number(row[4]||0);
    if(name && /BIL HARI AKADEMIK KALENDAR|BIL HARI CUTI UMUM|BIL HARI CUTI PERISTIWA|BIL HARI PEPERIKSAAN|BAKI BIL HARI AKADEMIK/i.test(name)) {
      sourceSummary[name]=row[4];
    }
    if(first && /^\d+$/.test(first) && name) {
      const item={number:Number(first),name,dateRaw,dayCode,days,noteRaw,sourceRow};
      (section==='SCHOOL_EVENT'?schoolEventsSuggested:publicHolidays).push(item);
    }
  });
  const publicHolidayDays=publicHolidays.reduce((a,b)=>a+b.days,0);
  const summary={
    academicWeeksTimesFive:weeks.length*5,
    publicHolidayDays,
    schoolDaysAfterPublicHolidays:weeks.length*5-publicHolidayDays,
    schoolEventSuggestedDays:Number(sourceSummary.schoolEventSuggestedTotal ?? schoolEventsSuggested.reduce((a,b)=>a+b.days,0)),
    schoolEventSuggestedItemsDays:schoolEventsSuggested.reduce((a,b)=>a+b.days,0),
    schoolEventDaysUsedInAcademicCalculation:Number(sourceSummary['(-) BIL HARI CUTI PERISTIWA']||2),
    assessmentDays:Number(sourceSummary['(-) BIL HARI PEPERIKSAAN / PENTAKSIRAN']||10),
    remainingAcademicDays:Number(sourceSummary['BAKI BIL HARI AKADEMIK ']||191),
    remainingAcademicWeeks:Number(sourceSummary['BAKI BIL HARI AKADEMIK ']||191)/5,
    minimumRequiredSchoolDays:190,
    sourceNotes:[]
  };
  if (summary.schoolEventSuggestedDays !== summary.schoolEventSuggestedItemsDays) summary.sourceNotes.push(`Baris jumlah cuti peristiwa menyatakan ${summary.schoolEventSuggestedDays} hari tetapi jumlah item ialah ${summary.schoolEventSuggestedItemsDays} hari; semak sumber.`);
  const inferredYear = Number((weeks[0]?.start || '').match(/(20\d{2})$/)?.[1]) || Number((fileName.match(/20\d{2}/)||[])[0]) || 2027;
  if(inferredYear===2027) {
    const week11=weeks.find(w=>w.week===11); if(week11?.holidayRaw?.includes('20267')) summary.sourceNotes.push(`Catatan Minggu 11 mengandungi teks asal yang meragukan: ${week11.holidayRaw}`);
    const week44=weeks.find(w=>w.week===44); if(week44 && week44.end.includes('02.12.2027') && week44.schoolDays===5) summary.sourceNotes.push('Minggu 44 berakhir pada 02.12.2027 tetapi lajur HARI menyatakan 5. Semak sumber.');
  }
  return {calendarId:`IMPORTED-${inferredYear}-${Date.now()}`,year:inferredYear,sourceFile:fileName,sourceSheets:workbook.SheetNames,weeks,termBreaks,publicHolidays,schoolEventsSuggested,summary,sourceMetadata:{weekCount:weeks.length,publicHolidayCount:publicHolidays.length,schoolEventSuggestionCount:schoolEventsSuggested.length,sourcePreserved:true,importedAt:new Date().toISOString()}};
}
