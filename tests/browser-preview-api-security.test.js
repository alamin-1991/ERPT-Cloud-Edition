import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const server=fs.readFileSync(new URL('../server/index.js',import.meta.url),'utf8');
const core=fs.readFileSync(new URL('../server/services/template-exporter-core.js',import.meta.url),'utf8');
const client=fs.readFileSync(new URL('../client/src/rpt-preview-client.js',import.meta.url),'utf8');
const worker=fs.readFileSync(new URL('../client/src/workers/rpt-preview.worker.js',import.meta.url),'utf8');

test('preview data and template endpoints are behind the signed-session middleware', () => {
  const authBoundary=server.indexOf("app.use('/api', asyncRoute(async (req,res,next) => {");
  const dataRoute=server.indexOf("app.get('/api/plans/:id/preview-data'");
  const templateRoute=server.indexOf("app.get('/api/templates/active/binary'");
  assert.ok(authBoundary>=0 && dataRoute>authBoundary && templateRoute>authBoundary);
  assert.match(server,/const plan=await store\.getPlan\(req\.params\.id\)/);
  assert.match(server,/if\(!plan\) return res\.status\(404\)/);
});

test('preview data is scoped to one plan and allowlisted settings; Drive secret stays server-only', () => {
  assert.match(server,/sourceRecords=plan\.sourceId \? await store\.listRecords\(\{sourceId:plan\.sourceId\}\) : \[\]/);
  assert.match(server,/settings:\{schoolName:settings\.schoolName[^}]+\}/);
  assert.match(server,/await driveStorage\.get\(fileId\)/);
  assert.doesNotMatch(client,/GAS_BRIDGE_SECRET|GAS_BRIDGE_URL/);
  assert.doesNotMatch(worker,/GAS_BRIDGE_SECRET|GAS_BRIDGE_URL/);
  assert.doesNotMatch(server,/res\.json\([^\n]*GAS_BRIDGE_SECRET/);
});

test('browser core has no Node filesystem/path dependency and transfers XLSX bytes', () => {
  assert.doesNotMatch(core,/node:fs|node:path/);
  assert.match(client,/response\.arrayBuffer\(\)/);
  assert.match(client,/\[templateBuffer\]/);
  assert.match(worker,/postMessage\(\{ok:true,\.\.\.result\},\[result\.xlsxBuffer\]\)/);
});
