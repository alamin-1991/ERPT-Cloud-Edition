import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../client/src/App.jsx', import.meta.url), 'utf8');
const server = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');

test('Import RPT menyediakan pemilihan berbilang fail, ZIP PJPK dan tetapan subjek/tingkatan', () => {
  assert.match(app, /type=\"file\" multiple accept=\"\.doc,\.docx,\.xls,\.xlsx,\.csv,\.pdf,\.zip\"/);
  assert.match(app, /subject:item\.subject/);
  assert.match(app, /level:item\.level/);
  assert.match(app, /sourceYear:Number\(item\.sourceYear\)/);
  assert.match(app, /isPjpkBundle/);
  assert.match(app, /pjpkSubject/);
  assert.match(app, /subject:isPjpkBundle/);
  assert.match(app, /level:'all'/);
});

test('Import pukal mempunyai pratonton, simpan semua sumber dan satu tindakan jana semua', () => {
  assert.match(app, /\/sources\/batch-preview/);
  assert.match(app, /\/sources\/batch-upload/);
  assert.match(app, /\/plans\/generate-batch/);
  assert.match(app, /Jana semua \$\{batchImported\.sourceCount\} RPT serentak/);
});

test('Laluan import satu fail kekal tersedia bersama laluan pukal', () => {
  assert.match(app, /\/sources\/preview/);
  assert.match(app, /\/sources\/upload/);
  assert.match(server, /app\.post\('\/api\/sources\/preview', upload\.single\('file'\)/);
  assert.match(server, /app\.post\('\/api\/sources\/upload', upload\.single\('file'\)/);
});

test('Batch endpoints support up to 30 files and plan generation is prevalidated before saving', () => {
  assert.match(server, /upload\.array\('files',30\)/);
  assert.match(server, /app\.post\('\/api\/plans\/generate-batch'/);
  assert.match(server, /Build and validate every plan first/);
});


test('successful batch parsing preserves the Multer file descriptor until persistence', () => {
  assert.match(server, /file:item\.file,[\s\S]{0,180}fileIndex:item\.fileIndex/);
  assert.match(server, /const uploadedFile = requireBatchUploadedFile\(entry\)/);
  assert.match(server, /fs\.copyFile\(uploadedFile\.path,originalPath\)/);
  assert.match(server, /fs\.readFile\(uploadedFile\.path\)/);
});


test('hasil jana pukal separa turut memanggil refresh matriks Bank RPT', () => {
  assert.match(app, /if\(result\.partial\)\{[\s\S]*?await onBatchGenerated\?\.\(result\);[\s\S]*?return;/);
});
