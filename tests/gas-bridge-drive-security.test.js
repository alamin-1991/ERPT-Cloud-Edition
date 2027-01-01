import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const bridgeSource=fs.readFileSync(new URL('../server/gas-bridge/Code.gs',import.meta.url),'utf8');

function createBridgeHarness({properties={},files=[],folders=[],driveApi=null}={}) {
  const propertyValues={...properties};
  const fileMap=new Map(files.map(file=>[file.id,file]));
  const folderMap=new Map(folders.map(folder=>[folder.id,folder]));
  let nextId=0;
  const makeFile=(blob,parentId)=>{
    const id=`erpt-created-${++nextId}-file`;
    const file={
      id,
      getId:()=>id,
      getName:()=>blob.name,
      getMimeType:()=>blob.mimeType,
      getSize:()=>blob.bytes.length,
      getLastUpdated:()=>new Date('2027-01-02T00:00:00.000Z'),
      getUrl:()=>`https://drive.google.com/file/d/${id}`,
      getBlob:()=>({getBytes:()=>blob.bytes}),
      getParents:()=>iterator([folderMap.get(parentId)]),
      setTrashed(value){ this.trashed=value; }
    };
    fileMap.set(id,file);
    return file;
  };
  const iterator=items=>{
    let index=0;
    return {hasNext:()=>index<items.length,next:()=>items[index++]};
  };
  const makeFolder=(id,name)=>({
    id,
    getId:()=>id,
    getFoldersByName:()=>iterator([]),
    createFolder:folderName=>{
      const child=makeFolder(`${id}-${folderName}`,folderName);
      folderMap.set(child.id,child);
      return child;
    },
    createFile:blob=>makeFile(blob,id)
  });
  for(const folder of folders) {
    folder.createFile=blob=>makeFile(blob,folder.id);
    folderMap.set(folder.id,folder);
  }
  const propertiesApi={
    getProperty:key=>propertyValues[key] ?? null,
    getKeys:()=>Object.keys(propertyValues),
    setProperty:(key,value)=>{propertyValues[key]=String(value);}
  };
  const context={
    Buffer,
    PropertiesService:{getScriptProperties:()=>propertiesApi},
    DriveApp:{
      getFileById:id=>{
        const file=fileMap.get(id);
        if(!file) throw new Error('Drive file not found');
        return file;
      },
      getFolderById:id=>{
        const folder=folderMap.get(id);
        if(!folder) throw new Error('Drive folder not found');
        return folder;
      },
      createFolder:name=>{
        const folder=makeFolder(`created-folder-${name}`,name);
        folderMap.set(folder.id,folder);
        return folder;
      }
    },
    Utilities:{
      base64Decode:value=>Buffer.from(value,'base64'),
      base64Encode:value=>Buffer.from(value).toString('base64'),
      newBlob:(bytes,mimeType,name)=>({bytes:Buffer.from(bytes),mimeType,name})
    }
  };
  if(driveApi) context.Drive=driveApi;
  vm.runInNewContext(`${bridgeSource}\nglobalThis.__bridgeTest={driveGet_,driveDelete_,driveUpload_,driveMetadata_};`,context);
  return {bridge:context.__bridgeTest,fileMap,makeFolder};
}

function driveFile(id,parentIds) {
  let blobReads=0;
  let trashed=false;
  return {
    id,
    getId:()=>id,
    getName:()=>`${id}.pdf`,
    getMimeType:()=> 'application/pdf',
    getSize:()=>3,
    getLastUpdated:()=>new Date('2027-01-02T00:00:00.000Z'),
    getUrl:()=>`https://drive.google.com/file/d/${id}`,
    getParents:()=>{
      let index=0;
      return {hasNext:()=>index<parentIds.length,next:()=>({getId:()=>parentIds[index++]})};
    },
    getBlob:()=>{blobReads++;return {getBytes:()=>Buffer.from('pdf')};},
    setTrashed:value=>{trashed=value;},
    get blobReads(){return blobReads;},
    get trashed(){return trashed;}
  };
}

