const SECTION_FIELDS = [
  'sk','sp','objective','activity','competency','bbm','emkKbat',
  'bbmEmkKbat','emk','kbat','notes','field','subField','skill',
  'subTitle','project','learningContent','rawText'
];

const isSeparator = line => /^\s*[-─━_=]{4,}\s*$/.test(String(line || ''));
const clean = value => String(value ?? '').trim();

function normalizeMatch(value) {
  return clean(value)
    .normalize('NFKC')
    .toLocaleUpperCase('ms')
    .replace(/^(?:PJ|PK)\s*[—–-]\s*/i, '')
    .replace(/[’'`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseNumberedTitleEntries(value) {
  const entries = [];
  let current = null;
  for (const rawLine of String(value ?? '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || isSeparator(line)) continue;
    const match = line.match(/^(\d+)\s*[.)]\s*(?:(PJ|PK)\s*[—–-]\s*)?(.+)$/i);
    if (match) {
      current = {
        number:Number(match[1]),
        domain:match[2] ? match[2].toUpperCase() : '',
        title:clean(match[3])
      };
      entries.push(current);
    } else if (current) {
      current.title = `${current.title} ${line}`.trim();
    } else {
      return [];
    }
  }
  return entries.length >= 2 && entries.every(entry => entry.title) ? entries : [];
}

function domainSequence(value) {
  return (String(value ?? '').match(/\b(PJ|PK)\b/gi) || []).map(item => item.toUpperCase());
}

function matchesEntryHeading(line, entry) {
  const match = String(line || '').match(/^\s*(\d+)\s*[.)]\s*(.*?)\s*$/);
  if (!match || Number(match[1]) !== entry.number) return false;
  const candidate = normalizeMatch(match[2]);
  const expected = normalizeMatch(entry.title);
  return !!candidate && !!expected && (
    candidate === expected || candidate.startsWith(`${expected} `) || expected.startsWith(`${candidate} `)
  );
}

/**
 * Split one PJPK source-cell into numbered lesson sections. Numbered activity
 * steps are not treated as lesson boundaries: a boundary must match the
 * numbered lesson title, not merely begin with a number.
 */
function splitFieldByLesson(value, entries) {
  const original = clean(value);
  if (!original) return { found:true, parts:entries.map(() => '') };
  const lines = original.split(/\r?\n/);
  const boundaries = [];
  lines.forEach((line,index) => {
    const lessonIndex = entries.findIndex(entry => matchesEntryHeading(line,entry));
    if (lessonIndex >= 0 && !boundaries.some(boundary => boundary.lessonIndex === lessonIndex)) {
      boundaries.push({ index, lessonIndex });
    }
  });

  if (boundaries.length === entries.length) {
    boundaries.sort((a,b) => a.index - b.index);
    const parts = entries.map(() => []);
    const firstBoundary = boundaries[0].index;
    const preamble = lines.slice(0,firstBoundary).filter(line => !isSeparator(line));
    if (preamble.length) parts[boundaries[0].lessonIndex].push(...preamble);
    boundaries.forEach((boundary,boundaryIndex) => {
      const end = boundaries[boundaryIndex + 1]?.index ?? lines.length;
      const content = lines.slice(boundary.index + 1,end).filter(line => !isSeparator(line));
      parts[boundary.lessonIndex].push(...content);
    });
    return { found:true, parts:parts.map(part => part.join('\n').trim()) };
  }

  // Several PJPK source templates use horizontal rules instead of repeating
  // the lesson title in every column. Use those rules only when there are
  // enough distinct sections to map one-to-one to the numbered title cells.
  const separatorParts = [];
  let buffer = [];
  for (const line of lines) {
    if (isSeparator(line)) {
      if (buffer.some(item => clean(item))) separatorParts.push(buffer.join('\n').trim());
      buffer = [];
    } else buffer.push(line);
  }
  if (buffer.some(item => clean(item))) separatorParts.push(buffer.join('\n').trim());
  if (separatorParts.length === entries.length) return { found:true, parts:separatorParts };

  return { found:false, parts:[] };
}

/**
 * PJPK-only source normalizer. A single Excel row may represent two lessons
 * (PJ+PK or PJ+PJ). Split the row into independent lesson records while
 * preserving common week/date/event data and matching each content column to
 * the numbered lesson heading in that same cell.
 */
export function splitPJPKSourceRow(source = {}) {
  const entries = parseNumberedTitleEntries(source.title);
  if (entries.length < 2) return [source];

  const domains = domainSequence(source.domain);
  const explicitDomainCount = entries.filter(entry => entry.domain).length;
  if (domains.length < 2 && explicitDomainCount < 2) return [source];

  const lessons = entries.map((entry,index) => {
    const unsplitFields = [];
    const next = {
      ...source,
      domain:entry.domain || domains[index] || '',
      title:entry.title,
      sourcePJPKSplit:true,
      sourcePJPKLessonIndex:index + 1,
      sourcePJPKLessonCount:entries.length
    };

    for (const key of SECTION_FIELDS) {
      const value = source[key];
      if (!clean(value)) {
        next[key] = '';
        continue;
      }
      const split = splitFieldByLesson(value,entries);
      if (split.found) next[key] = split.parts[index] || '';
      else {
        next[key] = index === 0 ? value : '';
        if (key !== 'notes') unsplitFields.push(key);
      }
    }

    const extras = {};
    for (const [key,value] of Object.entries(source.extraFields || {})) {
      const split = splitFieldByLesson(value,entries);
      extras[key] = split.found ? (split.parts[index] || '') : (index === 0 ? value : '');
      if (!split.found) unsplitFields.push(key);
    }
    next.extraFields = extras;
    next.sourcePJPKUnsplitFields = [...new Set(unsplitFields)];
    return next;
  });

  return lessons;
}
