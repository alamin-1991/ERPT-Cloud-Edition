const COLUMN_DEFINITIONS = [
  { key:'level', aliases:['TINGKATAN','TINGKATAN MURID','FORM','LEVEL'], kind:'text' },
  { key:'week', aliases:['MINGGU','MINGGU KE','MINGGU PERSEKOLAHAN','WEEK','WEEK NO','الأسبوع','周次','ميڠݢو'], kind:'number' },
  { key:'dates', aliases:['TARIKH','TARIKH MULA','TARIKH AKHIR','TEMPOH','DATE','日期'], kind:'text' },
  { key:'event', aliases:['PERKARA','CATATAN TAKWIM','CUTI','AKTIVITI KHAS'], kind:'textarea' },
  { key:'domain', aliases:['PJ / PK','PJ/PK','PJ','PK','DOMAIN','PJPK','PENDIDIKAN JASMANI / PENDIDIKAN KESIHATAN'], kind:'text' },
  { key:'field', aliases:['BIDANG','بيدڠ','领域'], kind:'textarea' },
  { key:'subField', aliases:['SUBBIDANG','SUB BIDANG','سوببيدڠ'], kind:'textarea' },
  { key:'skill', aliases:['KEMAHIRAN','SKILL','SKILLS','المهارة','المهارات','技能'], kind:'textarea' },
  { key:'title', aliases:['TAJUK','TEMA','TEMA / TAJUK','TEMA/TAJUK','THEME / TOPIC','THEME/TOPIC','TOPIC / THEME','TOPIC/THEME','TOPIK','UNIT','تاجوق / تيما','تاجوق/تيما','课题','标题'], kind:'textarea' },
  { key:'subTitle', aliases:['SUBTAJUK','SUB TOPIK','SUBTOPIK','副标题'], kind:'textarea' },
  { key:'sk', aliases:['STANDARD KANDUNGAN','STANDARD KANDUNGAN (SK)','CONTENT STANDARD','CONTENT STANDARDS','SK','ستندرد كاندوڠن','معيار المحتوى','内容标准'], kind:'textarea' },
  { key:'sp', aliases:['STANDARD PEMBELAJARAN','STANDARD PEMBELAJARAN (SP)','LEARNING STANDARD','LEARNING STANDARDS','SP','معيار التعلّم','معيار التعلم','学习标准','ستندرد ڤمبلاجرن','ستندرد ڤمبالجرن'], kind:'textarea' },
  { key:'objective', aliases:['OBJEKTIF','OBJEKTIF PEMBELAJARAN','OBJECTIVE','OBJECTIVES','HASIL PEMBELAJARAN','أوبجيكتيف'], kind:'textarea' },
  { key:'competency', aliases:['KOMPETENSI','KOMPETENSI PEMBELAJARAN','COMPETENCY','كومڤيتنسي'], kind:'textarea' },
  { key:'standardPerformanceLevel', aliases:['TAHAP PENGUASAAN','STANDARD PRESTASI TAHAP PENGUASAAN'], kind:'textarea' },
  { key:'performanceInterpretation', aliases:['TAFSIRAN','STANDARD PRESTASI TAFSIRAN'], kind:'textarea' },
  { key:'criteria', aliases:['KRITERIA'], kind:'textarea' },
  { key:'workProcess', aliases:['PROSES KERJA'], kind:'textarea' },
  { key:'strategy', aliases:['STRATEGI PDP','STRATEGI PENGAJARAN DAN PEMBELAJARAN'], kind:'textarea' },
  { key:'standardPerformance', aliases:['STANDARD PRESTASI'], kind:'textarea' },
  { key:'activity', aliases:['AKTIVITI','AKTIVITI PEMBELAJARAN','CADANGAN AKTIVITI','SUGGESTED ACTIVITIES','SUGGESTED ACTIVITY','PENGAJARAN DAN PEMBELAJARAN','چادڠن اكتيۏيتي','活动'], kind:'textarea' },
  { key:'bbm', aliases:['BBM','BAHAN BANTU MENGAJAR','BAHAN'], kind:'textarea' },
  { key:'emkBbm', aliases:['EMK & BBM','EMK/BBM','EMK DAN BBM','BBM & EMK','BBM/EMK'], kind:'textarea' },
  { key:'emkKbat', aliases:['EMK / KBAT','EMK/KBAT','EMK DAN KBAT'], kind:'textarea' },
  { key:'bbmEmkKbat', aliases:['BBM / EMK / KBAT','BBM/EMK/KBAT'], kind:'textarea' },
  { key:'emk', aliases:['EMK','ELEMEN MERENTAS KURIKULUM'], kind:'textarea' },
  { key:'kbat', aliases:['KBAT','KEMAHIRAN BERFIKIR ARAS TINGGI'], kind:'textarea' },
  { key:'notes', aliases:['CATATAN','NOTA','NOTES','NOTE','REMARKS','الملاحظات','الملاحظة','备注','چاتنت','چاتتن'], kind:'textarea' },
  { key:'project', aliases:['PROJEK','PROJEK / TAJUK','PROJEK/TAJUK','PROJECT','PROJECT / TITLE','项目'], kind:'textarea' },
  { key:'learningContent', aliases:['KANDUNGAN PEMBELAJARAN','LEARNING CONTENT','学习内容'], kind:'textarea' }
];

