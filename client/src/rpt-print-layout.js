import { getPJPKPreviewColumnWidths, isPJPKSubject } from './pjpk-display-layout.js';

const PALETTE = {
  navy: '#203B55',
  navyDeep: '#172F45',
  teal: '#2F7D80',
  pale: '#EAF1F5',
  paleBlue: '#F3F7FA',
  border: '#CAD6DF',
  text: '#253746',
  muted: '#617484',
  white: '#FFFFFF'
};

/**
 * Returns true when a continuation row must omit a particular physical cell.
 * Standard PDF rows merge WEEK only; DATE is repeated for every meeting.
 * Word KP2027 profiles can still declare additional source-merged columns.
 */
export function shouldOmitRPTContinuationCell(row, columnIndex, layoutType = '') {
  const index = Number(columnIndex);
  const standardPdf = layoutType === 'STANDARD_PDF' ||
    Boolean(row?.standardPdfMeetingContinuation || row?.weekOnlyContinuation || row?.standardPdfLayout);

  // Standard PDF output has a strict physical-column contract: only MINGGU
  // can be continued/merged. Ignore legacy continuation metadata for TARIKH
  // and content columns because it shifts every cell in the second meeting.
  if (standardPdf) {
    if (!row?.continuation) return false;
    return index === 0;
  }
  if (layoutType === 'PENDIDIKAN_ISLAM_JAWI') return Boolean(row?.continuation) && index === 0;

  if (Array.isArray(row?.continuationColumns) && row.continuationColumns.map(Number).includes(index)) return true;
  if (!row?.continuation) return false;
  return index < 2;
}

/**
 * Normalize old and new standard-PDF preview metadata to the same layout used
 * by the Science PDF export: merge MINGGU only, repeat TARIKH, keep all lesson
 * columns as physical cells. Old previews could still carry a date rowSpan or
 * continuationColumns=[0,1]; those legacy hints must never reach the renderer.
 */
