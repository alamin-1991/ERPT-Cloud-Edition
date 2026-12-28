const COLORS = {
  navy: '203B55',
  navyDeep: '172F45',
  teal: '2F7D80',
  pale: 'EAF1F5',
  paleBlue: 'F3F7FA',
  border: 'CAD6DF',
  text: '253746',
  muted: '617484',
  white: 'FFFFFF',
  week: 'DCE8F0',
  date: 'F0F5F8',
  event: 'EAF1F5'
};

const PAGE_SIZE_WIDTH = 16838;
const PAGE_HEIGHT = 11906;
const PAGE_WIDTH = 15838;
const COLUMN_GAP = 110;

function cleanText(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/\uFFFD/g, '');
}

function xmlEscape(value) {
  return cleanText(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[character]);
}

function paragraph(text, {
  size = 16,
  color = COLORS.text,
  bold = false,
  align = 'left',
  before = 0,
  after = 35,
  line = 230,
  italic = false,
  allCaps = false,
  rtl = false
} = {}) {
  const value = cleanText(text);
  const lines = value.split('\n');
  const runs = lines.map((lineText, index) => {
    const textRun = `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Traditional Arabic"/><w:sz w:val="${size}"/><w:color w:val="${color}"/>${rtl ? '<w:rtl/>' : ''}${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}${allCaps ? '<w:caps/>' : ''}</w:rPr><w:t xml:space="preserve">${xmlEscape(lineText || ' ')}</w:t></w:r>`;
    return index ? `<w:r><w:br/></w:r>${textRun}` : textRun;
  }).join('');
  return `<w:p><w:pPr>${rtl ? '<w:bidi/>' : ''}<w:jc w:val="${rtl ? 'right' : align}"/><w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/></w:pPr>${runs}</w:p>`;
}

function cellMargins({ top = 75, start = 75, bottom = 75, end = 75 } = {}) {
  return `<w:tcMar><w:top w:w="${top}" w:type="dxa"/><w:start w:w="${start}" w:type="dxa"/><w:bottom w:w="${bottom}" w:type="dxa"/><w:end w:w="${end}" w:type="dxa"/></w:tcMar>`;
}

function tableBorders(color = COLORS.border, size = 5) {
  return `<w:tblBorders><w:top w:val="single" w:sz="${size}" w:color="${color}"/><w:left w:val="single" w:sz="${size}" w:color="${color}"/><w:bottom w:val="single" w:sz="${size}" w:color="${color}"/><w:right w:val="single" w:sz="${size}" w:color="${color}"/><w:insideH w:val="single" w:sz="${size}" w:color="${color}"/><w:insideV w:val="single" w:sz="${size}" w:color="${color}"/></w:tblBorders>`;
}

function tableProperties(width, { borders = COLORS.border, borderSize = 5, indent = 0, rtl = false } = {}) {
  return `<w:tblPr>${rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${width}" w:type="dxa"/><w:tblInd w:w="${indent}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${tableBorders(borders, borderSize)}<w:tblCellMar>${'<w:top w:w="70" w:type="dxa"/><w:start w:w="70" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:end w:w="70" w:type="dxa"/>'}</w:tblCellMar></w:tblPr>`;
}

function gridXml(widths) {
  return `<w:tblGrid>${widths.map(width => `<w:gridCol w:w="${Math.max(1, Math.round(width))}"/>`).join('')}</w:tblGrid>`;
}

