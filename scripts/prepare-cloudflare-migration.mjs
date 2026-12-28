#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}
const root = path.resolve(arg('root', process.cwd()));
const dbPath = path.resolve(root, arg('db', 'server/data/local-db.json'));
const outDir = path.resolve(arg('out', 'private-cloudflare-migration'));
const maxStatementBytes = 90_000;
const statementsPerFile = 100;
const now = new Date().toISOString();

const exists = async file => fs.access(file).then(() => true).catch(() => false);
const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const quote = value => `'${String(value ?? '').replace(/'/g, "''")}'`;
const literal = value => value === null || value === undefined ? 'NULL' : (typeof value === 'number' && Number.isFinite(value) ? String(value) : quote(value));
const jsonText = value => JSON.stringify(value ?? null);
const posix = value => value.split(path.sep).join('/').replace(/^\.\//, '');
const insert = (table, columns, values, conflict) =>
  `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${values.map(literal).join(', ')}) ON CONFLICT(${conflict.key}) DO UPDATE SET ${conflict.update.map(column => `${column}=excluded.${column}`).join(', ')};`;

if (!(await exists(dbPath))) {
  console.error(`Pangkalan data tidak ditemui: ${dbPath}`);
  console.error('Jalankan skrip ini pada folder ERPT tempatan yang mengandungi server/data/local-db.json.');
  process.exit(2);
}
const state = await readJson(dbPath);
for (const key of ['settings', 'calendar', 'calendars', 'sources', 'records', 'plans', 'audit']) {
  if (state[key] == null) throw new Error(`Data lama tidak lengkap: medan ${key} tiada.`);
}

await fs.rm(outDir, { recursive: true, force: true });
await fs.mkdir(path.join(outDir, 'sql'), { recursive: true });

// Prepare a manifest for every retained file. It is private because it lists
// user uploads/exports and local paths; it must never be committed to GitHub.
const manifest = [];
async function addTree(folder, keyPrefix) {
  const absolute = path.join(root, folder);
  if (!(await exists(absolute))) return;
  async function walk(directory) {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === '.gitkeep' || entry.name === '.DS_Store') continue;
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) {
        const relative = posix(path.relative(root, full));
        const suffix = relative.slice(folder.length + 1);
        const key = keyPrefix ? `${keyPrefix}/${suffix}` : suffix;
        const stat = await fs.stat(full);
        manifest.push({ localPath:relative, key, sizeBytes:stat.size });
      }
    }
  }
  await walk(absolute);
}
await addTree('uploads', 'legacy/uploads');
await addTree('exports', 'legacy/exports');
await addTree('templates', 'templates');
// Replace any old source path with the exact legacy object key used by the migration manifest.
const manifestByLocalPath = new Map(manifest.map(item => [item.localPath, item]));
const migrated = structuredClone(state);
const unresolvedSources = [];
for (const source of migrated.sources || []) {
  if (source.originalStorage === 'google-drive') continue;
  const localPath = posix(String(source.storedFilePath || ''));
  const object = manifestByLocalPath.get(localPath);
  if (object) {
    source.originalStorage = 'google-drive-pending';
    source.storedFilePath = object.key;
  } else if (source.storedFilePath) {
    unresolvedSources.push({ id:source.id, fileName:source.fileName, storedFilePath:source.storedFilePath });
    source.originalStorage = 'missing';
    source.storedFilePath = null;
  }
}

const oldTemplatePath = posix(String(migrated.settings.templatePath || ''));
const templateLocal = oldTemplatePath && manifestByLocalPath.has(oldTemplatePath)
  ? manifestByLocalPath.get(oldTemplatePath)
  : manifest.find(item => item.key === 'templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx');
if (templateLocal) migrated.settings.templateKey = templateLocal.key;
else migrated.settings.templateKey = 'templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx';
delete migrated.settings.templatePath;

