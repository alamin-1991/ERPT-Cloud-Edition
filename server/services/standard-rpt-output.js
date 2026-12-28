export const STANDARD_RPT_OUTPUT_COLUMNS = Object.freeze([
  { key:'week', label:'MINGGU' },
  { key:'dates', label:'TARIKH' },
  { key:'title', label:'TEMA / TAJUK' },
  { key:'sk', label:'STANDARD KANDUNGAN' },
  { key:'sp', label:'STANDARD PEMBELAJARAN' },
  { key:'objective', label:'OBJEKTIF' },
  { key:'activity', label:'CADANGAN AKTIVITI' },
  { key:'competency', label:'KOMPETENSI' },
  { key:'notes', label:'CATATAN' }
]);

const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const cleanBlock = value => String(value ?? '').replace(/\r/g, '').split('\n').map(line=>line.replace(/[ \t]+/g,' ').trim()).filter(Boolean).join('\n');
export function formatRPTTermBreakLabel(name, dates) {
  const cleanName = cleanBlock(name) || 'CUTI PENGGAL';
  const cleanDates = cleanBlock(dates);
  return cleanDates ? `${cleanName}\n${cleanDates}` : cleanName;
}

const isTermBreakRecord = record => {
  const type = clean(record?.calendarEventType).toUpperCase();
  const label = cleanBlock(record?.event || record?.notes || record?.sourceHolidayLabel);
  const rawTargetWeek = record?.targetCalendarWeek;
  const hasTargetWeek = rawTargetWeek !== null && rawTargetWeek !== undefined && rawTargetWeek !== '' && Number.isFinite(Number(rawTargetWeek));
  return type === 'TERM_BREAK' ||
    (type === 'SCHOOL_BREAK' && !hasTargetWeek) ||
    /CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR\s+PERSEKOLAH)/i.test(label);
};

export function formatStandardRPTDateRange(value, { includeYear = false, year = null } = {}) {
  const text = clean(value);
  const match = text.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?\s*[–—-]\s*(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?$/);
  if (match) {
    const parts = [
      { day:Number(match[1]), month:Number(match[2]), year:Number(match[3] || year || 0) },
      { day:Number(match[4]), month:Number(match[5]), year:Number(match[6] || year || match[3] || 0) }
    ];
    return parts.map(part => {
      const day = String(part.day).padStart(2,'0');
      const month = String(part.month).padStart(2,'0');
      return includeYear && part.year ? `${day}/${month}/${part.year}` : `${day}/${month}`;
    }).join(' – ');
  }
  const single = text.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?$/);
  if (single) {
    const day = String(Number(single[1])).padStart(2,'0');
    const month = String(Number(single[2])).padStart(2,'0');
    const dateYear = Number(single[3] || year || 0);
    return includeYear && dateYear ? `${day}/${month}/${dateYear}` : `${day}/${month}`;
  }
  return text;
}

function uniqueValues(records, key) {
  const values = [];
  const seen = new Set();
  for (const record of records) {
    const value = cleanBlock(record?.[key]);
    if (!value || seen.has(value)) continue;
    seen.add(value);
    values.push(value);
  }
  return values.join('\n');
}

