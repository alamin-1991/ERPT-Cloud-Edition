import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { APP_VERSION } from '../shared/app-version.js';
import JSZip from 'jszip';
import { LocalStore } from './storage/local-store.js';
import { GasBridgeStore } from './storage/gas-store.js';
import { parseCalendarWorkbook } from './services/calendar-parser.js';
import { normalizeSourceMeta, normalizeImportedRecords } from './services/source-normalizer.js';
import { filterTemplateSourceSchema } from './services/template-record.js';
import { buildRPTOutputSchema } from './services/rpt-output-schema.js';
import { buildGeneratedRecords } from './services/scheduler.js';
import { shouldRemovePreviousYearSourceHolidays, inferSourceYearFromRecords } from './services/source-holiday-policy.js';
import { buildBatchPlanDrafts } from './services/batch-generation.js';
import { requireBatchUploadedFile } from './services/batch-upload-file.js';
import { createRPTDocxBuffer } from './services/docx-exporter.js';
import { recordsToCsv, recordsToEpbdCsv } from './services/rpt-output-schema.js';
import { ensureTargetCalendarEventRecords } from './services/target-calendar-events.js';
import { inferMergedWeekSequences, distributeMergedWeekStandards, removeLegacyHolidayRecords } from './services/week-distributor.js';
import { normalizeSubjectList } from './services/subject-catalog.js';
import { createAuthSessionToken, readCookie, verifyAuthSessionToken } from './services/admin-session.js';
import { AuthAccountStore } from './services/auth-accounts.js';
import { D1Store } from './storage/d1-store.js';
import { D1AuthAccountStore } from './services/d1-auth-accounts.js';
import { GoogleDriveStorage } from './storage/google-drive-storage.js';
import { contentHash, createTemplateRevisionToken, getCachedPreview, getCachedTemplate, invalidateCachedTemplate, runSerializedPreview, setCachedPreview } from './services/rpt-preview-cache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cloudEnv = globalThis.__ERPT_CLOUDFLARE_ENV__ || null;
const isCloudflare = Boolean(cloudEnv);
const app = express();
const upload = multer({
  ...(isCloudflare ? { storage:multer.memoryStorage() } : { dest:config.uploadDir }),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, fieldSize: 10 * 1024 * 1024, fields:12 },
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(pdf|doc|docx|xlsx|xls|csv|zip)$/i.test(file.originalname);
    cb(allowed ? null : new Error('Format fail tidak disokong. Gunakan PDF, DOC, DOCX, XLS, XLSX, CSV atau ZIP PJPK Tingkatan 1–5.'), allowed);
  }
});

if (!isCloudflare) {
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.mkdir(config.exportDir, { recursive: true });
}
let store;
if (isCloudflare) {
  const seedCalendar = globalThis.__ERPT_CLOUDFLARE_SEED_CALENDAR__ || JSON.parse(await fs.readFile(config.calendarFile, 'utf8'));
  store = await new D1Store(cloudEnv.DB).init(seedCalendar);
} else if (config.storageDriver === 'gas') {
  store = new GasBridgeStore(config.gasBridgeUrl, config.gasBridgeSecret);
} else {
  store = await new LocalStore(config.dbFile, config.calendarFile).init();
}
const driveStorage = isCloudflare ? new GoogleDriveStorage(cloudEnv.GAS_BRIDGE_URL, cloudEnv.GAS_BRIDGE_SECRET) : null;
const authAccounts = isCloudflare
  ? await new D1AuthAccountStore(cloudEnv.DB, { bootstrapId: cloudEnv.BOOTSTRAP_ADMIN_ID || config.bootstrapAdminId, bootstrapPassword: cloudEnv.BOOTSTRAP_ADMIN_PASSWORD }).init()
  : await new AuthAccountStore(
      path.join(config.rootDir, 'server', 'data', 'auth-accounts.json'),
      { bootstrapId:process.env.BOOTSTRAP_ADMIN_ID || 'admin', bootstrapPassword:config.adminPassword || 'admin123' }
    ).init();
const AUTH_SESSION_SECRET = config.adminSessionSecret || authAccounts.sessionSecret;
if (isCloudflare && (!AUTH_SESSION_SECRET || String(AUTH_SESSION_SECRET).length < 32)) {
  throw new Error('ADMIN_SESSION_SECRET mesti ditetapkan sebagai Worker Secret sekurang-kurangnya 32 aksara.');
}
// Restore a school-selected template from a path constrained to this project's templates folder.
try {
  const bootSettings = isCloudflare ? {} : ((await store.snapshot()).settings || {});
  if (bootSettings.templatePath) {
    const templateRoot = path.resolve(config.rootDir, 'templates') + path.sep;
    const candidate = path.resolve(config.rootDir, bootSettings.templatePath);
    if (candidate.startsWith(templateRoot)) {
      await fs.access(candidate);
      config.templateFile = candidate;
    }
  }
} catch (error) {
  console.warn('Template sekolah tersimpan tidak dapat dimuat; template asal akan digunakan:', error.message);
}

const startupCleanup = { removedSourceRows:0, removedPlanRows:0, totalRemoved:0, disabled:true };

app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
if (!isCloudflare) app.use(cors({ origin: config.appOrigin, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.use('/api', (req,res,next) => {
  if (!isCloudflare) return next();
  const origin = String(req.headers.origin || '');
  const fetchSite = String(req.headers['sec-fetch-site'] || '');
  if (origin) {
    try {
      const parsed = new URL(origin);
      const expectedHost = String(req.headers.host || '').toLowerCase();
      if (parsed.protocol !== 'https:' || parsed.host.toLowerCase() !== expectedHost) {
        return res.status(403).json({ error:'Permintaan silang domain ditolak.' });
      }
    } catch {
      return res.status(403).json({ error:'Header Origin tidak sah.' });
    }
  } else if (fetchSite === 'cross-site') {
    return res.status(403).json({ error:'Permintaan silang laman ditolak.' });
  }
  next();
});

function asyncRoute(fn) { return (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next); }

// Load the Node.js parser only for local development. Cloudflare uses the
// browser Web Worker parser and must not execute the CPU-heavy Node parser.
async function parseRPTFileForRuntime(...args) {
  if (isCloudflare) throw new Error('Parser Cloud Edition mesti dijalankan dalam pelayar. Muat semula halaman dengan Ctrl+F5.');
  const { parseRPTFile } = await import('./services/file-parser.js');
  return parseRPTFile(...args);
}

async function uploadedFileBuffer(file) {
  if (!file) throw new Error('Fail muat naik tiada.');
  if (file.buffer) return Buffer.from(file.buffer);
  return fs.readFile(file.path);
}
async function cleanupUploadedFile(file) {
  if (file?.path) await fs.rm(file.path, { force:true }).catch(() => {});
}
async function ensureCloudTempDirectory(folder) {
  if (isCloudflare) await fs.mkdir(folder, { recursive:true });
}
async function saveSourceObject({ sourceId, fileName, mimeType, buffer }) {
  if (isCloudflare) {
    const saved=await driveStorage.upload({sourceId,fileName,mimeType,buffer,folder:'sources'});
    return { originalStorage:'google-drive', storedFilePath:`drive:${saved.fileId}`, driveFileId:saved.fileId, originalFileUrl:saved.fileUrl };
  }
  const sourceFolder = path.join(config.uploadDir, 'sources');
  await fs.mkdir(sourceFolder, { recursive:true });
  const originalPath = path.join(sourceFolder, `${sourceId}${path.extname(fileName || '').toLowerCase()}`);
  await fs.writeFile(originalPath, buffer);
  return { originalStorage:'local-file', storedFilePath:path.relative(config.rootDir, originalPath).split(path.sep).join('/'), localPath:originalPath };
}
async function removeSourceObject(source) {
  if (!source) return false;
  if (!isCloudflare && source.originalStorage === 'google-drive' && source.originalFileUrl) return res.redirect(source.originalFileUrl);
  if (isCloudflare && source.originalStorage === 'google-drive' && source.driveFileId) {
    await driveStorage.delete(source.driveFileId);
    return true;
  }
  if (!source.storedFilePath) return false;
  const sourceRoot = path.resolve(config.uploadDir, 'sources') + path.sep;
  const candidate = path.resolve(config.rootDir, source.storedFilePath);
  if (!candidate.startsWith(sourceRoot)) return false;
  await fs.rm(candidate, { force:true });
  return true;
}
async function removeStoredObjectReference(reference) {
  if (!reference) return false;
  if (isCloudflare && String(reference).startsWith('drive:')) return driveStorage.delete(String(reference).slice(6));
  return false;
}



async function getTemplateDescriptor(settings = {}) {
  if (!isCloudflare) {
    const buffer=await fs.readFile(config.templateFile);
    const hash=contentHash(buffer);
    return {fileId:'local-template',version:`sha256:${hash}`,hash,buffer,metadata:null};
  }

  const fileId=String(settings.templateDriveFileId||cloudEnv.DEFAULT_TEMPLATE_DRIVE_FILE_ID||'');
  if (!fileId) {
    throw new Error('Template sekolah belum dimuat naik ke Google Drive. Admin perlu muat naik template Excel melalui menu Template Sekolah.');
  }

  let metadata=null;
  try {
    metadata=await driveStorage.metadata(fileId);
  } catch (error) {
    console.warn('[ERPT_PREVIEW] template.metadata:unavailable; using content hash');
  }
  const hasRevision=Boolean(metadata && (metadata.md5Checksum||metadata.revisionId) && metadata.modifiedTime && Number.isFinite(metadata.size) && metadata.size>=0);
  if (hasRevision) {
    return {
      fileId,
      version:createTemplateRevisionToken(fileId,metadata),
      metadata
    };
  }

  const file=await driveStorage.get(fileId);
  const buffer=file.buffer;
  const hash=contentHash(buffer);
  return {fileId,version:`sha256:${hash}`,hash,buffer,metadata:null};
}

async function loadTemplateArtifact(descriptor) {
  let buffer=descriptor.buffer;
  if (!buffer) {
    console.log('[ERPT_PREVIEW] template.driveGet:start');
    const file=await driveStorage.get(descriptor.fileId);
    buffer=file.buffer;
    console.log('[ERPT_PREVIEW] template.driveGet:done',{bytes:buffer.length});
    const metadata=descriptor.metadata;
    if (metadata?.md5Checksum) {
      const md5=crypto.createHash('md5').update(buffer).digest('hex');
      if (md5.toLowerCase()!==String(metadata.md5Checksum).toLowerCase()) {
        throw new Error('Kandungan template berubah semasa metadata dibaca. Cuba muat semula pratonton.');
      }
    } else if (metadata?.revisionId) {
      const current=await driveStorage.metadata(descriptor.fileId);
      if (current.revisionId!==metadata.revisionId || current.modifiedTime!==metadata.modifiedTime || current.size!==metadata.size) {
        throw new Error('Revision template berubah semasa fail dimuat turun. Cuba muat semula pratonton.');
      }
    }
  }

  const hash=contentHash(buffer);
  if (descriptor.hash && descriptor.hash!==hash) throw new Error('Hash kandungan template tidak sepadan.');
  const folder=path.dirname(config.templateFile);
  await ensureCloudTempDirectory(folder);
  const templatePath=path.join(folder,`template-${hash}.xlsx`);
  try {
    await fs.access(templatePath);
  } catch (error) {
    if (error.code!=='ENOENT') throw error;
    await fs.writeFile(templatePath,buffer);
  }
  return {path:templatePath,hash,bytes:buffer.length,buffer,version:descriptor.version,fileId:descriptor.fileId};
}

async function getTemplateArtifact(settings = {}) {
  const descriptor=await getTemplateDescriptor(settings);
  const cacheKey=`${descriptor.fileId}::${descriptor.version}`;
  const cached=await getCachedTemplate(cacheKey,()=>loadTemplateArtifact(descriptor));
  try {
    await fs.access(cached.path);
  } catch (error) {
    if (error.code!=='ENOENT') throw error;
    await fs.writeFile(cached.path,cached.buffer);
    await fs.access(cached.path);
  }
  return cached;
}

async function getTemplateFilePath(settings = {}) {
  return (await getTemplateArtifact(settings)).path;
}


const AUTH_COOKIE_NAME = 'erpt_session';
const authLoginAttempts = new Map();

function authCookieOptions() {
  const maxAge = config.adminSessionHours * 60 * 60;
  return `Path=/api; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${(isCloudflare || config.adminCookieSecure) ? '; Secure' : ''}`;
}

function clearAuthCookie(res) {
  res.setHeader('Set-Cookie', `${AUTH_COOKIE_NAME}=; Path=/api; Max-Age=0; HttpOnly; SameSite=Strict${(isCloudflare || config.adminCookieSecure) ? '; Secure' : ''}`);
}

async function getSessionUser(req) {
  const token = readCookie(req.headers.cookie || '', AUTH_COOKIE_NAME);
  const claims = verifyAuthSessionToken(token, { secret:AUTH_SESSION_SECRET });
  return await authAccounts.getSessionAccount(claims);
}

function requireAdmin(req, res, next) {
  if (!req.auth) {
    return res.status(401).json({
      error:'Sesi tiada atau telah tamat. Log masuk semula.'
    });
  }

  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      error:'Akses ini hanya dibenarkan kepada Admin.'
    });
  }

  next();
}
async function authPublicPayload(user = null) {
  return {
    ok:true,
    authenticated:Boolean(user),
    user:user ? { username:user.username, role:user.role, accountKey:user.slot, mustChangePassword:Boolean(user.mustChangePassword) } : null,
    accounts:await authAccounts.getPublicStatus(),
    sessionHours:config.adminSessionHours
  };
}

