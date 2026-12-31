import crypto from 'node:crypto';
import { DEFAULT_SUBJECTS, normalizeSubjectList } from '../services/subject-catalog.js';

const clone = value => structuredClone(value);
const parse = (value, fallback = null) => {
  if (value == null || value === '') return clone(fallback);
  try { return JSON.parse(value); } catch { return clone(fallback); }
};
const json = value => JSON.stringify(value ?? null);

/**
 * D1-backed implementation of the LocalStore contract.
 * Stored domain objects remain JSON documents so the v1.2.63 parser/output
 * data model can be migrated without dropping subject-specific fields.
 */
export class D1Store {
  constructor(db) {
    if (!db) throw new Error('Binding Cloudflare D1 (DB) tidak tersedia.');
    this.db = db;
    this.queue = Promise.resolve();
  }

  async init(seedCalendar) {
    if (!seedCalendar || !Number.isInteger(Number(seedCalendar.year))) {
      throw new Error('Data takwim lalai tidak sah untuk ERPT Cloud Edition.');
    }
    const existing = await this.#meta('version');
    if (existing == null) {
      const initial = {
        version:2,
        settings:{
          schoolName:'', targetYear:Number(seedCalendar.year), calendarId:seedCalendar.calendarId,
          templateFile:'Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx',
          templateKey:'templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx',
          templateName:'Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx', templatePath:'',
          subjects:[...DEFAULT_SUBJECTS]
        },
        calendar:seedCalendar,
        calendars:{[String(seedCalendar.year)]:seedCalendar},
        sources:[], records:[], plans:[], audit:[], updatedAt:new Date().toISOString()
      };
      await this.#persistState(null, initial);
      return this;
    }

    // Startup validation reads only metadata, not every RPT row. This keeps the
    // Cloudflare Free D1 row-read budget available for actual teacher activity.
    let settings = parse(await this.#meta('settings'), {});
    let changed = false;
    if (!Array.isArray(settings.subjects)) {
      settings.subjects = [...DEFAULT_SUBJECTS];
      changed = true;
    } else {
      const normalized = normalizeSubjectList(settings.subjects);
      if (json(normalized) !== json(settings.subjects)) { settings.subjects = normalized; changed = true; }
    }
    if (!settings.templateKey) {
      settings.templateKey = 'templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx';
      changed = true;
    }
    const calendarCount = await this.db.prepare('SELECT COUNT(*) AS total FROM calendars').first();
    let activeCalendar = parse(await this.#meta('calendar'), null);
    const statements = [];
    if (changed) statements.push(this.db.prepare("INSERT INTO app_meta (key,value) VALUES ('settings',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(json(settings)));
    if (!Number(calendarCount?.total || 0)) {
      statements.push(this.db.prepare('INSERT INTO calendars (year,json) VALUES (?1,?2) ON CONFLICT(year) DO UPDATE SET json=excluded.json').bind(String(seedCalendar.year),json(seedCalendar)));
      activeCalendar = seedCalendar;
    } else if (!activeCalendar) {
      const first = await this.db.prepare('SELECT json FROM calendars ORDER BY year LIMIT 1').first();
      activeCalendar = parse(first?.json, seedCalendar);
    }
    if (!activeCalendar) activeCalendar = seedCalendar;
    if (json(parse(await this.#meta('calendar'),null)) !== json(activeCalendar)) {
      statements.push(this.db.prepare("INSERT INTO app_meta (key,value) VALUES ('calendar',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(json(activeCalendar)));
    }
    if (Number(existing) < 2) statements.push(this.db.prepare("INSERT INTO app_meta (key,value) VALUES ('version','2') ON CONFLICT(key) DO UPDATE SET value=excluded.value"));
    if (statements.length) await this.#batch(statements);
    return this;
  }

  async #meta(key) {
    const row = await this.db.prepare('SELECT value FROM app_meta WHERE key = ?1').bind(key).first();
    return row?.value ?? null;
  }

  async #batch(statements) {
    // Serialize logical writes in one Worker isolate, matching LocalStore's
    // write-queue behaviour and preventing overlapping updates from racing.
    const run = this.queue.then(async () => {
      for (let index=0; index<statements.length; index+=100) {
        await this.db.batch(statements.slice(index,index+100));
      }
    });
    this.queue = run.catch(() => {});
    return run;
  }

  #auditStatement(action, detail) {
    const entry={id:crypto.randomUUID(),at:new Date().toISOString(),action,detail};
    return this.db.prepare('INSERT INTO audit (id,at,action,detail,json) VALUES (?1,?2,?3,?4,?5)')
      .bind(entry.id,entry.at,entry.action,entry.detail,json(entry));
  }

  async #loadState() {
    const [metaRows, calendarRows, sourceRows, recordRows, planRows, planRecordRows, auditRows] = await Promise.all([
      this.db.prepare('SELECT key, value FROM app_meta').all(),
      this.db.prepare('SELECT year, json FROM calendars').all(),
      this.db.prepare('SELECT json FROM sources').all(),
      this.db.prepare('SELECT json FROM records').all(),
      this.db.prepare('SELECT id, json FROM plans').all(),
      this.db.prepare('SELECT id, plan_id, ordinal, json FROM plan_records ORDER BY plan_id, ordinal').all(),
      this.db.prepare('SELECT json FROM audit ORDER BY at, id').all()
    ]);
    const meta = Object.fromEntries((metaRows.results || []).map(row => [row.key, row.value]));
    const calendars = Object.fromEntries((calendarRows.results || []).map(row => [String(row.year), parse(row.json, {})]));
    const planRecords = new Map();
    for (const row of planRecordRows.results || []) {
      if (!planRecords.has(row.plan_id)) planRecords.set(row.plan_id, []);
      planRecords.get(row.plan_id).push(parse(row.json, {}));
    }
    const plans = (planRows.results || []).map(row => ({ ...parse(row.json, {}), records:planRecords.get(row.id) || [] }));
    return {
      version: Number(meta.version || 2),
      settings: parse(meta.settings, {}),
      calendar: parse(meta.calendar, null),
      calendars,
      sources: (sourceRows.results || []).map(row => parse(row.json, {})),
      records: (recordRows.results || []).map(row => parse(row.json, {})),
      plans,
      audit: (auditRows.results || []).map(row => parse(row.json, {})),
      updatedAt: meta.updatedAt || null
    };
  }

  async #persistState(previous, next) {
    const statements = [];
    const metaValues = {
      version: String(next.version || 2),
      settings: json(next.settings || {}),
      calendar: json(next.calendar || null),
      updatedAt: next.updatedAt || new Date().toISOString()
    };
    for (const [key, value] of Object.entries(metaValues)) {
      const old = previous ? ({version:String(previous.version || 2),settings:json(previous.settings || {}),calendar:json(previous.calendar || null),updatedAt:previous.updatedAt || null})[key] : null;
      if (old !== value) statements.push(this.db.prepare(
        'INSERT INTO app_meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      ).bind(key, value));
    }
    const collections = [
      ['calendars', 'year', 'year', next.calendars || {}, previous?.calendars || {},
        (key, value) => this.db.prepare('INSERT INTO calendars (year, json) VALUES (?1, ?2) ON CONFLICT(year) DO UPDATE SET json = excluded.json').bind(String(key), json(value)),
        key => this.db.prepare('DELETE FROM calendars WHERE year = ?1').bind(String(key))],
      ['sources', 'id', 'id', next.sources || [], previous?.sources || [],
        (key, value) => this.db.prepare('INSERT INTO sources (id, json) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET json = excluded.json').bind(String(key), json(value)),
        key => this.db.prepare('DELETE FROM sources WHERE id = ?1').bind(String(key))],
      ['records', 'id', 'id', next.records || [], previous?.records || [],
        (key, value) => this.db.prepare('INSERT INTO records (id, source_id, level, subject, target_year, week, json) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT(id) DO UPDATE SET source_id=excluded.source_id, level=excluded.level, subject=excluded.subject, target_year=excluded.target_year, week=excluded.week, json=excluded.json').bind(String(key), value.sourceId || null, String(value.level ?? ''), value.subject || '', Number(value.targetYear) || null, Number.isFinite(Number(value.week)) ? Number(value.week) : null, json(value)),
        key => this.db.prepare('DELETE FROM records WHERE id = ?1').bind(String(key))],
      ['audit', 'id', 'id', next.audit || [], previous?.audit || [],
        (key, value) => this.db.prepare('INSERT INTO audit (id, at, action, detail, json) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(id) DO UPDATE SET at=excluded.at, action=excluded.action, detail=excluded.detail, json=excluded.json').bind(String(key), value.at || '', value.action || '', value.detail || '', json(value)),
        key => this.db.prepare('DELETE FROM audit WHERE id = ?1').bind(String(key))]
    ];
    // Plans are split into a small metadata row and one row per RPT line.
    // This avoids D1's 100 KB SQL statement limit when a plan has hundreds of records.
    const beforePlans = new Map((previous?.plans || []).map(item => [String(item.id), item]));
    const afterPlans = new Map((next.plans || []).map(item => [String(item.id), item]));
    for (const [id, oldPlan] of beforePlans) {
      if (!afterPlans.has(id)) {
        statements.push(this.db.prepare('DELETE FROM plans WHERE id = ?1').bind(id));
        statements.push(this.db.prepare('DELETE FROM plan_records WHERE plan_id = ?1').bind(id));
      }
    }
    for (const [id, plan] of afterPlans) {
      const oldPlan = beforePlans.get(id);
      const oldMeta = oldPlan ? { ...oldPlan } : null;
      const newMeta = { ...plan };
      if (oldMeta) delete oldMeta.records;
      delete newMeta.records;
      if (!oldPlan || json(oldMeta) !== json(newMeta)) {
        statements.push(this.db.prepare('INSERT INTO plans (id, level, subject, target_year, json) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(id) DO UPDATE SET level=excluded.level, subject=excluded.subject, target_year=excluded.target_year, json=excluded.json')
          .bind(id, String(plan.level ?? ''), plan.subject || '', Number(plan.targetYear) || null, json(newMeta)));
      }
      const oldLines = new Map((oldPlan?.records || []).map((item,index) => [String(item.id ?? `${id}:${index}`), { item, index }]));
      const newLines = new Map((plan.records || []).map((item,index) => [String(item.id ?? `${id}:${index}`), { item, index }]));
      for (const lineId of oldLines.keys()) if (!newLines.has(lineId)) statements.push(this.db.prepare('DELETE FROM plan_records WHERE id = ?1 AND plan_id = ?2').bind(lineId,id));
      for (const [lineId, current] of newLines) {
        const old = oldLines.get(lineId);
        if (!old || old.index !== current.index || json(old.item) !== json(current.item)) {
          statements.push(this.db.prepare('INSERT INTO plan_records (id, plan_id, ordinal, json) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(plan_id, id) DO UPDATE SET ordinal=excluded.ordinal, json=excluded.json')
            .bind(lineId,id,current.index,json(current.item)));
        }
      }
    }

    for (const [table, keyField, _unused, nextValue, previousValue, upsert, remove] of collections) {
      const toMap = value => Array.isArray(value)
        ? new Map(value.map(item => [String(item[keyField]), item]))
        : new Map(Object.entries(value || {}));
      const before = toMap(previousValue);
      const after = toMap(nextValue);
      for (const key of before.keys()) if (!after.has(key)) statements.push(remove(key));
      for (const [key, value] of after) {
        if (!before.has(key) || json(before.get(key)) !== json(value)) statements.push(upsert(key, value));
      }
    }
    // Split into small D1 batches to keep request payloads and transaction sizes bounded.
    for (let index = 0; index < statements.length; index += 100) {
      await this.db.batch(statements.slice(index, index + 100));
    }
  }

  async #mutate(fn) {
    const run = this.queue.then(async () => {
      const previous = await this.#loadState();
      const next = clone(previous);
      const result = await fn(next);
      next.updatedAt = new Date().toISOString();
      await this.#persistState(previous, next);
      return clone(result);
    });
    this.queue = run.catch(() => {});
    return run;
  }

  async snapshot() {
    const [version,settingsRaw,calendarRaw,calendarRows,sourceRows,planRows,recordCount] = await Promise.all([
      this.#meta('version'), this.#meta('settings'), this.#meta('calendar'),
      this.db.prepare('SELECT year,json FROM calendars ORDER BY year').all(),
      this.db.prepare('SELECT json FROM sources ORDER BY rowid').all(),
      this.db.prepare('SELECT json FROM plans ORDER BY rowid').all(),
      this.db.prepare('SELECT COUNT(*) AS total FROM records').first()
    ]);
    const settings=parse(settingsRaw,{});
    const calendars=(calendarRows.results||[]).map(row=>parse(row.json,{}));
    const calendarMap=new Map(calendars.map(item=>[String(item.year),item]));
    const targetYear=String(settings.targetYear||2027);
    const currentCalendar=calendarMap.get(targetYear) || parse(calendarRaw,null);
    const sources=(sourceRows.results||[]).map(row=>parse(row.json,{}));
    const plans=(planRows.results||[]).map(row=>parse(row.json,{}));
    return {
      version:Number(version||2),
      settings:clone(settings),
      calendar:clone(currentCalendar && Number(currentCalendar.year)===Number(targetYear) ? currentCalendar : null),
      calendars:calendars.map(calendar=>({year:calendar.year,calendarId:calendar.calendarId,sourceFile:calendar.sourceFile,weekCount:calendar.weeks?.length||0,importedAt:calendar.sourceMetadata?.importedAt||null})),
      sources:sources.map(({id,fileName,mimeType,level,subject,sourceYear,targetYear,role,processMode,recordCount,status,warnings,createdAt,originalStorage,storedFilePath,originalFileUrl,driveFileId,sourceSchema,columnSchema,sheetSummaries,sourceFramework,targetFramework,curriculumStatus})=>({id,fileName,mimeType,level,subject,sourceYear,targetYear,role,processMode,recordCount,status,warnings,createdAt,originalStorage,storedFilePath,originalFileUrl,driveFileId,sourceSchema,columnSchema,sheetSummaries,sourceFramework,targetFramework,curriculumStatus})),
      plans:plans.map(({id,title,level,subject,targetYear,sourceYear,processMode,sourceId,status,recordCount,createdAt,updatedAt,sourceFramework,targetFramework,curriculumStatus})=>({id,title,level,subject,targetYear,sourceYear,processMode,sourceId,status,recordCount,createdAt,updatedAt,sourceFramework,targetFramework,curriculumStatus})),
      counts:{sources:sources.length,records:Number(recordCount?.total||0),plans:plans.length}
    };
  }

  async cleanupIncompleteWeekRows() { return { removedSourceRows:0, removedPlanRows:0, totalRemoved:0, disabled:true }; }

  async getCalendar(year) {
    const settings=parse(await this.#meta('settings'),{});
    const selectedYear=String(year || settings.targetYear || 2027);
    const row=await this.db.prepare('SELECT json FROM calendars WHERE year=?1').bind(selectedYear).first();
    if (row) return parse(row.json,null);
    const active=parse(await this.#meta('calendar'),null);
    return Number(active?.year)===Number(selectedYear) ? active : null;
  }

  async saveCalendar(calendar) {
    const year=Number(calendar?.year||0);
    if (!Number.isInteger(year) || year<2000 || year>2100) throw new Error('Tahun takwim tidak sah.');
    await this.#batch([
      this.db.prepare('INSERT INTO calendars (year,json) VALUES (?1,?2) ON CONFLICT(year) DO UPDATE SET json=excluded.json').bind(String(year),json(calendar)),
      this.db.prepare("INSERT INTO app_meta (key,value) VALUES ('calendar',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(json(calendar)),
      this.#auditStatement('SAVE_CALENDAR',`${year}: ${calendar.sourceFile || 'Takwim dikemas kini'}`)
    ]);
    return true;
  }

  async saveSettings(settings) {
    const current=parse(await this.#meta('settings'),{});
    const next={...current,...settings};
    await this.#batch([
      this.db.prepare("INSERT INTO app_meta (key,value) VALUES ('settings',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(json(next)),
      this.#auditStatement('SAVE_SETTINGS',JSON.stringify(settings))
    ]);
    return clone(next);
  }

  async listSources() {
    const result=await this.db.prepare('SELECT json FROM sources ORDER BY rowid').all();
    return (result.results||[]).map(row=>parse(row.json,{}));
  }
  async getSource(id) {
    const row=await this.db.prepare('SELECT json FROM sources WHERE id=?1').bind(String(id)).first();
    return parse(row?.json,null);
  }

  async saveSource(source,records) {
    const saved={...source,recordCount:records.length,updatedAt:new Date().toISOString()};
    const existing=await this.db.prepare('SELECT id FROM records WHERE source_id=?1').bind(String(source.id)).all();
    const nextIds=new Set(records.map(record=>String(record.id)));
    const statements=[
      this.db.prepare('INSERT INTO sources (id,json) VALUES (?1,?2) ON CONFLICT(id) DO UPDATE SET json=excluded.json').bind(String(source.id),json(saved))
    ];
    // Upsert the new records first. Old rows are removed only after all new rows
    // have been staged, so a quota/error midway cannot erase the previous source.
    for (const record of records) statements.push(this.db.prepare('INSERT INTO records (id,source_id,level,subject,target_year,week,json) VALUES (?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(id) DO UPDATE SET source_id=excluded.source_id,level=excluded.level,subject=excluded.subject,target_year=excluded.target_year,week=excluded.week,json=excluded.json')
      .bind(String(record.id),String(record.sourceId||source.id),String(record.level??''),record.subject||'',Number(record.targetYear)||null,Number.isFinite(Number(record.week))?Number(record.week):null,json(record)));
    for(const row of existing.results||[]) if(!nextIds.has(String(row.id))) {
      statements.push(this.db.prepare('DELETE FROM records WHERE id=?1 AND source_id=?2').bind(String(row.id),String(source.id)));
    }
    statements.push(this.#auditStatement('IMPORT_SOURCE',`${source.fileName} (${records.length} rekod)`));
    await this.#batch(statements);
    return clone(saved);
  }

  async deleteSource(id) {
    await this.#batch([
      this.db.prepare('DELETE FROM records WHERE source_id=?1').bind(String(id)),
      this.db.prepare('DELETE FROM sources WHERE id=?1').bind(String(id)),
      this.#auditStatement('DELETE_SOURCE',String(id))
    ]);
    return true;
  }

  async deleteAllSources(expectedCount) {
    const counts=await this.db.prepare('SELECT (SELECT COUNT(*) FROM sources) AS sources,(SELECT COUNT(*) FROM records WHERE source_id IN (SELECT id FROM sources)) AS records').first();
    const sourceCount=Number(counts?.sources||0),recordCount=Number(counts?.records||0);
    if (Number.isInteger(expectedCount) && sourceCount!==expectedCount) return {conflict:true,currentCount:sourceCount};
    await this.#batch([
      this.db.prepare('DELETE FROM records WHERE source_id IN (SELECT id FROM sources)'),
      this.db.prepare('DELETE FROM sources'),
      this.#auditStatement('DELETE_ALL_SOURCES',`${sourceCount} arkib; ${recordCount} rekod sumber`)
    ]);
    return {sourceCount,recordCount};
  }

  async listRecords(filters = {}) {
    const clauses = [], values = [];
    const add = (sql, value) => { clauses.push(sql); values.push(value); };
    if (filters.sourceId) add('source_id = ?', filters.sourceId);
    if (filters.level) add('level = ?', String(filters.level));
    if (filters.subject) add('subject = ?', filters.subject);
    if (filters.targetYear) add('target_year = ?', Number(filters.targetYear));
    if (filters.week !== undefined && filters.week !== '') add('week = ?', Number(filters.week));
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const stmt = this.db.prepare(`SELECT json FROM records${where} ORDER BY rowid`).bind(...values);
    const result = await stmt.all();
    return (result.results || []).map(row => parse(row.json, {}));
  }

  async updateRecord(id,patch) {
    const row=await this.db.prepare('SELECT json FROM records WHERE id=?1').bind(String(id)).first();
    if(!row) return null;
    const record={...parse(row.json,{}),...patch,updatedAt:new Date().toISOString()};
    await this.#batch([
      this.db.prepare('UPDATE records SET source_id=?1,level=?2,subject=?3,target_year=?4,week=?5,json=?6 WHERE id=?7')
        .bind(record.sourceId||null,String(record.level??''),record.subject||'',Number(record.targetYear)||null,Number.isFinite(Number(record.week))?Number(record.week):null,json(record),String(id)),
      this.#auditStatement('UPDATE_RECORD',String(id))
    ]);
    return clone(record);
  }

