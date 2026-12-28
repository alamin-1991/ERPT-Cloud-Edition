import { normalizeHeader, definitionForHeader, buildColumnSchema } from './column-schema.js';
import { KP2027_LAYOUT_PROFILES } from '../../shared/kp2027-layout.js';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const MONTHS = new Map([
  ['JANUARI',1],['JAN',1],['JANUAR',1],['يناير',1],['جانواري',1],
  ['FEBRUARI',2],['FEB',2],['فبراير',2],['ڤيبرواري',2],
  ['MAC',3],['MARCH',3],['MARS',3],['مارس',3],['ماچ',3],
  ['APRIL',4],['APR',4],['أبريل',4],['ابريل',4],['اڤريل',4],
  ['MEI',5],['MAY',5],['مايو',5],['مي',5],
  ['JUN',6],['JUNE',6],['JUNI',6],['يونيو',6],['جون',6],
  ['JULAI',7],['JUL',7],['JULY',7],['يوليو',7],['جولاي',7],
  ['OGOS',8],['AUG',8],['AUGUST',8],['أغسطس',8],['اغسطس',8],['اوݢوس',8],
  ['SEPTEMBER',9],['SEPT',9],['SEP',9],['سبتمبر',9],['سيڤتيمبر',9],
  ['OKTOBER',10],['OKT',10],['OCT',10],['OCTOBER',10],['أكتوبر',10],['اکتوبر',10],
  ['NOVEMBER',11],['NOV',11],['نوفمبر',11],['نۏيمبر',11],
  ['DISEMBER',12],['DIS',12],['DEC',12],['DECEMBER',12],['ديسمبر',12],['ديسيمبر',12]
]);

function decodeXml(value) {
  return String(value ?? '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)));
}

function parseAttributes(openTag) {
  const attributes = {};
  const body = openTag.replace(/^<[^\s/>]+|\/?\s*>$/g, '');
  const re = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = re.exec(body))) attributes[match[1]] = decodeXml(match[3] ?? match[4] ?? '');
  return attributes;
}

/** Small, namespace-tolerant XML reader for the WordprocessingML document body. */
export function parseWordXml(xml) {
  const root = { name:'#root', localName:'#root', attributes:{}, children:[] };
  const stack = [root];
  const tokenPattern = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<\/?[A-Za-z_][\w:.-]*(?:\s[^<>]*?)?\/?\s*>|[^<]+/g;
  let token;
  while ((token = tokenPattern.exec(String(xml || '')))) {
    const value = token[0];
    if (value.startsWith('<!--') || value.startsWith('<?')) continue;
    if (value.startsWith('<![CDATA[')) {
      stack[stack.length - 1].children.push({ type:'text', value:value.slice(9, -3) });
      continue;
    }
    if (value.startsWith('</')) {
      const name = value.match(/^<\/([^\s>]+)/)?.[1];
      if (name) {
        for (let i = stack.length - 1; i > 0; i -= 1) {
          if (stack[i].name === name) { stack.length = i; break; }
        }
      }
      continue;
    }
    if (value.startsWith('<')) {
      const name = value.match(/^<([^\s/>]+)/)?.[1];
      if (!name) continue;
      const node = {
        name,
        localName:name.includes(':') ? name.split(':').pop() : name,
        attributes:parseAttributes(value),
        children:[]
      };
      stack[stack.length - 1].children.push(node);
      if (!/\/\s*>$/.test(value)) stack.push(node);
      continue;
    }
    stack[stack.length - 1].children.push({ type:'text', value:decodeXml(value) });
  }
  return root;
}

