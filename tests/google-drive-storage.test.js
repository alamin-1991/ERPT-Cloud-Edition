import test from 'node:test';
import assert from 'node:assert/strict';
import { GoogleDriveStorage } from '../server/storage/google-drive-storage.js';

test('GoogleDriveStorage uploads bytes through the private bridge', async t => {
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  let sent;
  globalThis.fetch=async (_url,options)=>{
    sent=JSON.parse(options.body);
    return {ok:true,json:async()=>({ok:true,data:{fileId:'drive-file-123456789',fileName:sent.payload.fileName,fileUrl:'https://drive.google.com/file/d/drive-file-123456789'}})};
  };
  const storage=new GoogleDriveStorage('https://script.google.com/macros/s/test/exec','secret');
  const result=await storage.upload({sourceId:'source-1',fileName:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from('abc')});
  assert.equal(sent.action,'driveUpload');
  assert.equal(sent.secret,'secret');
  assert.equal(sent.payload.base64,Buffer.from('abc').toString('base64'));
  assert.match(sent.payload.fileName,/source-1__test.pdf/);
  assert.equal(result.fileId,'drive-file-123456789');
});

test('GoogleDriveStorage retrieves and decodes private file bytes', async t => {
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  globalThis.fetch=async (_url,options)=>{
    const req=JSON.parse(options.body);
    assert.equal(req.action,'driveGet');
    return {ok:true,json:async()=>({ok:true,data:{fileId:req.payload.fileId,fileName:'a.pdf',mimeType:'application/pdf',base64:Buffer.from('pdf').toString('base64')}})};
  };
  const storage=new GoogleDriveStorage('https://script.google.com/macros/s/test/exec','secret');
  const file=await storage.get('drive-file-123456789');
  assert.equal(file.buffer.toString(),'pdf');
});

test('GoogleDriveStorage retrieves lightweight Drive revision metadata',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  let sent;
  globalThis.fetch=async(_url,options)=>{
    sent=JSON.parse(options.body);
    return {ok:true,json:async()=>({ok:true,data:{fileId:sent.payload.fileId,revisionId:'rev-42',md5Checksum:'abc123',modifiedTime:'2027-01-02T00:00:00.000Z',size:64878}})};
  };
  const storage=new GoogleDriveStorage('https://script.google.com/macros/s/test/exec','secret');
  assert.deepEqual(await storage.metadata('drive-file-123456789'),{
    fileId:'drive-file-123456789',
    revisionId:'rev-42',
    md5Checksum:'abc123',
    modifiedTime:'2027-01-02T00:00:00.000Z',
    size:64878
  });
  assert.equal(sent.action,'driveMetadata');
  assert.equal(sent.payload.fileId,'drive-file-123456789');
});
