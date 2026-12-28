import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminSessionToken, readCookie, verifyAdminPassword, verifyAdminSessionToken
} from '../server/services/admin-session.js';

const secret = 'test-admin-session-secret-with-enough-length';

test('admin session token validates before expiry', () => {
  const now = 1_800_000_000_000;
  const token = createAdminSessionToken({ secret, now, ttlMs:60_000 });
  assert.equal(verifyAdminSessionToken(token,{secret,now:now+1_000}),true);
});

test('admin session token expires and rejects tampering', () => {
  const now = 1_800_000_000_000;
  const token = createAdminSessionToken({ secret, now, ttlMs:60_000 });
  assert.equal(verifyAdminSessionToken(token,{secret,now:now+60_001}),false);
  assert.equal(verifyAdminSessionToken(`${token}x`,{secret,now:now+1_000}),false);
});

test('admin session token rejects a different secret and future issue time', () => {
  const now = 1_800_000_000_000;
  const token = createAdminSessionToken({ secret, now:now+120_000, ttlMs:60_000 });
  assert.equal(verifyAdminSessionToken(token,{secret:'other-secret',now}),false);
  assert.equal(verifyAdminSessionToken(token,{secret,now}),false);
});

test('admin password comparison requires an exact configured password', () => {
  assert.equal(verifyAdminPassword('correct horse battery','correct horse battery'),true);
  assert.equal(verifyAdminPassword('wrong','correct horse battery'),false);
  assert.equal(verifyAdminPassword('anything',''),false);
});

test('cookie reader extracts the named token and ignores other cookies', () => {
  assert.equal(readCookie('theme=dark; rpt_admin_session=abc-123; mode=local','rpt_admin_session'),'abc-123');
  assert.equal(readCookie('theme=dark','rpt_admin_session'),'');
});

test('cookie reader rejects malformed percent encoding without throwing', () => {
  assert.equal(readCookie('rpt_admin_session=%E0%A4%A', 'rpt_admin_session'), '');
});


test('all API access now uses a signed role session and admin-only settings routes', async () => {
  const { readFile } = await import('node:fs/promises');
  const server = await readFile(new URL('../server/index.js', import.meta.url), 'utf8');
  assert.match(server, /app\.use\('\/api', \(req,res,next\) => \{/);
  assert.match(server, /const user = getSessionUser\(req\)/);
  assert.match(server, /app\.use\('\/api\/admin', requireAdmin\)/);
  assert.match(server, /app\.put\('\/api\/settings', requireAdmin/);
  assert.match(server, /app\.get\('\/api\/templates', requireAdmin/);
  assert.doesNotMatch(server, /localAdminBypass/);
});