function children(node, localName) {
  return (node?.children || []).filter(child => child.type !== 'text' && (!localName || child.localName === localName));
}
function firstChild(node, localName) { return children(node, localName)[0] || null; }
function descendants(node, localName, output = []) {
  for (const child of node?.children || []) {
    if (child.type === 'text') continue;
    if (child.localName === localName) output.push(child);
    descendants(child, localName, output);
  }
  return output;
}
function directText(node) {
  return (node?.children || []).filter(child => child.type === 'text').map(child => child.value).join('');
}
function paragraphText(paragraph) {
  let output = '';
  const walk = node => {
    for (const child of node?.children || []) {
      if (child.type === 'text') continue;
      if (child.localName === 't' || child.localName === 'delText' || child.localName === 'instrText') output += descendantsText(child);
      else if (child.localName === 'tab') output += ' ';
      else if (child.localName === 'br' || child.localName === 'cr') output += '\n';
      else walk(child);
    }
  };
  walk(paragraph);
  return output.replace(/[\t ]+$/g, '').trim();
}
function descendantsText(node) {
  return (node?.children || []).map(child => child.type === 'text' ? child.value : descendantsText(child)).join('');
}
function cellParagraphs(cell) {
  return descendants(cell, 'p').map(paragraphText).filter(Boolean);
}
function cellText(cell) { return cellParagraphs(cell).join('\n').trim(); }
function cellRuns(cell) {
  const output = [];
  const walkParagraph = paragraph => {
    for (const child of paragraph?.children || []) {
      if (child.type === 'text') continue;
      if (child.localName === 'r') {
        const text = descendants(child, 't').map(descendantsText).join('');
        if (text) output.push(text);
      } else if (child.localName === 'hyperlink' || child.localName === 'smartTag' || child.localName === 'sdt') {
        walkParagraph(child);
      }
    }
  };
  for (const paragraph of descendants(cell, 'p')) walkParagraph(paragraph);
  return output;
}
function getAttribute(node, localName) {
  const entries = Object.entries(node?.attributes || {});
  const entry = entries.find(([key]) => key === localName || key.endsWith(`:${localName}`));
  return entry?.[1] ?? null;
}
function rowCells(row) { return children(row, 'tc'); }
function rowGrid(row, verticalMerges = null) {
  const cells = [];
  let columnIndex = 0;
  for (const cell of rowCells(row)) {
    const tcPr = firstChild(cell, 'tcPr');
    const spanNode = firstChild(tcPr, 'gridSpan');
    const span = Math.max(1, Number(getAttribute(spanNode, 'val') || 1));
    const vMergeNode = firstChild(tcPr, 'vMerge');
    const vMerge = vMergeNode ? (getAttribute(vMergeNode, 'val') || 'continue') : null;
    let text = cellText(cell);
    let paragraphs = cellParagraphs(cell);
    let runs = cellRuns(cell);
    let verticalMergeActive = false;
    let verticalMergeContinued = false;
    if (verticalMerges) {
      for (let offset = 0; offset < span; offset += 1) {
        const mergeColumn = columnIndex + offset;
        if (vMerge === 'restart') {
          verticalMerges.set(mergeColumn, { text, paragraphs, runs });
          verticalMergeActive = true;
        } else if (vMerge === 'continue') {
          const previous = verticalMerges.get(mergeColumn);
          if (previous) {
            if (!text) { text = previous.text; paragraphs = previous.paragraphs; runs = previous.runs; }
            verticalMergeActive = true;
            verticalMergeContinued = true;
          }
        } else {
          verticalMerges.delete(mergeColumn);
        }
      }
    }
    cells.push({ cell, text, paragraphs, runs, start:columnIndex, span, vMerge, verticalMergeActive, verticalMergeContinued });
    columnIndex += span;
  }
  return { cells, width:columnIndex };
}

function nodeTextAll(node) {
  return descendants(node, 't').map(descendantsText).join(' ');
}
function getTables(documentRoot) {
  const body = descendants(documentRoot, 'body')[0];
  return children(body, 'tbl');
}
function getRows(table) { return children(table, 'tr'); }
function expandedHeaderLabels(row) {
  const grid = rowGrid(row);
  // gridSpan is a visual merge, not multiple source columns. Keep only the
  // label at its starting grid column; a second header row may split that
  // merged heading into its real child columns (e.g. TP level / interpretation).
  const labels = Array.from({ length:grid.width }, () => '');
  for (const item of grid.cells) labels[item.start] = item.text;
  return { labels, grid };
}

function buildIndexedHeaderSchema(labels) {
  const seen = new Set();
  return labels.flatMap((rawLabel, sourceIndex) => {
    const label = String(rawLabel || '').trim();
    if (!label) return [];
    const column = buildColumnSchema([label])[0];
    // Unsupported source headings (including TP and Tafsiran) are excluded.
    if (!column) return [];
    let key = column.key;
    if (column.extra || String(key).startsWith('extra_')) {
      const slug = label.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
      key = column.key.startsWith('extra_sp_') ? column.key : `extra_${slug || sourceIndex + 1}`;
    }
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ ...column, key, label, sourceIndex }];
  });
}