function loginRateKey(req) {
  const ip = req.headers['cf-connecting-ip'] || req.ip || req.socket?.remoteAddress || 'unknown';
  return isCloudflare
    ? crypto.createHmac('sha256', String(AUTH_SESSION_SECRET)).update(String(ip)).digest('hex')
    : String(ip);
}

async function handleAuthLogin(req,res) {
  const username = String(req.body?.username || '').trim();
  const key = loginRateKey(req);
  const now = Date.now();
  try {
    if (isCloudflare) {
      if (await authAccounts.isLoginBlocked(key,now)) {
        return res.status(429).json({ error:'Terlalu banyak percubaan log masuk. Cuba semula selepas 15 minit.' });
      }
    } else {
      const attempt = authLoginAttempts.get(key);
      if (attempt && attempt.resetAt > now && attempt.count >= 5) {
        return res.status(429).json({ error:'Terlalu banyak percubaan log masuk. Cuba semula selepas 15 minit.' });
      }
    }

    const account = await authAccounts.authenticate(username,req.body?.password);
    if (!account) {
      if (isCloudflare) {
        const failure = await authAccounts.noteLoginFailure(key,now);
        if (failure.blocked) return res.status(429).json({ error:'Terlalu banyak percubaan log masuk. Cuba semula selepas 15 minit.' });
      } else {
        const attempt = authLoginAttempts.get(key);
        const next = attempt && attempt.resetAt > now
          ? { count:attempt.count + 1, resetAt:attempt.resetAt }
          : { count:1, resetAt:now + 15 * 60 * 1000 };
        authLoginAttempts.set(key,next);
      }
      return res.status(401).json({ error:'ID pengguna atau kata laluan tidak betul.' });
    }

    if (isCloudflare) await authAccounts.clearLoginFailures(key);
    else authLoginAttempts.delete(key);
    const token = createAuthSessionToken({ secret:AUTH_SESSION_SECRET, account, ttlMs:config.adminSessionHours * 60 * 60 * 1000 });
    res.setHeader('Set-Cookie', `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; ${authCookieOptions()}`);
    return res.json({ ...(await authPublicPayload(account)), authenticated:true });
  } catch (error) {
    console.error('[RPT AUTH] Login gagal:', error.message);
    if (!res.headersSent) return res.status(500).json({ error:'Log masuk tidak dapat diproses. Cuba semula.' });
  }
}

app.get('/api/auth/session', asyncRoute(async (req,res) => res.json(await authPublicPayload(await getSessionUser(req)))));
app.post('/api/auth/login', asyncRoute(handleAuthLogin));
app.post('/api/auth/logout', (_req,res) => { clearAuthCookie(res); res.json({ ok:true }); });
// Compatibility aliases for older management scripts.
app.get('/api/admin/session', asyncRoute(async (req,res) => res.json(await authPublicPayload(await getSessionUser(req)))));
app.post('/api/admin/login', (req,res) => {
  if (!req.body?.username) req.body = { ...(req.body || {}), username:'admin' };
  return handleAuthLogin(req,res);
});
app.post('/api/admin/logout', (_req,res) => { clearAuthCookie(res); res.json({ ok:true }); });

// Every API except health and the authentication handshake requires a valid session.
app.use('/api', asyncRoute(async (req,res,next) => {
  if (req.method === 'OPTIONS' || ['/health','/auth/session','/auth/login','/auth/logout','/admin/session','/admin/login','/admin/logout'].includes(req.path)) return next();
  const user = await getSessionUser(req);
  if (!user) {
    clearAuthCookie(res);
    return res.status(401).json({ error:'Sesi tiada atau telah tamat. Sila log masuk.' });
  }
  req.auth = user;
  next();
}));
app.use('/api/admin', requireAdmin);

app.get('/api/auth/accounts', requireAdmin, asyncRoute(async (_req,res) => res.json({ ok:true, accounts:await authAccounts.getPublicStatus({includeUsernames:true}) })));
app.put('/api/auth/accounts', requireAdmin, asyncRoute(async (req,res) => {
  try {
    const result = await authAccounts.updateAccounts(req.body || {}, req.auth.slot);
    res.json({ ok:true, ...result });
  } catch (error) {
    res.status(400).json({ error:error.message || 'Tetapan akaun tidak sah.' });
  }
}));

