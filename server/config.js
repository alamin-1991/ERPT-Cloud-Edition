import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (!globalThis.__ERPT_CLOUDFLARE_ENV__) await import('dotenv/config');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const cloudEnv = globalThis.__ERPT_CLOUDFLARE_ENV__ || null;
const envValue = (key, fallback = '') => cloudEnv?.[key] ?? process.env[key] ?? fallback;
const resolveFromRoot = (value, fallback) => path.resolve(rootDir, value || fallback);
const adminSessionHoursRaw = Number(envValue('ADMIN_SESSION_HOURS', 8) || 8);
const adminSessionHours = Number.isFinite(adminSessionHoursRaw)
  ? Math.min(24, Math.max(1, adminSessionHoursRaw))
  : 8;
const host = envValue('HOST', '127.0.0.1');
const storageDriver = cloudEnv ? 'd1' : String(process.env.STORAGE_DRIVER || 'local').toLowerCase();
const tempRoot = cloudEnv ? '/tmp/erpt' : rootDir;

export const config = {
  rootDir,
  port: Number(envValue('PORT', 4000) || 4000),
  host,
  storageDriver,
  appOrigin: envValue('APP_ORIGIN', 'http://127.0.0.1:5173'),
  gasBridgeUrl: envValue('GAS_BRIDGE_URL'),
  gasBridgeSecret: envValue('GAS_BRIDGE_SECRET'),
  adminPassword: envValue('BOOTSTRAP_ADMIN_PASSWORD') || envValue('ADMIN_PASSWORD'),
  bootstrapAdminId: envValue('BOOTSTRAP_ADMIN_ID', 'admin'),
  adminSessionSecret: envValue('ADMIN_SESSION_SECRET'),
  adminSessionHours,
  adminCookieSecure: cloudEnv ? true : String(process.env.ADMIN_COOKIE_SECURE || 'false').toLowerCase() === 'true',
  maxUploadMb: Number(envValue('MAX_UPLOAD_MB', cloudEnv ? 8 : 40)),
  maxBatchMb: Number(envValue('MAX_BATCH_MB', cloudEnv ? 16 : 250)),
  uploadDir: cloudEnv ? path.join(tempRoot, 'uploads') : resolveFromRoot(process.env.UPLOAD_DIR, 'uploads'),
  exportDir: cloudEnv ? path.join(tempRoot, 'exports') : resolveFromRoot(process.env.EXPORT_DIR, 'exports'),
  dbFile: resolveFromRoot(process.env.DB_FILE, 'server/data/local-db.json'),
  templateFile: cloudEnv ? path.join(tempRoot, 'templates', 'active-template.xlsx') : resolveFromRoot(process.env.TEMPLATE_FILE, 'templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx'),
  templateR2Key: envValue('DEFAULT_TEMPLATE_R2_KEY', 'templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx'),
  calendarFile: resolveFromRoot(process.env.CALENDAR_FILE, 'server/data/takwim-johor-2027.json')
};
