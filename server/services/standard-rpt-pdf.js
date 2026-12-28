/**
 * Reader for the school's standard RPT PDF files.
 * The standard school PDF has front matter on pages 1-8 (including the
 * source calendar on page 8). The parser scans from page 9 and begins only
 * when it finds an actual RPT table header. It supports the current seven-
 * column Malay/English layout and the older eight-column competency layout.
 */

export const STANDARD_RPT_PDF_START_PAGE = 9;

// Older PDF layout (8 columns, including KOMPETENSI / COMPETENCY).
const LEGACY_EIGHT_COLUMN_BOUNDARIES = [
  0.0442, 0.1094, 0.2090, 0.3100, 0.4462, 0.5838, 0.7483, 0.8568, 0.9578
];

// Current 2027 school PDF layout (7 columns). Boundaries were measured from
// the table geometry shared by all eight uploaded subject PDFs.
const SCHOOL_SEVEN_COLUMN_BOUNDARIES = [
  0.0452, 0.1181, 0.2275, 0.3457, 0.5102, 0.6555, 0.8381, 0.9568
];

// Pendidikan Islam Kumpulan B uses a distinct right-to-left Jawi table.
// Physical columns (left-to-right) are CATATAN, AKTIVITI, OBJEKTIF, SP,
// SK, TAJUK/TEMA, MINGGU+TARIKH. Tingkatan 1 adds KOMPETENSI.
const ISLAMIC_JAWI_SEVEN_COLUMN_BOUNDARIES = [
  0.0443, 0.1632, 0.3458, 0.4912, 0.6560, 0.7740, 0.8830, 0.9563
];
const ISLAMIC_JAWI_EIGHT_COLUMN_BOUNDARIES = [
  0.0443, 0.1449, 0.2548, 0.4185, 0.5546, 0.6921, 0.7917, 0.8924, 0.9563
];

const norm = value => String(value ?? '').toLocaleUpperCase('ms').replace(/\s+/g, ' ').trim();
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

function joinFragments(items, { rtl = false } = {}) {
  const ordered = [...items].sort((a, b) => rtl ? b.x - a.x : a.x - b.x);
  let output = '';
  let previousEnd = null;
  for (const item of ordered) {
    const value = String(item.text ?? '').replace(/[\r\n]+/g, ' ').trim();
    if (!value) continue;
    const width = Math.max(0, Number(item.width || 0));
    const gap = rtl ? (previousEnd !== null ? previousEnd - (Number(item.x || 0) + width) : 0) : (previousEnd !== null ? Number(item.x || 0) - previousEnd : 0);
    if (output && previousEnd !== null && gap > 0.7 && !output.endsWith(' ')) output += ' ';
    output += value;
    previousEnd = rtl ? Number(item.x || 0) : Number(item.x || 0) + width;
  }
  return clean(output);
}