  async savePlan(plan) {
    const now=new Date().toISOString();
    const saved={...plan,updatedAt:now,recordCount:(plan.records||[]).length};
    const meta={...saved}; delete meta.records;
    const existing=await this.db.prepare('SELECT id FROM plan_records WHERE plan_id=?1').bind(String(saved.id)).all();
    const statements=[
      this.db.prepare('INSERT INTO plans (id,level,subject,target_year,json) VALUES (?1,?2,?3,?4,?5) ON CONFLICT(id) DO UPDATE SET level=excluded.level,subject=excluded.subject,target_year=excluded.target_year,json=excluded.json')
        .bind(String(saved.id),String(saved.level??''),saved.subject||'',Number(saved.targetYear)||null,json(meta))
    ];
    const seen=new Set();
    (saved.records||[]).forEach((record,index)=>{
      const id=String(record.id??`${saved.id}:${index}`);
      if(seen.has(id)) throw new Error(`ID baris berulang dalam pelan ${saved.id}: ${id}`);
      seen.add(id);
      statements.push(this.db.prepare('INSERT INTO plan_records (id,plan_id,ordinal,json) VALUES (?1,?2,?3,?4) ON CONFLICT(plan_id,id) DO UPDATE SET ordinal=excluded.ordinal,json=excluded.json')
        .bind(id,String(saved.id),index,json(record)));
    });
    // Delete obsolete lines last, after every replacement row has been staged.
    for(const row of existing.results||[]) if(!seen.has(String(row.id))) {
      statements.push(this.db.prepare('DELETE FROM plan_records WHERE plan_id=?1 AND id=?2').bind(String(saved.id),String(row.id)));
    }
    statements.push(this.#auditStatement('SAVE_PLAN',`${saved.title} (${saved.recordCount} baris)`));
    await this.#batch(statements);
    return clone(saved);
  }

  async listPlans(filters={}) {
    const clauses=[],values=[];
    if(filters.level){clauses.push('level=?');values.push(String(filters.level));}
    if(filters.subject){clauses.push('subject=?');values.push(filters.subject);}
    if(filters.targetYear){clauses.push('target_year=?');values.push(Number(filters.targetYear));}
    const where=clauses.length?` WHERE ${clauses.join(' AND ')}`:'';
    const result=await this.db.prepare(`SELECT id,json FROM plans${where} ORDER BY rowid`).bind(...values).all();
    const rows=result.results||[];
    if(!rows.length) return [];
    const ids=rows.map(row=>String(row.id));
    const placeholders=ids.map((_,index)=>`?${index+1}`).join(',');
    const lineResult=await this.db.prepare(`SELECT plan_id,json FROM plan_records WHERE plan_id IN (${placeholders}) ORDER BY plan_id,ordinal`).bind(...ids).all();
    const byPlan=new Map();
    for(const row of lineResult.results||[]) {
      if(!byPlan.has(String(row.plan_id))) byPlan.set(String(row.plan_id),[]);
      byPlan.get(String(row.plan_id)).push(parse(row.json,{}));
    }
    // Match LocalStore's contract: listPlans returns complete plans, not only headers.
    return rows.map(row=>({...parse(row.json,{}),records:byPlan.get(String(row.id))||[]}));
  }

  async getPlan(id) {
    const [planRow,lineRows]=await Promise.all([
      this.db.prepare('SELECT json FROM plans WHERE id=?1').bind(String(id)).first(),
      this.db.prepare('SELECT json FROM plan_records WHERE plan_id=?1 ORDER BY ordinal').bind(String(id)).all()
    ]);
    if(!planRow) return null;
    return {...parse(planRow.json,{}),records:(lineRows.results||[]).map(row=>parse(row.json,{}))};
  }

  async updatePlanRecord(planId,recordId,patch) {
    const [lineRow,planRow]=await Promise.all([
      this.db.prepare('SELECT json FROM plan_records WHERE plan_id=?1 AND id=?2').bind(String(planId),String(recordId)).first(),
      this.db.prepare('SELECT json FROM plans WHERE id=?1').bind(String(planId)).first()
    ]);
    if(!lineRow || !planRow) return null;
    const record={...parse(lineRow.json,{}),...patch,updatedAt:new Date().toISOString()};
    const plan={...parse(planRow.json,{}),updatedAt:new Date().toISOString()};
    await this.#batch([
      this.db.prepare('UPDATE plan_records SET json=?1 WHERE plan_id=?2 AND id=?3').bind(json(record),String(planId),String(recordId)),
      this.db.prepare('UPDATE plans SET json=?1 WHERE id=?2').bind(json(plan),String(planId)),
      this.#auditStatement('EDIT_PLAN_RECORD',`${planId}:${recordId}`)
    ]);
    return clone(record);
  }

  async updatePlanRecords(planId,updates) {
    const [planRow,lineRows]=await Promise.all([
      this.db.prepare('SELECT json FROM plans WHERE id=?1').bind(String(planId)).first(),
      this.db.prepare('SELECT id,json FROM plan_records WHERE plan_id=?1 ORDER BY ordinal').bind(String(planId)).all()
    ]);
    if(!planRow) return null;
    const byId=new Map((updates||[]).map(item=>[String(item.id),item]));
    const now=new Date().toISOString();
    const saved=[],statements=[];
    for(const row of lineRows.results||[]) {
      const patch=byId.get(String(row.id));
      if(!patch) continue;
      const clean={...patch}; delete clean.id;
      const record={...parse(row.json,{}),...clean,updatedAt:now};
      saved.push(clone(record));
      statements.push(this.db.prepare('UPDATE plan_records SET json=?1 WHERE plan_id=?2 AND id=?3').bind(json(record),String(planId),String(row.id)));
    }
    const plan={...parse(planRow.json,{}),updatedAt:now};
    statements.push(this.db.prepare('UPDATE plans SET json=?1 WHERE id=?2').bind(json(plan),String(planId)));
    statements.push(this.#auditStatement('BULK_EDIT_PLAN_RECORDS',`${planId}:${saved.length} rekod`));
    await this.#batch(statements);
    return saved;
  }

  async deletePlan(id) {
    await this.#batch([
      this.db.prepare('DELETE FROM plan_records WHERE plan_id=?1').bind(String(id)),
      this.db.prepare('DELETE FROM plans WHERE id=?1').bind(String(id)),
      this.#auditStatement('DELETE_PLAN',String(id))
    ]);
    return true;
  }

  async listAudit(limit = 100) {
    const safeLimit = Math.max(1, Math.min(5000, Number(limit) || 100));
    const result = await this.db.prepare('SELECT json FROM audit ORDER BY at DESC, rowid DESC LIMIT ?1').bind(safeLimit).all();
    return (result.results || []).map(row => parse(row.json, {}));
  }

  async exportBackup() { return this.#loadState(); }

  #audit(state, action, detail) {
    state.audit.push({ id:crypto.randomUUID(), at:new Date().toISOString(), action, detail });
    if (state.audit.length > 5000) state.audit = state.audit.slice(-5000);
  }
}
