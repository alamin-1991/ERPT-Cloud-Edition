/** Helpers for legacy RPT/DSKP week labels and stacked table headers. */
export function parseLegacyWeekValue(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const match = text.match(/^(?:(?:MINGGU|WEEK|M)\s*)?(\d{1,2})(?:\.0+)?$/i);
  if (!match) return null;
  const number = Number(match[1]);
  return number >= 1 && number <= 60 ? number : null;
}

export function parseLegacyWeekEntries(value) {
  const text = String(value ?? '').trim();
  if (!text) return [];

  const rangeMatch = text.match(/\b(?:M(?:INGGU)?|WEEK)\s*(\d{1,2})\s*[-–—]\s*(?:(?:M(?:INGGU)?|WEEK)\s*)?(\d{1,2})\b/i);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (end >= start && end - start <= 60) return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }

  const markers = [...text.matchAll(/\b(?:M(?:INGGU)?|WEEK)\s*(\d{1,2})\b/gi)].map(match => Number(match[1]));
  const unique = [...new Set(markers)].filter(number => Number.isInteger(number) && number >= 1 && number <= 60);
  if (unique.length) return unique;

  const single = parseLegacyWeekValue(text);
  return Number.isInteger(single) ? [single] : [];
}

export function combineLegacyHeaderRows(headerValues = [], nextHeaderValues = []) {
  const headers = [...headerValues].map(value => String(value ?? '').trim());
  const next = nextHeaderValues.map(value => String(value ?? '').trim());
  const parts = next.filter(Boolean);
  const isSplitPjPk = parts.length > 0 && parts.every(value => /^(?:PJ|PK)$/i.test(value));
  if (!isSplitPjPk) return { headers, consumedRows:1 };

  for (let index = 0; index < headers.length; index += 1) {
    if (/^PJ$/i.test(headers[index]) && /^PK$/i.test(next[index] || '')) headers[index] = 'PJ / PK';
    else if (!headers[index] && next[index]) headers[index] = next[index];
  }
  return { headers, consumedRows:2 };
}