function cellXml(text, width, {
  fill = COLORS.white,
  color = COLORS.text,
  fontSize = 15,
  bold = false,
  align = 'left',
  vertical = 'top',
  gridSpan = 1,
  vMerge = '',
  margins = {},
  borderColor = COLORS.border,
  borderSize = 5,
  omitText = false,
  italic = false,
  rtl = false
} = {}) {
  const safeWidth = Math.max(1, Math.round(width));
  const span = gridSpan > 1 ? `<w:gridSpan w:val="${gridSpan}"/>` : '';
  const merge = vMerge ? `<w:vMerge w:val="${vMerge}"/>` : '';
  const cellText = omitText || vMerge === 'continue' ? '' : cleanText(text);
  const paragraphs = cellText.split('\n').map(line => paragraph(line, {
    size: fontSize, color, bold, align, after: 18, line: 220, italic, rtl
  })).join('') || paragraph('', { size: fontSize, color, after: 0 });
  return `<w:tc><w:tcPr><w:tcW w:w="${safeWidth}" w:type="dxa"/>${span}${merge}<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>${cellMargins(margins)}<w:vAlign w:val="${vertical}"/><w:tcBorders><w:top w:val="single" w:sz="${borderSize}" w:color="${borderColor}"/><w:left w:val="single" w:sz="${borderSize}" w:color="${borderColor}"/><w:bottom w:val="single" w:sz="${borderSize}" w:color="${borderColor}"/><w:right w:val="single" w:sz="${borderSize}" w:color="${borderColor}"/></w:tcBorders></w:tcPr>${paragraphs}</w:tc>`;
}

function tableXml(widths, rows, { borders = COLORS.border, borderSize = 5, indent = 0, rtl = false } = {}) {
  const width = widths.reduce((sum, item) => sum + item, 0);
  return `<w:tbl>${tableProperties(width, { borders, borderSize, indent, rtl })}${gridXml(widths)}${rows.join('')}</w:tbl>`;
}

function tableRow(cells, { header = false, cantSplit = false, height = null } = {}) {
  const props = [
    header ? '<w:tblHeader w:val="true"/>' : '',
    cantSplit ? '<w:cantSplit/>' : '',
    height ? `<w:trHeight w:val="${height}" w:hRule="atLeast"/>` : ''
  ].filter(Boolean).join('');
  return `<w:tr>${props ? `<w:trPr>${props}</w:trPr>` : ''}${cells.join('')}</w:tr>`;
}

function pageBreak() {
  return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
}

function columnWeights(headers = [], supplied = []) {
  const values = headers.map((header, index) => {
    if (supplied[index] && Number.isFinite(Number(supplied[index]))) return Math.max(6, Number(supplied[index]));
    const key = String(header || '').toUpperCase();
    if (key.includes('MINGGU') || key === 'WEEK') return 9;
    if (key.includes('TARIKH') || key === 'DATES') return 13;
    if (key.includes('STANDARD PEMBELAJARAN')) return 17;
    if (key.includes('STANDARD KANDUNGAN')) return 14;
    if (key.includes('OBJEKTIF')) return 14;
    if (key.includes('AKTIVITI')) return 15;
    if (key.includes('KOMPETENSI')) return 12;
    if (key.includes('CATATAN')) return 13;
    if (key.includes('TAJUK') || key.includes('TEMA') || key.includes('BIDANG')) return 13;
    if (key.includes('BBM') || key.includes('EMK') || key.includes('KBAT')) return 13;
    return 12;
  });
  const total = values.reduce((sum, value) => sum + value, 0) || 1;
  return values.map(value => Math.round(PAGE_WIDTH * value / total));
}

function buildMetadataTable({ school, subject, level, year }) {
  const widths = [PAGE_WIDTH * 0.46, PAGE_WIDTH * 0.28, PAGE_WIDTH * 0.26].map(Math.round);
  const row = tableRow([
    cellXml(school, widths[0], { fill: 'F4F7F9', fontSize: 16, bold: true, color: COLORS.navy, vertical: 'center' }),
    cellXml(`MATA PELAJARAN\n${subject}`, widths[1], { fill: 'F4F7F9', fontSize: 16, bold: true, color: COLORS.navy, vertical: 'center' }),
    cellXml(`${level}\nTAHUN ${year}`, widths[2], { fill: 'F4F7F9', fontSize: 16, bold: true, color: COLORS.navy, vertical: 'center' })
  ], { cantSplit: true });
  return tableXml(widths, [row]);
}

function headerRow(headers, widths, { rtl = false } = {}) {
  const cells = headers.map((header, index) => cellXml(header, widths[index], {
    fill: COLORS.navy, color: COLORS.white, fontSize: 15, bold: true,
    align: 'center', vertical: 'center', rtl, borderColor: COLORS.navyDeep,
    margins: { top: 100, bottom: 100, start: 55, end: 55 }, borderSize: 7
  }));
  return tableRow(cells, { header: true, cantSplit: true, height: 600 });
}

