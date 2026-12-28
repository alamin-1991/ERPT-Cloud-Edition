import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { APP_VERSION } from '../shared/app-version.js';

const rootPath = fileURLToPath(new URL('../', import.meta.url));

test('dokumentasi README, QA_REPORT dan CHANGELOG dikonsolidasikan pada root', () => {
  const names = readdirSync(rootPath);
  assert.ok(names.includes('README.md'));
  assert.ok(names.includes('QA_REPORT.md'));
  assert.ok(names.includes('CHANGELOG.md'));
  assert.equal(names.some(n => /^README_UPGRADE_/i.test(n)), false);
  assert.equal(names.some(n => /^QA_REPORT_.+\.md$/i.test(n)), false);
  assert.equal(names.some(n => /^CHANGELOG_v/i.test(n)), false);
  assert.equal(readdirSync(fileURLToPath(new URL('../docs/', import.meta.url))).some(n => /^QA_REPORT_.+\.md$/i.test(n)), false);
});

test('dokumentasi menyimpan sejarah versi terdahulu dan nota v1.2.63', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const qa = readFileSync(new URL('../QA_REPORT.md', import.meta.url), 'utf8');
  const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.match(readme, /v1\.2\.61/);
  assert.match(readme, /v1\.2\.63/);
  assert.match(readme, /v1\.2\.62/);
  assert.match(readme, /v1\.2\.60/);
  assert.match(qa, /v1\.2\.60/);
  assert.match(qa, /v1\.2\.63/);
  assert.match(qa, /304 lulus, 2 gagal/);
  assert.match(changelog, /v1\.2\.61/);
  assert.match(changelog, /v1\.2\.63/);
  assert.match(changelog, /v1\.2\.62/);
  assert.equal(APP_VERSION, '1.2.63');
});