function headerInfoForTable(table) {
  const rows = getRows(table);
  let best = null;
  const limit = Math.min(rows.length, 12);
  for (let index = 0; index < limit; index += 1) {
    const first = expandedHeaderLabels(rows[index]);
    let labels = first.labels;
    let headerRows = 1;

    // Legacy DSKP RPT Word tables commonly use a two-tier heading where
    // STANDARD PRESTASI spans TAHAP PENGUASAAN and TAFSIRAN. Expand gridSpan
    // first, then overlay the second header row before mapping data columns.
    const nextRow = rows[index + 1];
    if (nextRow && first.grid.cells.some(item => item.span > 1)) {
      const second = expandedHeaderLabels(nextRow);
      const secondValues = second.labels.filter(Boolean);
      const hasPerformanceSubheaders = secondValues.some(value => /TAHAP\s+PENGUASAAN/i.test(value))
        && secondValues.some(value => /TAFSIRAN/i.test(value));
      if (hasPerformanceSubheaders) {
        const width = Math.max(labels.length, second.labels.length);
        labels = Array.from({ length:width }, (_, columnIndex) => second.labels[columnIndex] || labels[columnIndex] || '');
        headerRows = 2;
      }
    }

    const schema = buildIndexedHeaderSchema(labels);
    const keys = schema.map(column => column.key);
    const uniqueKeys = new Set(keys.filter(key => !String(key).startsWith('extra_')));
    const hasWeek = uniqueKeys.has('week');
    const nonEmptyHeaders = labels.filter(label => String(label || '').trim()).length;
    const score = uniqueKeys.size + (hasWeek ? 4 : 0) + (uniqueKeys.has('sp') ? 1 : 0) + nonEmptyHeaders / 100;
    if (hasWeek && uniqueKeys.size >= 3 && (!best || score > best.score)) {
      best = { rowIndex:index, headerRows, labels, schema, score, keys, signature:keys.join('|') };
    }
  }
  return best;
}

function twoDigit(value) { return String(value).padStart(2, '0'); }
function parseMonth(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const upper = raw.toLocaleUpperCase('ms');
  return MONTHS.get(upper) || MONTHS.get(raw) || null;
}
function formatRange(day1, month1, day2, month2, year) {
  if (!month1 || !month2 || !year) return '';
  return `${twoDigit(day1)}.${twoDigit(month1)}.${year} – ${twoDigit(day2)}.${twoDigit(month2)}.${year}`;
}
export function parseWordDateRange(text, sourceYear = 2027) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (!value) return '';
  // Support both full dates (04/01/2027 – 08/01/2027) and compact
  // DSKP dates (04/01 – 08/01). Compact dates inherit the source year;
  // target-calendar scheduling replaces them later for the generated RPT.
  const numeric = value.match(/(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?\s*[–—-]\s*(\d{1,2})[./-](\d{1,2})(?:[./-](20\d{2}))?/);
  if (numeric) {
    const year1 = Number(numeric[3] || numeric[6] || sourceYear);
    const year2 = Number(numeric[6] || numeric[3] || sourceYear);
    return `${twoDigit(numeric[1])}.${twoDigit(numeric[2])}.${year1} – ${twoDigit(numeric[4])}.${twoDigit(numeric[5])}.${year2}`;
  }
  const word = value.match(/(\d{1,2})\s*([\p{L}]+)?\s*[–—-]\s*(\d{1,2})\s*([\p{L}]+)?\s*(20\d{2})?/iu);
  if (word) {
    const month1 = parseMonth(word[2]) || parseMonth(word[4]);
    const month2 = parseMonth(word[4]) || parseMonth(word[2]);
    const year = Number(word[5] || value.match(/20\d{2}/)?.[0] || sourceYear);
    return formatRange(Number(word[1]), month1, Number(word[3]), month2, year);
  }
  return '';
}

function weekFromRuns(runs, cellValue) {
  const all = runs.join(' ').trim();
  // Legacy DSKP RPT commonly abbreviates week labels as M1, M2, ...; KP2027
  // uses MINGGU 1 or a bare week number in Chinese/Arabic documents.
  const direct = all.match(/(?:MINGGU|WEEK|M)\s*(\d{1,2})/iu);
  if (direct) return Number(direct[1]);
  const arabicLabel = all.match(/(?:الأسبوع|ميڠݢو)\s*(\d{1,2})/u);
  if (arabicLabel) return Number(arabicLabel[1]);
  const cleanRuns = runs.map(value => String(value).trim()).filter(Boolean);
  if (cleanRuns.length) {
    const first = cleanRuns[0].match(/^(\d{1,2})(?:\.0)?$/);
    if (first) return Number(first[1]);
    const labelPosition = cleanRuns.findIndex(value => /^(?:الأسبوع|ميڠݢو)$/u.test(value));
    if (labelPosition >= 0) {
      const following = cleanRuns.slice(labelPosition + 1).find(value => /^\d{1,2}$/.test(value));
      if (following) return Number(following);
    }
  }
  const fallback = String(cellValue || '').match(/(?:MINGGU|WEEK|M|الأسبوع|ميڠݢو)\s*(\d{1,2})/iu) || String(cellValue || '').match(/^\s*(\d{1,2})(?:\.0)?\s*$/);
  return fallback ? Number(fallback[1]) : null;
}