export function groupPdfTextItems(items = [], tolerance = 1.8) {
  const ordered = (Array.isArray(items) ? items : [])
    .filter(item => clean(item?.text) && Number.isFinite(Number(item?.x)) && Number.isFinite(Number(item?.y)))
    .map(item => ({
      text: String(item.text),
      x: Number(item.x),
      y: Number(item.y),
      width: Math.max(0, Number(item.width || 0))
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const lines = [];
  for (const item of ordered) {
    let line = lines.find(candidate => Math.abs(candidate.y - item.y) <= tolerance);
    if (!line) {
      line = { y: item.y, items: [] };
      lines.push(line);
    }
    line.items.push(item);
  }
  return lines.sort((a, b) => b.y - a.y).map(line => ({
    y: line.y,
    items: line.items.sort((a, b) => a.x - b.x),
    text: joinFragments(line.items)
  }));
}

/**
 * Identify the RPT table header by content, not by subject or file name.
 * Both Malay and English variants are accepted. Competency is optional.
 */
export function detectStandardRPTHeaderProfile(value, { subject = '' } = {}) {
  const header = norm(value);
  const isIslamicSubject = /pendidikan\s+islam|\bislam\b/i.test(String(subject || ''));
  const hasJawiWeek = header.includes('ميڠݢو');
  const hasJawiTopic = header.includes('تاجوق') && header.includes('تيما');
  const hasJawiSK = header.includes('ستندرد') && header.includes('كاندوڠن');
  const hasJawiSP = header.includes('ستندرد') && header.includes('ڤمبالجرن');
  const hasJawiObjective = header.includes('أوبجيكتيف');
  const hasJawiActivity = header.includes('چادڠن') && header.includes('اكتيۏيتي');
  const hasJawiNotes = header.includes('چاتنت');
  if (isIslamicSubject && hasJawiWeek && hasJawiTopic && hasJawiSK && hasJawiSP && hasJawiObjective && hasJawiActivity && hasJawiNotes) {
    const hasCompetency = header.includes('كومڤيتنسي');
    const columnCount = hasCompetency ? 8 : 7;
    return {
      id: hasCompetency ? 'pendidikan-islam-jawi-eight-column' : 'pendidikan-islam-jawi-seven-column',
      columnCount,
      boundaries: hasCompetency ? ISLAMIC_JAWI_EIGHT_COLUMN_BOUNDARIES : ISLAMIC_JAWI_SEVEN_COLUMN_BOUNDARIES,
      hasCompetency, language:'jawi', isRtl:true, weekDateCombined:true
    };
  }
  const hasWeek = /\b(?:MINGGU|WEEK)\b/.test(header);
  const hasTopic = /\b(?:TEMA|THEME)\b/.test(header) && /\b(?:TAJUK|TOPIC)\b/.test(header);
  const hasSK = /(?:STANDARD\s+KANDUNGAN|CONTENT\s+STANDARD)/.test(header);
  const hasSP = /(?:STANDARD\s+PEMBELAJARAN|LEARNING\s+STANDARD)/.test(header);
  const hasObjective = /\b(?:OBJEKTIF|OBJECTIVES?)\b/.test(header);
  const hasActivity = /(?:CADANGAN\s+AKTIVITI|SUGGESTED\s+ACTIVITIES)/.test(header);
  const hasNotes = /\b(?:CATATAN|NOTES)\b/.test(header);

  if (!(hasWeek && hasTopic && hasSK && hasSP && hasObjective && hasActivity && hasNotes)) return null;

  const hasCompetency = /\b(?:KOMPETENSI|COMPETENCY)\b/.test(header);
  return {
    id: hasCompetency ? 'standard-rpt-eight-column' : 'school-rpt-seven-column',
    columnCount: hasCompetency ? 8 : 7,
    boundaries: hasCompetency ? LEGACY_EIGHT_COLUMN_BOUNDARIES : SCHOOL_SEVEN_COLUMN_BOUNDARIES,
    hasCompetency,
    language: /\b(?:WEEK|THEME|CONTENT|LEARNING|OBJECTIVES|SUGGESTED|NOTES)\b/.test(header) ? 'en' : 'ms'
  };
}

function lineCells(line, pageWidth, boundaries, { rtl = false } = {}) {
  const cells = Array.from({ length: boundaries.length - 1 }, () => []);
  for (const item of line.items || []) {
    const centre = (item.x + Math.max(0, item.width || 0) / 2) / pageWidth;
    let column = boundaries.findIndex((edge, index) => index < boundaries.length - 1 && centre >= edge && centre < boundaries[index + 1]);
    if (column < 0) {
      // Ignore page furniture outside the printed RPT table.
      if (centre < boundaries[0] || centre > boundaries[boundaries.length - 1]) continue;
      column = boundaries.length - 2;
    }
    cells[column].push(item);
  }
  const logicalCells = rtl ? [...cells].reverse() : cells;
  return logicalCells.map(items => {
    // Western date/week tokens remain left-to-right even inside the Jawi table.
    const raw = joinFragments(items);
    const hasWesternDateOrWeek = /\bM\s*\d{1,2}\b|\d{1,2}[./-]\d{1,2}/i.test(raw);
    return joinFragments(items, { rtl:rtl && !hasWesternDateOrWeek });
  });
}

function weekToken(value) {
  const match = String(value ?? '').match(/\bM\s*(\d{1,2})(?:\s*[–—-]\s*M?\s*(\d{1,2}))?\b/i);
  if (!match) return null;
  return match[2] ? `M${match[1]}–M${match[2]}` : `M${match[1]}`;
}

function dateRange(value) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return /\b\d{1,2}[./-]\d{1,2}\s*[–—-]\s*\d{1,2}[./-]\d{1,2}\b/.test(text) ||
    /\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\s*[–—-]\s*\d{1,2}[./-]\d{1,2}[./-]\d{4}\b/.test(text);
}

function isEventLine(value) {
  const text = String(value || '');
  return /\b(?:PROGRAM(?:ME)?|CUTI|ULANG KAJI|UJIAN|PEPERIKSAAN|UASA|ORIENTASI|MAJLIS|KARNIVAL|SAMBUTAN|HOLIDAY|REVISION|EXAMINATION|ORIENTATION)\b/i.test(text) ||
    /(?:ڤروݢرام|چوتي|اوريينتاسي|امتحان)/.test(text);
}

function appendCell(target, key, value) {
  const text = clean(value);
  if (!text) return;
  const existing = clean(target[key]);
  if (existing && existing.split('\n').map(clean).includes(text)) return;
  target[key] = existing ? `${existing}\n${text}` : text;
}

/**
 * Detect a wrapped Bahasa Melayu title fragment in the PDF's first content
 * column. Some long skill/aspect labels wrap into a second physical row even
 * though the other columns continue the same record (e.g. "Mendengar dan"
 * followed by "Bertutur", or "Aspek Seni Bahasa / Aspek" followed by
 * "Tatabahasa"). These fragments must be appended, not treated as a new row.
 */
function isMalayTitleContinuation(previousTitle, nextFragment) {
  const previous = clean(previousTitle);
  const next = clean(nextFragment);
  if (!previous || !next) return false;

  // An explicit numbered topic/aspect always starts a new record.
  if (/^\d+(?:\.\d+)*\s/.test(next)) return false;
  // PKJR and other parenthesised blocks are independent source records.
  if (/^\([^)]*\)/.test(next)) return false;

  // The previous line ends in a connector or an incomplete phrase.
  if (/(?:\b(?:dan|atau|serta|yang|untuk|dengan|daripada|kepada|aspek)|\/\s*aspek)\s*$/i.test(previous)) return true;

  // PDF text extraction may title-case a wrapped fragment. Lowercase starts
  // are strong continuation signals when the previous phrase is unfinished.
  if (/^[a-z]/.test(next) && !/[.!?;:]$/.test(previous)) return true;

  return false;
}

function nonEmptyExceptWeek(cells = []) {
  return cells.slice(1).some(value => clean(value));
}

function createRowDraft() {
  return {
    week: '', dates: '', event: '', title: '', sk: '', sp: '', objective: '',
    activity: '', competency: '', notes: '', _pageLines: 0
  };
}

// In the English KSSM PDFs, each skill is already a separate physical table
// row. The title column starts each row with one of these labels; wrapped text
// beneath that label is a continuation of the same skill, not a new record.
function isEnglishSkillStart(value) {
  const text = clean(value);
  return /^(?:(?:\d+(?:\.\d+)?\s+)?(?:LISTENING|SPEAKING|READING|WRITING|LITERATURE|LANGUAGE\s+AWARENESS)\b)/i.test(text);
}

function hasEnglishTeachingContent(record) {
  return ['title','sk','sp','objective','activity','competency','notes']
    .some(key => clean(record?.[key]));
}

// Standard RPT PDFs use vertically merged WEEK cells when one week contains
// more than one teaching meeting. Each meeting begins a new physical row and
// restarts the Standard Kandungan code in column 3. Wrapped lines inside the
// same cell do not repeat that code, so this is a subject-neutral row-start
// signal that works for Science, History and other KSSM PDF subjects.
function startsNumberedStandardCell(value, { minimumSegments = 2 } = {}) {
  const text = clean(value);
  if (!text) return false;
  const code = text.match(/^(?:(?:SK|CS)\s*)?(?:K)?\d+(?:\.\d+){1,4}\b/i)?.[0] || '';
  if (!code) return false;
  const segments = (code.match(/\d+/g) || []).length;
  return segments >= minimumSegments;
}

function startsNewPdfMeetingRow(cells = [], active = null, { rtl = false } = {}) {
  if (!hasEnglishTeachingContent(active)) return false;
  // A new physical meeting row must restart the SK code and contain SP data.
  // Jawi cells are visually RTL, so numeric standard codes can appear at the
  // end of extracted text rather than its beginning.
  const hasSkCode = rtl
    ? /(?:K?\d+(?:\.\d+){1,4})/i.test(clean(cells[2]))
    : startsNumberedStandardCell(cells[2]);
  const hasSpCode = rtl
    ? /(?:K?\d+(?:\.\d+){1,4})/i.test(clean(cells[3]))
    : Boolean(clean(cells[3]));
  return hasSkCode && hasSpCode;
}

/**
 * Scan pages beginning at page 9. The first page with the complete RPT table
 * header becomes the detected start page. Pages 1-8 are never parsed as RPT.
 */
export function parseStandardRPTPageLayouts(pageLayouts = [], { startPage = STANDARD_RPT_PDF_START_PAGE, subject = '' } = {}) {
  const rows = [];
  const pagesRead = [];
  const pageWarnings = [];
  const pageProfiles = [];
  let active = null;
  const splitEnglishSkills = /bahasa\s+inggeris|english/i.test(String(subject || ''));
  const splitMalayContentRows = /bahasa\s+melayu/i.test(String(subject || ''));
  let currentWeek = '';
  let currentDates = '';

  const commit = () => {
    if (!active) return;

    // Recover merged programme/revision rows whose text is centred across
    // multiple columns rather than placed in a dedicated topic cell.
    const mergedTail = [active.sp, active.objective, active.activity, active.competency]
      .map(clean).filter(Boolean).join(' ');
    if (!clean(active.title) && !clean(active.sk) && isEventLine(mergedTail)) {
      appendCell(active, 'event', mergedTail);
      active.sp = '';
      active.objective = '';
      active.activity = '';
      active.competency = '';
    }

    delete active._pageLines;
    const hasContent = Object.entries(active).some(([key, value]) => key !== 'week' && clean(value));
    if (hasContent) rows.push(active);
    active = null;
  };

  for (const page of (Array.isArray(pageLayouts) ? pageLayouts : [])) {
    const pageNumber = Number(page.pageNumber || 0);
    if (pageNumber < startPage) continue;
    const pageWidth = Math.max(1, Number(page.width || 842.88));
    const lines = groupPdfTextItems(page.items || []);
    const headerMatch = lines
      .map((line, index) => ({ line, index, profile:detectStandardRPTHeaderProfile(line.text, { subject }) }))
      .find(entry => entry.profile);
    if (!headerMatch) continue;

    const { index:headerIndex, profile } = headerMatch;
    pagesRead.push(pageNumber);
    pageProfiles.push({ pageNumber, profileId:profile.id, columnCount:profile.columnCount, language:profile.language, isRtl:Boolean(profile.isRtl), weekDateCombined:Boolean(profile.weekDateCombined) });

    for (const line of lines.slice(headerIndex + 1)) {
      const cells = lineCells(line, pageWidth, page.columnBoundaries || profile.boundaries, { rtl:Boolean(profile.isRtl) });
      const firstCell = cells[0] || '';
      const allText = cells.map(clean).filter(Boolean).join(' ');
      if (!allText) continue;

      const detectedWeek = weekToken(firstCell);
      const hasDate = dateRange(firstCell);
      let attachedDateToWeek = false;
      if (detectedWeek) {
        commit();
        currentWeek = detectedWeek;
        currentDates = hasDate
          ? firstCell.replace(/\bM\s*\d{1,2}(?:\s*[–—-]\s*M?\s*\d{1,2})?\b/i, '').trim()
          : '';
        active = createRowDraft();
        active.week = detectedWeek;
        active.dates = currentDates;
      } else if (hasDate) {
        // Date is often printed on the baseline directly below the week label.
        if (currentWeek && !currentDates) {
          currentDates = firstCell;
          if (active && weekToken(active.week) && !active.dates) active.dates = firstCell;
          attachedDateToWeek = true;
          if (!nonEmptyExceptWeek(cells)) continue;
        } else if (active && weekToken(active.week) && !active.dates) {
          active.dates = firstCell;
          attachedDateToWeek = true;
          if (!nonEmptyExceptWeek(cells)) continue;
        } else {
          commit();
          active = createRowDraft();
          active.dates = firstCell;
        }
      }
      if (!active) {
        active = createRowDraft();
        active.week = currentWeek;
        active.dates = currentDates;
      }
      active._pageLines += 1;

      const contentCells = cells.slice(1, profile.columnCount);
      const nonFirstText = contentCells.map(clean).filter(Boolean).join(' ');
      const teachingCellCount = contentCells.filter(value => clean(value)).length;
      const mergedWeekEvent = detectedWeek && teachingCellCount <= 1 && isEventLine(nonFirstText);
      if (mergedWeekEvent || (hasDate && !detectedWeek && !attachedDateToWeek)) {
        const eventText = hasDate && !detectedWeek && !attachedDateToWeek
          ? contentCells.map(clean).filter(Boolean).join(' ')
          : nonFirstText;
        appendCell(active, 'event', eventText);
        continue;
      }

      if (hasDate && !detectedWeek && !attachedDateToWeek) {
        const eventText = contentCells.map(clean).filter(Boolean).join(' ');
        if (eventText) appendCell(active, 'event', eventText);
        continue;
      }

      // English Forms 2–5: the PDF already stores Listening, Speaking,
      // Reading, Writing, Literature and Language Awareness in separate
      // table rows. Commit the previous skill as soon as the next skill
      // label begins, carrying only the current week/date into the new row.
      // Wrapped lines with an empty title cell continue filling that skill.
      const startsNewEnglishSkill = splitEnglishSkills && isEnglishSkillStart(cells[1]);
      // Keep the dedicated language splitters authoritative: Malay wrapped-title
      // fragments can still begin with a numbered SK cell, but are not a new
      // meeting. The generic physical-row rule is for all other PDF subjects.
      const startsNewPdfMeeting = !splitEnglishSkills && !splitMalayContentRows &&
        startsNewPdfMeetingRow(cells,active,{rtl:Boolean(profile.isRtl)});
      // Bahasa Melayu DSKP PDFs list each language skill/aspect in separate
      // physical table rows. Long titles can wrap into a second row with the
      // remaining word still in the title column; detect these fragments so
      // they stay attached to the same record rather than becoming a false
      // new teaching row.
      const previousMalayTitle = active?.title || '';
      const isMalayTitleWrap = splitMalayContentRows &&
        isMalayTitleContinuation(previousMalayTitle, cells[1]);
      const startsNewMalayContentRow = splitMalayContentRows && clean(cells[1]) && !isMalayTitleWrap;
      if (startsNewEnglishSkill || startsNewMalayContentRow || startsNewPdfMeeting) {
        commit();
        active = createRowDraft();
        active.week = currentWeek;
        active.dates = currentDates;
      }

      if (splitMalayContentRows && isMalayTitleWrap && active) {
        active.title = clean(`${active.title} ${cells[1]}`);
      } else {
        appendCell(active, 'title', cells[1]);
      }
      appendCell(active, 'sk', cells[2]);
      appendCell(active, 'sp', cells[3]);
      appendCell(active, 'objective', cells[4]);
      appendCell(active, 'activity', cells[5]);
      if (profile.hasCompetency) {
        appendCell(active, 'competency', cells[6]);
        appendCell(active, 'notes', cells[7]);
      } else {
        // Current 2027 PDFs have seven columns. CATATAN/NOTES is column 7,
        // not a missing competency column shifted one cell to the right.
        appendCell(active, 'notes', cells[6]);
      }
    }
  }
  commit();

  const withWeek = rows.filter(row => weekToken(row.week)).length;
  const detectedStartPage = pagesRead.length ? Math.min(...pagesRead) : null;
  const layoutIds = [...new Set(pageProfiles.map(item => item.profileId))];
  const profileMap = new Map();
  for (const profile of pageProfiles) if (!profileMap.has(profile.profileId)) profileMap.set(profile.profileId,profile);
  const detectedProfiles = [...profileMap.values()];
  if (!pagesRead.length) pageWarnings.push(`Tiada header jadual RPT standard dikesan bermula muka surat ${startPage}. Sistem hanya mencari jadual RPT selepas halaman pengenalan dan takwim.`);
  else if (!withWeek) pageWarnings.push('Header jadual ditemui tetapi tiada nombor minggu dapat dikenal pasti. Semak PDF sumber.');

  return {
    rows,
    pagesRead,
    pageWarnings,
    headerPages:[...new Set(pagesRead)],
    startPage,
    detectedStartPage,
    layoutIds,
    detectedProfiles,
    withWeek
  };
}

export function pdfPageWidth(pageData) {
  const view = pageData?.view || pageData?.pageInfo?.view || pageData?._pageInfo?.view;
  if (Array.isArray(view) && view.length >= 4) return Math.abs(Number(view[2]) - Number(view[0])) || 842.88;
  return 842.88;
}
