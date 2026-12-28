import crypto from 'node:crypto';

function safeEqualText(left, right) {
  const a = Buffer.from(String(left ?? ''), 'utf8');
  const b = Buffer.from(String(right ?? ''), 'utf8');
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
}

function signature(payload, secret) {
  return crypto.createHmac('sha256', String(secret)).update(payload).digest('base64url');
}

export function verifyAdminPassword(candidate, configuredPassword) {
  if (!configuredPassword) return false;
  return safeEqualText(candidate, configuredPassword);
}

export function createAuthSessionToken({ secret, account, now = Date.now(), ttlMs = 8 * 60 * 60 * 1000 } = {}) {
  if (!secret) throw new Error('Rahsia sesi belum dikonfigurasi.');
  if (!account?.slot || !account?.role || !account?.username || !Number.isInteger(account?.credentialVersion)) {
    throw new Error('Maklumat akaun untuk sesi tidak lengkap.');
  }
  const issuedAt = Math.floor(Number(now));
  const expiresAt = issuedAt + Math.max(60_000, Number(ttlMs) || 0);
  const claims = {
    slot:account.slot,
    role:account.role,
    username:account.username,
    credentialVersion:account.credentialVersion,
    iat:issuedAt,
    exp:expiresAt,
    nonce:crypto.randomBytes(18).toString('base64url')
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${payload}.${signature(payload, secret)}`;
}

export function verifyAuthSessionToken(token, { secret, now = Date.now(), maxFutureSkewMs = 60_000 } = {}) {
  if (!secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, suppliedSignature] = parts;
  if (!payload || !suppliedSignature || !safeEqualText(suppliedSignature, signature(payload, secret))) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!claims || !['admin','teacher'].includes(claims.role) || !['admin1','admin2','teacher'].includes(claims.slot)) return null;
    if (!Number.isFinite(claims.iat) || !Number.isFinite(claims.exp) || claims.iat > Number(now) + maxFutureSkewMs || claims.exp <= Number(now) || claims.exp <= claims.iat) return null;
    if (!claims.nonce || !claims.username || !Number.isInteger(claims.credentialVersion)) return null;
    return claims;
  } catch {
    return null;
  }
}

// Kept for compatibility with older unit tests and migration tooling.
export function createAdminSessionToken({ secret, now = Date.now(), ttlMs = 8 * 60 * 60 * 1000 } = {}) {
  if (!secret) throw new Error('Rahsia sesi pentadbir belum dikonfigurasi.');
  const issuedAt = Math.floor(Number(now));
  const expiresAt = issuedAt + Math.max(60_000, Number(ttlMs) || 0);
  const nonce = crypto.randomBytes(18).toString('base64url');
  const payload = `${issuedAt}.${expiresAt}.${nonce}`;
  return `${payload}.${signature(payload, secret)}`;
}

export function verifyAdminSessionToken(token, { secret, now = Date.now(), maxFutureSkewMs = 60_000 } = {}) {
  if (!secret || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 4) return false;
  const [issuedRaw, expiresRaw, nonce, suppliedSignature] = parts;
  if (!/^\d+$/.test(issuedRaw) || !/^\d+$/.test(expiresRaw) || !nonce || !suppliedSignature) return false;
  const issuedAt = Number(issuedRaw);
  const expiresAt = Number(expiresRaw);
  const current = Number(now);
  if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt) || issuedAt > current + maxFutureSkewMs || expiresAt <= current || expiresAt <= issuedAt) return false;
  const payload = `${issuedRaw}.${expiresRaw}.${nonce}`;
  const expected = signature(payload, secret);
  return safeEqualText(suppliedSignature, expected);
}

export function readCookie(header = '', name) {
  if (!name || typeof header !== 'string') return '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    if (key !== name) continue;
    const value = part.slice(index + 1).trim();
    try { return decodeURIComponent(value); }
    catch { return ''; }
  }
  return '';
}