function parseWeekEntries(runs, cellValue, sourceYear) {
  // KP2027 often stores 'MINGGU 2' and the date parts in separate Word runs,
  // so join those runs with spaces. Legacy DSKP can split a number such as
  // M10 into styled runs 'M1' + '0'; for that format the concatenated cell
  // text is authoritative and must not receive inserted spaces.
  const joinedRuns = runs.join(' ');
  const hasWordWeekLabel = /(?:MINGGU|WEEK|الأسبوع|ميڠݢو)/iu.test(joinedRuns);
  const startsWithBareWeekNumber = /^\s*\d{1,2}\s/.test(joinedRuns);
  const rawSource = hasWordWeekLabel || startsWithBareWeekNumber ? joinedRuns : (cellValue || joinedRuns);
  const raw = String(rawSource).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  const markers = [...raw.matchAll(/(?:MINGGU\s*|WEEK\s*|M\s*|الأسبوع\s*|ميڠݢو\s*)(\d{1,2})/giu)];
  if (markers.length) {
    return markers.map((match, index) => {
      const start = match.index ?? 0;
      const end = markers[index + 1]?.index ?? raw.length;
      const segment = raw.slice(start, end);
      return { week:Number(match[1]), dates:parseWordDateRange(segment, sourceYear), raw:segment };
    }).filter(item => item.week >= 1 && item.week <= 60);
  }
  const week = weekFromRuns(runs, cellValue);
  const dates = parseWordDateRange(raw, sourceYear) || parseWordDateRange(dateTextFromRuns(runs), sourceYear);
  // Some legacy tables omit the week label on a continuation row but keep
  // its date range. Return that date evidence so the row can be assigned the
  // next source week without using the old date as the final schedule.
  if (!week) return dates ? [{ week:null, dates, raw }] : [];
  return [{ week, dates, raw }];
}
function dateTextFromRuns(runs) {
  const clean = runs.map(value => String(value).trim()).filter(Boolean);
  if (!clean.length) return '';
  let start = 0;
  if (/^(?:MINGGU|WEEK)\s*\d{1,2}$/i.test(clean[0])) start = 1;
  else if (/^(?:الأسبوع|ميڠݢو)$/u.test(clean[0])) start = /^\d{1,2}$/.test(clean[1] || '') ? 2 : 1;
  else if (/^\d{1,2}$/.test(clean[0])) start = 1;
  return clean.slice(start).join(' ').replace(/\s+/g, ' ').trim();
}
function parseWeekCell(cellData, sourceYear) {
  // Accept the expanded grid-cell view so text/runs inherited from a Word
  // vertical-merge continuation are parsed as part of the same week group.
  const runs = cellData?.runs || cellRuns(cellData?.cell || cellData);
  const value = cellData?.text ?? cellText(cellData?.cell || cellData);
  const entries = parseWeekEntries(runs, value, sourceYear);
  const first = entries[0] || {};
  return {
    week:Number.isInteger(first.week) && first.week >= 1 && first.week <= 60 ? first.week : null,
    dates:first.dates || '',
    entries,
    raw:value
  };
}

function splitMergedEvent(cell) {
  const runs = cellRuns(cell).map(value => value.trim()).filter(Boolean);
  const paragraphs = cellParagraphs(cell);
  const segments = runs.length ? runs : paragraphs;
  if (!segments.length) return { event:'', notes:'' };
  const event = segments[0];
  const notes = segments.slice(1).join('\n').trim() || paragraphs.slice(1).join('\n').trim();
  return { event, notes };
}
function isCalendarBreak(text) {
  const value=String(text||'').trim();
  if (/^(?:PROGRAM|UJIAN|PEPERIKSAAN|KARNIVAL|AKTIVITI|MAJLIS|PROJEK|SAMBUTAN)\b/i.test(value)) return false;
  return /CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR|TAMBAHAN|UMUM|SEKOLAH|TAHUN\s+BARU\s+CINA|AWAL\s+RAMADAN)/i.test(value) || (/^(?:HARI\s+RAYA(?:\s+[A-Z]+)?|TAHUN\s+BARU\s+CINA|DEEPAVALI|KRISMAS|AWAL\s+RAMADAN|GOOD\s+FRIDAY)\b/i.test(value) && /\d{1,2}[./-]\d{1,2}|\d{4}/.test(value));
}
function normalizeDateKey(value) {
  return String(value || '').replace(/[–—]/g,'-').replace(/\s+/g,'').replace(/[^0-9-]/g,'');
}
function isMostlyHeader(labels) {
  const recognized = labels.map(label => definitionForHeader(label)).filter(Boolean);
  return recognized.length >= 3 && recognized.some(item => item.key === 'week');
}
function normalizeWeekText(text) { return String(text || '').replace(/\s+/g, ' ').trim(); }