function isNumberedWeek(value) {
  return /^(?:M\s*)?\d{1,2}$/i.test(String(value ?? '').trim());
}

function hasMeetingContent(cells = []) {
  return cells.slice(2).some(value => String(value ?? '').trim());
}

function prepareStandardPdfRows(rows = []) {
  const source = rows.map(row => ({ ...row, cells: Array.isArray(row?.cells) ? [...row.cells] : [] }));
  const result = [];
  for (let index = 0; index < source.length; index += 1) {
    const row = source[index];
    if (row.eventRow || row.fullWidthEvent || row.termBreakEvent) {
      result.push({ ...row, docxCells: buildEventCells(row, row.cells.length || 9, true) });
      continue;
    }
    const weekText = String(row.cells[0] ?? '').trim();
    const continuation = Boolean(row.continuation || row.weekOnlyContinuation || row.standardPdfMeetingContinuation) && !weekText;
    if (continuation && !row.cells[1]) {
      for (let prev = index - 1; prev >= 0; prev -= 1) {
        const prior = source[prev];
        if (prior.eventRow || prior.fullWidthEvent || prior.termBreakEvent) break;
        if (isNumberedWeek(prior.cells[0])) {
          row.cells[1] = prior.cells[1] || '';
          break;
        }
      }
    }

    let weekSpan = 1;
    if (isNumberedWeek(weekText)) {
      for (let next = index + 1; next < source.length; next += 1) {
        const candidate = source[next];
        if (candidate.eventRow || candidate.fullWidthEvent || candidate.termBreakEvent) break;
        const candidateWeek = String(candidate.cells?.[0] ?? '').trim();
        if (isNumberedWeek(candidateWeek)) break;
        const candidateContinuation = Boolean(candidate.continuation || candidate.weekOnlyContinuation || candidate.standardPdfMeetingContinuation) && !candidateWeek;
        if (!candidateContinuation && !hasMeetingContent(candidate.cells)) break;
        weekSpan += 1;
      }
    }
    result.push({ ...row, docxContinuation: continuation, docxWeekSpan: weekSpan });
  }
  return result;
}

function buildEventCells(row, columnCount, standardPdf) {
  const cells = row.cells || [];
  if (row.fullWidthEvent) return [{ text: cells[0] || '', span: columnCount, fill: COLORS.event, bold: true, align: 'center', vertical: 'center' }];
  if (standardPdf && row.islamicJawi) {
    const note=String(cells[columnCount-1]||'').trim();
    return [
      {text:cells[0]||'',span:1,fill:COLORS.event,bold:true,align:'center',vertical:'center'},
      {text:cells[1]||'',span:Math.max(1,columnCount-(note?2:1)),fill:COLORS.event,bold:true,align:'center',vertical:'center'},
      ...(note?[{text:cells[columnCount-1],span:1,fill:COLORS.event,align:'right'}]:[])
    ];
  }
  if (standardPdf) {
    if (columnCount >= 9 || cells.length >= 9) {
      const span = Math.max(1, Number(row.eventColSpan) || (columnCount - 2 - (String(cells[columnCount - 1] || '').trim() ? 1 : 0)));
      const hasTrailingNote = span < columnCount - 2 && String(cells[columnCount - 1] || '').trim();
      const specs = [
        { text: cells[0] || '', span: 1, fill: COLORS.event, bold: true, align: 'center', vertical: 'center', rtl:row.rtl },
        { text: cells[1] || '', span: 1, fill: COLORS.event, align: 'center', vertical: 'center', rtl:row.rtl },
        { text: cells[2] || '', span, fill: COLORS.event, bold: true, align: 'center', vertical: 'center' }
      ];
      if (hasTrailingNote) specs.push({ text: cells[columnCount - 1] || '', span: 1, fill: COLORS.event, align: 'left' });
      return specs;
    }
    return [
      { text: cells[0] || '', span: 1, fill: COLORS.event, align: 'center' },
      { text: cells[1] || '', span: Math.max(1, columnCount - 2), fill: COLORS.event, bold: true, align: 'center' },
      ...(cells[columnCount - 1] ? [{ text: cells[columnCount - 1], span: 1, fill: COLORS.event }] : [])
    ];
  }
  if (row.termBreakEvent) {
    return [
      { text: cells[0] || '', span: 1, fill: COLORS.event, bold: true, align: 'center' },
      { text: cells[1] || '', span: Math.max(1, columnCount - 1), fill: COLORS.event, bold: true, align: 'center' }
    ];
  }
  return [
    { text: cells[0] || '', span: 1, fill: COLORS.event, align: 'center' },
    { text: cells[1] || '', span: 1, fill: COLORS.event, align: 'center' },
    { text: cells[2] || '', span: Math.max(1, columnCount - 2), fill: COLORS.event, bold: true, align: 'center' }
  ];
}