const sql = [];
sql.push(`-- ERPT v1.2.63 data migration generated ${now}`);
sql.push(`-- Run only after applying cloudflare/migrations/0001_init.sql.`);
const meta = {
  version:String(migrated.version || 2),
  settings:jsonText(migrated.settings),
  calendar:jsonText(migrated.calendar),
  updatedAt:String(migrated.updatedAt || now)
};
for (const [key, value] of Object.entries(meta)) {
  sql.push(insert('app_meta', ['key','value'], [key,value], { key:'key', update:['value'] }));
}
for (const [year, calendar] of Object.entries(migrated.calendars || {})) {
  sql.push(insert('calendars', ['year','json'], [year,jsonText(calendar)], { key:'year', update:['json'] }));
}
for (const source of migrated.sources || []) {
  if (!source.id) throw new Error('Satu sumber RPT tiada ID; migrasi dihentikan untuk mengelakkan kehilangan data.');
  sql.push(insert('sources', ['id','json'], [source.id,jsonText(source)], { key:'id', update:['json'] }));
}
for (const record of migrated.records || []) {
  if (!record.id) throw new Error('Satu rekod sumber tiada ID; migrasi dihentikan.');
  sql.push(insert('records', ['id','source_id','level','subject','target_year','week','json'], [
    record.id, record.sourceId || '', record.level ?? '', record.subject || '',
    Number(record.targetYear) || '', Number.isFinite(Number(record.week)) ? Number(record.week) : '', jsonText(record)
  ], { key:'id', update:['source_id','level','subject','target_year','week','json'] }));
}
for (const plan of migrated.plans || []) {
  if (!plan.id) throw new Error('Satu pelan RPT tiada ID; migrasi dihentikan.');
  const planMeta = { ...plan };
  const lines = Array.isArray(planMeta.records) ? planMeta.records : [];
  delete planMeta.records;
  sql.push(insert('plans', ['id','level','subject','target_year','json'], [
    plan.id, plan.level ?? '', plan.subject || '', Number(plan.targetYear) || '', jsonText(planMeta)
  ], { key:'id', update:['level','subject','target_year','json'] }));
  const seen = new Set();
  lines.forEach((record, index) => {
    const id = String(record.id ?? `${plan.id}:${index}`);
    if (seen.has(id)) throw new Error(`ID baris berulang dalam pelan ${plan.id}: ${id}`);
    seen.add(id);
    sql.push(insert('plan_records', ['id','plan_id','ordinal','json'], [id,plan.id,index,jsonText(record)], {
      key:'plan_id, id', update:['ordinal','json']
    }));
  });
}
(migrated.audit || []).forEach((entry, index) => {
  const id = String(entry.id || `legacy-audit-${index + 1}`);
  sql.push(insert('audit', ['id','at','action','detail','json'], [id,entry.at || '',entry.action || '',entry.detail || '',jsonText(entry)], {
    key:'id', update:['at','action','detail','json']
  }));
});

// The v1.2.63 ZIP supplied for this migration did not contain auth-accounts.json.
// If it exists in the live local folder, keep the password hashes in private SQL
// and export the signing secret separately for a Worker Secret.
const authPath = path.join(root, 'server/data/auth-accounts.json');
let authImport = false;
if (await exists(authPath)) {
  const auth = await readJson(authPath);
  if (!auth.accounts?.admin1?.enabled || !auth.sessionSecret) throw new Error('Fail auth-accounts.json tidak lengkap; akaun tidak akan diimport separa.');
  for (const slot of ['admin1','admin2','teacher']) {
    const account = auth.accounts[slot];
    if (!account) continue;
    sql.push(insert('auth_accounts', ['slot','username','username_key','role','salt','password_hash','credential_version','enabled','must_change_password','updated_at'], [
      slot,account.username,String(account.username).trim().toLocaleLowerCase('en-US'),account.role,account.salt,account.passwordHash,
      Number(account.credentialVersion) || 1,account.enabled ? 1 : 0,account.mustChangePassword ? 1 : 0,auth.updatedAt || now
    ], { key:'slot', update:['username','username_key','role','salt','password_hash','credential_version','enabled','must_change_password','updated_at'] }));
  }
  await fs.writeFile(path.join(outDir,'ADMIN_SESSION_SECRET.txt'), String(auth.sessionSecret), { mode:0o600 });
  authImport = true;
}

let fileIndex = 1;
let buffer = [];
let currentBytes = 0;
async function flush() {
  if (!buffer.length) return;
  const name = `${String(fileIndex++).padStart(3,'0')}_data.sql`;
  const content = `${buffer.join('\n')}\n`;
  await fs.writeFile(path.join(outDir,'sql',name), content, 'utf8');
  buffer = [];
  currentBytes = 0;
}
for (const statement of sql) {
  const bytes = Buffer.byteLength(statement, 'utf8');
  if (bytes > maxStatementBytes) throw new Error(`Satu baris data melebihi had selamat arahan SQL (${bytes} bytes). Baris tidak dipecahkan; migrasi dihentikan.`);
  if (buffer.length >= statementsPerFile || currentBytes + bytes > 1_500_000) await flush();
  buffer.push(statement);
  currentBytes += bytes;
}
await flush();

await fs.writeFile(path.join(outDir,'r2-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
const report = {
  generatedAt:now,
  sourceVersion:'1.2.63',
  databaseFile:path.relative(root, dbPath),
  counts:{ calendars:Object.keys(migrated.calendars || {}).length, sources:(migrated.sources || []).length, sourceRecords:(migrated.records || []).length,
    plans:(migrated.plans || []).length, planRecords:(migrated.plans || []).reduce((sum,plan)=>sum+(plan.records || []).length,0), audit:(migrated.audit || []).length,
    legacyFileObjects:manifest.length },
  auth:{ imported:authImport, note:authImport ? 'Akaun dan hash kata laluan lama disediakan dalam SQL peribadi; ADMIN_SESSION_SECRET.txt mesti dimasukkan sebagai Worker Secret.' : 'Fail auth-accounts.json tiada; Worker akan cipta Admin awal menggunakan BOOTSTRAP_ADMIN_PASSWORD.' },
  unresolvedSources,
  sqlFiles:fileIndex - 1,
  warnings:[
    'Folder ini mengandungi SQL pangkalan data, manifest fail, dan mungkin hash kata laluan. Jangan commit atau muat naik ke repo GitHub public.',
    'Import SQL mesti dijalankan selepas 0001_init.sql dan sebelum Worker pertama kali bootstrap akaun Admin.'
  ]
};
await fs.writeFile(path.join(outDir,'MIGRATION_REPORT.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, null, 2));
