import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { AuthAccountStore } from '../server/services/auth-accounts.js';
import { createAuthSessionToken, verifyAuthSessionToken, readCookie } from '../server/services/admin-session.js';

async function createStore(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'erpt-auth-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const store = await new AuthAccountStore(path.join(dir,'auth-accounts.json')).init();
  return { store, dir };
}

test('bootstrap creates the default Admin account and never exposes its hash', async t => {
  const {store,dir}=await createStore(t);
  const account=await store.authenticate('admin','admin123');
  assert.equal(account.role,'admin');
  assert.equal(account.slot,'admin1');
  assert.equal(account.mustChangePassword,true);
  assert.deepEqual(store.getPublicStatus().admin2,{configured:false,enabled:false});
  assert.equal(store.getPublicStatus({includeUsernames:true}).admin1.username,'admin');
  const file=JSON.parse(await fs.readFile(path.join(dir,'auth-accounts.json'),'utf8'));
  assert.equal(file.accounts.admin1.passwordHash.length>20,true);
  assert.equal(JSON.stringify(store.getPublicStatus()).includes('passwordHash'),false);
});

test('supports two Admin accounts and one shared Guru account', async t => {
  const {store}=await createStore(t);
  const result=await store.updateAccounts({accounts:{
    admin1:{username:'admin',password:'AdminKuat2027!'},
    admin2:{enabled:true,username:'admin2',password:'AdminKuat2028!'},
    teacher:{enabled:true,username:'guru',password:'TEST_ONLY_GURU_PASSWORD_2027!'}
  }},'admin1');
  assert.equal(result.accounts.admin2.configured,true);
  assert.equal(result.accounts.teacher.configured,true);
  assert.equal(result.reauthRequired,true);
  assert.equal((await store.authenticate('admin','AdminKuat2027!')).role,'admin');
  assert.equal((await store.authenticate('admin2','AdminKuat2028!')).slot,'admin2');
  assert.equal((await store.authenticate('guru','TEST_ONLY_GURU_PASSWORD_2027!')).role,'teacher');
  assert.equal(await store.authenticate('guru','salah'),null);
});

test('account credential version invalidates only the changed account session', async t => {
  const {store}=await createStore(t);
  const admin1=await store.authenticate('admin','admin123');
  const token=createAuthSessionToken({secret:store.sessionSecret,account:admin1,now:1000,ttlMs:60000});
  const claims=verifyAuthSessionToken(token,{secret:store.sessionSecret,now:2000});
  assert.ok(store.getSessionAccount(claims));
  await store.updateAccounts({accounts:{admin1:{username:'admin',password:'AdminKuat2027!'}}},'admin1');
  assert.equal(store.getSessionAccount(claims),null);
});

test('rejects duplicate IDs, weak passwords, and disabling the primary Admin', async t => {
  const {store}=await createStore(t);
  await assert.rejects(()=>store.updateAccounts({accounts:{admin1:{username:'admin',password:'short'},teacher:{enabled:true,username:'guru',password:'weakpass'}}},'admin1'),/sekurang-kurangnya 10 aksara/i);
  await assert.rejects(()=>store.updateAccounts({accounts:{admin2:{enabled:true,username:'admin',password:'AdminKuat2027!'}}},'admin1'),/ID .* digunakan/i);
  await assert.rejects(()=>store.updateAccounts({accounts:{admin1:{enabled:false}}},'admin1'),/wajib dikekalkan/i);
});

test('signed role session is tamper resistant and cookie parser remains safe', () => {
  const account={slot:'teacher',role:'teacher',username:'guru',credentialVersion:1};
  const token=createAuthSessionToken({secret:'test-secret',account,now:1000,ttlMs:60000});
  const claims=verifyAuthSessionToken(token,{secret:'test-secret',now:2000});
  assert.equal(claims.role,'teacher');
  assert.equal(verifyAuthSessionToken(`${token}x`,{secret:'test-secret',now:2000}),null);
  assert.equal(verifyAuthSessionToken(token,{secret:'wrong-secret',now:2000}),null);
  assert.equal(verifyAuthSessionToken(token,{secret:'test-secret',now:62000}),null);
  assert.equal(readCookie('x=1; erpt_session=abc%2E123','erpt_session'),'abc.123');
});