function buildBodyRow(row, rowIndex, widths, layoutType, standardPdf, columnCount) {
  if (row.eventRow || row.fullWidthEvent || row.termBreakEvent) {
    const specs = buildEventCells(row, columnCount, standardPdf);
    const remainingWidths = [...widths];
    const cells = specs.map(spec => {
      const width = remainingWidths.splice(0, spec.span).reduce((sum, item) => sum + item, 0);
      return cellXml(spec.text, width, {
        fill: spec.fill || COLORS.event,
        color: COLORS.navy,
        fontSize: 15,
        bold: spec.bold ?? true,
        align: spec.align || 'center',
        vertical: spec.vertical || 'center',
        gridSpan: spec.span,
        margins: { top: 95, bottom: 95, start: 70, end: 70 },
        rtl:layoutType === 'PENDIDIKAN_ISLAM_JAWI'
      });
    });
    return tableRow(cells, { cantSplit: false });
  }

  const isIslamicJawi = layoutType === 'PENDIDIKAN_ISLAM_JAWI';
  const sourceCells = Array.isArray(row.cells) ? row.cells : [];
  const cells = [];
  const rowSpanMap = new Map((row.rowSpanColumns || []).map(item => [Number(item.index), Number(item.rowSpan)]));
  if (!standardPdf && !row.continuation && Number(row.rowSpan) > 1) {
    for (let index = 0; index < Math.min(2, columnCount); index += 1) {
      if (!rowSpanMap.has(index)) rowSpanMap.set(index, Number(row.rowSpan));
    }
  }
  const continuationSet = new Set((row.continuationColumns || []).map(Number));
  if (standardPdf && row.docxContinuation) continuationSet.add(0);
  const zebra = rowIndex % 2 === 0 ? COLORS.paleBlue : COLORS.white;

  for (let column = 0; column < columnCount; column += 1) {
    const isWeek = column === 0;
    const isDate = !isIslamicJawi && column === 1;
    const fill = isWeek ? COLORS.week : (isDate ? COLORS.date : zebra);
    const span = rowSpanMap.get(column);
    let merge = '';
    let omitText = false;

    if (standardPdf) {
      if (isWeek && (span > 1 || row.docxWeekSpan > 1)) merge = 'restart';
      else if (isWeek && row.docxContinuation) { merge = 'continue'; omitText = true; }
    } else {
      if (row.continuation && column < 2) continuationSet.add(column);
      if (span > 1) merge = 'restart';
      else if (continuationSet.has(column)) { merge = 'continue'; omitText = true; }
    }

    cells.push(cellXml(sourceCells[column] || '', widths[column] || 100, {
      fill,
      color: isWeek ? COLORS.navy : (isDate ? COLORS.muted : COLORS.text),
      fontSize: isWeek ? 16 : 15,
      bold: isWeek || isDate,
      align: isWeek || isDate ? 'center' : 'left',
      vertical: isWeek || isDate ? 'center' : 'top',
      vMerge: merge,
      omitText,
      margins: { top: 85, bottom: 85, start: 65, end: 65 },
      borderSize: row.continuation || row.sainsT1MeetingContinuation ? 4 : 5,
      rtl:isIslamicJawi
    }));
  }
  return tableRow(cells, { cantSplit: false });
}

