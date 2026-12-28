import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findDropdownItem, getDropdownPosition } from '../client/src/components/navigationModel.js';

const navItems = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'bank', label: 'Bank RPT', children: [
    { id: 'bank', label: 'Senarai Sumber' },
    { id: 'import', label: 'Import RPT' },
    { id: 'analysis', label: 'Analisis & Semakan' }
  ] },
  { id: 'settings', label: 'Tetapan', children: [
    { id: 'settings', label: 'Tetapan Sistem' }
  ] }
];

test('dropdown lookup returns the complete menu item object', () => {
  const item = findDropdownItem(navItems, 'Bank RPT');
  assert.equal(item.label, 'Bank RPT');
  assert.equal(item.children.length, 3);
  assert.equal(item.children[0].label, 'Senarai Sumber');
});

test('dropdown lookup returns null for an ordinary menu item', () => {
  assert.equal(findDropdownItem(navItems, 'Dashboard'), null);
});

test('dropdown lookup returns null for an unknown label', () => {
  assert.equal(findDropdownItem(navItems, 'Unknown'), null);
});

test('dropdown positions below trigger when there is room', () => {
  const position = getDropdownPosition({
    rect: { top: 100, bottom: 140, left: 320 },
    itemCount: 3,
    viewportWidth: 1440,
    viewportHeight: 900
  });
  assert.equal(position.top, 148);
  assert.equal(position.left, 320);
});

test('dropdown is kept inside the viewport when near the bottom', () => {
  const position = getDropdownPosition({
    rect: { top: 760, bottom: 800, left: 320 },
    itemCount: 3,
    viewportWidth: 1440,
    viewportHeight: 900
  });
  assert.ok(position.top >= 12);
  assert.ok(position.top + position.maxHeight <= 900);
});


test('menu utama tidak lagi memaparkan menu Eksport atau Template Sekolah', () => {
  const source = readFileSync(new URL('../client/src/components/TopNavigation.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /id:\s*'exports'|label:\s*'Eksport'/);
  assert.doesNotMatch(source, /id:\s*'template'|label:\s*'Template Sekolah'/);
  assert.match(source, /id:'backup',label:'Backup & Data'/);
});

test('halaman Backup & Data tidak lagi memaparkan borang login atau logout', () => {
  const app = readFileSync(new URL('../client/src/App.jsx', import.meta.url), 'utf8');
  const start = app.indexOf('function BackupPage({notify}) {');
  const end = app.indexOf('\nfunction SettingsPage(', start);
  assert.ok(start >= 0 && end > start);
  const backupPage = app.slice(start, end);
  assert.doesNotMatch(backupPage, /admin\/session|admin\/login|Log Masuk Pentadbir|Log Keluar/);
  assert.match(backupPage, /api\('\/admin\/sources'\)/);
});