export function normalizeStandardPdfMeetingRows(rows = [], layoutType = '') {
  if (layoutType !== 'STANDARD_PDF' || !Array.isArray(rows)) return rows;

  const normalized = rows.map(row => ({
    ...row,
    rowSpanColumns: (Array.isArray(row?.rowSpanColumns) ? row.rowSpanColumns : [])
      .filter(item => Number(item?.index) === 0),
    continuationColumns: (Array.isArray(row?.continuationColumns) ? row.continuationColumns : [])
      .map(Number).filter(index => index === 0)
  }));

  let anchorIndex = -1;
  let anchorDate = '';
  let span = 0;

  const setAnchorSpan = () => {
    if (anchorIndex < 0) return;
    normalized[anchorIndex].rowSpanColumns = span > 1 ? [{ index:0, rowSpan:span }] : [];
  };

  for (let index = 0; index < normalized.length; index += 1) {
    const row = normalized[index];
    const cells = Array.isArray(row.cells) ? [...row.cells] : [];
    row.cells = cells;

    if (row.eventRow || row.fullWidthEvent || row.termBreakEvent) {
      setAnchorSpan();
      anchorIndex = -1;
      anchorDate = '';
      span = 0;
      continue;
    }

    const weekText = String(cells[0] ?? '').trim();
    const hasWeek = /^(?:M\s*)?\d{1,2}$/i.test(weekText);
    const hasLessonContent = cells.slice(2).some(value => String(value ?? '').trim());
    const dateText = String(cells[1] ?? '').trim();
    const explicitContinuation = Boolean(row.weekOnlyContinuation || row.standardPdfMeetingContinuation || row.continuation) && !weekText;
    const inferredContinuation = !weekText && anchorIndex >= 0 && hasLessonContent &&
      (!dateText || !anchorDate || dateText === anchorDate);

    if (hasWeek) {
      setAnchorSpan();
      anchorIndex = index;
      anchorDate = dateText;
      span = 1;
      row.continuation = false;
      row.standardPdfMeetingContinuation = false;
      row.weekOnlyContinuation = false;
      row.continuationColumns = [];
      continue;
    }

    if (explicitContinuation || inferredContinuation) {
      if (!cells[1] && anchorDate) cells[1] = anchorDate;
      row.continuation = true;
      row.standardPdfMeetingContinuation = true;
      row.weekOnlyContinuation = true;
      row.continuationColumns = [0];
      row.rowSpanColumns = [];
      if (anchorIndex >= 0) {
        span += 1;
        normalized[anchorIndex].rowSpanColumns = [{ index:0, rowSpan:span }];
      }
      continue;
    }

    setAnchorSpan();
    anchorIndex = -1;
    anchorDate = '';
    span = 0;
  }

  setAnchorSpan();
  return normalized;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function stripLabel(value, label) {
  return String(value ?? '').replace(new RegExp(`^\\s*${label}\\s*:\\s*`, 'i'), '').trim();
}

function widthWeights(preview, plan = {}) {
  const headers = Array.isArray(preview?.headers) ? preview.headers : [];
  const supplied = Array.isArray(preview?.columnWidths) ? preview.columnWidths : [];
  if (isPJPKSubject(plan?.subject) && headers.length === 10) {
    return getPJPKPreviewColumnWidths(headers.length).map(value => `${value.toFixed(3)}%`);
  }
  const weights = headers.map((header, index) => {
    const key = String(header ?? '').toLocaleUpperCase('ms');
    if (supplied[index] && Number.isFinite(Number(supplied[index]))) return Math.max(7, Number(supplied[index]));
    if (key.includes('MINGGU')) return preview?.layoutType === 'STANDARD_PDF' ? 15 : 9;
    if (key.includes('TARIKH')) return 20;
    if (key.includes('STANDARD PEMBELAJARAN')) return 32;
    if (key.includes('STANDARD KANDUNGAN')) return 25;
    if (key.includes('AKTIVITI')) return 28;
    if (key.includes('BBM') || key.includes('EMK') || key.includes('KBAT')) return 24;
    if (key.includes('CATATAN')) return 22;
    if (key.includes('PERKARA')) return 22;
    if (key.includes('BIDANG') || key.includes('SUBBIDANG') || key.includes('KEMAHIRAN')) return 24;
    if (key.includes('PJ / PK')) return 12;
    return 22;
  });
  const total = weights.reduce((sum, value) => sum + value, 0) || 1;
  return weights.map(value => `${(value / total * 100).toFixed(3)}%`);
}

function renderRows(rows = [], layoutType = '', previewHeadersForRender = []) {
  const standardPdf = layoutType === 'STANDARD_PDF';
  const islamicJawi = layoutType === 'PENDIDIKAN_ISLAM_JAWI';
  const renderableRows = normalizeStandardPdfMeetingRows(rows, layoutType);
  const hasSeparateWeekDate = /^(?:MINGGU|WEEK)$/i.test(String(previewHeadersForRender[0] || '')) && /^(?:TARIKH|DATES)$/i.test(String(previewHeadersForRender[1] || ''));
  return renderableRows.map(row => {
    if (row.eventRow) {
      const cells = row.cells || [];
      if (islamicJawi) {
        const note = String(cells[cells.length - 1] || '').trim();
        const span = Math.max(1,cells.length - (note ? 2 : 1));
        return `<tr class="event-row"><td class="week-cell">${escapeHtml(cells[0] || '')}</td><td class="event-cell" colspan="${span}">${escapeHtml(cells[1] || '')}</td>${note ? `<td>${escapeHtml(note)}</td>` : ''}</tr>`;
      }
      if (standardPdf) {
        if (row.fullWidthEvent) {
          return `<tr class="event-row"><td class="event-cell" colspan="${Math.max(1, cells.length || previewHeadersForRender.length || 9)}">${escapeHtml(cells[0] || '')}</td></tr>`;
        }
        if (hasSeparateWeekDate || cells.length >= 9) {
          const eventSpan = Math.max(1, Number(row.eventColSpan) || (cells.length - (String(cells[cells.length - 1] || '').trim() ? 3 : 2)));
          const noteValue = eventSpan < cells.length - 2 ? cells[cells.length - 1] || '' : '';
          return `<tr class="event-row"><td class="week-cell">${escapeHtml(cells[0] || '')}</td><td class="date-cell">${escapeHtml(cells[1] || '')}</td><td class="event-cell" colspan="${eventSpan}">${escapeHtml(cells[2] || '')}</td>${noteValue ? `<td>${escapeHtml(noteValue)}</td>` : ''}</tr>`;
        }
        // Backward compatibility for previews saved before WEEK and DATES
        // became independent columns.
        return `<tr class="event-row"><td class="week-cell">${escapeHtml(cells[0] || '')}</td><td class="event-cell" colspan="6">${escapeHtml(cells[1] || '')}</td><td>${escapeHtml(cells[7] || '')}</td></tr>`;
      }
      if (row.termBreakEvent) {
        return `<tr class="event-row"><td class="week-cell">${escapeHtml(cells[0] || '')}</td><td class="event-cell" colspan="${Math.max(1,cells.length - 1)}">${escapeHtml(cells[1] || '')}</td></tr>`;
      }
      const eventSpan = Math.max(1,cells.length - 2);
      return `<tr class="event-row"><td class="week-cell">${escapeHtml(cells[0] || '')}</td><td class="date-cell">${escapeHtml(cells[1] || '')}</td><td class="event-cell" colspan="${eventSpan}">${escapeHtml(cells[2] || '')}</td></tr>`;
    }
    const spanMap = new Map((row.rowSpanColumns || [])
      .filter(item => !standardPdf || Number(item.index) === 0)
      .map(item => [Number(item.index),Number(item.rowSpan)]));
    const cells = (row.cells || []).map((value, index) => {
      if (shouldOmitRPTContinuationCell(row,index,layoutType)) return '';
      const classes = [index === 0 ? 'week-cell' : '', (index === 1 && (!standardPdf || hasSeparateWeekDate)) ? 'date-cell' : ''].filter(Boolean).join(' ');
      const explicitSpan = (standardPdf || islamicJawi) && index !== 0 ? undefined : spanMap.get(index);
      // Standard PDF meeting rows intentionally merge WEEK only. Never apply the
      // legacy paired WEEK+DATE fallback to these rows, or DATE disappears
      // from the second meeting and shifts every later cell one column left.
      const fallbackSpan = !standardPdf && !islamicJawi && !row.continuation && row.rowSpan > 1 && index < 2 ? Number(row.rowSpan) : 0;
      const span = explicitSpan || fallbackSpan;
      const rowSpan = span > 1 ? ` rowspan="${span}"` : '';
      return `<td class="${classes}"${rowSpan}>${escapeHtml(value)}</td>`;
    }).join('');
    const rowClasses = [
      row.continuation ? 'continuation-row' : '',
      row.sainsT1MeetingContinuation ? 'sains-t1-meeting-continuation' : ''
    ].filter(Boolean).join(' ');
    return `<tr${rowClasses ? ` class="${rowClasses}"` : ''}>${cells}</tr>`;
  }).join('');
}

function renderCalendarTable(rows = []) {
  return `<table class="calendar-table"><thead><tr><th>MINGGU</th><th>TARIKH</th><th>CUTI / CATATAN</th></tr></thead><tbody>${rows.map(row => `<tr class="${row.shaded ? 'shade' : ''}"><td class="calendar-week">${escapeHtml(row.week)}</td><td class="calendar-date">${escapeHtml(row.dates)}</td><td>${escapeHtml(row.note)}</td></tr>`).join('')}</tbody></table>`;
}

function renderCover({ year, subject, level, school }) {
  return `<section class="front-page">
    <div class="front-kpm">KEMENTERIAN PENDIDIKAN MALAYSIA</div>
    <div class="front-rule"></div>
    <div class="front-title"><div class="front-eyebrow">RANCANGAN PENGAJARAN TAHUNAN</div><h1>(RPT) SESI ${escapeHtml(year)}</h1></div>
    <div class="front-subject">${escapeHtml(subject)}</div>
    <div class="front-level">${escapeHtml(level)}</div>
    <div class="front-fields">
      <div><strong>NAMA GURU</strong><span>____________________________________________</span></div>
      <div><strong>KELAS</strong><span>____________________________________________</span></div>
      <div><strong>SEKOLAH</strong><span>${escapeHtml(school || '____________________________________________')}</span></div>
    </div>
  </section>`;
}

function renderCalendarPage(calendar) {
  if (!calendar?.entries?.length) return '';
  return `<section class="calendar-page page-break">
    <h1>${escapeHtml(calendar.title || `TAKWIM PERSEKOLAHAN ${calendar.year || ''}`)}</h1>
    <div class="calendar-columns">
      <div>${renderCalendarTable(calendar.left || [])}</div>
      <div>${renderCalendarTable(calendar.right || [])}</div>
    </div>
  </section>`;
}

function renderApprovalPage() {
  return `<section class="approval-page page-break">
    <h1>PENGESAHAN</h1>
    <div class="approval-grid">
      <div><strong>Disediakan oleh:</strong><div class="signature-line"></div><span>Nama:</span><span>Jawatan:</span><span>Tarikh:</span></div>
      <div><strong>Disemak oleh:</strong><div class="signature-line"></div><span>Nama:</span><span>Jawatan:</span><span>Tarikh:</span></div>
      <div><strong>Disahkan oleh:</strong><div class="signature-line"></div><span>Nama:</span><span>Jawatan:</span><span>Tarikh:</span></div>
    </div>
  </section>`;
}

/** A single print stylesheet is shared by the Bank RPT view and Export page. */
export function buildRPTPrintDocument({ preview = {}, plan = {} } = {}) {
  const level = String(plan.level ?? '').toLocaleLowerCase('ms') === 'peralihan'
    ? 'PERALIHAN'
    : `TINGKATAN ${plan.level ?? '—'}`;
  const year = plan.targetYear ?? '—';
  const school = stripLabel(preview.school, 'NAMA SEKOLAH') || 'Belum ditetapkan';
  const subject = plan.subject || stripLabel(preview.subjectInfo, 'MATA PELAJARAN') || '—';
  const headers = Array.isArray(preview.headers) ? preview.headers : [];
  const isPjpk = isPJPKSubject(plan?.subject);
  const colgroup = widthWeights(preview, plan).map(width => `<col style="width:${width}">`).join('');
  const headerHtml = headers.map(header => `<th>${escapeHtml(header)}</th>`).join('');
  const bodyHtml = renderRows(preview.rows || [], preview.layoutType || '', headers);
  const curriculumLine = String(preview.subtitle || `TAKWIM ${year}`)
    .replace(/\s*[|·]\s*TAHUN\s+\d{4}\s*[|·]\s*TAKWIM\s+JOHOR\s*$/i, '')
    .replace(/\s+/g, ' ').trim();
  const cover = renderCover({ year, subject, level, school });
  const calendar = renderCalendarPage(preview.calendar);
  const approval = renderApprovalPage();

  return `<!doctype html>
<html lang="ms">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(subject)}_${escapeHtml(level)}_RPT_${escapeHtml(year)}</title>
<style>
:root{--navy:${PALETTE.navy};--navy-deep:${PALETTE.navyDeep};--teal:${PALETTE.teal};--pale:${PALETTE.pale};--pale-blue:${PALETTE.paleBlue};--border:${PALETTE.border};--text:${PALETTE.text};--muted:${PALETTE.muted};--white:${PALETTE.white}}
*{box-sizing:border-box}html,body{margin:0;padding:0;color:var(--text);font-family:Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.document{width:100%;padding:0}.page-break{break-before:page;page-break-before:always}.front-page{min-height:184mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:10mm 18mm}.front-kpm{font-size:12px;font-weight:800;letter-spacing:.1em;color:var(--navy)}.front-rule{width:100%;height:3px;background:var(--teal);margin:12mm 0 14mm}.front-title{color:var(--navy)}.front-eyebrow{font-size:15px;font-weight:800;letter-spacing:.1em}.front-title h1{font-size:27px;margin:8px 0 22px}.front-subject{font-size:25px;font-weight:800;color:var(--navy);text-transform:uppercase;margin-top:9mm}.front-level{font-size:19px;font-weight:700;margin-top:5px}.front-fields{width:min(660px,100%);margin-top:18mm;text-align:left;display:grid;gap:14px}.front-fields div{display:grid;grid-template-columns:145px 1fr;gap:10px;font-size:11px}.front-fields strong{color:var(--navy);letter-spacing:.04em}.front-fields span{border-bottom:1px solid var(--border);min-height:20px;padding-bottom:3px}
.calendar-page h1{text-align:center;color:var(--navy);font-size:17px;letter-spacing:.04em;margin:0 0 5px}.calendar-columns{display:grid;grid-template-columns:1fr 1fr;gap:11px}.calendar-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8px;line-height:1.22}.calendar-table th{background:var(--navy);color:#fff;border:1px solid var(--navy-deep);padding:5px 4px;text-align:left;font-size:8px}.calendar-table td{border:1px solid var(--border);padding:3.5px 4px;vertical-align:middle;overflow-wrap:anywhere}.calendar-table th:first-child,.calendar-week{width:13%;text-align:center;font-weight:800}.calendar-table th:nth-child(2),.calendar-date{width:26%}.calendar-week{color:var(--navy)}.calendar-table tr:nth-child(even) td{background:var(--pale-blue)}.calendar-table tr.shade td{background:#E5EAEE!important}.calendar-table td:last-child{width:61%}
.brandbar{display:flex;justify-content:space-between;align-items:center;background:var(--navy);color:#fff;padding:11px 16px;border-radius:6px 6px 0 0}.brandbar-label{font-size:8px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;opacity:.9}.brandbar-mark{font-size:17px;font-weight:800;letter-spacing:.06em}.year-pill{padding:6px 10px;border:1px solid rgba(255,255,255,.48);border-radius:4px;font-size:9px;font-weight:700;letter-spacing:.08em}.title-block{background:var(--pale);border-bottom:3px solid var(--teal);padding:13px 16px 12px}.title-block h1{font-size:17px;line-height:1.25;margin:0 0 5px;color:var(--navy);letter-spacing:.025em}.title-block p{font-size:9px;line-height:1.35;margin:0;color:var(--muted);font-weight:700;letter-spacing:.035em}.metadata{display:grid;grid-template-columns:2fr 1.35fr 1fr;gap:8px;margin:11px 0 13px}.meta-card{border:1px solid var(--border);border-radius:4px;padding:8px 10px;min-height:42px;background:#fff}.meta-label{display:block;color:var(--muted);font-size:7px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:4px}.meta-value{display:block;color:var(--navy);font-size:9px;font-weight:700;overflow-wrap:anywhere}
.table-wrap{width:100%;overflow:visible}table.rpt-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8px;line-height:1.35}table.rpt-table-rtl{direction:rtl}table.rpt-table.pjpk-rpt-table{width:100%!important;min-width:100%!important;max-width:100%;table-layout:fixed}table.rpt-table-rtl th,table.rpt-table-rtl td{text-align:right;unicode-bidi:plaintext}table.rpt-table-rtl th{text-align:center}table.rpt-table thead{display:table-header-group}table.rpt-table th{background:var(--navy);color:#fff;border:1px solid var(--navy-deep);padding:7px 5px;text-align:center;font-size:7.5px;font-weight:800;letter-spacing:.025em;vertical-align:middle;overflow-wrap:anywhere}table.rpt-table td{border:1px solid var(--border);padding:6px 5px;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere;background:#fff}table.rpt-table tbody tr:nth-child(even) td{background:var(--pale-blue)}table.rpt-table td.week-cell{background:#DCE8F0!important;color:var(--navy);font-weight:800;text-align:center;font-size:9px;white-space:pre-line}table.rpt-table td.event-cell{background:#EAF1F5!important;color:var(--navy);text-align:center;font-weight:800;vertical-align:middle}table.rpt-table tr.event-row td{background:#EAF1F5!important}table.rpt-table td.date-cell{background:#F0F5F8!important;color:#425A6B;text-align:center;font-weight:700;font-size:7.5px}table.rpt-table tr{break-inside:avoid;page-break-inside:avoid}table.rpt-table tr.continuation-row td{border-top-color:#E4EBF0}table.rpt-table tr.sains-t1-meeting-continuation td{border-top-color:#8796A0!important;border-top-width:1px!important}.footer{display:flex;justify-content:space-between;gap:12px;border-top:1px solid var(--border);margin-top:12px;padding-top:7px;color:var(--muted);font-size:7px;letter-spacing:.035em}
.approval-page h1{text-align:center;color:var(--navy);font-size:17px;margin:4mm 0 22mm}.approval-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22mm;font-size:10px}.approval-grid>div{display:flex;flex-direction:column;gap:9px}.approval-grid strong{color:var(--navy);font-size:11px}.signature-line{height:45mm;border-bottom:1px solid #8797A3;margin-bottom:7mm}.approval-grid span{font-size:9px;color:var(--text)}
@page{size:A4 landscape;margin:10mm 9mm 12mm}
@media print{.document{padding:0}.brandbar{border-radius:0}.front-page{min-height:185mm}.calendar-page,.rpt-page,.approval-page{break-before:page;page-break-before:always}.calendar-columns{break-inside:avoid;page-break-inside:avoid}table.rpt-table thead{display:table-header-group}table.rpt-table tr{break-inside:avoid;page-break-inside:avoid}.metadata,.brandbar,.title-block{break-inside:avoid;page-break-inside:avoid}}
@media screen{body{background:#eef2f5;padding:18px}.document{max-width:1600px;margin:0 auto;background:#fff;padding:18px;box-shadow:0 8px 28px rgba(28,49,66,.12)}.table-wrap{overflow:auto}.front-page,.calendar-page,.rpt-page,.approval-page{background:#fff;margin-bottom:18px;padding:16px;box-shadow:0 3px 12px rgba(28,49,66,.08)}}
</style>
</head>
<body>
<main class="document">
  ${cover}
  ${calendar}
  <section class="rpt-page page-break">
    <div class="brandbar"><div><div class="brandbar-label">Perancangan Kurikulum Sekolah</div><div class="brandbar-mark">RPT</div></div><div class="year-pill">TAHUN ${escapeHtml(year)}</div></div>
    <section class="title-block"><h1>RANCANGAN PENGAJARAN TAHUNAN</h1><p>${escapeHtml(curriculumLine)}</p></section>
    <section class="metadata">
      <div class="meta-card"><span class="meta-label">Nama Sekolah</span><span class="meta-value">${escapeHtml(school)}</span></div>
      <div class="meta-card"><span class="meta-label">Mata Pelajaran</span><span class="meta-value">${escapeHtml(subject)}</span></div>
      <div class="meta-card"><span class="meta-label">Tingkatan</span><span class="meta-value">${escapeHtml(level)}</span></div>
    </section>
    <div class="table-wrap"><table class="rpt-table${preview.layoutType === 'PENDIDIKAN_ISLAM_JAWI' ? ' rpt-table-rtl' : ''}${isPjpk ? ' pjpk-rpt-table' : ''}"><colgroup>${colgroup}</colgroup><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>
    <footer class="footer"><span>RANCANGAN PENGAJARAN TAHUNAN · ${escapeHtml(year)}</span><span>${escapeHtml(subject)} · ${escapeHtml(level)}</span></footer>
  </section>
  ${approval}
</main>
<script>window.onload=()=>window.print()<\/script>
</body></html>`;
}