function buildRowObject(row, header, meta, context) {
  const grid = rowGrid(row, context.verticalMerges);
  if (!grid.cells.length) return null;
  const weekCell = grid.cells[0];
  const weekInfo = parseWeekCell(weekCell, Number(meta.sourceYear) || 2027);
  const expanded = Array.from({ length:Math.max(header.labels.length, grid.width) }, () => '');
  for (const item of grid.cells) expanded[item.start] = item.text;
  const hasFullWidthMerge = grid.cells.some(item => item.start > 0 && item.span > 1 && item.span >= header.labels.length - item.start);
  const mergedSourceCell = hasFullWidthMerge ? grid.cells.find(item => item.start > 0 && item.span > 1 && item.span >= header.labels.length - item.start) : null;
  const object = { extraFields:{}, sourceMergedFields:[], sourceMergedContinuations:[] };
  if (weekCell.verticalMergeActive) object.sourceMergedFields.push('week');
  if (weekCell.verticalMergeContinued) object.sourceMergedContinuations.push('week');

  const firstCellText = weekCell.text;
  if (!weekInfo.week && isCalendarBreak(firstCellText)) {
    const prior = context.lastRecord;
    if (prior) {
      prior.event = [prior.event, firstCellText].filter(Boolean).join('\n');
      return { skip:true, reason:'calendar-break-attached' };
    }
  }

  const explicitDatesColumn = header.schema.find(column => column.key === 'dates');
  const incomingDates = normalizeWeekText(
    weekInfo.dates || (explicitDatesColumn ? expanded[explicitDatesColumn.sourceIndex] : '') || ''
  );
  const eventColumn = header.schema.find(column => column.key === 'event');
  const sourceEventText = eventColumn ? String(expanded[eventColumn.sourceIndex] || '').trim() : '';
  const sourceDateCount = [...String(incomingDates || '').matchAll(/\b\d{1,2}[./-]\d{1,2}(?:[./-]20\d{2})?\b/g)].length;
  const isPJPKTermBreak = Boolean(meta.pjpkDocxProfile && !weekInfo.week &&
    /\bCUTI\s+(?:PENGGAL(?:\s+[IVX0-9]+)?|PERTENGAHAN\s+TAHUN|AKHIR\s+PERSEKOLAHAN)\b/i.test(sourceEventText) &&
    sourceDateCount >= 2);
  if (weekInfo.week) {
    object.week = weekInfo.week;
    context.lastWeek = weekInfo.week;
  } else if (isPJPKTermBreak) {
    // PJPK DOCX term-break rows are unnumbered. Do not infer lastWeek + 1,
    // otherwise the break collides with the next numbered teaching week.
    object.week = null;
    object.sourceHolidayOnly = true;
    object.sourceHolidayLabel = sourceEventText;
    object.sourceTermBreakCalendarRow = true;
    object.dates = incomingDates;
  } else if (context.lastWeek) {
    const previousDateKey = normalizeDateKey(context.lastDates);
    const currentDateKey = normalizeDateKey(incomingDates);
    if (currentDateKey && previousDateKey && currentDateKey !== previousDateKey) {
      object.week = context.lastWeek + 1;
      object.sourceWeekInferred = true;
      context.lastWeek = object.week;
    } else {
      object.week = context.lastWeek;
    }
  }
  if (incomingDates) {
    object.dates = incomingDates;
    context.lastDates = incomingDates;
  } else if (object.week && context.lastDates) {
    object.dates = context.lastDates;
  }
  if (weekInfo.entries?.length > 1) {
    const lastEntry = weekInfo.entries.at(-1);
    context.lastWeek = lastEntry.week;
    context.lastDates = lastEntry.dates || context.lastDates;
  }

  if (mergedSourceCell) {
    const special = splitMergedEvent(mergedSourceCell.cell);
    object.event = special.event;
    object.notes = special.notes;
  } else {
    for (const column of header.schema) {
      if (column.key === 'week' || column.key === 'dates') continue;
      const sourceCell = grid.cells.find(item => item.start === column.sourceIndex);
      if (sourceCell?.verticalMergeActive) object.sourceMergedFields.push(column.key);
      if (sourceCell?.verticalMergeContinued) object.sourceMergedContinuations.push(column.key);
      const value = expanded[column.sourceIndex] || '';
      if (column.extra || String(column.key).startsWith('extra_')) object.extraFields[column.key] = value;
      else object[column.key] = value;
    }
  }

  const hasContent = ['event','domain','field','subField','skill','title','subTitle','sk','sp','objective','activity','bbm','emkKbat','bbmEmkKbat','emk','kbat','notes','rawText']
    .some(key => String(object[key] || '').trim()) || Object.values(object.extraFields).some(value => String(value || '').trim());
  if ((!object.week && !object.sourceHolidayOnly) || !hasContent) return { skip:true, reason:!object.week && !object.sourceHolidayOnly ? 'no-week' : 'empty-week-row' };
  return { object, weekInfo, grid, rowText:grid.cells.map(item => item.text).join(' | ') };
}

