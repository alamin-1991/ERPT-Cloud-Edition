/**
 * PJPK preview table widths. These percentages add up to 100% so the
 * 10-column school template expands across the full document content area.
 * The first two columns retain their compact week/date proportions while
 * the eight teaching-content columns share the remaining space equally.
 */
export const PJPK_PREVIEW_COLUMN_WIDTHS = Object.freeze([6, 14, 10, 10, 10, 10, 10, 10, 10, 10]);

export function isPJPKSubject(subject) {
  const value = String(subject ?? '').normalize('NFKC').trim().toLocaleLowerCase('ms');
  return /\bpjpk\b/.test(value) || /pendidikan\s+jasmani/.test(value) || /jasmani.*kesihatan/.test(value);
}

export function getPJPKPreviewColumnWidths(columnCount = 10) {
  const count = Math.max(1, Math.min(20, Number(columnCount) || 10));
  const source = PJPK_PREVIEW_COLUMN_WIDTHS;
  const weights = count === source.length
    ? [...source]
    : Array.from({ length: count }, (_, index) => source[index] ?? 10);
  const total = weights.reduce((sum, value) => sum + value, 0) || 1;
  return weights.map(value => Number((value / total * 100).toFixed(4)));
}
