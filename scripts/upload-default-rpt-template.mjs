import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const TEMPLATE_NAME = 'Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx';
const TEMPLATE_PATH = path.join(ROOT, 'templates', TEMPLATE_NAME);
const WRANGLER_CONFIG = path.join(ROOT, 'wrangler.jsonc');
const DATABASE = 'erpt-cloud-db';
const MIME_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function sqlQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function runD1(sql, label) {
  // Use one fully quoted command string. On Windows, spawnSync('npx', args,
  // { shell:true }) concatenates arguments without escaping; SQL containing
  // spaces and quotes can therefore be split before Wrangler receives it.
  // execSync runs the command through the platform shell with the SQL kept
  // inside one quoted --command argument.
  const safeSql = String(sql).replace(/\"/g, '\\"');
  const command = `npx wrangler d1 execute ${DATABASE} --remote --command "${safeSql}"`;
  try {
    return execSync(command, {
      cwd: ROOT,
      encoding: 'utf8',
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024
    });
  } catch (error) {
    const stdout = error.stdout ? String(error.stdout) : '';
    const stderr = error.stderr ? String(error.stderr) : '';
    const details = [stdout, stderr].filter(Boolean).join('\n').trim();
    throw new Error(`${label} gagal.${details ? `\nOutput Wrangler:\n${details}` : ''}`);
  }
}

function readBridgeUrl(configText) {
  const match = configText.match(/"GAS_BRIDGE_URL"\s*:\s*"(https:\/\/[^\"]+)"/);
  if (!match) throw new Error('GAS_BRIDGE_URL tidak ditemui dalam wrangler.jsonc.');
  const url = match[1];
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/.test(url)) {
    throw new Error('GAS_BRIDGE_URL bukan URL Apps Script Web App /exec yang sah.');
  }
  return url;
}

async function readSecretHidden() {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Terminal tidak menyokong input tersembunyi. Jalankan arahan ini terus dalam terminal VS Code (bukan melalui output/task panel).');
  }

  return new Promise((resolve, reject) => {
    let value = '';
    const stdin = process.stdin;
    const finish = (error) => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') return finish(new Error('Dibatalkan oleh pengguna.'));
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u0008' || char === '\u007f') {
          if (value.length) {
            value = value.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        value += char;
        process.stdout.write('*');
      }
    };
    process.stdout.write('Masukkan GAS_BRIDGE_SECRET (input disembunyikan): ');
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function callBridge(url, secret, action, payload = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, secret, payload })
  });
  if (!response.ok) throw new Error(`Google Apps Script Bridge HTTP ${response.status}.`);
  const result = await response.json();
  if (!result?.ok) throw new Error(result?.error || 'Google Apps Script Bridge menolak permintaan.');
  return result.data;
}