function sourceWorkspaceMeta(source) {
  return {
    id:source.id, fileName:source.fileName, mimeType:source.mimeType, level:source.level,
    subject:source.subject, sourceYear:source.sourceYear, targetYear:source.targetYear,
    role:source.role, processMode:source.processMode, recordCount:source.recordCount,
    status:source.status, warnings:source.warnings, createdAt:source.createdAt,
    sourceSchema:source.sourceSchema, columnSchema:source.columnSchema, sheetSummaries:source.sheetSummaries,
    sourceFramework:source.sourceFramework, targetFramework:source.targetFramework,
    curriculumStatus:source.curriculumStatus,
    fileAvailable:Boolean((source.originalStorage==='google-drive' && source.driveFileId) || source.storedFilePath)
  };
}
async function sendSourceFile(sourceId,res) {
  const source = await store.getSource(sourceId);
  if (!source) return res.status(404).json({ error:'Sumber RPT tidak ditemui.' });
  if (!isCloudflare && source.originalStorage === 'google-drive' && source.originalFileUrl) return res.redirect(source.originalFileUrl);
  if (isCloudflare && source.originalStorage === 'google-drive' && source.driveFileId) {
    const file=await driveStorage.get(source.driveFileId);
    res.setHeader('Content-Type', file.mimeType || source.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${String(source.fileName || file.fileName || 'RPT').replace(/["\r\n]/g,'_')}"`);
    return res.send(file.buffer);
  }
  if (!source.storedFilePath) return res.status(404).json({ error:'Salinan fail asal tidak tersedia.' });
  const sourceRoot = path.resolve(config.uploadDir, 'sources') + path.sep;
  const filePath = path.resolve(config.rootDir, source.storedFilePath);
  if (!filePath.startsWith(sourceRoot)) return res.status(403).json({ error:'Lokasi fail tidak dibenarkan.' });
  await fs.access(filePath);
  return res.download(filePath, source.fileName);
}

function parseFilters(query) {
  return {
    sourceId: query.sourceId || undefined,
    level: query.level || undefined,
    subject: query.subject || undefined,
    targetYear: query.targetYear || undefined,
    week: query.week === undefined ? undefined : query.week
  };
}

app.get('/api/admin/sources', requireAdmin, asyncRoute(async (_req,res) => {
  const sources = (await store.listSources()).map(source => ({
    id:source.id, fileName:source.fileName, level:source.level, subject:source.subject,
    sourceYear:source.sourceYear, targetYear:source.targetYear, processMode:source.processMode || (source.role==='previous'?'previous':'current'),
    recordCount:source.recordCount || 0, createdAt:source.createdAt,
    fileAvailable:Boolean((source.originalStorage==='google-drive' && source.driveFileId) || source.storedFilePath)
  }));
  res.json({ ok:true, sources });
}));

app.get('/api/admin/sources/:id/file', requireAdmin, asyncRoute(async (req,res) => sendSourceFile(req.params.id,res)));
app.delete('/api/admin/sources/:id', requireAdmin, asyncRoute(async (req,res) => {
  const source = await store.getSource(req.params.id);
  if (!source) return res.status(404).json({ error:'Arkib sumber tidak ditemui.' });
  await store.deleteSource(req.params.id);
  if (source) await removeSourceObject(source).catch(error=>console.warn('Fail sumber tidak dapat dipadam dari storan:', error.message));
  res.json({ ok:true });
}));
app.delete('/api/admin/sources', requireAdmin, asyncRoute(async (req,res) => {
  const confirmation = String(req.body?.confirmation || '');
  if (confirmation !== 'PADAM SEMUA ARKIB') {
    return res.status(400).json({ error:'Pengesahan tidak sah. Tindakan padam semua arkib dibatalkan.' });
  }
  const sources = await store.listSources();
  const expectedCount = Number(req.body?.expectedCount);
  if (!Number.isInteger(expectedCount) || expectedCount < 0 || expectedCount !== sources.length) {
    return res.status(409).json({ error:'Jumlah arkib telah berubah. Segar semula senarai sebelum cuba lagi.', currentCount:sources.length });
  }
  if (!sources.length) return res.json({ ok:true, sourceCount:0, recordCount:0 });

  const result = await store.deleteAllSources(expectedCount);
  if (result?.conflict) {
    return res.status(409).json({ error:'Jumlah arkib telah berubah. Segar semula senarai sebelum cuba lagi.', currentCount:result.currentCount });
  }
  let localFilesRemoved = 0;
  for (const source of sources) {
    if (!source.storedFilePath && !source.driveFileId) continue;
    try { if (await removeSourceObject(source)) localFilesRemoved += 1; }
    catch (error) { console.warn(`Fail arkib ${source.fileName} tidak dapat dipadam:`, error.message); }
  }
  res.json({ ok:true, sourceCount:result.sourceCount, recordCount:result.recordCount, localFilesRemoved, cloudFilesRemoved:isCloudflare?localFilesRemoved:0, driveFilesTrashed:result.driveFilesTrashed||0, driveFileFailures:result.driveFileFailures||0 });
}));
app.get('/api/admin/audit', requireAdmin, asyncRoute(async (req,res)=>res.json({ok:true,items:await store.listAudit(Number(req.query.limit||100))})));
app.get('/api/admin/backup', requireAdmin, asyncRoute(async (_req,res)=>{
  const backup=await store.exportBackup();
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Content-Disposition',`attachment; filename=\"RPT_Backup_${stamp}.json\"`);
  res.send(JSON.stringify(backup,null,2));
}));

app.get('/api/health', asyncRoute(async (_req,res) => {
  let bridge = null;
  if (config.storageDriver === 'gas') {
    try { bridge = await store.ping(); }
    catch (e) { return res.status(503).json({ ok:false, status:'storage-unavailable', driver:'gas', message:e.message }); }
  }
  res.json({ ok:true, status:'ready', storageDriver:config.storageDriver, fileStorage:isCloudflare?'google-drive':'local-file', bridge, startupCleanup, version:APP_VERSION });
}));

app.get('/api/initial', asyncRoute(async (_req,res) => {
  let snapshot = await store.snapshot();
  const seedCalendar = globalThis.__ERPT_CLOUDFLARE_SEED_CALENDAR__ || JSON.parse(await fs.readFile(config.calendarFile, 'utf8'));
  if (!(await store.getCalendar(seedCalendar.year))) {
    await store.saveCalendar(seedCalendar);
    snapshot = await store.snapshot();
  }
  res.json({ ok:true, ...snapshot, sources:(snapshot.sources || []).map(normalizeSourceMeta).map(sourceWorkspaceMeta), connection:{ driver:config.storageDriver, status:'connected' } });
}));

app.get('/api/calendar', asyncRoute(async (req,res) => res.json({ ok:true, calendar:await store.getCalendar(req.query.year ? Number(req.query.year) : undefined) })));
app.post('/api/calendar/import', upload.single('file'), asyncRoute(async (req,res) => {
  if (!req.file) return res.status(400).json({error:'Pilih fail takwim XLSX terlebih dahulu.'});
  try {
    const buffer=await uploadedFileBuffer(req.file);
    const calendar=parseCalendarWorkbook(buffer,req.file.originalname);
    const existing=await store.getCalendar(calendar.year);
    if(existing&&String(req.body?.replace||'').toLowerCase()!=='true') {
      return res.status(409).json({error:`TAKWIM_EXISTS:${calendar.year}`});
    }
    await store.saveCalendar(calendar);
    res.status(201).json({ok:true,calendar});
  } finally { await cleanupUploadedFile(req.file); }
}));

app.put('/api/calendar', asyncRoute(async (req,res) => {
  if (!req.body?.weeks || !Array.isArray(req.body.weeks)) return res.status(400).json({ error:'Data minggu takwim tidak sah.' });
  await store.saveCalendar(req.body);
  res.json({ ok:true });
}));

app.get('/api/templates', requireAdmin, asyncRoute(async (_req,res)=>{
  const snapshot=await store.snapshot();
  const activePath=isCloudflare ? String(snapshot.settings?.templateName || config.defaultTemplateName) : config.templateFile;
  res.json({ok:true,template:{name:snapshot.settings?.templateName||path.basename(activePath),path:isCloudflare?String(snapshot.settings?.templateDriveFileId || ''):path.relative(config.rootDir,activePath).split(path.sep).join('/'),active:true}});
}));

app.post('/api/templates/upload', requireAdmin, upload.single('file'), asyncRoute(async(req,res)=>{
  if(!req.file) return res.status(400).json({error:'Pilih template Excel (.xlsx) dahulu.'});
  try {
    const buffer=await uploadedFileBuffer(req.file);
    const [{default:ExcelJS},{normalizeExcelJSWorkbookBuffer}]=await Promise.all([
      import('exceljs'),
      import('./services/ooxml-workbook.js')
    ]);
    const workbook=new ExcelJS.Workbook();
    await workbook.xlsx.load(await normalizeExcelJSWorkbookBuffer(buffer));
    const names=new Set(workbook.worksheets.map(sheet=>sheet.name.toUpperCase().replace(/\s+/g,' ').trim()));
    const required=[1,2,3,4,5].map(level=>`TINGKATAN ${level}`);
    const missing=required.filter(name=>!names.has(name));
    if(missing.length) throw new Error(`Template tidak serasi. Helaian wajib tiada: ${missing.join(', ')}.`);
    let destinationPath;
    if (isCloudflare) {
      const previous=(await store.snapshot()).settings?.templateDriveFileId;
      const saved=await driveStorage.upload({fileName:req.file.originalname,mimeType:req.file.mimetype || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer,folder:'templates'});
      await store.saveSettings({templateDriveFileId:saved.fileId,templateName:req.file.originalname});
      invalidateCachedTemplate(previous);
      invalidateCachedTemplate(saved.fileId);
      if (previous) await driveStorage.delete(previous).catch(()=>{});
      destinationPath=saved.fileId;
    } else {
      const templateRoot=path.join(config.rootDir,'templates');
      await fs.mkdir(templateRoot,{recursive:true});
      const destination=path.join(templateRoot,'active-template.xlsx');
      await fs.writeFile(destination, buffer);
      config.templateFile=destination;
      destinationPath=path.relative(config.rootDir,destination).split(path.sep).join('/');
      await store.saveSettings({templatePath:destinationPath,templateName:req.file.originalname});
    }
    res.status(201).json({ok:true,template:{name:req.file.originalname,path:destinationPath,sheets:workbook.worksheets.map(sheet=>sheet.name)}});
  } finally { await cleanupUploadedFile(req.file); }
}));

app.put('/api/settings', requireAdmin, asyncRoute(async (req,res) => {
  const current = (await store.snapshot()).settings || {};
  const hasYear = Object.hasOwn(req.body || {}, 'targetYear');
  const targetYear = hasYear ? Number(req.body.targetYear) : Number(current.targetYear || 2027);
  if(!Number.isInteger(targetYear)||targetYear<2000||targetYear>2100) return res.status(400).json({error:'Tahun sasaran mesti antara 2000 hingga 2100.'});
  const allowed = {};
  if (Object.hasOwn(req.body || {}, 'schoolName')) allowed.schoolName = String(req.body.schoolName || '').slice(0,180);
  if (hasYear) allowed.targetYear = targetYear;
  if (Object.hasOwn(req.body || {}, 'subjects')) {
    try { allowed.subjects = normalizeSubjectList(req.body.subjects); }
    catch (error) { return res.status(400).json({ error:error.message }); }
  }
  const settings = await store.saveSettings(allowed);
  res.json({ ok:true, settings });
}));

app.get('/api/sources', asyncRoute(async (_req,res) => res.json({ ok:true, sources:(await store.listSources()).map(normalizeSourceMeta) })));
app.get('/api/sources/:id', asyncRoute(async (req,res) => {
  const source = await store.getSource(req.params.id);
  if (!source) return res.status(404).json({ error:'Sumber RPT tidak ditemui.' });
  res.json({ ok:true, source:normalizeSourceMeta(source) });
}));
app.get('/api/sources/:id/file', asyncRoute(async (req,res) => sendSourceFile(req.params.id,res)));
app.get('/api/sources/:id/records', asyncRoute(async (req,res) => {
  let source = await store.getSource(req.params.id);
  let rawRecords = await store.listRecords({ sourceId:req.params.id });
  if (source) {
    const sourceSchema = filterTemplateSourceSchema(source.sourceSchema || source.columnSchema || []);
    const inferred = inferMergedWeekSequences(rawRecords);
    const distributed = distributeMergedWeekStandards(inferred, sourceSchema);
    const migratedRecords = normalizeImportedRecords(distributed, sourceSchema, source.subject || '');
    const outputSchema = buildRPTOutputSchema(sourceSchema,migratedRecords,source.subject || '');
    const hasAssessmentOnlyData = rawRecords.some(record =>
      Object.hasOwn(record,'standardPerformanceLevel') ||
      Object.hasOwn(record,'performanceInterpretation') ||
      Object.hasOwn(record,'standardPerformance') ||
      Object.hasOwn(record,'criteria') || Object.hasOwn(record,'workProcess') ||
      Object.hasOwn(record,'strategy')
    );
    const schemaNeedsMigration = JSON.stringify(source.columnSchema || []) !== JSON.stringify(outputSchema) || !Array.isArray(source.sourceSchema);
    const recoveredLegacyFields = migratedRecords.some((record,index) =>
      (record.field && !rawRecords[index]?.field) ||
      (record.subField && !rawRecords[index]?.subField) ||
      (record.skill && !rawRecords[index]?.skill)
    );
    const distributionNeedsMigration = migratedRecords.some((record,index) =>
      record.weekDistribution?.method === 'SEQUENTIAL_BALANCED' && !rawRecords[index]?.weekDistribution
    );
    if (hasAssessmentOnlyData || schemaNeedsMigration || recoveredLegacyFields || distributionNeedsMigration) {
      const migrationMessages = [];
      if (distributionNeedsMigration) migrationMessages.push('Rekod SP sumber lama diagihkan semula mengikut urutan minggu.');
      if (hasAssessmentOnlyData) migrationMessages.push('Kolum penilaian seperti Tahap Penguasaan dan Tafsiran telah dikeluarkan daripada rekod RPT aktif.');
      if (schemaNeedsMigration || recoveredLegacyFields) migrationMessages.push('Struktur kolum sumber dipulihkan; hanya kolum berkaitan RPT dipaparkan.');
      source = await store.saveSource({
        ...source,
        // For v1.2.10 sources, the old columnSchema was the forced template.
        // Persist the reconstructed dynamic schema as a safe migration base.
        sourceSchema:Array.isArray(source.sourceSchema) ? source.sourceSchema : outputSchema,
        columnSchema:outputSchema,
        sheetSummaries:(source.sheetSummaries||[]).map(summary=>({...summary,columnSchema:outputSchema})),
        warnings:[...new Set([...(source.warnings||[]),...migrationMessages])]
      }, migratedRecords);
      rawRecords = migratedRecords;
    } else {
      rawRecords = migratedRecords;
    }
  }
  const shouldRemoveSourceHolidays = shouldRemovePreviousYearSourceHolidays(
    source?.sourceYear, source?.targetYear, source?.processMode || source?.role || ''
  );
  const cleaned = shouldRemoveSourceHolidays
    ? removeLegacyHolidayRecords(rawRecords)
    : { kept:rawRecords, removed:[], droppedEmpty:[] };
  const effectiveSchema = filterTemplateSourceSchema(source?.sourceSchema || source?.columnSchema || []);
  const records = normalizeImportedRecords(cleaned.kept,effectiveSchema,source?.subject || '');
  const outputSchema = buildRPTOutputSchema(effectiveSchema,records,source?.subject || '');
  const responseSource = source ? normalizeSourceMeta({ ...source,sourceSchema:effectiveSchema,columnSchema:outputSchema }) : source;
  const warnings = [...new Set([...(source?.warnings||[]),...(cleaned.removed.length?[`${cleaned.removed.length} rekod cuti sumber lama diabaikan.`]:[])])];
  res.json({ ok:true,records,warnings,source:responseSource,removedIncompleteRows:0 });
}));

function prepareImportedGroup(group, subject = '', meta = {}) {
  const sourceSchema=filterTemplateSourceSchema(group.columnSchema||[]);
  const distributed=distributeMergedWeekStandards(inferMergedWeekSequences(group.records||[]),sourceSchema);
  const sourceYear=inferSourceYearFromRecords(distributed,meta.sourceYear);
  const yearAdjusted=distributed.map(record=>({...record,sourceYear}));
  const shouldRemoveSourceHolidays=shouldRemovePreviousYearSourceHolidays(sourceYear,meta.targetYear,meta.processMode);
  const cleaned=shouldRemoveSourceHolidays ? removeLegacyHolidayRecords(yearAdjusted) : {kept:yearAdjusted,removed:[],droppedEmpty:[]};
  const records=normalizeImportedRecords(cleaned.kept,sourceSchema,subject);
  const outputSchema=buildRPTOutputSchema(sourceSchema,records,subject);
  const distributedSP=records.filter(record=>record.weekDistributionStatus==='DISTRIBUTED').length;
  const distributionNeedsReview=records.filter(record=>record.weekDistributionStatus==='NEEDS_REVIEW').length;
  const hasSP=record=>Boolean(String(record.sp||'').trim());
  const inferredSourceWeeks=records.filter(record=>record.sourceWeekInferred).length;
  const warnings=[...(group.warnings||[])];
  if(Number(sourceYear)!==Number(meta.sourceYear)) warnings.push(`Tahun sumber disahkan sebagai ${sourceYear} berdasarkan tarikh dalam RPT (nilai borang: ${meta.sourceYear}).`);
  if(cleaned.removed.length) warnings.push(`${cleaned.removed.length} rekod cuti daripada RPT sumber tahun ${sourceYear} diabaikan.`);
  if(distributedSP) warnings.push(`${distributedSP} rekod SP diagihkan secara automatik mengikut urutan minggu.`);
  if(distributionNeedsReview) warnings.push(`${distributionNeedsReview} rekod SP memerlukan semakan selepas agihan automatik.`);
  if(inferredSourceWeeks) warnings.push(`${inferredSourceWeeks} rekod minggu dikenal pasti daripada susunan tarikh sumber; tarikh akhir tetap mengikut takwim sasaran.`);
  const statistics={
    ...(group.statistics||{}),
    totalRecords:records.length,
    withWeek:records.filter(record=>record.week).length,
    withSK:records.filter(record=>record.sk).length,
    withSP:records.filter(hasSP).length,
    withPrimaryContent:records.filter(record=>record.primaryContent).length,
    usingTitleFallback:records.filter(record=>record.primaryContentField==='title').length,
    needReview:records.filter(record=>record.reviewStatus==='NEEDS_REVIEW').length,
    removedLegacyHolidays:cleaned.removed.length,
    droppedEmptyRows:cleaned.droppedEmpty.length,
    distributedSP,
    distributionNeedsReview,
    inferredSourceWeeks
  };
  const sheetSummaries=(group.sheetSummaries||[]).map(summary=>({...summary,columnSchema:outputSchema}));
  return { ...group,sourceYear,records,sourceSchema,columnSchema:outputSchema,sheetSummaries,warnings:[...new Set(warnings)],statistics };
}

function aggregateGroupStatistics(groups) {
  const keys=['totalRecords','withWeek','withSK','withSP','withPrimaryContent','usingTitleFallback','needReview','removedLegacyHolidays','droppedEmptyRows','distributedSP','distributionNeedsReview','inferredSourceWeeks'];
  return Object.fromEntries(keys.map(key=>[key,groups.reduce((sum,group)=>sum+Number(group.statistics?.[key]||0),0)]));
}

function importMetaFromRequest(body) {
  const levelText=String(body.level||'all').toLowerCase();
  const level=levelText==='all'?'all':Number(levelText);
  const subject=String(body.subject||'').trim();
  const targetYear=Number(body.targetYear||2027);
  const processMode=String(body.processMode||'calendar').toLowerCase();
  const sourceYear=Number(body.sourceYear||targetYear);
  if(!['current','previous','calendar','direct'].includes(processMode)) throw new Error('Jenis proses RPT tidak sah.');
  if(level!=='all'&&![1,2,3,4,5].includes(level)) throw new Error('Tingkatan mesti antara 1 hingga 5 atau Auto semua tingkatan.');
  if(!subject) throw new Error('Nama subjek diperlukan.');
  if(!Number.isInteger(targetYear)||targetYear<2000||targetYear>2100) throw new Error('Tahun sasaran tidak sah.');
  if(!Number.isInteger(sourceYear)||sourceYear<2000||sourceYear>2100) throw new Error('Tahun sumber tidak sah.');
  return {level,subject,targetYear,sourceYear,processMode,role:processMode};
}

function batchItemsFromRequest(req) {
  const files = Array.isArray(req.files) ? req.files : [];
  if (!files.length) throw new Error('Pilih sekurang-kurangnya satu fail RPT.');
  if (files.length > 30) throw new Error('Maksimum 30 fail bagi satu kumpulan import.');
  let items;
  try {
    items = JSON.parse(String(req.body?.items || '[]'));
  } catch {
    throw new Error('Tetapan subjek dan tingkatan bagi setiap fail tidak dapat dibaca.');
  }
  if (!Array.isArray(items) || items.length !== files.length) {
    throw new Error('Bilangan tetapan fail tidak sepadan dengan bilangan fail yang dimuat naik. Sila pilih semula fail dan tetapkan subjek/tingkatan.');
  }
  const totalBytes = files.reduce((sum,file)=>sum+Number(file.size||0),0);
  const maxBatchBytes = (isCloudflare ? Math.min(config.maxBatchMb, 20) : Math.min(250,Math.max(80,config.maxUploadMb*4))) * 1024 * 1024;
  if (totalBytes > maxBatchBytes) throw new Error(`Jumlah saiz semua fail melebihi had kumpulan ${(maxBatchBytes/1024/1024).toFixed(0)} MB.`);
  return files.map((file,index) => ({
    file,
    item:items[index],
    meta:importMetaFromRequest(items[index] || {})
  }));
}

async function parseBatchEntries(items) {
  const entries = [];
  // Sequential parsing is deliberate: many large Excel/PDF files in parallel
  // can exhaust memory on the school computer.
  for (const item of items) {
    try {
      const buffer = await uploadedFileBuffer(item.file);
      const parsed = await parseRPTFileForRuntime(buffer,item.file.originalname,{...item.meta,sourceId:'BATCH_PREVIEW'});
      const preparedGroups = parsed.groups.map(group=>prepareImportedGroup(group,item.meta.subject,item.meta));
      entries.push({
        // Keep Multer's temporary file descriptor until persistBatchEntries has
        // copied it to permanent storage (Local) or uploaded it to Drive (GAS).
        // The preview route still deletes the temporary file in its finally block.
        file:item.file,
        fileIndex:item.fileIndex,
        fileName:item.file.originalname,
        mimeType:item.file.mimetype,
        meta:item.meta,
        parsed,
        preparedGroups,
        statistics:aggregateGroupStatistics(preparedGroups),
        warnings:[...new Set([...(parsed.warnings||[]),...preparedGroups.flatMap(group=>group.warnings||[])])]
      });
    } catch (error) {
      entries.push({
        fileIndex:item.fileIndex,
        fileName:item.file.originalname,
        meta:item.meta,
        error:error.message || 'Fail tidak dapat dibaca.'
      });
    }
  }
  return entries;
}

function batchEntryPreview(entry) {
  return {
    fileIndex:entry.fileIndex,
    fileName:entry.fileName,
    subject:entry.meta.subject,
    requestedLevel:entry.meta.level,
    sourceYear:entry.meta.sourceYear,
    targetYear:entry.meta.targetYear,
    parser:entry.parsed?.parser || null,
    status:entry.error ? 'ERROR' : 'READY',
    error:entry.error || null,
    statistics:entry.statistics || null,
    groups:(entry.preparedGroups||[]).map(group=>({
      level:group.level,
      sourceYear:group.sourceYear ?? entry.meta.sourceYear,
      subject:entry.meta.subject,
      curriculum:group.curriculum,
      sheetNames:group.sheetNames,
      columnSchema:group.columnSchema,
      statistics:group.statistics,
      warnings:group.warnings
    })),
    warnings:entry.warnings || []
  };
}

async function persistBatchEntries(entries, rollback) {
  const savedSources = [];
  for (const entry of entries) {
    const uploadedFile = requireBatchUploadedFile(entry);
    for (const group of entry.preparedGroups) {
      const sourceId = crypto.randomUUID();
      const records = group.records.map((record,index)=>({
        ...record,
        id:crypto.randomUUID(),
        sourceId,
        level:group.level,
        subject:entry.meta.subject,
        sourceYear:group.sourceYear ?? entry.meta.sourceYear,
        targetYear:entry.meta.targetYear,
        processMode:entry.meta.processMode,
        sourceRole:entry.meta.processMode,
        rowIndex:record.rowIndex || index+1
      }));
      const source = {
        id:sourceId,
        fileName:entry.fileName,
        mimeType:entry.mimeType,
        level:group.level,
        subject:entry.meta.subject,
        role:entry.meta.processMode,
        processMode:entry.meta.processMode,
        sourceYear:group.sourceYear ?? entry.meta.sourceYear,
        targetYear:entry.meta.targetYear,
        parser:entry.parsed.parser,
        sourceFramework:group.curriculum?.sourceFramework || null,
        targetFramework:group.curriculum?.targetFramework || null,
        curriculumStatus:group.curriculum?.status || null,
        sheetSummaries:group.sheetSummaries || [],
        sourceSchema:group.sourceSchema || group.columnSchema || [],
        columnSchema:group.columnSchema || [],
        statistics:group.statistics,
        warnings:group.warnings || [],
        recordCount:records.length,
        droppedStartDateRows:0,
        status:'IMPORTED_NEEDS_REVIEW',
        batchImported:true,
        createdAt:new Date().toISOString()
      };
      if (config.storageDriver === 'gas') {
        if (uploadedFile.size > 10*1024*1024) throw new Error(`Fail ${entry.fileName} melebihi had 10 MB untuk Google Drive melalui Apps Script Bridge.`);
        const driveFile = await store.uploadOriginalFile({
          fileName:entry.fileName,
          mimeType:entry.mimeType,
          base64:(await uploadedFileBuffer(uploadedFile)).toString('base64')
        });
        source.originalStorage='google-drive';
        source.driveFileId=driveFile.fileId;
        source.originalFileUrl=driveFile.fileUrl;
      } else {
        const savedObject = await saveSourceObject({ sourceId, fileName:entry.fileName, mimeType:entry.mimeType, buffer:await uploadedFileBuffer(uploadedFile) });
        if (savedObject.localPath) rollback.savedPaths.push(savedObject.localPath);
        if (savedObject.storedFilePath && isCloudflare) rollback.savedObjectKeys.push(savedObject.storedFilePath);
        Object.assign(source,savedObject);
      }
      await store.saveSource(source,records);
      rollback.savedSourceIds.push(sourceId);
      savedSources.push(source);
    }
  }
  return savedSources;
}

app.post('/api/sources/batch-preview', upload.array('files',30), asyncRoute(async (req,res)=>{
  const files = req.files || [];
  try {
    if (isCloudflare) return res.status(409).json({ error:'Versi Cloud Edition membaca fail RPT dalam pelayar. Muat semula halaman dengan Ctrl+F5.' });
    const items = batchItemsFromRequest(req).map((item,index)=>({...item,fileIndex:index+1}));
    const entries = await parseBatchEntries(items);
    const results = entries.map(batchEntryPreview);
    const readyEntries = entries.filter(entry=>!entry.error);
    res.json({
      ok:true,
      preview:{
        fileCount:files.length,
        readyCount:readyEntries.length,
        errorCount:entries.length-readyEntries.length,
        totalGroups:readyEntries.reduce((sum,entry)=>sum+entry.preparedGroups.length,0),
        statistics:aggregateGroupStatistics(readyEntries.flatMap(entry=>entry.preparedGroups)),
        entries:results
      }
    });
  } finally {
    await Promise.all(files.map(file=>cleanupUploadedFile(file)));
  }
}));

app.post('/api/sources/batch-upload', upload.array('files',30), asyncRoute(async (req,res)=>{
  const files = req.files || [];
  const rollback = { savedPaths:[], savedObjectKeys:[], savedSourceIds:[] };
  try {
    if (isCloudflare) return res.status(409).json({ error:'Versi Cloud Edition membaca fail RPT dalam pelayar. Muat semula halaman dengan Ctrl+F5.' });
    const items = batchItemsFromRequest(req).map((item,index)=>({...item,fileIndex:index+1}));
    const entries = await parseBatchEntries(items);
    const failed = entries.filter(entry=>entry.error);
    if (failed.length) {
      return res.status(422).json({
        ok:false,
        error:'Import dibatalkan kerana terdapat fail yang belum berjaya dibaca. Buang atau betulkan fail berkenaan, kemudian pratonton semula.',
        entries:entries.map(batchEntryPreview)
      });
    }
    const emptyEntries = entries.filter(entry=>!entry.preparedGroups.length);
    if (emptyEntries.length) throw new Error('Sekurang-kurangnya satu fail tidak menghasilkan kumpulan RPT. Import dibatalkan.');
    const savedSources = await persistBatchEntries(entries,rollback);
    const allGroups = entries.flatMap(entry=>entry.preparedGroups);
    const totalRecords = savedSources.reduce((sum,source)=>sum+Number(source.recordCount||0),0);
    res.status(201).json({
      ok:true,
      sources:savedSources,
      source:savedSources[0] || null,
      fileCount:files.length,
      sourceCount:savedSources.length,
      totalRecords,
      statistics:aggregateGroupStatistics(allGroups),
      warnings:[...new Set(entries.flatMap(entry=>entry.warnings||[]))],
      groups:savedSources.map(source=>({sourceId:source.id,fileName:source.fileName,level:source.level,subject:source.subject,recordCount:source.recordCount}))
    });
  } catch(error) {
    for (const sourceId of rollback.savedSourceIds) await store.deleteSource(sourceId).catch(()=>{});
    for (const filePath of rollback.savedPaths) await fs.rm(filePath,{force:true}).catch(()=>{});
    for (const key of rollback.savedObjectKeys) await removeStoredObjectReference(key).catch(()=>{});
    throw error;
  } finally {
    await Promise.all(files.map(file=>cleanupUploadedFile(file)));
  }
}));

app.post('/api/sources/preview', upload.single('file'), asyncRoute(async (req,res)=>{
  if(!req.file) return res.status(400).json({error:'Pilih fail RPT dahulu.'});
  try {
    if (isCloudflare) return res.status(409).json({ error:'Versi Cloud Edition membaca fail RPT dalam pelayar. Muat semula halaman dengan Ctrl+F5.' });
    const meta=importMetaFromRequest(req.body||{});
    const buffer=await uploadedFileBuffer(req.file);
    const parsed=await parseRPTFileForRuntime(buffer,req.file.originalname,{...meta,sourceId:'PREVIEW'});
    const preparedGroups=parsed.groups.map(group=>prepareImportedGroup(group,meta.subject,meta));
    const groups=preparedGroups.map(group=>({
      level:group.level,
      sourceYear:group.sourceYear ?? meta.sourceYear,
      curriculum:group.curriculum,
      sheetNames:group.sheetNames,
      sheetSummaries:group.sheetSummaries,
      columnSchema:group.columnSchema,
      warnings:group.warnings,
      statistics:group.statistics
    }));
    res.json({ok:true,preview:{fileName:req.file.originalname,processMode:meta.processMode,sourceYear:meta.sourceYear,targetYear:meta.targetYear,statistics:aggregateGroupStatistics(preparedGroups),groups,warnings:[...new Set([...(parsed.warnings||[]),...preparedGroups.flatMap(group=>group.warnings||[])])],parser:parsed.parser}});
  } finally { await cleanupUploadedFile(req.file); }
}));

app.post('/api/sources/upload', upload.single('file'), asyncRoute(async (req,res)=>{
  if(!req.file) return res.status(400).json({error:'Fail belum dipilih.'});
  let savedPaths=[];
  const savedObjectKeys=[];
  const savedSourceIds=[];
  try {
    if (isCloudflare) return res.status(409).json({ error:'Versi Cloud Edition membaca fail RPT dalam pelayar. Muat semula halaman dengan Ctrl+F5.' });
    const meta=importMetaFromRequest(req.body||{});
    const buffer=await uploadedFileBuffer(req.file);
    const parsed=await parseRPTFileForRuntime(buffer,req.file.originalname,{...meta,sourceId:'IMPORT'});
    const preparedGroups=parsed.groups.map(group=>prepareImportedGroup(group,meta.subject,meta));
    const savedSources=[];
    for(const group of preparedGroups) {
      const sourceId=crypto.randomUUID();
      const effectiveSourceYear=group.sourceYear ?? meta.sourceYear;
      const records=group.records.map((record,index)=>({...record,id:crypto.randomUUID(),sourceId,level:group.level,subject:meta.subject,sourceYear:effectiveSourceYear,targetYear:meta.targetYear,processMode:meta.processMode,sourceRole:meta.processMode,rowIndex:record.rowIndex||index+1}));
      const source={
        id:sourceId,fileName:req.file.originalname,mimeType:req.file.mimetype,
        level:group.level,subject:meta.subject,role:meta.processMode,processMode:meta.processMode,
        sourceYear:effectiveSourceYear,targetYear:meta.targetYear,parser:parsed.parser,
        sourceFramework:group.curriculum?.sourceFramework||null,targetFramework:group.curriculum?.targetFramework||null,curriculumStatus:group.curriculum?.status||null,
        sheetSummaries:group.sheetSummaries||[],sourceSchema:group.sourceSchema||group.columnSchema||[],columnSchema:group.columnSchema||[],statistics:group.statistics,
        warnings:group.warnings||[],recordCount:records.length,droppedStartDateRows:0,
        status:'IMPORTED_NEEDS_REVIEW',createdAt:new Date().toISOString()
      };
      if(config.storageDriver==='gas') {
        if(buffer.length>10*1024*1024) throw new Error('Fail melebihi had 10 MB untuk simpanan Google Drive melalui Apps Script Bridge. Kecilkan fail atau gunakan mod tempatan.');
        const driveFile=await store.uploadOriginalFile({fileName:req.file.originalname,mimeType:req.file.mimetype,base64:buffer.toString('base64')});
        source.originalStorage='google-drive';source.driveFileId=driveFile.fileId;source.originalFileUrl=driveFile.fileUrl;
      } else {
        const savedObject = await saveSourceObject({ sourceId, fileName:req.file.originalname, mimeType:req.file.mimetype, buffer });
        if (savedObject.localPath) savedPaths.push(savedObject.localPath);
        if (savedObject.storedFilePath && isCloudflare) savedObjectKeys.push(savedObject.storedFilePath);
        Object.assign(source,savedObject);
      }
      await store.saveSource(source,records);
      savedSourceIds.push(sourceId);
      savedSources.push(source);
    }
    const totalRecords=savedSources.reduce((sum,source)=>sum+Number(source.recordCount||0),0);
    res.status(201).json({ok:true,sources:savedSources,source:savedSources[0]||null,statistics:aggregateGroupStatistics(preparedGroups),warnings:[...new Set([...(parsed.warnings||[]),...preparedGroups.flatMap(group=>group.warnings||[])])],groups:savedSources.map(source=>({level:source.level,recordCount:source.recordCount}))});
  } catch(error) {
    for(const sourceId of savedSourceIds) await store.deleteSource(sourceId).catch(()=>{});
    for(const filePath of savedPaths) await fs.rm(filePath,{force:true}).catch(()=>{});
    for(const key of savedObjectKeys) await removeStoredObjectReference(key).catch(()=>{});
    throw error;
  } finally { await cleanupUploadedFile(req.file); }
}));

// Upload a source whose heavy parsing has already completed in the browser Web Worker.
// This route intentionally does not call parseRPTFile or prepareImportedGroup.
app.post('/api/sources/upload-parsed', upload.single('file'), asyncRoute(async (req,res) => {
  if (!req.file) return res.status(400).json({ error:'Fail RPT asal tiada.' });
  const rollback = { savedPaths:[], savedObjectKeys:[], savedSourceIds:[] };
  try {
    let metaInput, groups, warnings;
    try {
      metaInput = JSON.parse(String(req.body?.meta || '{}'));
      groups = JSON.parse(String(req.body?.groups || '[]'));
      warnings = JSON.parse(String(req.body?.warnings || '[]'));
    } catch {
      return res.status(400).json({ error:'Data hasil parser pelayar tidak dapat dibaca. Sila pratonton semula fail.' });
    }
    const meta = importMetaFromRequest(metaInput);
    if (!Array.isArray(groups) || !groups.length || groups.length > 5) {
      return res.status(400).json({ error:'Kumpulan hasil parser tidak sah. Sila baca dan pratonton semula fail.' });
    }
    if (!Array.isArray(warnings)) warnings = [];
    const parser = String(req.body?.parser || 'browser-parser').slice(0,80);
    const buffer = await uploadedFileBuffer(req.file);
    const savedSources = [];
    let totalRecords = 0;

    for (const group of groups) {
      const groupLevel = Number(group?.level);
      if (!Number.isInteger(groupLevel) || groupLevel < 1 || groupLevel > 5 || !Array.isArray(group.records) || !group.records.length) {
        throw new Error('Kumpulan RPT mempunyai Tingkatan atau rekod yang tidak sah. Import dibatalkan.');
      }
      if (group.records.length > 5000) throw new Error('Satu kumpulan RPT melebihi had 5,000 rekod.');
      totalRecords += group.records.length;
      const sourceId = crypto.randomUUID();
      const effectiveSourceYear = Number(group.sourceYear || meta.sourceYear);
      const records = group.records.map((record,index) => ({
        ...record,
        id:crypto.randomUUID(),
        sourceId,
        level:groupLevel,
        subject:meta.subject,
        sourceYear:effectiveSourceYear,
        targetYear:meta.targetYear,
        processMode:meta.processMode,
        sourceRole:meta.processMode,
        rowIndex:record.rowIndex || index + 1
      }));
      const source = {
        id:sourceId,
        fileName:req.file.originalname,
        mimeType:req.file.mimetype || 'application/octet-stream',
        level:groupLevel,
        subject:meta.subject,
        role:meta.processMode,
        processMode:meta.processMode,
        sourceYear:effectiveSourceYear,
        targetYear:meta.targetYear,
        parser,
        sourceFramework:group.curriculum?.sourceFramework || records[0]?.sourceFramework || null,
        targetFramework:group.curriculum?.targetFramework || records[0]?.targetFramework || null,
        curriculumStatus:group.curriculum?.status || records[0]?.curriculumStatus || null,
        sheetSummaries:group.sheetSummaries || [],
        sourceSchema:group.sourceSchema || group.columnSchema || [],
        columnSchema:group.columnSchema || [],
        statistics:group.statistics || {},
        warnings:group.warnings || [],
        recordCount:records.length,
        droppedStartDateRows:0,
        status:'IMPORTED_NEEDS_REVIEW',
        createdAt:new Date().toISOString()
      };

      if (config.storageDriver === 'gas') {
        if (buffer.length > 10 * 1024 * 1024) throw new Error('Fail melebihi had 10 MB untuk Google Drive melalui Apps Script Bridge.');
        const driveFile = await store.uploadOriginalFile({
          fileName:req.file.originalname,
          mimeType:req.file.mimetype || 'application/octet-stream',
          base64:buffer.toString('base64')
        });
        source.originalStorage='google-drive';
        source.driveFileId=driveFile.fileId;
        source.originalFileUrl=driveFile.fileUrl;
        if (driveFile.fileId) rollback.savedObjectKeys.push(`drive:${driveFile.fileId}`);
      } else {
        const savedObject = await saveSourceObject({
          sourceId,
          fileName:req.file.originalname,
          mimeType:req.file.mimetype || 'application/octet-stream',
          buffer
        });
        if (savedObject.localPath) rollback.savedPaths.push(savedObject.localPath);
        if (savedObject.storedFilePath && isCloudflare) rollback.savedObjectKeys.push(savedObject.storedFilePath);
        Object.assign(source,savedObject);
      }

      await store.saveSource(source,records);
      rollback.savedSourceIds.push(sourceId);
      savedSources.push(source);
    }

    res.status(201).json({
      ok:true,
      sources:savedSources,
      source:savedSources[0] || null,
      statistics:aggregateGroupStatistics(groups),
      warnings:[...new Set([...(warnings || []), ...groups.flatMap(group => group.warnings || [])])],
      groups:savedSources.map(source => ({ level:source.level, recordCount:source.recordCount }))
    });
  } catch (error) {
    for (const sourceId of rollback.savedSourceIds) await store.deleteSource(sourceId).catch(() => {});
    for (const filePath of rollback.savedPaths) await fs.rm(filePath,{force:true}).catch(() => {});
    for (const key of rollback.savedObjectKeys) await removeStoredObjectReference(key).catch(() => {});
    throw error;
  } finally {
    await cleanupUploadedFile(req.file);
  }
}));

app.delete('/api/sources/:id', requireAdmin, asyncRoute(async (req,res) => {
  const source = await store.getSource(req.params.id);
  await store.deleteSource(req.params.id);
  if (source) await removeSourceObject(source).catch(error=>console.warn('Fail sumber tidak dapat dipadam dari storan:', error.message));
  res.json({ ok:true });
}));

app.patch('/api/records/:id', asyncRoute(async (req,res) => {
  const allowed = ['week','originalWeek','dates','targetDates','event','domain','field','subField','skill','title','subTitle','project','learningContent','sk','sp','objective','activity','bbm','emkKbat','bbmEmkKbat','emk','kbat','notes','rawText','reviewStatus','reviewNotes','extraFields'];
  const patch = {};
  allowed.forEach(k => { if (Object.hasOwn(req.body || {}, k)) patch[k] = req.body[k]; });
  if (patch.extraFields && (typeof patch.extraFields !== 'object' || Array.isArray(patch.extraFields))) delete patch.extraFields;
  if (Object.hasOwn(patch,'week')) patch.week = patch.week === '' || patch.week === null ? null : Number(patch.week);
  const record = await store.updateRecord(req.params.id, patch);
  if (!record) return res.status(404).json({ error:'Rekod tidak ditemui.' });
  res.json({ ok:true, record });
}));

app.get('/api/records', asyncRoute(async (req,res) => res.json({ ok:true, records:await store.listRecords(parseFilters(req.query)) })));

app.post('/api/plans/generate',asyncRoute(async(req,res)=>{
  const sourceId=String(req.body?.sourceId||'');
  if(!sourceId) return res.status(400).json({error:'Pilih satu sumber RPT yang telah diimport.'});
  const source=await store.getSource(sourceId);
  if(!source) return res.status(404).json({error:'Sumber RPT tidak ditemui.'});
  const level=Number(source.level),subject=String(source.subject||''),targetYear=Number(source.targetYear);
  const processMode=source.processMode||(source.role==='previous'?'previous':'current');
  const calendar=await store.getCalendar(targetYear);
  if(!calendar) throw new Error(`Takwim tahun ${targetYear} belum dimuat naik. Import takwim tahun sasaran dahulu.`);
  const sourceRecords=await store.listRecords({sourceId});
  const activeSourceSchema=filterTemplateSourceSchema(source.sourceSchema||source.columnSchema||[]);
  const built=buildGeneratedRecords({level,subject,processMode,sourceYear:Number(source.sourceYear),targetYear,directRecords:sourceRecords,columnSchema:activeSourceSchema,calendar});
  const outputSchema=buildRPTOutputSchema(activeSourceSchema,built.records,subject);
  const existing=(await store.listPlans()).find(item=>item.sourceId===sourceId);
  const plan={
    id:existing?.id||crypto.randomUUID(),title:`RPT ${subject} Tingkatan ${level} ${targetYear}`,
    level,subject,targetYear,sourceYear:Number(source.sourceYear),processMode,sourceId,
    sourceFramework:source.sourceFramework||null,targetFramework:source.targetFramework||null,curriculumStatus:source.curriculumStatus||null,
    status:existing?.status||'DRAFT',createdAt:existing?.createdAt||new Date().toISOString(),
    columnSchema:outputSchema,sourceSchema:activeSourceSchema,sourceFileName:source.fileName||'',
    warnings:[...new Set([...(source.warnings||[]),...(built.warnings||[])])],records:built.records
  };
  const saved=await store.savePlan(plan);
  res.status(201).json({ok:true,plan:saved});
}));

app.post('/api/plans/generate-batch', asyncRoute(async(req,res)=>{
  const sourceIds = Array.isArray(req.body?.sourceIds)
    ? [...new Set(req.body.sourceIds.map(value=>String(value||'').trim()).filter(Boolean))]
    : [];
  if (!sourceIds.length) return res.status(400).json({error:'Pilih sekurang-kurangnya satu sumber RPT untuk dijana.'});
  if (sourceIds.length > 200) return res.status(400).json({error:'Maksimum 200 kumpulan sumber RPT boleh dijana dalam satu kumpulan.'});

  const sources = [];
  for (const sourceId of sourceIds) {
    const source = await store.getSource(sourceId);
    if (!source) return res.status(404).json({error:`Sumber RPT tidak ditemui: ${sourceId}. Tiada RPT dijana.`});
    sources.push(source);
  }

  const yearKeys = [...new Set(sources.map(source=>Number(source.targetYear)))];
  const calendarsByYear = new Map();
  for (const year of yearKeys) calendarsByYear.set(year,await store.getCalendar(year));
  const recordsBySource = new Map();
  for (const source of sources) recordsBySource.set(source.id,await store.listRecords({sourceId:source.id}));
  const existingPlans = await store.listPlans();

  // Build and validate every plan first. No plan is written if any selected
  // source, calendar, or scheduling operation is invalid.
  const drafts = buildBatchPlanDrafts({
    sources,
    recordsBySource,
    calendarsByYear,
    existingPlans,
    buildGeneratedRecords,
    filterTemplateSourceSchema,
    buildRPTOutputSchema
  });

  const plans = [];
  const failures = [];
  for (const draft of drafts) {
    try {
      plans.push(await store.savePlan(draft));
    } catch (error) {
      failures.push({sourceId:draft.sourceId,title:draft.title,error:error.message||'Gagal menyimpan RPT.'});
    }
  }
  if (failures.length) {
    return res.status(207).json({
      ok:false,
      partial:true,
      error:'Sebahagian RPT berjaya dijana tetapi terdapat kegagalan semasa menyimpan. Semak senarai keputusan sebelum cuba semula.',
      generatedCount:plans.length,
      failedCount:failures.length,
      plans,
      failures
    });
  }
  res.status(201).json({ok:true,generatedCount:plans.length,plans});
}));

app.get('/api/plans', asyncRoute(async (req,res) => res.json({ ok:true, plans:await store.listPlans(parseFilters(req.query)) })));
app.get('/api/plans/:id', asyncRoute(async (req,res) => {
  const plan=await store.getPlan(req.params.id);
  if(!plan) return res.status(404).json({error:'RPT tidak ditemui.'});
  res.json({ok:true,plan,removedIncompleteRows:0});
}));
// Browser preview inputs are scoped to the selected plan; credentials and the
// rest of D1 are never serialized to the browser.
app.get('/api/plans/:id/preview-data', asyncRoute(async (req,res) => {
  const plan=await store.getPlan(req.params.id);
  if(!plan) return res.status(404).json({error:'RPT tidak ditemui.'});
  const snapshot=await store.snapshot();
  const settings=snapshot.settings||{};
  const calendar=await store.getCalendar(plan.targetYear);
  const sourceRecords=plan.sourceId ? await store.listRecords({sourceId:plan.sourceId}) : [];
  const templateDescriptor=await getTemplateDescriptor(settings);
  const templateVersion=templateDescriptor.version;
  res.json({
    ok:true,
    templateVersion,
    plan,
    settings:{schoolName:settings.schoolName||'',schoolGroup:settings.schoolGroup||'',teacherName:settings.teacherName||'',className:settings.className||'',targetYear:settings.targetYear||plan.targetYear},
    calendar,
    sourceRecords
  });
}));
app.get('/api/templates/active/binary', asyncRoute(async (req,res) => {
  const startedAt=Date.now();
  const snapshot=await store.snapshot();
  const template=await getTemplateArtifact(snapshot.settings||{});
  const buffer=await fs.readFile(template.path);
  const hash=contentHash(buffer);
  if (hash!==template.hash) throw new Error('Hash template cache server tidak sepadan.');
  console.log('[ERPT_PREVIEW] template.binary:ready',{bytes:buffer.length,hash:hash.slice(0,12),elapsedMs:Date.now()-startedAt});
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Length',String(buffer.length));
  res.setHeader('X-Template-Hash',hash);
  res.setHeader('X-Template-Version',template.version);
  res.setHeader('Cache-Control','private, no-store');
  res.send(buffer);
}));
app.get('/api/plans/:id/preview', asyncRoute(async (req,res) => {
  if(isCloudflare) return res.status(409).json({error:'Preview RPT kini dijana dalam Browser Web Worker. Muat semula halaman sebelum mencuba semula.'});
  const traceId=crypto.randomUUID().slice(0,8);
  const startedAt=Date.now();
  console.log(`[ERPT_PREVIEW ${traceId}] start`);
  try {
    const plan=await store.getPlan(req.params.id);
    console.log(`[ERPT_PREVIEW ${traceId}] plan.loaded`, { found:Boolean(plan), records:Number(plan?.records?.length || 0), subject:plan?.subject || '' });
    if(!plan) return res.status(404).json({error:'RPT tidak ditemui.'});
    const snapshot=await store.snapshot();
    console.log(`[ERPT_PREVIEW ${traceId}] snapshot.loaded`);
    const calendar=await store.getCalendar(plan.targetYear);
    console.log(`[ERPT_PREVIEW ${traceId}] calendar.loaded`, { weeks:Number(calendar?.weeks?.length || 0) });
    const sourceRecords=plan.sourceId ? await store.listRecords({sourceId:plan.sourceId}) : [];
    console.log(`[ERPT_PREVIEW ${traceId}] sourceRecords.loaded`, { count:sourceRecords.length });
    await ensureCloudTempDirectory(config.exportDir);
    console.log(`[ERPT_PREVIEW ${traceId}] exportDir.ready`);
    const templateFile=await getTemplateFilePath(snapshot.settings||{});
    console.log(`[ERPT_PREVIEW ${traceId}] template.ready`);
    const templateHash=contentHash(await fs.readFile(templateFile));
    const cacheKey=contentHash(JSON.stringify({templateHash,plan,settings:snapshot.settings||{},calendar,sourceRecords}));
    const cached=getCachedPreview(cacheKey);
    if(cached){
      console.log(`[ERPT_PREVIEW ${traceId}] preview.cache:hit`, { rows:Number(cached.preview?.rows?.length||0), elapsedMs:Date.now()-startedAt });
      return res.json(cached);
    }
    const result=await runSerializedPreview(cacheKey,async()=>{
      const afterWait=getCachedPreview(cacheKey);
      if(afterWait) return afterWait;
      console.log(`[ERPT_PREVIEW ${traceId}] preview.queue:run`);
      const {previewRPTTemplate}=await import('./services/template-exporter.js');
      const preview=await previewRPTTemplate({templateFile,exportDir:config.exportDir,plan,settings:snapshot.settings||{},calendar,sourceRecords});
      const response={ok:true,plan:{id:plan.id,title:plan.title,level:plan.level,subject:plan.subject,targetYear:plan.targetYear,sourceYear:plan.sourceYear,processMode:plan.processMode,sourceId:plan.sourceId,recordCount:plan.recordCount||plan.records?.length||0,status:plan.status},preview};
      setCachedPreview(cacheKey,response);
      return response;
    });
    console.log(`[ERPT_PREVIEW ${traceId}] preview.built`, { rows:Number(result.preview?.rows?.length || 0), elapsedMs:Date.now()-startedAt });
    res.json(result);
    console.log(`[ERPT_PREVIEW ${traceId}] response.sent`, { elapsedMs:Date.now()-startedAt });
  } catch (error) {
    console.error(`[ERPT_PREVIEW ${traceId}] failed`, error?.stack || error?.message || String(error));
    throw error;
  }
}));
app.patch('/api/plans/:planId/records/:recordId', asyncRoute(async (req,res) => {
  const allowed=['week','dates','targetDates','event','domain','field','subField','skill','title','subTitle','sk','sp','objective','activity','competency','activityHtml','activityDoc','bbmEmkKbat','notes','pjpkLesson'];
  const patch={}; allowed.forEach(k=>{if(Object.hasOwn(req.body||{},k))patch[k]=req.body[k];});
  if(Object.hasOwn(patch,'week')) patch.week=patch.week===''||patch.week===null?null:Number(patch.week);
  const record=await store.updatePlanRecord(req.params.planId,req.params.recordId,patch);
  if(!record) return res.status(404).json({error:'Baris RPT tidak ditemui.'});
  res.json({ok:true,record});
}));

app.put('/api/plans/:planId/records/batch', asyncRoute(async (req,res) => {
  const allowed=['week','dates','targetDates','event','domain','field','subField','skill','title','subTitle','sk','sp','objective','activity','competency','bbmEmkKbat','notes','activityHtml','activityDoc','pjpkLesson'];
  const incoming=Array.isArray(req.body?.records)?req.body.records:[];
  if(!incoming.length) return res.json({ok:true,updatedCount:0,records:[]});
  if(incoming.length>500) return res.status(400).json({error:'Maksimum 500 rekod boleh disimpan dalam satu kelompok.'});
  const seen=new Set();
  const updates=incoming.map(item=>{
    const id=String(item?.id||'');
    if(!id) throw new Error('ID rekod tiada dalam permintaan simpan pukal.');
    if(seen.has(id)) throw new Error(`ID rekod berulang: ${id}`);
    seen.add(id);
    const patch={id};
    allowed.forEach(key=>{if(Object.hasOwn(item,key))patch[key]=item[key];});
    if(Object.hasOwn(patch,'week')) patch.week=patch.week===''||patch.week===null?null:Number(patch.week);
    return patch;
  });
  const records=await store.updatePlanRecords(req.params.planId,updates);
  if(!records) return res.status(404).json({error:'RPT tidak ditemui.'});
  res.json({ok:true,updatedCount:records.length,records});
}));
app.delete('/api/plans/:id', asyncRoute(async (req,res)=>{await store.deletePlan(req.params.id);res.json({ok:true});}));

app.post('/api/plans/:id/export/xlsx', asyncRoute(async (req,res) => {
  if(isCloudflare) return res.status(409).json({error:'Eksport Excel kini dibuat dalam Browser Web Worker. Buka semula RPT dan cuba eksport sekali lagi.'});
  const plan=await store.getPlan(req.params.id);
  if(!plan) return res.status(404).json({error:'RPT tidak ditemui.'});
  const snapshot=await store.snapshot();
  const calendar=await store.getCalendar(plan.targetYear);
  const sourceRecords=plan.sourceId ? await store.listRecords({sourceId:plan.sourceId}) : [];
  await ensureCloudTempDirectory(config.exportDir);
  const templateFile=await getTemplateFilePath(snapshot.settings||{});
  const {exportRPTTemplate}=await import('./services/template-exporter.js');
  const result=await exportRPTTemplate({templateFile,exportDir:config.exportDir,plan,settings:snapshot.settings||{},calendar,sourceRecords});
  res.download(result.filePath,result.fileName,async err=>{if(!err) await fs.rm(result.filePath,{force:true}).catch(()=>{});});
}));

app.get('/api/plans/:id/export/docx', asyncRoute(async (req,res) => {
  if(isCloudflare) return res.status(409).json({error:'Buka semula RPT dalam browser untuk menjana fail Word.'});
  const plan=await store.getPlan(req.params.id);
  if(!plan) return res.status(404).json({error:'RPT tidak ditemui.'});
  const snapshot=await store.snapshot();
  const calendar=await store.getCalendar(plan.targetYear);
  const sourceRecords=plan.sourceId ? await store.listRecords({sourceId:plan.sourceId}) : [];
  const settings=snapshot.settings||{};
  await ensureCloudTempDirectory(config.exportDir);
  const templateFile=await getTemplateFilePath(settings);
  const {previewRPTTemplate}=await import('./services/template-exporter.js');
  const preview=await previewRPTTemplate({templateFile,plan,settings,calendar,sourceRecords});
  const buffer=await createRPTDocxBuffer({preview,plan,settings});
  const fileName=`RPT_${safeFilePart(plan.subject)}_T${safeFilePart(plan.level)}_${plan.targetYear}.docx`;
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  res.setHeader('Content-Disposition',`attachment; filename="${fileName}"`);
  res.setHeader('Content-Length',String(buffer.length));
  res.send(buffer);
}));
app.post('/api/plans/:id/export/docx', asyncRoute(async (req,res)=>{
  const plan=await store.getPlan(req.params.id);
  if(!plan) return res.status(404).json({error:'RPT tidak ditemui.'});
  const preview=req.body?.preview;
  if(!preview||!Array.isArray(preview.headers)||!Array.isArray(preview.rows)) return res.status(400).json({error:'Data preview untuk eksport Word tidak lengkap. Buka semula RPT dan cuba lagi.'});
  const snapshot=await store.snapshot();
  const settings=snapshot.settings||{};
  const buffer=await createRPTDocxBuffer({preview,plan,settings});
  const fileName=`RPT_${safeFilePart(plan.subject)}_T${safeFilePart(plan.level)}_${plan.targetYear}.docx`;
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  res.setHeader('Content-Disposition',`attachment; filename="${fileName}"`);
  res.setHeader('Content-Length',String(buffer.length));
  res.send(buffer);
}));
function safeFilePart(value) {
  return String(value || 'RPT').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'_').replace(/^_+|_+$/g,'').slice(0,80) || 'RPT';
}

app.get('/api/plans/:id/export/epbd-csv', asyncRoute(async (req,res)=>{
  const plan=await store.getPlan(req.params.id);
  if(!plan) return res.status(404).json({error:'RPT tidak ditemui.'});
  const csv='\uFEFF'+recordsToEpbdCsv(plan.records||[],{level:plan.level,subject:plan.subject});
  const fileName=`ePBD_${safeFilePart(plan.subject)}_T${plan.level}_${plan.targetYear}.csv`;
  res.setHeader('Content-Type','text/csv; charset=utf-8');
  res.setHeader('Content-Disposition',`attachment; filename="${fileName}"`);
  res.send(csv);
}));

app.get('/api/plans/:id/export/csv', asyncRoute(async (req,res)=>{
  const plan=await store.getPlan(req.params.id); if(!plan) return res.status(404).json({error:'RPT tidak ditemui.'});
  const calendar=await store.getCalendar(plan.targetYear);
  const sourceRecords=plan.sourceId ? await store.listRecords({sourceId:plan.sourceId}) : [];
  const exportRecords=ensureTargetCalendarEventRecords(plan.records||[],calendar,sourceRecords);
  const csv='\uFEFF'+recordsToCsv(exportRecords,plan.columnSchema||[],plan.subject);
  const fileName=`RPT_${safeFilePart(plan.subject)}_T${plan.level}_${plan.targetYear}.csv`;
  res.setHeader('Content-Type','text/csv; charset=utf-8');
  res.setHeader('Content-Disposition',`attachment; filename="${fileName}"`);
  res.send(csv);
}));

app.get('/api/exports/tingkatan/:level/epbd-csv', asyncRoute(async (req,res)=>{
  const level=Number(req.params.level);
  if(!Number.isInteger(level)||level<1||level>5) return res.status(400).json({error:'Tingkatan mesti antara 1 hingga 5.'});
  const targetYear=Number(req.query.year);
  if(!Number.isInteger(targetYear)||targetYear<2000||targetYear>2100) return res.status(400).json({error:'Tahun sasaran tidak sah.'});
  const planMeta=await store.listPlans({level,targetYear});
  if(!planMeta.length) return res.status(404).json({error:`Tiada RPT Tingkatan ${level} tahun ${targetYear} dalam Bank RPT.`});
  const plans=(await Promise.all(planMeta.map(item=>store.getPlan(item.id)))).filter(Boolean);
  const zip=new JSZip();
  const usedNames=new Set();
  for(const plan of plans) {
    const base=`ePBD_${safeFilePart(plan.subject)}_T${level}_${targetYear}`;
    let fileName=`${base}.csv`, suffix=2;
    while(usedNames.has(fileName.toLowerCase())) fileName=`${base}_${suffix++}.csv`;
    usedNames.add(fileName.toLowerCase());
    zip.file(fileName,'\uFEFF'+recordsToEpbdCsv(plan.records||[],{level:plan.level,subject:plan.subject}));
  }
  const buffer=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:6}});
  res.setHeader('Content-Type','application/zip');
  res.setHeader('Content-Disposition',`attachment; filename="ePBD_T${level}_${targetYear}_CSV.zip"`);
  res.send(buffer);
}));

