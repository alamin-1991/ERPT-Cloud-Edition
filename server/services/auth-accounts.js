import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const KEY_BYTES = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._@-]{1,47}$/;

function normalizeId(value) {
  return String(value ?? '').trim();
}

function idKey(value) {
  return normalizeId(value).toLocaleLowerCase('en-US');
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a ?? ''), 'utf8');
  const right = Buffer.from(String(b ?? ''), 'utf8');
  return left.length === right.length && left.length > 0 && crypto.timingSafeEqual(left, right);
}

function publicAccount(account) {
  if (!account?.enabled) return { configured:false, enabled:false, username:'' };
  return { configured:true, enabled:true, username:account.username };
}

async function makePassword(password) {
  const salt = crypto.randomBytes(16).toString('base64url');
  const hash = await scrypt(String(password), salt, KEY_BYTES, SCRYPT_OPTIONS);
  return { salt, passwordHash:Buffer.from(hash).toString('base64url') };
}

export class AuthAccountStore {
  constructor(filePath, { bootstrapId = 'admin', bootstrapPassword = 'admin123' } = {}) {
    this.filePath = filePath;
    this.bootstrapId = bootstrapId;
    this.bootstrapPassword = bootstrapPassword;
    this.state = null;
    this.queue = Promise.resolve();
    this.dummySalt = crypto.randomBytes(16).toString('base64url');
    this.dummyHash = crypto.randomBytes(KEY_BYTES).toString('base64url');
  }

  async init() {
    await fs.mkdir(path.dirname(this.filePath), { recursive:true });
    try {
      this.state = JSON.parse(await fs.readFile(this.filePath, 'utf8'));
      this.#validateState();
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error(`Fail akaun keselamatan tidak dapat dibaca: ${error.message}`);
      const initialPassword = String(this.bootstrapPassword || 'admin123');
      const hashed = await makePassword(initialPassword);
      this.state = {
        version:1,
        sessionSecret:crypto.randomBytes(48).toString('hex'),
        accounts:{
          admin1:{ slot:'admin1', role:'admin', username:normalizeId(this.bootstrapId) || 'admin', ...hashed, credentialVersion:1, enabled:true, mustChangePassword:true },
          admin2:null,
          teacher:null
        },
        createdAt:new Date().toISOString(),
        updatedAt:new Date().toISOString()
      };
      await this.#write(this.state);
    }
    return this;
  }

