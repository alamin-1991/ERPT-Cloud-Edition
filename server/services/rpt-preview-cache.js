import crypto from 'node:crypto';

const previewCache = new Map();
const templateCache = new Map();
const PREVIEW_CACHE_LIMIT = 24;
const TEMPLATE_CACHE_LIMIT = 8;
const TEMPLATE_TTL_MS = 60_000;
const PREVIEW_QUEUE_LIMIT = 8;
let previewQueue = Promise.resolve();
const previewJobs = new Map();
let pendingPreviewJobs = 0;
let activePreviewJobs = 0;

export class PreviewQueueBusyError extends Error {
  constructor() {
    super('Sistem sedang menyediakan pratonton RPT lain. Tunggu sebentar dan cuba semula.');
    this.name = 'PreviewQueueBusyError';
    this.statusCode = 429;
  }
}

export function contentHash(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function createTemplateRevisionToken(fileId, metadata = {}) {
  const revisionMetadata=[
    String(fileId||''),
    String(metadata.revisionId||''),
    String(metadata.md5Checksum||''),
    String(metadata.modifiedTime||''),
    Number.isFinite(Number(metadata.size))?Number(metadata.size):null
  ];
  return `drive:${contentHash(JSON.stringify(revisionMetadata))}`;
}

export async function getCachedTemplate(fileId, load) {
  const key = String(fileId || 'local-template');
  const current = templateCache.get(key);
  if (current && Date.now() - current.loadedAt < TEMPLATE_TTL_MS) {
    templateCache.delete(key);
    templateCache.set(key, current);
    return current.value;
  }
  if (current?.pending) return current.pending;

  const entry = current || {};
  entry.pending = Promise.resolve().then(load).then(value => {
    entry.value = value;
    entry.loadedAt = Date.now();
    entry.pending = null;
    if (templateCache.get(key) === entry) {
      templateCache.delete(key);
      templateCache.set(key, entry);
      trimTemplateCache();
    }
    return value;
  }).catch(error => {
    if (templateCache.get(key) === entry) templateCache.delete(key);
    throw error;
  });
  templateCache.set(key, entry);
  trimTemplateCache();
  return entry.pending;
}

function trimTemplateCache() {
  while (templateCache.size > TEMPLATE_CACHE_LIMIT) templateCache.delete(templateCache.keys().next().value);
}

export function invalidateCachedTemplate(fileId) {
  if (!fileId) {
    templateCache.clear();
    return;
  }
  const id=String(fileId);
  for (const key of templateCache.keys()) {
    if (key===id || key.startsWith(`${id}::`)) templateCache.delete(key);
  }
}

export function getCachedPreview(key) {
  const value = previewCache.get(key);
  if (!value) return null;
  previewCache.delete(key);
  previewCache.set(key, value);
  return value;
}

export function setCachedPreview(key, value) {
  previewCache.delete(key);
  previewCache.set(key, value);
  while (previewCache.size > PREVIEW_CACHE_LIMIT) previewCache.delete(previewCache.keys().next().value);
}

export function runSerializedPreview(key, task) {
  const jobKey = String(key);
  const existing = previewJobs.get(jobKey);
  if (existing) return existing;
  if (pendingPreviewJobs >= PREVIEW_QUEUE_LIMIT) throw new PreviewQueueBusyError();

  pendingPreviewJobs++;
  const result = previewQueue.then(async () => {
    activePreviewJobs++;
    try { return await task(); }
    finally { activePreviewJobs--; }
  }, async () => {
    activePreviewJobs++;
    try { return await task(); }
    finally { activePreviewJobs--; }
  });
  previewJobs.set(jobKey, result);
  previewQueue = result.then(() => undefined, () => undefined);
  result.then(() => {
    pendingPreviewJobs--;
    if (previewJobs.get(jobKey) === result) previewJobs.delete(jobKey);
  }, () => {
    pendingPreviewJobs--;
    if (previewJobs.get(jobKey) === result) previewJobs.delete(jobKey);
  });
  return result;
}

export function getPreviewQueueState() {
  return { active:activePreviewJobs, pending:pendingPreviewJobs, limit:PREVIEW_QUEUE_LIMIT };
}
