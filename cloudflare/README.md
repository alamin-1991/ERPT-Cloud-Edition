# ERPT v1.2.63 Cloud Edition — D1 + Google Drive (tanpa R2)

Cloud Edition menggunakan Cloudflare Workers untuk aplikasi/backend, Cloudflare D1 untuk metadata dan rekod, serta Google Drive persendirian melalui Google Apps Script Bridge untuk fail sumber, template dan arkib. Cloudflare R2 tidak diperlukan dan tiada binding R2 dalam konfigurasi ini.

## Penyimpanan
- GitHub Public: kod aplikasi dan bahan pembangunan sahaja.
- Cloudflare D1: tetapan, Takwim, sumber, rekod, pelan RPT, baris pelan, audit dan akaun.
- Google Drive: fail PDF/DOC/DOCX/XLS/XLSX/CSV/ZIP, template dan fail sumber lama. Folder Drive dicipta private.
- Worker Secrets: `ADMIN_SESSION_SECRET`, `BOOTSTRAP_ADMIN_PASSWORD`, `GAS_BRIDGE_SECRET`.
- Worker variable: `GAS_BRIDGE_URL` (URL Web App Apps Script).

## 1. Sediakan Apps Script Bridge
1. Buka `script.google.com` dan cipta projek Apps Script khusus ERPT.
2. Salin keseluruhan `server/gas-bridge/Code.gs` ke editor Apps Script.
3. Jalankan `rptBridgeSetup()` sekali dan beri kebenaran Google Drive/Sheets.
4. Deploy sebagai Web App, execute as account pemilik Drive. Akses perlu membenarkan panggilan server-to-server; jika polisi Workspace melarang akses tersebut, jangan pintas polisi—minta pentadbir meluluskan atau gunakan akaun Google yang dibenarkan.
5. Simpan URL Web App. Secret yang dipaparkan semasa setup hanya dimasukkan sebagai Worker Secret, bukan ke GitHub.
6. Setiap kali Code.gs berubah, deploy versi baharu dan pastikan URL Web App yang digunakan ialah deployment terkini.

## 2. Konfigurasi Worker
- `GAS_BRIDGE_URL`: URL Web App Apps Script.
- `GAS_BRIDGE_SECRET`: secret daripada `rptBridgeSetup()` melalui `npx wrangler secret put GAS_BRIDGE_SECRET`.
- Tetapkan juga `ADMIN_SESSION_SECRET` dan `BOOTSTRAP_ADMIN_PASSWORD` menggunakan Wrangler secrets.
- Masukkan `database_id` sebenar D1 ke `wrangler.jsonc`.

## 3. D1
```powershell
npx wrangler d1 migrations apply erpt-cloud-db --remote
```
Import 42 fail SQL peribadi mengikut turutan seperti dalam panduan migrasi peribadi. Jangan import fail SQL ke repo awam.

## 4. Pindahkan fail legacy ke Drive
1. Extract `ERPT_v1.2.63_Legacy_Data_Backup_PRIVATE.zip` ke folder projek supaya `uploads/`, `exports/` dan `templates/` wujud.
2. Extract `ERPT_v1.2.63_Private_Cloudflare_Data_Import.zip` supaya `private-cloudflare-migration/r2-manifest.json` wujud. Folder ini mesti kekal private dan tidak boleh di-commit.
3. Dalam PowerShell, set URL dan secret bridge untuk sesi semasa (`$env:GAS_BRIDGE_URL='URL_WEB_APP'`; `$env:GAS_BRIDGE_SECRET='SECRET'`).
4. Jalankan `npm run migrate:drive`. Skrip memuat naik 28 objek ke folder Drive private dan mengemas kini metadata sumber aktif serta template dalam D1. Semak output setiap fail dan jangan jalankan semula tanpa menyemak pemetaan untuk mengelakkan salinan berganda.
5. Selepas Admin login, muat naik semula template melalui menu Template Sekolah jika skrip migrasi template belum mengemas kini tetapan.

## 5. Fail dan template semasa
- Upload sumber RPT menggunakan folder Google Drive private `sources`.
- Upload template melalui menu Template Sekolah selepas Admin login; fail disimpan dalam folder private `templates`.

## Had dan keselamatan
- Had muat naik aplikasi dikekalkan pada 8 MB setiap fail dan 16 MB untuk satu batch; Apps Script Bridge mengenakan had tambahan saiz payload.
- Semua operasi Drive melalui Worker yang memerlukan sesi ERPT. Fail Drive tidak dikongsi secara public.
- URL Web App Apps Script dan secret ialah konfigurasi sensitif. URL boleh berada dalam Worker variable; secret hanya Worker Secret.
- Google Drive percuma menggunakan kuota akaun Google (storan 15 GB dikongsi dengan Gmail/Photos) dan Apps Script mempunyai kuota harian/masa pelaksanaan. Penggunaan tinggi mungkin memerlukan penjadualan atau perkhidmatan berbayar.
- Parsing dokumen berat di Workers Free masih tertakluk had CPU 10 ms setiap invocation. Perubahan storan ini tidak menyelesaikan had CPU parser.
