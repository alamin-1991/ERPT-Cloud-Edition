import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_SUBJECTS, normalizeSubjectList } from '../services/subject-catalog.js';

export class LocalStore {
  constructor(dbFile, calendarFile) {
    this.dbFile = dbFile;
    this.calendarFile = calendarFile;
    this.queue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(path.dirname(this.dbFile), { recursive: true });
    let state;
    try {
      state = JSON.parse(await fs.readFile(this.dbFile, 'utf8'));
    } catch {
      const calendar = JSON.parse(await fs.readFile(this.calendarFile, 'utf8'));
      state = {
        version: 1,
        settings: { schoolName: '', targetYear: 2027, calendarId: calendar.calendarId, templateFile: 'Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx', templateName:'Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx', templatePath:'' },
        calendar,
        calendars: { [String(calendar.year || 2027)]: calendar },
        sources: [],
        records: [],
        plans: [],
        audit: []
      };
      await this.#write(state);
    }
    // First migration only: seed the original subject catalogue for existing databases.
    // Once a user has a saved catalogue, never re-add subjects they intentionally removed.
    if (!Array.isArray(state.settings?.subjects)) {
      state.settings = { ...(state.settings || {}), subjects: [...DEFAULT_SUBJECTS] };
      await this.#write(state);
    } else {
      state.settings.subjects = normalizeSubjectList(state.settings.subjects);
    }
    if (!state.calendars || typeof state.calendars !== 'object') {
      const legacyCalendar = state.calendar || null;
      state.calendars = legacyCalendar ? { [String(legacyCalendar.year || 2027)]: legacyCalendar } : {};
    }
    if (!state.calendar && Object.keys(state.calendars).length) state.calendar = state.calendars[Object.keys(state.calendars)[0]];
    this.state = state;
    if (!state.version || state.version < 2) { state.version = 2; await this.#write(state); }
    return this;
  }

  async #write(state) {
    const temp = `${this.dbFile}.tmp`;
    await fs.writeFile(temp, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(temp, this.dbFile);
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
    this.queue = run.catch(() => {});
    return run;
  }

  async snapshot() {
    await this.queue;
    const s = this.state;
    return {
      version: s.version,
      settings: structuredClone(s.settings),
      calendar: structuredClone(s.calendars?.[String(s.settings?.targetYear || 2027)] || (Number(s.calendar?.year) === Number(s.settings?.targetYear || 2027) ? s.calendar : null)),
      calendars: Object.values(s.calendars || {}).map(calendar => ({ year:calendar.year, calendarId:calendar.calendarId, sourceFile:calendar.sourceFile, weekCount:calendar.weeks?.length || 0, importedAt:calendar.sourceMetadata?.importedAt || null })),
      sources: s.sources.map(({ id, fileName, mimeType, level, subject, sourceYear, targetYear, role, processMode, recordCount, status, warnings, createdAt, originalStorage, storedFilePath, originalFileUrl, driveFileId, columnSchema, sheetSummaries, sourceFramework, targetFramework, curriculumStatus }) => ({ id, fileName, mimeType, level, subject, sourceYear, targetYear, role, processMode, recordCount, status, warnings, createdAt, originalStorage, storedFilePath, originalFileUrl, driveFileId, columnSchema, sheetSummaries, sourceFramework, targetFramework, curriculumStatus })),
      plans: s.plans.map(({ id, title, level, subject, targetYear, sourceYear, processMode, sourceId, status, recordCount, createdAt, updatedAt, sourceFramework, targetFramework, curriculumStatus }) => ({ id, title, level, subject, targetYear, sourceYear, processMode, sourceId, status, recordCount, createdAt, updatedAt, sourceFramework, targetFramework, curriculumStatus })),
      counts: { sources: s.sources.length, records: s.records.length, plans: s.plans.length }
    };
  }


  async cleanupIncompleteWeekRows() {
    // Retained for compatibility. Source dates are not a validity condition;
    // never delete imported or generated rows based on legacy date formatting.
    await this.queue;
    return { removedSourceRows:0, removedPlanRows:0, totalRemoved:0, disabled:true };
  }

  async getCalendar(year) {
    await this.queue;
    const selectedYear = year ? String(year) : String(this.state.settings?.targetYear || 2027);
    return structuredClone(this.state.calendars?.[selectedYear] || (Number(selectedYear) === Number(this.state.calendar?.year) ? this.state.calendar : null));
  }

  async saveCalendar(calendar) {
    return this.#mutate(s => {
      const year = Number(calendar?.year || 0);
      if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error('Tahun takwim tidak sah.');
      s.calendars = { ...(s.calendars || {}), [String(year)]: calendar };
      // Keep the legacy `calendar` pointer for old snapshots, without replacing other years.
      s.calendar = calendar;
      this.#audit(s, 'SAVE_CALENDAR', `${year}: ${calendar.sourceFile || 'Takwim dikemas kini'}`);
      return true;
    });
  }

  async saveSettings(settings) {
    return this.#mutate(s => { s.settings = { ...s.settings, ...settings }; this.#audit(s, 'SAVE_SETTINGS', JSON.stringify(settings)); return s.settings; });
  }

  async listSources() { await this.queue; return structuredClone(this.state.sources); }
  async getSource(id) { await this.queue; return structuredClone(this.state.sources.find(x => x.id === id) || null); }

  async saveSource(source, records) {
    return this.#mutate(s => {
      const index = s.sources.findIndex(x => x.id === source.id);
      const saved = { ...source, recordCount: records.length, updatedAt: new Date().toISOString() };
      if (index >= 0) s.sources[index] = saved; else s.sources.push(saved);
      s.records = s.records.filter(r => r.sourceId !== source.id).concat(records);
      this.#audit(s, 'IMPORT_SOURCE', `${source.fileName} (${records.length} rekod)`);
      return saved;
    });
  }

  async deleteSource(id) {
    return this.#mutate(s => {
      s.sources = s.sources.filter(x => x.id !== id);
      s.records = s.records.filter(x => x.sourceId !== id);
      this.#audit(s, 'DELETE_SOURCE', id);
      return true;
    });
  }

  async deleteAllSources(expectedCount) {
    return this.#mutate(s => {
      const sourceIds = new Set(s.sources.map(source => source.id));
      const sourceCount = sourceIds.size;
      if (Number.isInteger(expectedCount) && sourceCount !== expectedCount) return { conflict:true, currentCount:sourceCount };
      const recordCount = s.records.filter(record => sourceIds.has(record.sourceId)).length;
      s.sources = [];
      s.records = s.records.filter(record => !sourceIds.has(record.sourceId));
      this.#audit(s, 'DELETE_ALL_SOURCES', `${sourceCount} arkib; ${recordCount} rekod sumber`);
      return { sourceCount, recordCount };
    });
  }

  async listRecords(filters = {}) {
    await this.queue;
    const { sourceId, level, subject, targetYear, week } = filters;
    return structuredClone(this.state.records.filter(r =>
      (!sourceId || r.sourceId === sourceId) &&
      (!level || Number(r.level) === Number(level)) &&
      (!subject || r.subject === subject) &&
      (!targetYear || Number(r.targetYear) === Number(targetYear)) &&
      (week === undefined || week === '' || Number(r.week) === Number(week))
    ));
  }

  async updateRecord(id, patch) {
    return this.#mutate(s => {
      const row = s.records.find(r => r.id === id);
      if (!row) return null;
      Object.assign(row, patch, { updatedAt: new Date().toISOString() });
      this.#audit(s, 'UPDATE_RECORD', id);
      return row;
    });
  }

  async savePlan(plan) {
    return this.#mutate(s => {
      const index = s.plans.findIndex(p => p.id === plan.id);
      const saved = { ...plan, updatedAt: new Date().toISOString(), recordCount: (plan.records || []).length };
      if (index >= 0) s.plans[index] = saved; else s.plans.push(saved);
      this.#audit(s, 'SAVE_PLAN', `${plan.title} (${saved.recordCount} baris)`);
      return saved;
    });
  }

  async listPlans(filters = {}) {
    await this.queue;
    return structuredClone(this.state.plans.filter(p =>
      (!filters.level || Number(p.level) === Number(filters.level)) &&
      (!filters.subject || p.subject === filters.subject) &&
      (!filters.targetYear || Number(p.targetYear) === Number(filters.targetYear))
    ));
  }

  async getPlan(id) { await this.queue; return structuredClone(this.state.plans.find(p => p.id === id) || null); }

  async updatePlanRecord(planId, recordId, patch) {
    return this.#mutate(s => {
      const plan = s.plans.find(p => p.id === planId);
      if (!plan) return null;
      const record = (plan.records || []).find(r => r.id === recordId);
      if (!record) return null;
      Object.assign(record, patch, { updatedAt: new Date().toISOString() });
      plan.updatedAt = new Date().toISOString();
      this.#audit(s, 'EDIT_PLAN_RECORD', `${planId}:${recordId}`);
      return record;
    });
  }

  async updatePlanRecords(planId, updates) {
    return this.#mutate(s => {
      const plan = s.plans.find(p => p.id === planId);
      if (!plan) return null;
      const byId = new Map((updates || []).map(item => [String(item.id), item]));
      const now = new Date().toISOString();
      const saved = [];
      (plan.records || []).forEach(record => {
        const patch = byId.get(String(record.id));
        if (!patch) return;
        const clean = { ...patch };
        delete clean.id;
        Object.assign(record, clean, { updatedAt: now });
        saved.push(structuredClone(record));
      });
      plan.updatedAt = now;
      this.#audit(s, 'BULK_EDIT_PLAN_RECORDS', `${planId}:${saved.length} rekod`);
      return saved;
    });
  }

  async deletePlan(id) {
    return this.#mutate(s => { s.plans = s.plans.filter(p => p.id !== id); this.#audit(s, 'DELETE_PLAN', id); return true; });
  }

  async listAudit(limit = 100) { await this.queue; return structuredClone(this.state.audit.slice(-limit).reverse()); }
  async exportBackup() { await this.queue; return structuredClone(this.state); }

  #audit(state, action, detail) {
    state.audit.push({ id: crypto.randomUUID(), at: new Date().toISOString(), action, detail });
    if (state.audit.length > 5000) state.audit = state.audit.slice(-5000);
  }
}
