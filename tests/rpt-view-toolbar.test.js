import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_VERSION } from '../shared/app-version.js';

const app = readFileSync(new URL('../client/src/App.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../client/src/styles.css', import.meta.url), 'utf8');
const server = readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');

test('Paparan RPT menggunakan bar tindakan sticky di bawah header utama', () => {
  assert.match(app, /className="rpt-view-toolbar"/);
  assert.match(app, /--rpt-toolbar-top/);
  assert.match(app, /new ResizeObserver\(updateHeight\)/);
  assert.match(css, /\.rpt-view-toolbar\s*\{[\s\S]*?position:\s*sticky/);
  assert.match(css, /top:\s*var\(--rpt-toolbar-top,114px\)/);
});

test('semua tindakan RPT menggunakan ikon sahaja dan mempunyai nama tooltip', () => {
  const actions = [
    'Kembali ke Bank RPT',
    'Semak / Edit Sumber',
    'Eksport Excel',
    'Muat Turun Word (.docx)',
    'Eksport CSV RPT',
    'CSV ePBD',
    'Cetak / PDF'
  ];
  for (const label of actions) {
    assert.ok(app.includes(`data-tooltip="${label}"`), `Tooltip tiada: ${label}`);
    assert.ok(app.includes(`aria-label="${label}"`), `aria-label tiada: ${label}`);
    assert.ok(app.includes(`title="${label}"`), `title fallback tiada: ${label}`);
  }
  assert.match(css, /\.rpt-action-tooltip:hover::after/);
  assert.match(css, /\.rpt-action-tooltip:focus-within::after/);
});

test('bar tindakan mempunyai susun atur responsif dan tooltip boleh dicapai melalui keyboard', () => {
  assert.match(css, /@media\(max-width:820px\)\{\.rpt-view-toolbar/);
  assert.match(css, /@media\(max-width:560px\)\{\.rpt-view-toolbar/);
  assert.match(css, /\.rpt-icon-action:focus-visible/);
});

test('versi aplikasi, footer, health endpoint dan package metadata selari', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
  assert.equal(APP_VERSION, '1.2.63');
  assert.equal(pkg.version, APP_VERSION);
  assert.equal(lock.version, APP_VERSION);
  assert.equal(lock.packages[''].version, APP_VERSION);
  assert.match(server, /version:APP_VERSION/);
  assert.match(app, /Sistem Analisis RPT · v\{APP_VERSION\}/);
});