function dateOrder(value) {
  const match = String(value ?? '').match(/(\d{1,2})[./-](\d{1,2})[./-](20\d{2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
}

/** Full-width holiday row is handled separately; numbered event rows merge C:H or C:I. */
export function getStandardRPTEventMergeEndColumn(cells = []) {
  return cleanBlock(cells?.[8]) ? 'H' : 'I';
}

/**
 * Build rows for the standard PDF template. Legacy/non-PDF records remain
 * grouped into one row per week. When the PDF parser has identified two or
 * more physical teaching blocks inside the same merged week cell, retain one
 * output row per block and expose a vertical span for the WEEK column only.
 */
export function buildStandardRPTRows(records = []) {
  const grouped = new Map();
  const unnumberedEvents = [];
  for (const record of (Array.isArray(records) ? records : [])) {
    const rawWeek = record?.week ?? record?.originalWeek;
    const week = rawWeek === null || rawWeek === undefined || rawWeek === '' ? NaN : Number(rawWeek);
    if (Number.isInteger(week) && week >= 1 && week <= 60) {
      if (!grouped.has(week)) grouped.set(week, []);
      grouped.get(week).push(record);
      continue;
    }
    // Term breaks and calendar events outside numbered teaching weeks are
    // preserved as their own dated rows, never packed into the week column.
    if (cleanBlock(record?.event) && cleanBlock(record?.targetDates || record?.dates)) {
      unnumberedEvents.push(record);
    }
  }

  const rows = [...grouped.entries()].flatMap(([week, group]) => {
    const ordered = [...group].sort((a,b)=>Number(a.rowIndex || 0)-Number(b.rowIndex || 0));
    const lessonRecords = ordered.filter(record =>
      ['title','sk','sp','objective','activity','competency'].some(key => cleanBlock(record?.[key]))
    );
    const pdfMeetingRows = lessonRecords.length > 1 && lessonRecords.every(record =>
      String(record?.sourceFormat || '').toUpperCase() === 'PDF_STANDARD_RPT'
    );

    const outputYear = ordered.map(record => Number(record.targetCalendarYear || record.targetYear || record.sourceYear)).find(value => Number.isInteger(value) && value >= 2000 && value <= 2100) || null;
    const dateValues = [...new Set(ordered.map(record => formatStandardRPTDateRange(record.targetDates || record.dates, { includeYear:true, year:outputYear })).filter(Boolean))];
    const datesCell = dateValues.join('\n');
    const events = [...new Set(ordered.map(record=>cleanBlock(record.event)).filter(Boolean))];

    const makeCells = (recordsForRow, { isFirstMeeting = true, appendEvents = false } = {}) => {
      const fields = {
        title:uniqueValues(recordsForRow,'title'),
        sk:uniqueValues(recordsForRow,'sk'),
        sp:uniqueValues(recordsForRow,'sp'),
        objective:uniqueValues(recordsForRow,'objective'),
        activity:uniqueValues(recordsForRow,'activity'),
        competency:uniqueValues(recordsForRow,'competency'),
        notes:uniqueValues(recordsForRow,'notes')
      };
      const rowEvents = appendEvents ? events : [];
      const lessonContent = [fields.title,fields.sk,fields.sp,fields.objective,fields.activity,fields.competency].some(Boolean);
      const eventOnly = !lessonContent && rowEvents.length > 0;
      if (rowEvents.length && !eventOnly) fields.notes = [fields.notes,...rowEvents].filter(Boolean).join('\n');
      const cells = [
        isFirstMeeting ? `M${week}` : '',
        datesCell,
        eventOnly ? rowEvents.join('\n') : fields.title,
        fields.sk,
        fields.sp,
        fields.objective,
        fields.activity,
        fields.competency,
        fields.notes
      ];
      return { cells, eventOnly };
    };

    if (pdfMeetingRows) {
      return lessonRecords.map((record,index) => {
        const { cells, eventOnly } = makeCells([record], { isFirstMeeting:index===0, appendEvents:index===0 });
        return {
          week,
          cells,
          eventOnly,
          rowCount:1,
          rowIndex:Number(record.rowIndex || 0),
          sortKey:dateOrder(record.targetDates || record.dates),
          pdfMeetingRow:true,
          meetingIndex:index,
          meetingCount:lessonRecords.length,
          weekMergeStart:index===0,
          weekMergeSpan:index===0 ? lessonRecords.length : 0
        };
      });
    }

    const { cells, eventOnly } = makeCells(ordered, { isFirstMeeting:true, appendEvents:true });
    const lessonContent = cells.slice(2,8).some(Boolean);
    if (!eventOnly && !lessonContent && !cells[8]) return [];
    return [{
      week,
      cells,
      eventOnly,
      rowCount:ordered.length,
      rowIndex:Math.min(...ordered.map(record=>Number(record.rowIndex||0))),
      sortKey:Math.min(...ordered.map(record=>dateOrder(record.targetDates || record.dates)))
    }];
  }).flat();

  for (const [index, record] of unnumberedEvents.entries()) {
    const outputYear = Number(record.targetCalendarYear || record.targetYear || record.sourceYear) || null;
    const event = cleanBlock(record.event);
    const dates = formatStandardRPTDateRange(record.targetDates || record.dates, { includeYear:true, year:outputYear });
    const termBreak = isTermBreakRecord(record);
    rows.push({
      week:null,
      cells:['',dates,event,'','','','','',cleanBlock(record.notes)],
      eventOnly:true,
      termBreak,
      fullWidthEvent:termBreak,
      rowCount:1,
      rowIndex:Number(record.rowIndex || 0),
      sortKey:dateOrder(record.targetDates || record.dates),
      unnumberedEvent:true,
      sourceOrder:index
    });
  }

  return rows.sort((a,b)=>a.sortKey-b.sortKey || Number(a.week ?? 999)-Number(b.week ?? 999) || a.rowIndex-b.rowIndex);
}
