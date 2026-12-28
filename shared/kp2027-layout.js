const MONTHS_MS = [
  '', 'JANUARI', 'FEBRUARI', 'MAC', 'APRIL', 'MEI', 'JUN',
  'JULAI', 'OGOS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DISEMBER'
];

export const KP2027_LAYOUT_PROFILES = Object.freeze({
  englishV5: Object.freeze({
    id: 'kp2027-english-v5',
    subjectLabel: 'Bahasa Inggeris',
    secondKey: 'skill',
    columns: Object.freeze([
      { key:'week', label:'WEEK / DATES', kind:'textarea', sourceIndex:0, layoutRole:'weekDates' },
      { key:'skill', label:'SKILL', kind:'textarea', sourceIndex:1 },
      { key:'sk', label:'CONTENT STANDARD', kind:'textarea', sourceIndex:2 },
      { key:'sp', label:'LEARNING STANDARD', kind:'textarea', sourceIndex:3 },
      { key:'activity', label:'SUGGESTED ACTIVITIES', kind:'textarea', sourceIndex:4 },
      { key:'emkBbm', label:'EMK & BBM', kind:'textarea', sourceIndex:5 },
      { key:'notes', label:'NOTES', kind:'textarea', sourceIndex:6 }
    ])
  }),
  bahasaMelayuT1: Object.freeze({
    id: 'kp2027-bahasa-melayu-t1',
    subjectLabel: 'Bahasa Melayu',
    secondKey: 'field',
    columns: Object.freeze([
      { key:'week', label:'MINGGU / TARIKH', kind:'textarea', sourceIndex:0, layoutRole:'weekDates' },
      { key:'field', label:'BIDANG / TAJUK', kind:'textarea', sourceIndex:1 },
      { key:'sk', label:'STANDARD KANDUNGAN', kind:'textarea', sourceIndex:2 },
      { key:'sp', label:'STANDARD PEMBELAJARAN', kind:'textarea', sourceIndex:3 },
      { key:'activity', label:'CADANGAN AKTIVITI', kind:'textarea', sourceIndex:4 },
      { key:'emkBbm', label:'EMK & BBM', kind:'textarea', sourceIndex:5 },
      { key:'notes', label:'CATATAN', kind:'textarea', sourceIndex:6 }
    ])
  }),
  sejarahT1: Object.freeze({
    id: 'kp2027-sejarah-t1',
    subjectLabel: 'Sejarah',
    secondKey: 'field',
    columns: Object.freeze([
      { key:'week', label:'MINGGU / TARIKH', kind:'textarea', sourceIndex:0, layoutRole:'weekDates' },
      { key:'field', label:'BIDANG / TAJUK', kind:'textarea', sourceIndex:1 },
      { key:'sk', label:'STANDARD KANDUNGAN', kind:'textarea', sourceIndex:2 },
      { key:'sp', label:'STANDARD PEMBELAJARAN', kind:'textarea', sourceIndex:3 },
      { key:'activity', label:'CADANGAN AKTIVITI', kind:'textarea', sourceIndex:4 },
      { key:'emkBbm', label:'EMK & BBM', kind:'textarea', sourceIndex:5 },
      { key:'notes', label:'CATATAN', kind:'textarea', sourceIndex:6 }
    ])
  }),
  technologyDigital: Object.freeze({
    id: 'kp2027-technology-digital',
    subjectLabel: 'Teknologi dan Digital',
    secondKey: 'project',
    columns: Object.freeze([
      { key:'week', label:'MINGGU / TARIKH', kind:'textarea', sourceIndex:0, layoutRole:'weekDates' },
      { key:'project', label:'PROJEK / TAJUK', kind:'textarea', sourceIndex:1 },
      { key:'sk', label:'STANDARD KANDUNGAN', kind:'textarea', sourceIndex:2 },
      { key:'sp', label:'STANDARD PEMBELAJARAN', kind:'textarea', sourceIndex:3 },
      { key:'activity', label:'CADANGAN AKTIVITI', kind:'textarea', sourceIndex:4 },
      { key:'emkBbm', label:'EMK & BBM', kind:'textarea', sourceIndex:5 },
      { key:'notes', label:'CATATAN', kind:'textarea', sourceIndex:6 }
    ])
  })
});

export function getKP2027LayoutProfile(schemaOrId) {
  if (typeof schemaOrId === 'string') {
    return Object.values(KP2027_LAYOUT_PROFILES).find(profile => profile.id === schemaOrId) || null;
  }
  const schema = Array.isArray(schemaOrId) ? schemaOrId : [];
  const id = schema.find(column => column?.layoutProfile)?.layoutProfile;
  return id ? getKP2027LayoutProfile(id) : null;
}

