export class GasBridgeStore {
  constructor(url, secret) {
    this.url = url;
    this.secret = secret;
  }

  async call(action, payload = {}) {
    if (!this.url || !this.secret) throw new Error('GAS_BRIDGE_URL atau GAS_BRIDGE_SECRET belum ditetapkan dalam fail .env.');
    const response = await fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, secret: this.secret, payload })
    });
    if (!response.ok) throw new Error(`Google Apps Script Bridge HTTP ${response.status}.`);
    const result = await response.json();
    if (!result.ok) throw new Error(result.error || 'Bridge Google Sheets gagal.');
    return result.data;
  }

  async snapshot() { return this.call('snapshot'); }
  async getCalendar(year) { return this.call('getCalendar', { year:year || null }); }
  async saveCalendar(calendar) { return this.call('saveCalendar', { calendar }); }
  async saveSettings(settings) { return this.call('saveSettings', { settings }); }
  async listSources() { return this.call('listSources'); }
  async getSource(id) { return this.call('getSource', { id }); }
  async saveSource(source, records) { return this.call('saveSource', { source, records }); }
  async uploadOriginalFile(file) { return this.call('uploadOriginalFile', file); }
  async deleteSource(id) { return this.call('deleteSource', { id }); }
  async deleteAllSources(expectedCount) { return this.call('deleteAllSources', { expectedCount }); }
  async listRecords(filters = {}) { return this.call('listRecords', { filters }); }
  async updateRecord(id, patch) { return this.call('updateRecord', { id, patch }); }
  async savePlan(plan) { return this.call('savePlan', { plan }); }
  async listPlans(filters = {}) { return this.call('listPlans', { filters }); }
  async getPlan(id) { return this.call('getPlan', { id }); }
  async updatePlanRecord(planId, recordId, patch) { return this.call('updatePlanRecord', { planId, recordId, patch }); }
  async updatePlanRecords(planId, records) { return this.call('updatePlanRecords', { planId, records }); }
  async deletePlan(id) { return this.call('deletePlan', { id }); }
  async listAudit(limit = 100) { return this.call('listAudit', { limit }); }
  async exportBackup() { return this.call('exportBackup'); }
  async ping() { return this.call('ping'); }
  async cleanupIncompleteWeekRows() { return { removedSourceRows:0, removedPlanRows:0, totalRemoved:0, disabled:true }; }
}
