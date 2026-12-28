export const DEFAULT_SUBJECTS = [
  'Bahasa Melayu',
  'Bahasa Inggeris',
  'Matematik',
  'Sains',
  'Sejarah',
  'Geografi',
  'Pendidikan Islam',
  'Pendidikan Moral',
  'Pendidikan Seni Visual',
  'Pendidikan Muzik',
  'PJPK',
  'RBT',
  'ASK',
  'Bahasa Arab',
  'Bahasa Arab Komunikasi'
];

/** Keep the first spelling/order and remove only blank or duplicate catalogue entries. */
export function normalizeSubjectList(input) {
  if (!Array.isArray(input)) throw new TypeError('Senarai subjek mesti dalam bentuk senarai.');
  if (input.length > 200) throw new RangeError('Maksimum 200 subjek boleh didaftarkan.');
  const seen = new Set();
  const result = [];
  for (const value of input) {
    if (typeof value !== 'string') throw new TypeError('Nama subjek mesti dalam bentuk teks.');
    const name = value.trim().replace(/\s+/g, ' ');
    if (!name) continue;
    if (name.length > 100) throw new RangeError('Nama subjek tidak boleh melebihi 100 aksara.');
    const key = name.toLocaleLowerCase('ms');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result;
}
