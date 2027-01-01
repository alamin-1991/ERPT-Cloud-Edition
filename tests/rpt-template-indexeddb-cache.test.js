import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createTemplateRevisionToken } from '../server/services/rpt-preview-cache.js';
import {
  loadTemplateForPreview,
  saveStoredTemplate
} from '../client/src/rpt-preview-client.js';

function sha256(buffer) {
  return crypto.createHash('sha256').update(Buffer.from(buffer)).digest('hex');
}

function templateResponse(hash,buffer,version='') {
  return {
    ok:true,
    headers:{get:name=>name==='x-template-hash'?hash:name==='x-template-version'?version:null},
    arrayBuffer:async()=>buffer.slice(0)
  };
}

test('IndexedDB cache hit requires the same content version and skips binary download',async()=>{
  const bytes=new Uint8Array([1,2,3]).buffer;
  const hash=sha256(bytes);
  const version='drive:file-id:revision-a:2027-01-02T00:00:00Z:3';
  let downloads=0;
  const result=await loadTemplateForPreview(version,{
    read:async requestedVersion=>({version:requestedVersion,hash,buffer:bytes}),
    download:async()=>{downloads++;return templateResponse(hash,bytes,version);}
  });
  assert.equal(result.cacheHit,true);
  assert.equal(result.hash,hash);
  assert.equal(result.version,version);
  assert.deepEqual([...new Uint8Array(result.buffer)],[1,2,3]);
  assert.equal(downloads,0);
});

test('same Drive ID with changed content version misses cache and stores current bytes',async()=>{
  const oldBytes=new Uint8Array([1]).buffer;
  const currentBytes=new Uint8Array([2,3]).buffer;
  const currentHash=sha256(currentBytes);
  const currentVersion='drive:file-same:md5-new:2027-01-03T00:00:00Z:2';
  const writes=[];
  let requestedVersion='';
  const result=await loadTemplateForPreview(currentVersion,{
    read:async version=>{
      requestedVersion=version;
      return {version:'drive:file-same:md5-old:2027-01-02T00:00:00Z:1',hash:sha256(oldBytes),buffer:oldBytes};
    },
    download:async()=>templateResponse(currentHash,currentBytes,currentVersion),
    write:async(...args)=>writes.push(args)
  });
  assert.equal(requestedVersion,currentVersion);
  assert.equal(result.cacheHit,false);
  assert.equal(result.hash,currentHash);
  assert.equal(result.version,currentVersion);
  assert.deepEqual([...new Uint8Array(result.buffer)],[2,3]);
  assert.equal(writes.length,1);
  assert.equal(writes[0][0],currentVersion);
  assert.equal(writes[0][1],currentHash);
});

test('saving a new content version clears old IndexedDB template entries',async t=>{
  const originalIndexedDB=globalThis.indexedDB;
  const entries=new Map([['old-version',{version:'old-version',hash:'old-version'}]]);
  const db={
    objectStoreNames:{contains:()=>true},
    close(){},
    transaction(){
      const transaction={};
      const store={
        clear(){entries.clear();},
        put(value){
          entries.set(value.version,value);
          queueMicrotask(()=>transaction.oncomplete?.());
        },
        get(key){
          const request={};
          queueMicrotask(()=>{request.result=entries.get(key)||null;request.onsuccess?.();});
          return request;
        }
      };
      transaction.objectStore=()=>store;
      return transaction;
    }
  };
  globalThis.indexedDB={open:()=>{
    const request={};
    queueMicrotask(()=>{
      request.result=db;
      request.onupgradeneeded?.();
      request.onsuccess?.();
    });
    return request;
  }};
  t.after(()=>{globalThis.indexedDB=originalIndexedDB;});

  await saveStoredTemplate('new-version','new-version',new Uint8Array([9]).buffer);
  assert.deepEqual([...entries.keys()],['new-version']);
  assert.equal(entries.get('new-version').hash,'new-version');
});

test('IndexedDB read failure falls back to the server binary',async()=>{
  const bytes=new Uint8Array([4,5]).buffer;
  const hash=sha256(bytes);
  const version='drive:file-fallback:rev-2:2027-01-02T00:00:00Z:2';
  let downloads=0;
  const result=await loadTemplateForPreview(version,{
    read:async()=>{throw new Error('IndexedDB blocked');},
    download:async()=>{downloads++;return templateResponse(hash,bytes,version);},
    write:async()=>{}
  });
  assert.equal(downloads,1);
  assert.equal(result.cacheHit,false);
  assert.equal(result.hash,hash);
  assert.equal(result.version,version);
  assert.deepEqual([...new Uint8Array(result.buffer)],[4,5]);
});

test('preview-data templateVersion is derived from current template bytes',()=>{
  const server=fs.readFileSync(new URL('../server/index.js',import.meta.url),'utf8');
  assert.match(server,/metadata=await driveStorage\.metadata\(fileId\)/);
  assert.match(server,/version:createTemplateRevisionToken\(fileId,metadata\)/);
  assert.match(server,/const file=await driveStorage\.get\(fileId\);\s*const buffer=file\.buffer;\s*const hash=contentHash\(buffer\);/);
  assert.doesNotMatch(server,/ERPT_TEMPLATE_V1:\$\{templateReference\}/);
});

test('preview-data exposes only an opaque SHA-256 token and token changes with revision metadata',()=>{
  const metadata={
    revisionId:'private-revision-42',
    md5Checksum:'private-md5-42',
    modifiedTime:'2027-01-02T03:04:05.000Z',
    size:64878
  };
  const first=createTemplateRevisionToken('private-drive-file-42',metadata);
  const changed=createTemplateRevisionToken('private-drive-file-42',{...metadata,revisionId:'private-revision-43'});
  assert.match(first,/^drive:[a-f0-9]{64}$/);
  assert.notEqual(first,changed);
  for(const rawValue of ['private-drive-file-42',...Object.values(metadata)]) {
    assert.equal(first.includes(String(rawValue)),false);
  }

  const server=fs.readFileSync(new URL('../server/index.js',import.meta.url),'utf8');
  const routeStart=server.indexOf("app.get('/api/plans/:id/preview-data'");
  const routeEnd=server.indexOf("app.get('/api/templates/active/binary'",routeStart);
  const previewRoute=server.slice(routeStart,routeEnd);
  assert.match(previewRoute,/templateVersion,/);
  assert.doesNotMatch(previewRoute,/revisionId|md5Checksum|modifiedTime|templateDriveFileId|templateDescriptor\.fileId/);
});

test('metadata failure falls back to a fresh content hash and template upload invalidates old cache entries',()=>{
  const server=fs.readFileSync(new URL('../server/index.js',import.meta.url),'utf8');
  assert.match(server,/metadata=await driveStorage\.metadata\(fileId\);\s*\} catch \(error\) \{[\s\S]*?using content hash/);
  assert.match(server,/return \{fileId,version:`sha256:\$\{hash\}`,hash,buffer,metadata:null\}/);
  assert.match(server,/invalidateCachedTemplate\(previous\);\s*invalidateCachedTemplate\(saved\.fileId\)/);
});

test('binary responses include both a revision token and a verified content hash',()=>{
  const server=fs.readFileSync(new URL('../server/index.js',import.meta.url),'utf8');
  const client=fs.readFileSync(new URL('../client/src/rpt-preview-client.js',import.meta.url),'utf8');
  assert.match(server,/res\.setHeader\('X-Template-Version',template\.version\)/);
  assert.match(client,/if \(actualHash!==hash\) throw new Error/);
  assert.match(client,/stored\?\.version===expectedVersion/);
});