/** Parse the original WordprocessingML tables, preserving Word row/cell boundaries. */
export function parseWordDocumentXml(xml, meta = {}, sourceLabel = 'DOCX') {
  const documentRoot = parseWordXml(xml);
  const tables = getTables(documentRoot);
  const candidates = tables.map((table, index) => ({ table, index, header:headerInfoForTable(table), rowCount:getRows(table).length }))
    .filter(item => item.header && item.rowCount > item.header.rowIndex + 1)
    .sort((a,b) => b.header.score - a.header.score || b.rowCount - a.rowCount);

  if (!candidates.length) return { found:false, records:[], columnSchema:[], warnings:[`${sourceLabel}: jadual RPT utama tidak dapat dikenal pasti daripada struktur Word. Fail tidak dipecahkan kepada jadual kecil; semakan manual diperlukan.`], tablesFound:tables.length };

  const primary = candidates[0];
  // Word can split a long DSKP document into page-fragment tables, and later
  // sections may use a different but valid RPT header (for example the
  // Geografi kerja lapangan / standard prestasi section). Keep all tables
  // with a real week header and at least three recognised fields, in document
  // order; do not discard them just because their source schema differs.
  const compatible = candidates
    .filter(item => item.header.keys.includes('week'))
    .sort((a,b) => a.index - b.index);
  const records = [];
  const warnings = [];
  let lastRecord = null;
  let rowNumber = 0;
  let globalLastWeek = null;
  let globalLastDates = '';
  const summaries = [];

  for (const candidate of compatible) {
    const rows = getRows(candidate.table);
    const header = candidate.header;
    const context = { lastWeek:globalLastWeek, lastDates:globalLastDates, lastRecord:null, verticalMerges:new Map() };
    let tableRecords = 0;
    for (let index = header.rowIndex + header.headerRows; index < rows.length; index += 1) {
      rowNumber += 1;
      const built = buildRowObject(rows[index], header, meta, context);
      if (!built || built.skip) {
        if (built?.reason === 'calendar-break-attached' && lastRecord) context.lastRecord = lastRecord;
        continue;
      }
      const { object, weekInfo } = built;
      const rowLabels = rowGrid(rows[index]).cells.map(item => item.text);
      if (isMostlyHeader(rowLabels)) continue;
      const weekEntries = weekInfo.entries?.length ? weekInfo.entries : [{ week:object.week, dates:object.dates }];
      for (let weekIndex = 0; weekIndex < weekEntries.length; weekIndex += 1) {
        const entry = weekEntries[weekIndex];
        const recordObject = {
          ...object,
          week:entry.week || object.week,
          dates:entry.dates || object.dates,
          sourceWeekSequenceIndex:weekIndex + 1,
          sourceWeekSequenceCount:weekEntries.length,
          sourceWeekInferred:Boolean(object.sourceWeekInferred)
        };
        const record = {
          ...recordObject,
          id:`docx-row-${candidate.index + 1}-${index + 1}-${weekIndex + 1}`,
          level:Number(meta.level),
          sourceYear:Number(meta.sourceYear),
          targetYear:Number(meta.targetYear),
          sourceId:meta.sourceId,
          rowIndex:rowNumber,
          sourceTableIndex:candidate.index + 1,
          sourceRowIndex:index + 1,
          sourceFormat:meta.pjpkDocxProfile ? 'DOCX_PJPK_PROFILE' : 'DOCX_WORD_TABLE',
          ...(object.sourceHolidayOnly ? {
            sourceHolidayOnly:true,
            sourceHolidayLabel:object.sourceHolidayLabel || object.event || '',
            sourceTermBreakCalendarRow:Boolean(object.sourceTermBreakCalendarRow)
          } : {})
        };
        records.push(record);
        lastRecord = record;
        context.lastRecord = record;
        tableRecords += 1;
      }
    }
    globalLastWeek = context.lastWeek;
    globalLastDates = context.lastDates;
    summaries.push({ tableIndex:candidate.index + 1, rowCount:tableRecords, headerRow:header.rowIndex + 1, columnSchema:header.schema, warnings:[] });
  }

  const schema = [];
  const schemaKeys = new Set();
  for (const candidate of compatible) {
    for (const column of candidate.header.schema) {
      if (schemaKeys.has(column.key)) continue;
      schemaKeys.add(column.key);
      schema.push(column);
    }
  }
  if (records.length === 0) warnings.push(`${sourceLabel}: header jadual dikenal pasti tetapi tiada rekod minggu yang mempunyai kandungan.`);
  const weekNumbers = [...new Set(records.map(record => Number(record.week)).filter(Number.isInteger))].sort((a,b)=>a-b);
  return {
    found:true,
    records,
    columnSchema:schema,
    headerNames:primary.header.labels,
    headerRow:primary.header.rowIndex + 1,
    tableSummaries:summaries,
    tablesFound:tables.length,
    selectedTableIndexes:compatible.map(item => item.index + 1),
    weekNumbers,
    warnings
  };
}