  #validateState() {
    if (!this.state || typeof this.state !== 'object' || !this.state.accounts || typeof this.state.accounts !== 'object') {
      throw new Error('Struktur fail akaun keselamatan tidak sah. Pulihkan daripada backup atau semak fail auth-accounts.json.');
    }
    if (!this.state.sessionSecret) this.state.sessionSecret = crypto.randomBytes(48).toString('hex');
    const primary = this.state.accounts.admin1;
    if (!primary?.enabled || primary.role !== 'admin' || !primary.salt || !primary.passwordHash) {
      throw new Error('Akaun Admin utama tidak lengkap. Fail keselamatan tidak diubah untuk mengelakkan kehilangan akses.');
    }
    for (const slot of ['admin1','admin2','teacher']) {
      const account = this.state.accounts[slot];
      if (!account) continue;
      if (!account.username || !account.salt || !account.passwordHash || !Number.isInteger(account.credentialVersion)) {
        throw new Error(`Rekod ${slot} tidak lengkap dalam fail keselamatan.`);
      }
    }
  }

  async #write(state) {
    const temp = `${this.filePath}.tmp`;
    await fs.writeFile(temp, JSON.stringify(state, null, 2), { encoding:'utf8', mode:0o600 });
    await fs.chmod(temp, 0o600).catch(()=>{});
    await fs.rename(temp, this.filePath);
    await fs.chmod(this.filePath, 0o600).catch(()=>{});
  }

  async #mutate(fn) {
    const run = this.queue.then(async () => {
      const next = structuredClone(this.state);
      const result = await fn(next);
      next.updatedAt = new Date().toISOString();
      await this.#write(next);
      this.state = next;
      return result;
    });
    this.queue = run.catch(()=>{});
    return run;
  }

  get sessionSecret() { return this.state?.sessionSecret || ''; }

  getPublicStatus({ includeUsernames = false } = {}) {
    const status = {
      admin1:publicAccount(this.state.accounts.admin1),
      admin2:publicAccount(this.state.accounts.admin2),
      teacher:publicAccount(this.state.accounts.teacher)
    };
    if (!includeUsernames) {
      for (const account of Object.values(status)) delete account.username;
    }
    return status;
  }

  getSessionAccount(claims) {
    if (!claims || !['admin1','admin2','teacher'].includes(claims.slot)) return null;
    const account = this.state.accounts[claims.slot];
    if (!account?.enabled || account.role !== claims.role) return null;
    if (Number(account.credentialVersion) !== Number(claims.credentialVersion)) return null;
    if (idKey(account.username) !== idKey(claims.username)) return null;
    return { slot:account.slot, role:account.role, username:account.username, mustChangePassword:Boolean(account.mustChangePassword) };
  }

  async authenticate(username, password) {
    await this.queue;
    const normalized = idKey(username);
    const suppliedPassword = String(password ?? '');
    if (!normalized || !suppliedPassword || suppliedPassword.length > 256) return null;
    const slots = ['admin1','admin2','teacher'];
    const account = slots.map(slot=>this.state.accounts[slot]).find(item=>item?.enabled && idKey(item.username) === normalized) || null;
    const salt = account?.salt || this.dummySalt;
    const expected = account?.passwordHash || this.dummyHash;
    const calculated = Buffer.from(await scrypt(suppliedPassword, salt, KEY_BYTES, SCRYPT_OPTIONS)).toString('base64url');
    if (!account || !safeEqual(calculated, expected)) return null;
    return {
      slot:account.slot,
      role:account.role,
      username:account.username,
      credentialVersion:account.credentialVersion,
      mustChangePassword:Boolean(account.mustChangePassword)
    };
  }

  async updateAccounts(input = {}, currentSlot = '') {
    const requested = input.accounts || input;
    const slots = ['admin1','admin2','teacher'];
    const changedSlots = [];
    await this.#mutate(async next => {
      const proposed = { ...next.accounts };
      for (const slot of slots) {
        if (!Object.hasOwn(requested, slot)) continue;
        const patch = requested[slot];
        if (patch === null || patch?.enabled === false) {
          if (slot === 'admin1') throw new Error('Akaun Admin 1 wajib dikekalkan.');
          if (slot === 'admin2' && !proposed.admin1?.enabled) throw new Error('Sekurang-kurangnya seorang Admin mesti aktif.');
          if (proposed[slot]?.enabled) changedSlots.push(slot);
          proposed[slot] = null;
          continue;
        }
        if (!patch || typeof patch !== 'object') throw new Error(`Tetapan ${slot} tidak sah.`);
        const username = normalizeId(patch.username ?? proposed[slot]?.username);
        if (!ID_PATTERN.test(username)) throw new Error(`ID ${slot} mesti 2–48 aksara dan hanya boleh mengandungi huruf, nombor, titik, @, _ atau -. `);
        const password = String(patch.password ?? '');
        const existing = proposed[slot];
        const role = slot === 'teacher' ? 'teacher' : 'admin';
        let passwordFields = existing ? { salt:existing.salt, passwordHash:existing.passwordHash } : null;
        if (password) {
          const minLength = role === 'admin' ? 10 : 8;
          if (password.length < minLength) throw new Error(`Kata laluan ${slot} mesti sekurang-kurangnya ${minLength} aksara.`);
          if (password.length > 128) throw new Error('Kata laluan tidak boleh melebihi 128 aksara.');
          passwordFields = await makePassword(password);
        }
        if (!passwordFields) throw new Error(`Masukkan kata laluan untuk mengaktifkan ${slot}.`);
        const changed = !existing || existing.username !== username || Boolean(password);
        proposed[slot] = {
          slot, role, username, ...passwordFields,
          credentialVersion:changed ? Number(existing?.credentialVersion || 0) + 1 : Number(existing.credentialVersion),
          enabled:true,
          mustChangePassword:password ? false : Boolean(existing?.mustChangePassword)
        };
        if (changed) changedSlots.push(slot);
      }
      const enabled = slots.map(slot=>proposed[slot]).filter(item=>item?.enabled);
      const duplicate = new Set();
      for (const account of enabled) {
        const key = idKey(account.username);
        if (duplicate.has(key)) throw new Error(`ID “${account.username}” digunakan oleh lebih daripada satu akaun. Setiap akaun Admin dan Guru mesti mempunyai ID unik.`);
        duplicate.add(key);
      }
      if (!proposed.admin1?.enabled) throw new Error('Sekurang-kurangnya seorang Admin mesti aktif.');
      next.accounts = proposed;
    });
    return {
      accounts:this.getPublicStatus(),
      reauthRequired:changedSlots.includes(currentSlot),
      changedSlots
    };
  }
}
