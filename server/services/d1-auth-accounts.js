import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const KEY_BYTES = 64;
const SCRYPT_OPTIONS = { N:16384, r:8, p:1, maxmem:64*1024*1024 };
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._@-]{1,47}$/;
const slots = ['admin1','admin2','teacher'];
const normalizeId = value => String(value ?? '').trim();
const idKey = value => normalizeId(value).toLocaleLowerCase('en-US');
function safeEqual(a,b) {
  const left=Buffer.from(String(a ?? ''),'utf8');
  const right=Buffer.from(String(b ?? ''),'utf8');
  return left.length===right.length && left.length>0 && crypto.timingSafeEqual(left,right);
}
async function makePassword(password) {
  const salt=crypto.randomBytes(16).toString('base64url');
  const hash=await scrypt(String(password),salt,KEY_BYTES,SCRYPT_OPTIONS);
  return {salt,passwordHash:Buffer.from(hash).toString('base64url')};
}
function publicAccount(account) {
  if(!account?.enabled) return {configured:false,enabled:false,username:''};
  return {configured:true,enabled:true,username:account.username};
}

/** Cloudflare D1 storage adapter preserving the v1.2.63 account slots and scrypt hashes. */
export class D1AuthAccountStore {
  constructor(db,{bootstrapId='admin',bootstrapPassword=''}={}) {
    if(!db) throw new Error('Binding Cloudflare D1 (DB) tidak tersedia untuk akaun.');
    this.db=db;
    this.bootstrapId=normalizeId(bootstrapId)||'admin';
    this.bootstrapPassword=String(bootstrapPassword||'');
  }

