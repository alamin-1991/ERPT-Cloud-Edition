import test from 'node:test';
import assert from 'node:assert/strict';
import { requireBatchUploadedFile } from '../server/services/batch-upload-file.js';

test('batch entry retains the uploaded Multer file descriptor needed by persistence', () => {
  const file = { path:'/tmp/rpt-upload-1', originalname:'Geografi.xlsx', size:1234, mimetype:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  const entry = { file, fileName:'Geografi.xlsx', preparedGroups:[{}] };
  assert.equal(requireBatchUploadedFile(entry), file);
  assert.equal(requireBatchUploadedFile(entry).path, '/tmp/rpt-upload-1');
  assert.equal(requireBatchUploadedFile(entry).size, 1234);
});

test('batch persistence returns a useful error when the temporary file descriptor is missing', () => {
  assert.throws(
    () => requireBatchUploadedFile({ fileName:'PJPK.xlsx' }),
    /Fail sementara untuk "PJPK\.xlsx" tidak ditemui/
  );
});
