#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const args = process.argv.slice(2);
const option = name => { const i=args.indexOf(`--${name}`); return i>=0?args[i+1]:''; };
const root=path.resolve(option('root') || process.cwd());
const manifestPath=path.resolve(option('manifest') || path.join(root,'private-cloudflare-migration','r2-manifest.json'));
const bucket=option('bucket') || process.env.R2_BUCKET || 'erpt-cloud-files';
if(!bucket) throw new Error('Nama bucket R2 diperlukan melalui --bucket atau R2_BUCKET.');
const manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
let uploaded=0;
for(const item of manifest) {
  const file=path.resolve(root,item.localPath);
  if(!file.startsWith(root + path.sep)) throw new Error(`Path fail di luar folder projek: ${item.localPath}`);
  await fs.access(file);
  const target=`${bucket}/${item.key}`;
  console.log(`Memuat naik ${item.localPath} -> ${target}`);
  const result=spawnSync('npx',['wrangler','r2','object','put',target,`--file=${file}`,'--remote'],{stdio:'inherit',shell:process.platform==='win32'});
  if(result.error) throw result.error;
  if(result.status!==0) throw new Error(`Muat naik gagal untuk ${item.localPath}.`);
  uploaded++;
}
console.log(`Selesai: ${uploaded} objek dimuat naik ke R2 bucket ${bucket}.`);