  async #readAll() {
    const result=await this.db.prepare('SELECT slot, username, role, salt, password_hash, credential_version, enabled, must_change_password FROM auth_accounts').all();
    const accounts={admin1:null,admin2:null,teacher:null};
    for(const row of result.results||[]) {
      accounts[row.slot]={slot:row.slot,username:row.username,role:row.role,salt:row.salt,passwordHash:row.password_hash,
        credentialVersion:Number(row.credential_version),enabled:Boolean(row.enabled),mustChangePassword:Boolean(row.must_change_password)};
    }
    return accounts;
  }

  async init() {
    const accounts=await this.#readAll();
    if(!accounts.admin1) {
      if(!ID_PATTERN.test(this.bootstrapId)) throw new Error('BOOTSTRAP_ADMIN_ID tidak sah.');
      if(this.bootstrapPassword.length<12 || this.bootstrapPassword.length>128) {
        throw new Error('Tetapkan secret BOOTSTRAP_ADMIN_PASSWORD (12–128 aksara) sebelum ERPT Cloud Edition diaktifkan. Tiada kata laluan lalai dibenarkan.');
      }
      const hashed=await makePassword(this.bootstrapPassword);
      await this.#writeAccount({slot:'admin1',role:'admin',username:this.bootstrapId,...hashed,credentialVersion:1,enabled:true,mustChangePassword:true});
    }
    const checked=await this.#readAll();
    if(!checked.admin1?.enabled || checked.admin1.role!=='admin' || !checked.admin1.salt || !checked.admin1.passwordHash) {
      throw new Error('Akaun Admin utama tidak lengkap dalam D1. Operasi dihentikan untuk melindungi akses.');
    }
    return this;
  }

  async #writeAccount(account) {
    return this.db.prepare(`INSERT INTO auth_accounts
      (slot, username, username_key, role, salt, password_hash, credential_version, enabled, must_change_password, updated_at)
      VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)
      ON CONFLICT(slot) DO UPDATE SET username=excluded.username, username_key=excluded.username_key,
      role=excluded.role, salt=excluded.salt, password_hash=excluded.password_hash,
      credential_version=excluded.credential_version, enabled=excluded.enabled,
      must_change_password=excluded.must_change_password, updated_at=excluded.updated_at`)
      .bind(account.slot,account.username,idKey(account.username),account.role,account.salt,account.passwordHash,
        account.credentialVersion,account.enabled?1:0,account.mustChangePassword?1:0,new Date().toISOString()).run();
  }

  async isLoginBlocked(ipHash, now = Date.now()) {
    const row=await this.db.prepare('SELECT blocked_until FROM auth_login_attempts WHERE ip_hash=?1').bind(String(ipHash)).first();
    return Number(row?.blocked_until||0)>now;
  }

  async noteLoginFailure(ipHash, now = Date.now()) {
    const windowMs=15*60*1000;
    await this.db.prepare('DELETE FROM auth_login_attempts WHERE updated_at < ?1').bind(now-24*60*60*1000).run();
    await this.db.prepare(`INSERT INTO auth_login_attempts (ip_hash,window_started_at,attempts,blocked_until,updated_at)
      VALUES (?1,?2,1,0,?2)
      ON CONFLICT(ip_hash) DO UPDATE SET
        window_started_at=CASE WHEN (?2-window_started_at)>=?3 OR ?2<window_started_at THEN ?2 ELSE window_started_at END,
        attempts=CASE WHEN (?2-window_started_at)>=?3 OR ?2<window_started_at THEN 1 ELSE attempts+1 END,
        blocked_until=CASE WHEN (?2-window_started_at)>=?3 OR ?2<window_started_at THEN 0
          WHEN attempts+1>=5 THEN ?2+?3 ELSE blocked_until END,
        updated_at=excluded.updated_at`).bind(String(ipHash),now,windowMs).run();
    const row=await this.db.prepare('SELECT attempts,blocked_until FROM auth_login_attempts WHERE ip_hash=?1').bind(String(ipHash)).first();
    return {attempts:Number(row?.attempts||0),blocked:Number(row?.blocked_until||0)>now};
  }

  async clearLoginFailures(ipHash) {
    await this.db.prepare('DELETE FROM auth_login_attempts WHERE ip_hash=?1').bind(String(ipHash)).run();
  }

  async getPublicStatus({includeUsernames=false}={}) {
    const accounts=await this.#readAll();
    const status={admin1:publicAccount(accounts.admin1),admin2:publicAccount(accounts.admin2),teacher:publicAccount(accounts.teacher)};
    if(!includeUsernames) for(const account of Object.values(status)) delete account.username;
    return status;
  }

  async getSessionAccount(claims) {
    if(!claims || !slots.includes(claims.slot)) return null;
    const row=await this.db.prepare('SELECT slot, username, role, credential_version, enabled, must_change_password FROM auth_accounts WHERE slot=?1').bind(claims.slot).first();
    if(!row || !row.enabled || row.role!==claims.role) return null;
    if(Number(row.credential_version)!==Number(claims.credentialVersion) || idKey(row.username)!==idKey(claims.username)) return null;
    return {slot:row.slot,role:row.role,username:row.username,mustChangePassword:Boolean(row.must_change_password)};
  }

  async authenticate(username,password) {
    const normalized=idKey(username);
    const supplied=String(password??'');
    if(!normalized || !supplied || supplied.length>256) return null;
    const row=await this.db.prepare('SELECT slot, username, role, salt, password_hash, credential_version, enabled, must_change_password FROM auth_accounts WHERE username_key=?1 AND enabled=1 LIMIT 1').bind(normalized).first();
    const salt=row?.salt || 'ZXJwdC1jbG91ZC1kdW1teS1zYWx0';
    const expected=row?.password_hash || 'A'.repeat(86);
    const calculated=Buffer.from(await scrypt(supplied,salt,KEY_BYTES,SCRYPT_OPTIONS)).toString('base64url');
    if(!row || !safeEqual(calculated,expected)) return null;
    return {slot:row.slot,role:row.role,username:row.username,credentialVersion:Number(row.credential_version),mustChangePassword:Boolean(row.must_change_password)};
  }

  async updateAccounts(input={},currentSlot='') {
    const requested=input.accounts||input;
    const current=await this.#readAll();
    const proposed={...current};
    const changedSlots=[];
    for(const slot of slots) {
      if(!Object.hasOwn(requested,slot)) continue;
      const patch=requested[slot];
      if(patch===null || patch?.enabled===false) {
        if(slot==='admin1') throw new Error('Akaun Admin 1 wajib dikekalkan.');
        if(slot==='admin2' && !proposed.admin1?.enabled) throw new Error('Sekurang-kurangnya seorang Admin mesti aktif.');
        if(proposed[slot]?.enabled) changedSlots.push(slot);
        proposed[slot]=null;
        continue;
      }
      if(!patch || typeof patch!=='object') throw new Error(`Tetapan ${slot} tidak sah.`);
      const username=normalizeId(patch.username??proposed[slot]?.username);
      if(!ID_PATTERN.test(username)) throw new Error(`ID ${slot} mesti 2–48 aksara dan hanya boleh mengandungi huruf, nombor, titik, @, _ atau -. `);
      const password=String(patch.password??'');
      const existing=proposed[slot];
      const role=slot==='teacher'?'teacher':'admin';
      let passwordFields=existing?{salt:existing.salt,passwordHash:existing.passwordHash}:null;
      if(password) {
        const minLength=role==='admin'?10:8;
        if(password.length<minLength) throw new Error(`Kata laluan ${slot} mesti sekurang-kurangnya ${minLength} aksara.`);
        if(password.length>128) throw new Error('Kata laluan tidak boleh melebihi 128 aksara.');
        passwordFields=await makePassword(password);
      }
      if(!passwordFields) throw new Error(`Masukkan kata laluan untuk mengaktifkan ${slot}.`);
      const changed=!existing || existing.username!==username || Boolean(password);
      proposed[slot]={slot,role,username,...passwordFields,credentialVersion:changed?Number(existing?.credentialVersion||0)+1:Number(existing.credentialVersion),enabled:true,mustChangePassword:password?false:Boolean(existing?.mustChangePassword)};
      if(changed) changedSlots.push(slot);
    }
    const enabled=slots.map(slot=>proposed[slot]).filter(item=>item?.enabled);
    const seen=new Set();
    for(const account of enabled) {
      const key=idKey(account.username);
      if(seen.has(key)) throw new Error(`ID “${account.username}” digunakan oleh lebih daripada satu akaun. Setiap akaun Admin dan Guru mesti mempunyai ID unik.`);
      seen.add(key);
    }
    if(!proposed.admin1?.enabled) throw new Error('Sekurang-kurangnya seorang Admin mesti aktif.');
    const statements=[];
    for(const slot of slots) {
      const account=proposed[slot];
      if(!account) statements.push(this.db.prepare('DELETE FROM auth_accounts WHERE slot=?1').bind(slot));
      else statements.push(this.db.prepare(`INSERT INTO auth_accounts
        (slot,username,username_key,role,salt,password_hash,credential_version,enabled,must_change_password,updated_at)
        VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)
        ON CONFLICT(slot) DO UPDATE SET username=excluded.username,username_key=excluded.username_key,role=excluded.role,
        salt=excluded.salt,password_hash=excluded.password_hash,credential_version=excluded.credential_version,
        enabled=excluded.enabled,must_change_password=excluded.must_change_password,updated_at=excluded.updated_at`)
        .bind(account.slot,account.username,idKey(account.username),account.role,account.salt,account.passwordHash,account.credentialVersion,1,account.mustChangePassword?1:0,new Date().toISOString()));
    }
    await this.db.batch(statements);
    return {accounts:await this.getPublicStatus(),reauthRequired:changedSlots.includes(currentSlot),changedSlots};
  }
}