function buildRPTTable(preview) {
  const headers = Array.isArray(preview.headers) ? preview.headers : [];
  const columnCount = headers.length || 8;
  const widths = columnWeights(headers, preview.columnWidths);
  const total = widths.reduce((sum, value) => sum + value, 0);
  widths[widths.length - 1] += PAGE_WIDTH - total;
  const islamicJawi = preview.layoutType === 'PENDIDIKAN_ISLAM_JAWI';
  const standardPdf = preview.layoutType === 'STANDARD_PDF' || islamicJawi;
  const rows = [headerRow(headers, widths, { rtl:islamicJawi })];
  const body = preview.layoutType === 'STANDARD_PDF'
    ? prepareStandardPdfRows(preview.rows || [])
    : (islamicJawi ? (preview.rows || []).map(row => ({ ...row, docxContinuation:Boolean(row.continuation), docxWeekSpan:Number(row.rowSpan || 1) })) : (preview.rows || []));
  body.forEach((row, index) => {
    if (standardPdf && row.docxCells) {
      const specs = row.docxCells;
      const remaining = [...widths];
      const cells = specs.map(spec => {
        const width = remaining.splice(0, spec.span).reduce((sum, value) => sum + value, 0);
        return cellXml(spec.text, width, {
          fill: spec.fill || COLORS.event,
          color: COLORS.navy,
          fontSize: 15,
          bold: spec.bold ?? true,
          align: spec.align || 'center',
          vertical: spec.vertical || 'center', rtl:preview.layoutType === 'PENDIDIKAN_ISLAM_JAWI',
          gridSpan: spec.span,
          margins: { top: 95, bottom: 95, start: 70, end: 70 }
        });
      });
      rows.push(tableRow(cells));
      return;
    }
    rows.push(buildBodyRow(row, index, widths, preview.layoutType || '', standardPdf, columnCount));
  });
  return tableXml(widths, rows, { borderSize: 5, rtl:islamicJawi });
}

function buildCalendar(preview) {
  const calendar = preview.calendar;
  if (!calendar?.entries?.length) return '';
  const left = calendar.left || [];
  const right = calendar.right || [];
  const rowCount = Math.max(left.length, right.length);
  const widths = [Math.round(PAGE_WIDTH * 0.075), Math.round(PAGE_WIDTH * 0.135), Math.round(PAGE_WIDTH * 0.29), Math.round(PAGE_WIDTH * 0.075), Math.round(PAGE_WIDTH * 0.135), 0];
  widths[5] = PAGE_WIDTH - widths.slice(0, 5).reduce((sum, value) => sum + value, 0);
  const rows = [tableRow([
    cellXml('MINGGU', widths[0], { fill: COLORS.navy, color: COLORS.white, bold: true, align: 'center', fontSize: 14 }),
    cellXml('TARIKH', widths[1], { fill: COLORS.navy, color: COLORS.white, bold: true, align: 'center', fontSize: 14 }),
    cellXml('CUTI / CATATAN', widths[2], { fill: COLORS.navy, color: COLORS.white, bold: true, align: 'center', fontSize: 14 }),
    cellXml('MINGGU', widths[3], { fill: COLORS.navy, color: COLORS.white, bold: true, align: 'center', fontSize: 14 }),
    cellXml('TARIKH', widths[4], { fill: COLORS.navy, color: COLORS.white, bold: true, align: 'center', fontSize: 14 }),
    cellXml('CUTI / CATATAN', widths[5], { fill: COLORS.navy, color: COLORS.white, bold: true, align: 'center', fontSize: 14 })
  ], { header: true, cantSplit: true })];
  for (let index = 0; index < rowCount; index += 1) {
    const entries = [left[index], right[index]];
    const cells = [];
    entries.forEach(entry => {
      const fill = entry?.shaded ? 'E5EAEE' : (index % 2 === 0 ? COLORS.white : COLORS.paleBlue);
      cells.push(cellXml(entry?.week || '', widths[cells.length], { fill, fontSize: 13, bold: true, align: 'center', vertical: 'center' }));
      cells.push(cellXml(entry?.dates || '', widths[cells.length], { fill, fontSize: 13, align: 'center', vertical: 'center' }));
      cells.push(cellXml(entry?.note || '', widths[cells.length], { fill, fontSize: 13 }));
    });
    rows.push(tableRow(cells));
  }
  return tableXml(widths, rows, { borderSize: 4 });
}