async function main() {
  const [templateBuffer, configText] = await Promise.all([
    fs.readFile(TEMPLATE_PATH),
    fs.readFile(WRANGLER_CONFIG, 'utf8')
  ]);
  if (!templateBuffer.length) throw new Error('Fail template kosong.');
  if (templateBuffer.length > 8 * 1024 * 1024) throw new Error('Fail template melebihi had 8 MB Google Drive Bridge.');

  const bridgeUrl = readBridgeUrl(configText);
  const secret = await readSecretHidden();
  if (!secret.trim()) throw new Error('GAS_BRIDGE_SECRET tidak boleh kosong.');

  console.log('\n1/5 — Menguji sambungan Google Apps Script Bridge...');
  const ping = await callBridge(bridgeUrl, secret, 'ping');
  console.log(`Bridge aktif (versi ${ping?.version || 'tidak dinyatakan'}).`);

  console.log('\n2/5 — Memastikan template belum didaftarkan dalam D1...');
  const checkSql = `SELECT CASE WHEN COALESCE(json_extract(value,'$.templateDriveFileId'),'')='' THEN 'EMPTY' ELSE 'SET' END AS template_status FROM app_meta WHERE key='settings';`;
  const checkOutput = runD1(checkSql, 'Semakan template D1');
  if (/\bSET\b/.test(checkOutput)) {
    console.log('D1 sudah mempunyai templateDriveFileId. Tiada muat naik dibuat untuk mengelakkan fail pendua.');
    return;
  }
  if (!/\bEMPTY\b/.test(checkOutput)) {
    throw new Error('Status template D1 tidak dapat dipastikan. Tiada fail dimuat naik.');
  }

  console.log('\n3/5 — Memuat naik satu template ke Google Drive...');
  const uploaded = await callBridge(bridgeUrl, secret, 'driveUpload', {
    fileName: TEMPLATE_NAME,
    mimeType: MIME_TYPE,
    folder: 'templates',
    base64: templateBuffer.toString('base64')
  });
  if (!uploaded?.fileId) throw new Error('Bridge tidak memulangkan Google Drive file ID.');
  console.log(`Template dimuat naik ke ERPT Cloud Files/templates (saiz ${uploaded.size ?? templateBuffer.length} bytes).`);

  console.log('\n4/5 — Mengesahkan fail di Google Drive...');
  const downloaded = await callBridge(bridgeUrl, secret, 'driveGet', { fileId: uploaded.fileId });
  if (typeof downloaded?.base64 !== 'string') throw new Error(`Fail dimuat naik, tetapi kandungannya tidak dapat disahkan. Google Drive file ID: ${uploaded.fileId}`);
  const downloadedBuffer = Buffer.from(downloaded.base64, 'base64');
  const sourceHash = crypto.createHash('sha256').update(templateBuffer).digest('hex');
  const driveHash = crypto.createHash('sha256').update(downloadedBuffer).digest('hex');
  if (sourceHash !== driveHash) throw new Error(`Pengesahan hash gagal. Google Drive file ID: ${uploaded.fileId}`);
  console.log('Pengesahan SHA-256 berjaya: fail Google Drive sama tepat dengan template asal.');

  console.log('\n5/5 — Mendaftarkan ID template dalam Cloudflare D1...');
  const idSql = sqlQuote(uploaded.fileId);
  const nameSql = sqlQuote(TEMPLATE_NAME);
  const updateSql = `UPDATE app_meta SET value=json_set(value,'$.templateDriveFileId',${idSql},'$.templateName',${nameSql}) WHERE key='settings' AND COALESCE(json_extract(value,'$.templateDriveFileId'),'')='';`;
  runD1(updateSql, 'Pendaftaran template dalam D1');

  const verifySql = `SELECT CASE WHEN json_extract(value,'$.templateDriveFileId')=${idSql} AND json_extract(value,'$.templateName')=${nameSql} THEN 'VERIFIED' ELSE 'NOT_VERIFIED' END AS template_status FROM app_meta WHERE key='settings';`;
  const verifyOutput = runD1(verifySql, 'Pengesahan rekod template D1');
  if (!/\bVERIFIED\b/.test(verifyOutput)) {
    throw new Error(`Fail berada di Google Drive tetapi rekod D1 belum dapat disahkan. Google Drive file ID: ${uploaded.fileId}`);
  }

  console.log('\nSELESAI: Template tunggal ERPT telah disambungkan.');
  console.log(`Nama: ${TEMPLATE_NAME}`);
  console.log('Lokasi Google Drive: My Drive / ERPT Cloud Files / templates');
  console.log(`Saiz: ${templateBuffer.length} bytes`);
  console.log(`Google Drive file ID: ${uploaded.fileId}`);
  console.log('Takwim dan data RPT tidak diubah. Fail template asal dalam komputer tidak dipadam.');
}

main().catch(error => {
  console.error('\nMIGRASI TEMPLATE DIHENTIKAN:', error.message);
  process.exitCode = 1;
});