function exactKP2027ProfileForHeader(labels = [], meta = {}) {
  const normalized = labels.map(normalizeHeader);
  const normalizedSubject = String(meta.subject || '').replace(/\s+/g, ' ').trim();
  const isSejarahSubject = /^sejarah(?:\s+tingkatan\s+1)?$/i.test(normalizedSubject);
  const sejarahHeaders = ['MINGGU / TARIKH','BIDANG / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','CADANGAN AKTIVITI','EMK & BBM','CATATAN'];
  if (isSejarahSubject && sejarahHeaders.length === normalized.length && sejarahHeaders.every((header,index)=>normalizeHeader(header)===normalized[index])) {
    return KP2027_LAYOUT_PROFILES.sejarahT1;
  }
  const matches = [
    { profile:KP2027_LAYOUT_PROFILES.englishV5, headers:['WEEK / DATES','SKILL','CONTENT STANDARD','LEARNING STANDARD','SUGGESTED ACTIVITIES','EMK & BBM','NOTES'] },
    { profile:KP2027_LAYOUT_PROFILES.bahasaMelayuT1, headers:['MINGGU / TARIKH','BIDANG / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','CADANGAN AKTIVITI','EMK & BBM','CATATAN'] },
    { profile:KP2027_LAYOUT_PROFILES.technologyDigital, headers:['MINGGU / TARIKH','PROJEK / TAJUK','STANDARD KANDUNGAN','STANDARD PEMBELAJARAN','CADANGAN AKTIVITI','EMK & BBM','CATATAN'] }
  ];
  return matches.find(item => item.headers.length === normalized.length && item.headers.every((header,index)=>normalizeHeader(header)===normalized[index]))?.profile || null;
}

function kp2027HolidayLabel(profile, values, weekCellText) {
  const second = String(values?.[1] || '').replace(/\s+/g,' ').trim();
  const first = String(weekCellText || '').replace(/\s+/g,' ').trim();
  if (/^CUTI\b/i.test(second)) return second;
  if (/^(?:CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR)|TERM\s+BREAK|SCHOOL\s+BREAK)/i.test(first)) return first.replace(/\s+\d{1,2}\s+[\p{L}]+.*$/u,'').trim() || second || first;
  return '';
}

/**
 * Dedicated reader for exact SmartRPH KP2027 Word layouts, including the
 * Bahasa Melayu and Sejarah Tingkatan 1 source profiles. Subject-specific
 * routing avoids treating Sejarah as the same profile merely because the
 * physical header labels are identical.
 */