function titleBanner(year, subject, level, subtitle, school) {
  const widths = [PAGE_WIDTH * 0.72, PAGE_WIDTH * 0.28].map(Math.round);
  const brand = tableRow([
    cellXml('RPT  ·  RANCANGAN PENGAJARAN TAHUNAN', widths[0], { fill: COLORS.navy, color: COLORS.white, fontSize: 20, bold: true, vertical: 'center', margins: { top: 125, bottom: 125, start: 150, end: 100 }, borderColor: COLORS.navy }),
    cellXml(`TAHUN ${year}`, widths[1], { fill: COLORS.teal, color: COLORS.white, fontSize: 18, bold: true, align: 'center', vertical: 'center', borderColor: COLORS.teal })
  ], { cantSplit: true, height: 640 });
  const heading = paragraph('RANCANGAN PENGAJARAN TAHUNAN', { size: 24, color: COLORS.navy, bold: true, align: 'center', before: 180, after: 30 });
  const sub = paragraph(subtitle || `${subject} · ${level}`, { size: 16, color: COLORS.muted, bold: true, align: 'center', after: 140 });
  const meta = buildMetadataTable({ school, subject, level, year });
  return tableXml(widths, [brand], { borders: COLORS.navy, borderSize: 0 }) + heading + sub + meta + paragraph('', { after: 80 });
}

function buildCover({ year, subject, level, school }) {
  const topWidths = [PAGE_WIDTH];
  const banner = tableRow([
    cellXml('RPT', PAGE_WIDTH, { fill: COLORS.navy, color: COLORS.white, fontSize: 48, bold: true, align: 'center', vertical: 'center', margins: { top: 500, bottom: 500, start: 250, end: 250 }, borderColor: COLORS.navy, borderSize: 0 })
  ], { cantSplit: true, height: 2200 });
  const title = paragraph('KEMENTERIAN PENDIDIKAN MALAYSIA', { size: 22, color: COLORS.navy, bold: true, align: 'center', before: 700, after: 350 });
  const rpt = paragraph('RANCANGAN PENGAJARAN TAHUNAN', { size: 32, color: COLORS.navyDeep, bold: true, align: 'center', before: 250, after: 120 });
  const session = paragraph(`(RPT) SESI ${year}`, { size: 28, color: COLORS.teal, bold: true, align: 'center', after: 550 });
  const subjectTitle = paragraph(String(subject).toLocaleUpperCase('ms'), { size: 34, color: COLORS.navy, bold: true, align: 'center', after: 160 });
  const levelTitle = paragraph(level, { size: 24, color: COLORS.text, bold: true, align: 'center', after: 650 });
  const fieldsWidths = [PAGE_WIDTH * 0.30, PAGE_WIDTH * 0.70].map(Math.round);
  const fieldRows = [
    ['NAMA SEKOLAH', school || '____________________________________________'],
    ['NAMA GURU', '____________________________________________'],
    ['KELAS', '____________________________________________']
  ].map(([label, value]) => tableRow([
    cellXml(label, fieldsWidths[0], { fill: COLORS.pale, color: COLORS.navy, bold: true, fontSize: 18, vertical: 'center', margins: { top: 150, bottom: 150, start: 130, end: 130 } }),
    cellXml(value, fieldsWidths[1], { fill: COLORS.white, fontSize: 18, vertical: 'center', margins: { top: 150, bottom: 150, start: 130, end: 130 } })
  ], { cantSplit: true, height: 700 }));
  return tableXml(topWidths, [banner], { borders: COLORS.navy, borderSize: 0 }) + title + rpt + session + subjectTitle + levelTitle + tableXml(fieldsWidths, fieldRows, { borderSize: 7 });
}