app.get('/api/exports/tingkatan/:level/csv', asyncRoute(async (req,res)=>{
  const level=Number(req.params.level);
  if(!Number.isInteger(level)||level<1||level>5) return res.status(400).json({error:'Tingkatan mesti antara 1 hingga 5.'});
  const targetYear=Number(req.query.year);
  if(!Number.isInteger(targetYear)||targetYear<2000||targetYear>2100) return res.status(400).json({error:'Tahun sasaran tidak sah.'});
  const planMeta=await store.listPlans({level,targetYear});
  if(!planMeta.length) return res.status(404).json({error:`Tiada RPT Tingkatan ${level} tahun ${targetYear} dalam Bank RPT.`});
  const plans=(await Promise.all(planMeta.map(item=>store.getPlan(item.id)))).filter(Boolean);
  const zip=new JSZip();
  const usedNames=new Set();
  for(const plan of plans) {
    const base=`RPT_${safeFilePart(plan.subject)}_T${level}_${targetYear}`;
    let fileName=`${base}.csv`, suffix=2;
    while(usedNames.has(fileName.toLowerCase())) fileName=`${base}_${suffix++}.csv`;
    usedNames.add(fileName.toLowerCase());
    const calendar=await store.getCalendar(plan.targetYear);
    const sourceRecords=plan.sourceId ? await store.listRecords({sourceId:plan.sourceId}) : [];
    const exportRecords=ensureTargetCalendarEventRecords(plan.records||[],calendar,sourceRecords);
    zip.file(fileName,'\uFEFF'+recordsToCsv(exportRecords,plan.columnSchema||[],plan.subject));
  }
  const buffer=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:6}});
  res.setHeader('Content-Type','application/zip');
  res.setHeader('Content-Disposition',`attachment; filename="RPT_T${level}_${targetYear}_CSV.zip"`);
  res.send(buffer);
}));
app.get('/api/audit', requireAdmin, asyncRoute(async (req,res)=>res.json({ok:true,items:await store.listAudit(Number(req.query.limit||100))})));
app.get('/api/backup', requireAdmin, asyncRoute(async (_req,res)=>{
  const backup=await store.exportBackup();
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Content-Disposition',`attachment; filename=\"RPT_Backup_${stamp}.json\"`);
  res.send(JSON.stringify(backup,null,2));
}));

// Browser print route is generated client-side; the server deliberately does not claim PDF rendering.
app.use('/api', (req,res)=>res.status(404).json({error:`API tidak ditemui: ${req.method} ${req.path}`}));

if (!isCloudflare) {
  const distDir=path.resolve(config.rootDir,'client/dist');
  try { await fs.access(distDir); app.use(express.static(distDir)); app.get(/.*/,(req,res)=>res.sendFile(path.join(distDir,'index.html'))); } catch {}
}

app.use((err,_req,res,_next)=>{
  console.error('[RPT API]',err);
  const status=err instanceof multer.MulterError ? 400 : Number(err?.statusCode || err?.status || 500);
  res.status(status).json({error:err.message || 'Ralat pelayan. Semak terminal Node.js.'});
});

export { app };
if (!isCloudflare) {
  app.listen(config.port,config.host,()=>{
    console.log(`Sistem Analisis RPT API berjalan pada http://${config.host}:${config.port}`);
    console.log(`Storage driver: ${config.storageDriver}`);
  });
}
