/**
 * Pelaksanaan berperingkat KP2027:
 * 2027: Tingkatan 1; 2028: Tingkatan 1–2; ...; 2031: Tingkatan 1–5.
 * Bermula tahun sasaran 2032, KP2027 ialah kurikulum semasa bagi semua tingkatan.
 * RPT DSKP lama kekal boleh dibaca sebagai sumber sejarah/arkib.
 */
export const DSKP_RETIREMENT_YEAR = 2032;
export const KP2027_FIRST_YEAR_BY_LEVEL = Object.freeze({
  1:2027,
  2:2028,
  3:2029,
  4:2030,
  5:2031
});

export function expectedCurriculumForLevel(year, level) {
  const academicYear = Number(year);
  const form = Number(level);
  if (!Number.isInteger(academicYear) || !Number.isInteger(form) || form < 1 || form > 5) return null;
  if (academicYear >= DSKP_RETIREMENT_YEAR) return 'KP2027';
  return academicYear >= KP2027_FIRST_YEAR_BY_LEVEL[form] ? 'KP2027' : 'DSKP';
}

export function detectCurriculumFramework({ filename = '', documentText = '', year, level } = {}) {
  const combined = `${filename} ${documentText}`.toLocaleUpperCase('ms');
  if (/KP\s*2027|DK\s*2027|KURIKULUM PERSEKOLAHAN\s+2027/.test(combined)) return 'KP2027';
  if (/\bDSKP\b|DOKUMEN STANDARD KURIKULUM DAN PENTAKSIRAN|\bKSSM\b/.test(combined)) return 'DSKP';
  return expectedCurriculumForLevel(year, level);
}

export function buildCurriculumContext({ sourceYear, targetYear, level, detectedSourceFramework = null } = {}) {
  const sourceFramework = detectedSourceFramework || expectedCurriculumForLevel(sourceYear, level);
  const targetFramework = expectedCurriculumForLevel(targetYear, level);
  const targetAcademicYear = Number(targetYear);
  const transitionActive = targetAcademicYear >= 2027 && targetAcademicYear < DSKP_RETIREMENT_YEAR;
  const warnings = [];

  if (sourceFramework && targetFramework && sourceFramework !== targetFramework) {
    warnings.push(`Peralihan kurikulum dikesan: sumber ${sourceFramework}, sasaran Tingkatan ${level} tahun ${targetYear} menggunakan ${targetFramework}. Sistem mengekalkan kandungan sumber dan tidak menukar SK/SP secara automatik; guru perlu menyemak padanan kurikulum.`);
  }

  return {
    sourceFramework,
    targetFramework,
    transitionActive,
    dskpRetirementYear:DSKP_RETIREMENT_YEAR,
    status:targetAcademicYear >= DSKP_RETIREMENT_YEAR ? 'KP2027_SEMUA_TINGKATAN' : 'PERALIHAN_BERPERINGKAT',
    warnings
  };
}