function buildApprovalPage() {
  const widths = [PAGE_WIDTH / 3, PAGE_WIDTH / 3, PAGE_WIDTH - 2 * Math.round(PAGE_WIDTH / 3)];
  const heading = paragraph('PENGESAHAN', { size: 26, color: COLORS.navy, bold: true, align: 'center', before: 200, after: 700 });
  const labels = ['DISEDIAKAN OLEH', 'DISEMAK OLEH', 'DISAHKAN OLEH'];
  const signatureCells = labels.map((label, index) => {
    const content = `${label}\n\n\n\n____________________________\nNama: ______________________\nJawatan: ____________________\nTarikh: _____________________`;
    return cellXml(content, widths[index], { fill: COLORS.white, color: COLORS.text, fontSize: 16, bold: false, vertical: 'top', margins: { top: 150, bottom: 150, start: 140, end: 140 } });
  });
  return heading + tableXml(widths, [tableRow(signatureCells, { cantSplit: true, height: 3800 })]);
}

function footerXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="15838"/></w:tabs><w:spacing w:before="0" w:after="0"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="14"/><w:color w:val="${COLORS.muted}"/></w:rPr><w:t>RANCANGAN PENGAJARAN TAHUNAN</w:t></w:r><w:r><w:tab/></w:r><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="14"/><w:color w:val="${COLORS.muted}"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
}

function documentRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`;
}

function stylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:lang w:val="ms-MY"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="40" w:line="230" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="16"/><w:color w:val="${COLORS.text}"/></w:rPr></w:style></w:styles>`;
}

function contentTypesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
}

function rootRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
}

export function buildDocxDocumentXml({ preview = {}, plan = {}, settings = {} } = {}) {
  const year = plan.targetYear || 2027;
  const subject = plan.subject || 'Mata Pelajaran';
  const level = String(plan.level ?? '').toLocaleLowerCase('ms') === 'peralihan'
    ? 'PERALIHAN'
    : `TINGKATAN ${plan.level ?? '—'}`;
  const school = cleanText(settings.schoolName || String(preview.school || '').replace(/^\s*NAMA SEKOLAH\s*:\s*/i, '') || 'Belum ditetapkan');
  const curriculumLine = cleanText(preview.subtitle || `${subject} · ${level} · TAHUN ${year}`).replace(/\s+/g, ' ').trim();
  const body = [
    buildCover({ year, subject, level, school }),
    pageBreak()
  ];
  if (preview.calendar?.entries?.length) {
    body.push(paragraph(preview.calendar.title || `TAKWIM PERSEKOLAHAN ${year}`, { size: 24, color: COLORS.navy, bold: true, align: 'center', after: 250 }));
    body.push(paragraph(`Kumpulan persekolahan · Tahun ${year}`, { size: 14, color: COLORS.muted, align: 'center', after: 180 }));
    body.push(buildCalendar(preview));
    body.push(pageBreak());
  }
  body.push(titleBanner(year, subject, level, curriculumLine, school));
  body.push(buildRPTTable(preview));
  body.push(paragraph(`RANCANGAN PENGAJARAN TAHUNAN · ${year} · ${subject} · ${level}`, { size: 12, color: COLORS.muted, align: 'right', before: 100, after: 0 }));
  body.push(pageBreak());
  body.push(buildApprovalPage());

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body.join('')}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="${PAGE_SIZE_WIDTH}" w:h="${PAGE_HEIGHT}" w:orient="landscape"/><w:pgMar w:top="440" w:right="500" w:bottom="520" w:left="500" w:header="220" w:footer="240" w:gutter="0"/><w:cols w:space="425"/><w:docGrid w:linePitch="360"/></w:sectPr></w:body></w:document>`;
}

export const DOCX_PACKAGE_PARTS = {
  '[Content_Types].xml': contentTypesXml,
  '_rels/.rels': rootRelsXml,
  'word/_rels/document.xml.rels': documentRelsXml,
  'word/styles.xml': stylesXml,
  'word/footer1.xml': footerXml
};

export const DOCX_LAYOUT = { orientation: 'landscape', pageWidth: PAGE_SIZE_WIDTH, pageHeight: PAGE_HEIGHT, contentWidth: PAGE_WIDTH };