export function formatKP2027DateRange(value, fallbackYear = null) {
  const raw = String(value ?? '').replace(/[–—]/g, '-').trim();
  const matches = [...raw.matchAll(/(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?/g)].slice(0, 2);
  if (matches.length !== 2) return raw;
  const parts = matches.map(match => ({
    day: Number(match[1]),
    month: Number(match[2]),
    year: Number(match[3] || fallbackYear || 0)
  }));
  const left = `${parts[0].day} ${MONTHS_MS[parts[0].month] || String(parts[0].month).padStart(2,'0')}`;
  const right = `${parts[1].day} ${MONTHS_MS[parts[1].month] || String(parts[1].month).padStart(2,'0')}`;
  const year = parts[1].year || parts[0].year;
  return `${left} – ${right}${year ? ` ${year}` : ''}`;
}

export function formatKP2027WeekDates(record = {}) {
  const profile = record.kp2027Profile || record.layoutProfile || null;
  const year = Number(record.targetCalendarYear || record.targetYear || record.sourceYear) || null;
  const rawDates = record.targetDates || record.dates || '';
  const dates = formatKP2027DateRange(rawDates, year);
  const isTargetEvent = Boolean(record.targetCalendarEvent);
  let week = record.week ?? record.originalWeek;
  const targetCalendarWeek = record.targetCalendarWeek;
  if (isTargetEvent && (week === null || week === undefined || week === '') &&
      targetCalendarWeek !== null && targetCalendarWeek !== undefined && String(targetCalendarWeek).trim() !== '' &&
      Number.isInteger(Number(targetCalendarWeek)) && Number(targetCalendarWeek) > 0) {
    week = Number(targetCalendarWeek);
  }
  if (week !== null && week !== undefined && week !== '' && Number.isFinite(Number(week))) {
    return [`MINGGU ${Number(week)}`, dates].filter(Boolean).join('\n');
  }
  if (record.sourceWeekLabel && !isTargetEvent) {
    const firstLine = String(record.sourceWeekLabel).split(/\r?\n/).map(line=>line.trim()).find(Boolean);
    if (firstLine && /CUTI|BREAK/i.test(firstLine)) return [firstLine, dates].filter(Boolean).join('\n');
  }
  const label = String(record.sourceHolidayLabel || record.event || record.notes || '').trim();
  if (label && /CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR)|TERM\s+BREAK|SCHOOL\s+BREAK/i.test(label)) {
    return [label, dates].filter(Boolean).join('\n');
  }
  return dates;
}

export function parseKP2027WeekDatesEditor(value, fallback = {}) {
  const raw = String(value ?? '').replace(/\r/g, '').trim();
  const weekMatch = raw.match(/(?:MINGGU|WEEK)\s*(\d{1,2})/i);
  const dateMatches = [...raw.matchAll(/(\d{1,2})\s+([A-Z]+)\s*[–—-]\s*(\d{1,2})\s+([A-Z]+)(?:\s+(20\d{2}))?/gi)].slice(0,1);
  let dates = fallback.dates || '';
  if (dateMatches.length) {
    const match = dateMatches[0];
    const monthNumber = name => MONTHS_MS.findIndex(value => value === String(name).toUpperCase());
    const monthA = monthNumber(match[2]);
    const monthB = monthNumber(match[4]);
    const year = Number(match[5] || fallback.sourceYear || fallback.targetYear || 2027);
    if (monthA > 0 && monthB > 0) {
      dates = `${String(Number(match[1])).padStart(2,'0')}.${String(monthA).padStart(2,'0')}.${year} – ${String(Number(match[3])).padStart(2,'0')}.${String(monthB).padStart(2,'0')}.${year}`;
    }
  } else {
    const numericMatches = [...raw.matchAll(/(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?/g)].slice(0,2);
    if (numericMatches.length === 2) {
      const year = Number(numericMatches[1][3] || numericMatches[0][3] || fallback.sourceYear || fallback.targetYear || 2027);
      dates = `${String(Number(numericMatches[0][1])).padStart(2,'0')}.${String(Number(numericMatches[0][2])).padStart(2,'0')}.${year} – ${String(Number(numericMatches[1][1])).padStart(2,'0')}.${String(Number(numericMatches[1][2])).padStart(2,'0')}.${Number(numericMatches[1][3] || year)}`;
    }
  }
  return {
    week: weekMatch ? Number(weekMatch[1]) : (fallback.week ?? null),
    dates
  };
}

export function kp2027ProfileColumnValue(record = {}, column = {}, profile = null) {
  const profileData = profile || getKP2027LayoutProfile(record.kp2027Profile);
  if (!profileData || !record?.targetCalendarEvent) return undefined;
  const holiday = String(record.sourceHolidayLabel || record.event || record.notes || '').trim();
  const year = Number(record.targetCalendarYear || record.targetYear || record.sourceYear) || '';
  const termBreak = /CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR)|TERM\s+BREAK|SCHOOL\s+BREAK/i.test(holiday);
  if (column.key === profileData.secondKey) return holiday;
  if (column.key === 'sk' || column.key === 'sp') {
    if (profileData.id === KP2027_LAYOUT_PROFILES.englishV5.id) return termBreak ? '— (Term Break)' : '— (Holiday Week)';
    return termBreak ? '— (Cuti Penggal)' : '— (Minggu Cuti)';
  }
  if (column.key === 'activity') {
    return termBreak
      ? `${holiday} mengikut takwim persekolahan ${year} (tiada PdP).`
      : `${holiday} mengikut takwim persekolahan ${year} (tiada PdP).`;
  }
  if (column.key === 'emkBbm') return `EMK: —\nBBM: Takwim Persekolahan ${year}`;
  if (column.key === 'notes') return `${holiday} (tiada PdP).`;
  return '';
}