test('Drive Bridge rejects reads and deletes outside registered ERPT folders',()=>{
  const outside=driveFile('outside-file-123456', ['personal-folder-123']);
  const {bridge}=createBridgeHarness({
    properties:{ERPT_DRIVE_FOLDER_SOURCES:'erpt-sources-123'},
    files:[outside]
  });
  assert.throws(()=>bridge.driveGet_({fileId:outside.id}),/bukan dalam folder ERPT yang dibenarkan/);
  assert.throws(()=>bridge.driveMetadata_({fileId:outside.id}),/bukan dalam folder ERPT yang dibenarkan/);
  assert.throws(()=>bridge.driveDelete_({fileId:outside.id}),/bukan dalam folder ERPT yang dibenarkan/);
  assert.equal(outside.blobReads,0);
  assert.equal(outside.trashed,false);
});

test('Drive Bridge permits reads and deletes in legacy and registered ERPT folders',()=>{
  const registered=driveFile('registered-file-123', ['erpt-sources-123']);
  const legacy=driveFile('legacy-source-file-123', ['legacy-sources-123']);
  const {bridge}=createBridgeHarness({
    properties:{RPT_BRIDGE_SOURCE_FOLDER_ID:'legacy-sources-123',ERPT_DRIVE_FOLDER_SOURCES:'erpt-sources-123'},
    files:[registered,legacy]
  });
  assert.equal(bridge.driveGet_({fileId:registered.id}).base64,Buffer.from('pdf').toString('base64'));
  assert.deepEqual(JSON.parse(JSON.stringify(bridge.driveDelete_({fileId:legacy.id}))),{deleted:true,fileId:legacy.id});
  assert.equal(registered.blobReads,1);
  assert.equal(legacy.trashed,true);
});

test('Drive Bridge upload remains compatible with subsequent authorized read and delete',()=>{
  const sourceFolder={id:'erpt-sources-123',getId:()=> 'erpt-sources-123'};
  const {bridge,fileMap}=createBridgeHarness({
    properties:{ERPT_DRIVE_FOLDER_SOURCES:sourceFolder.id},
    folders:[sourceFolder],
    driveApi:{Files:{get:id=>({id,headRevisionId:'uploaded-revision-7',md5Checksum:'uploaded-md5',modifiedTime:'2027-01-02T00:00:00.000Z',size:3})}}
  });
  const uploaded=bridge.driveUpload_({fileName:'lesson.pdf',mimeType:'application/pdf',base64:Buffer.from('pdf').toString('base64'),folder:'sources'});
  assert.equal(uploaded.folderId,sourceFolder.id);
  assert.equal(uploaded.revisionId,'uploaded-revision-7');
  assert.equal(uploaded.md5Checksum,'uploaded-md5');
  assert.equal(bridge.driveGet_({fileId:uploaded.fileId}).base64,Buffer.from('pdf').toString('base64'));
  assert.equal(bridge.driveDelete_({fileId:uploaded.fileId}).deleted,true);
  assert.equal(fileMap.get(uploaded.fileId).trashed,true);
});

test('Drive Bridge metadata is folder-scoped and does not read file bytes',()=>{
  const file=driveFile('metadata-file-123',['erpt-sources-123']);
  const {bridge}=createBridgeHarness({
    properties:{ERPT_DRIVE_FOLDER_SOURCES:'erpt-sources-123'},
    files:[file],
    driveApi:{Files:{get:(id,options)=>{
      assert.equal(id,file.id);
      assert.match(options.fields,/md5Checksum/);
      return {id,headRevisionId:'head-42',md5Checksum:'deadbeef',modifiedTime:'2027-01-02T00:00:00.000Z',size:3};
    }}}
  });
  assert.deepEqual(JSON.parse(JSON.stringify(bridge.driveMetadata_({fileId:file.id}))),{
    fileId:file.id,
    revisionId:'head-42',
    md5Checksum:'deadbeef',
    modifiedTime:'2027-01-02T00:00:00.000Z',
    size:3
  });
  assert.equal(file.blobReads,0);
});

test('Drive Bridge falls back to DriveApp metadata when Advanced Drive v3 is unavailable',()=>{
  const file=driveFile('metadata-file-basic-123',['erpt-sources-123']);
  const {bridge}=createBridgeHarness({properties:{ERPT_DRIVE_FOLDER_SOURCES:'erpt-sources-123'},files:[file]});
  assert.deepEqual(JSON.parse(JSON.stringify(bridge.driveMetadata_({fileId:file.id}))),{
    fileId:file.id,
    revisionId:'',
    md5Checksum:'',
    modifiedTime:'2027-01-02T00:00:00.000Z',
    size:3
  });
  assert.equal(file.blobReads,0);
});