export function normalizeHeader(value) {
  return String(value ?? '').toUpperCase().replace(/[\r\n]+/g, ' ').replace(/[：:]/g, '').replace(/\s+/g, ' ').trim();
}

export function definitionForHeader(header) {
  const normalized = normalizeHeader(header);
  // Exact matching first prevents 'BBM / EMK / KBAT' from being captured by 'BBM'.
  for (const definition of COLUMN_DEFINITIONS) {
    if (definition.aliases.some(alias => normalizeHeader(alias) === normalized)) return definition;
  }
  // Prefix matching supports bilingual headings that append a translation after the main label.
  for (const definition of COLUMN_DEFINITIONS) {
    if (definition.aliases.some(alias => {
      const candidate = normalizeHeader(alias);
      if (normalized === candidate) return true;
      if (!normalized.startsWith(candidate)) return false;
      const next = normalized.slice(candidate.length, candidate.length + 1);
      return next === ' ' || next === '(' || (!!next && !/[A-Z0-9]/.test(next));
    })) return definition;
  }
  return null;
}

const IGNORED_SOURCE_KEYS = new Set([
  'standardPerformanceLevel', 'performanceInterpretation', 'standardPerformance',
  'criteria', 'workProcess', 'strategy'
]);

function standardLearningComponentKey(label, index) {
  const normalized = normalizeHeader(label);
  if (!/(?:STANDARD PEMBELAJARAN|\bSP\b)/i.test(normalized)) return null;
  if (!/(PSIKOMOTOR|KOGNITIF|AFEKTIF)/i.test(normalized)) return null;
  const component = normalized.match(/PSIKOMOTOR|KOGNITIF|AFEKTIF/i)?.[0]?.toLowerCase() || `bahagian_${index + 1}`;
  return `extra_sp_${component}`;
}

/**
 * Identify only source columns that can contribute to the school RPT template.
 * Unknown columns and assessment-only fields (TP/Tafsiran/Standard Prestasi)
 * are intentionally excluded from the active import model.
 */
export function buildColumnSchema(headers) {
  const seen = new Set();
  const columns = [];
  (Array.isArray(headers) ? headers : []).forEach((header, index) => {
    const label = String(header ?? '').trim();
    if (!label) return;

    const componentKey = standardLearningComponentKey(label, index);
    if (componentKey) {
      columns.push({ key:componentKey, label, kind:'textarea', sourceIndex:index, extra:true });
      return;
    }

    const definition = definitionForHeader(label);
    if (!definition || IGNORED_SOURCE_KEYS.has(definition.key)) return;
    if (seen.has(definition.key)) return;
    seen.add(definition.key);
    columns.push({
      key:definition.key,
      label,
      kind:definition.kind,
      sourceIndex:index,
      ...(definition.key === 'sk' ? { optional:true } : {})
    });
  });
  return columns;
}

export function isReferenceSheet(sheetName) {
  const name = normalizeHeader(sheetName);
  return name.includes('RUJUKAN TAKWIM') || name === 'TAKWIM' || name.includes('CUTI UMUM');
}

export function selectRelevantSheets(sheetNames, level) {
  const candidates = sheetNames.filter(name => !isReferenceSheet(name));
  const target = candidates.find(name => normalizeHeader(name) === `TINGKATAN ${Number(level)}`);
  if (target) return [target];
  const namedLevelSheets = candidates.filter(name => /^TINGKATAN\s+[1-5]$/.test(normalizeHeader(name)));
  if (namedLevelSheets.length) return namedLevelSheets.filter(name => Number(normalizeHeader(name).match(/[1-5]/)?.[0]) === Number(level));
  return candidates.filter(name => !normalizeHeader(name).includes('PERALIHAN'));
}

/**
 * Resolve the main learning/content text from the source structure.
 * SP is preferred when present; otherwise Tajuk (and its Subtajuk) is used.
 * This is a semantic helper only: it does not fabricate SK or SP values.
 */
export function resolvePrimaryContent(record = {}, columnSchema = []) {
  const clean = value => String(value ?? '').trim();
  const sp = clean(record.sp);
  if (sp) return { value:sp, field:'sp', label:'STANDARD PEMBELAJARAN' };

  const titleParts = [clean(record.title), clean(record.subTitle)].filter(Boolean);
  if (titleParts.length) return { value:titleParts.join('\n'), field:'title', label:'TAJUK' };

  const hasSpColumn = columnSchema.some(column => column.key === 'sp');
  return { value:'', field:null, label:null, hasSpColumn };
}