export function parseKP2027ProfileDocumentXml(xml, meta = {}, sourceLabel = 'KP2027 DOCX') {
  const documentRoot = parseWordXml(xml);
  const tables = getTables(documentRoot);
  const candidates = [];
  for (let tableIndex=0; tableIndex<tables.length; tableIndex+=1) {
    const rows = getRows(tables[tableIndex]);
    const limit = Math.min(rows.length,12);
    for (let rowIndex=0; rowIndex<limit; rowIndex+=1) {
      const { labels } = expandedHeaderLabels(rows[rowIndex]);
      const profile = exactKP2027ProfileForHeader(labels, meta);
      if (profile) candidates.push({ table:tables[tableIndex],tableIndex,rows,headerRow:rowIndex,labels,profile });
    }
  }
  if (!candidates.length) return { found:false, records:[], columnSchema:[], warnings:[], tablesFound:tables.length };

  const candidate = candidates.sort((a,b)=>b.rows.length-a.rows.length)[0];
  const profile = candidate.profile;
  const columnSchema = profile.columns.map(column=>({
    ...column,
    layoutProfile:profile.id,
    ...(column.layoutRole ? { layoutRole:column.layoutRole } : {})
  }));
  const records=[];
  const warnings=[];
  const verticalMerges=new Map();
  let lastWeek=null;
  let lastDates='';
  let rowNumber=0;
  let holidayRows=0;
  let continuationRows=0;

  for (let index=candidate.headerRow+1; index<candidate.rows.length; index+=1) {
    rowNumber+=1;
    const grid=rowGrid(candidate.rows[index],verticalMerges);
    if (!grid.cells.length) continue;
    const expanded=Array.from({length:columnSchema.length},()=> '');
    for (const item of grid.cells) expanded[item.start]=item.text;
    const weekCell=grid.cells.find(item=>item.start===0);
    if (!weekCell) continue;
    const rawWeekCell=String(weekCell.text||'').trim();
    if (!rawWeekCell && expanded.slice(1).every(value=>!String(value||'').trim())) continue;

    const weekInfo=parseWeekCell(weekCell,Number(meta.sourceYear)||2027);
    const breakLabel=/^(?:CUTI\s+(?:PENGGAL|PERTENGAHAN|AKHIR)|TERM\s+BREAK|SCHOOL\s+BREAK)/i.test(rawWeekCell.replace(/\s+/g,' '));
    const incomingDates=normalizeWeekText(weekInfo.dates || parseWordDateRange(rawWeekCell,Number(meta.sourceYear)||2027) || '');
    let week=Number.isInteger(weekInfo.week) ? weekInfo.week : null;
    if (week !== null) {
      lastWeek=week;
    } else if (!breakLabel && lastWeek !== null) {
      const priorKey=normalizeDateKey(lastDates);
      const currentKey=normalizeDateKey(incomingDates);
      if (incomingDates && priorKey && currentKey!==priorKey) {
        week=lastWeek+1;
        lastWeek=week;
      } else {
        week=lastWeek;
      }
    }
    const dates=incomingDates || (week!==null ? lastDates : '');
    if (dates) lastDates=dates;

    const record={
      id:`kp2027-${profile.id}-${candidate.tableIndex+1}-${index+1}`,
      week,
      originalWeek:week,
      dates,
      sourceWeekLabel:rawWeekCell,
      sourceMergedFields:[],
      sourceMergedContinuations:[],
      extraFields:{},
      level:Number(meta.level),
      sourceYear:Number(meta.sourceYear),
      targetYear:Number(meta.targetYear),
      sourceId:meta.sourceId,
      sourceFramework:'KP2027',
      kp2027Profile:profile.id,
      rowIndex:rowNumber,
      sourceTableIndex:candidate.tableIndex+1,
      sourceRowIndex:index+1,
      sourceFormat:'DOCX_KP2027_PROFILE'
    };
    if (weekCell.verticalMergeActive) record.sourceMergedFields.push('week');
    if (weekCell.verticalMergeContinued) record.sourceMergedContinuations.push('week');
    if (weekCell.verticalMergeContinued) continuationRows+=1;

    for (const column of columnSchema) {
      if (column.key==='week') continue;
      const sourceCell=grid.cells.find(item=>item.start===column.sourceIndex);
      if (sourceCell?.verticalMergeActive) record.sourceMergedFields.push(column.key);
      if (sourceCell?.verticalMergeContinued) record.sourceMergedContinuations.push(column.key);
      record[column.key]=String(expanded[column.sourceIndex]||'').trim();
    }

    const allText=[rawWeekCell,...columnSchema.slice(1).map(column=>record[column.key]||'')].join('\n');
    const holidayLabel=kp2027HolidayLabel(profile,expanded,rawWeekCell);
    const noFormalTeaching=/HOLIDAY\s+WEEK|MINGGU\s+CUTI|TERM\s+BREAK|SCHOOL\s+BREAK|TIADA\s+PDP|NO\s+FORMAL\s+PDP|NO\s+PDP/i.test(allText);
    const holidayOnly=Boolean(holidayLabel && (noFormalTeaching || breakLabel));
    if (holidayOnly) {
      record.sourceHolidayOnly=true;
      record.sourceHolidayLabel=holidayLabel;
      holidayRows+=1;
    }

    const hasContent=columnSchema.slice(1).some(column=>String(record[column.key]||'').trim());
    if (!hasContent && !dates) continue;
    if (week===null && !breakLabel && !hasContent) continue;
    records.push(record);
  }

  const weekNumbers=[...new Set(records.map(record=>Number(record.week)).filter(Number.isInteger))].sort((a,b)=>a-b);
  if (!records.length) warnings.push(`${sourceLabel}: header KP2027 dikenal pasti tetapi tiada baris pengajaran yang dapat dibaca.`);
  return {
    found:true,
    records,
    columnSchema,
    headerNames:candidate.labels,
    headerRow:candidate.headerRow+1,
    tableSummaries:[{tableIndex:candidate.tableIndex+1,rowCount:records.length,headerRow:candidate.headerRow+1,columnSchema,warnings:[]}],
    tablesFound:tables.length,
    selectedTableIndexes:[candidate.tableIndex+1],
    weekNumbers,
    kp2027Profile:profile.id,
    statistics:{rowsRead:records.length,holidayRows,weekNumbers:weekNumbers.length,mergedContinuationRows:continuationRows},
    warnings
  };
}

export function inferWordDocumentFramework(xml, filename, sourceYear, level, expectedFramework) {
  const doc = parseWordXml(xml);
  const text = nodeTextAll(doc).toUpperCase();
  const name = String(filename || '').toUpperCase();
  if (/KP\s*2027|KURIKULUM PERSEKOLAHAN\s+2027/.test(name + ' ' + text)) return 'KP2027';
  if (/\bDSKP\b|DOKUMEN STANDARD KURIKULUM DAN PENTAKSIRAN/.test(name + ' ' + text)) return 'DSKP';
  if (/\bKSSM\b/.test(name + ' ' + text)) return 'DSKP';
  return expectedFramework || null;
}
