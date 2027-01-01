/**
 * Private Google Drive file storage through the ERPT Apps Script bridge.
 * The Apps Script deployment executes as the Drive owner; its shared secret
 * must be stored only as a Cloudflare Worker Secret.
 */
export class GoogleDriveStorage {
  constructor(url, secret) { this.url=String(url||''); this.secret=String(secret||''); }
  async call(action,payload={}) {
    if (!this.url || !this.secret) throw new Error('GAS_BRIDGE_URL dan GAS_BRIDGE_SECRET mesti ditetapkan sebagai Worker variables/secrets.');
    const startedAt=Date.now();
    console.log('[ERPT_GDRIVE] request.start', { action });
    const response=await fetch(this.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,secret:this.secret,payload})});
    console.log('[ERPT_GDRIVE] response.received', { action, status:response.status, elapsedMs:Date.now()-startedAt });
    if (!response.ok) throw new Error(`Google Drive Bridge HTTP ${response.status}.`);
    const result=await response.json();
    console.log('[ERPT_GDRIVE] response.parsed', { action, ok:Boolean(result?.ok), elapsedMs:Date.now()-startedAt });
    if (!result?.ok) throw new Error(result?.error || 'Google Drive Bridge gagal.');
    return result.data;
  }
  async upload({sourceId,fileName,mimeType,buffer,folder='sources'}) {
    const bytes=Buffer.from(buffer);
    const safeName=sourceId ? `${String(sourceId)}__${String(fileName||'RPT')}` : String(fileName||'ERPT_file');
    return this.call('driveUpload',{fileName:safeName,mimeType,folder,base64:bytes.toString('base64')});
  }
  async get(fileId) {
    if (!fileId) throw new Error('Google Drive file ID tiada.');
    const result=await this.call('driveGet',{fileId});
    if (!result || typeof result.base64 !== 'string') throw new Error('Kandungan fail Google Drive tidak tersedia.');
    const buffer=Buffer.from(result.base64,'base64');
    console.log('[ERPT_GDRIVE] file.decoded', { bytes:buffer.length });
    return {...result,buffer};
  }
  async metadata(fileId) {
    if (!fileId) throw new Error('Google Drive file ID tiada.');
    const result=await this.call('driveMetadata',{fileId});
    if (!result || String(result.fileId||'')!==String(fileId)) {
      throw new Error('Metadata fail Google Drive tidak sepadan dengan fail diminta.');
    }
    return {
      fileId:String(result.fileId),
      revisionId:String(result.revisionId||''),
      md5Checksum:String(result.md5Checksum||''),
      modifiedTime:String(result.modifiedTime||''),
      size:Number(result.size)
    };
  }
  async delete(fileId) {
    if (!fileId) return false;
    await this.call('driveDelete',{fileId});
    return true;
  }
}
