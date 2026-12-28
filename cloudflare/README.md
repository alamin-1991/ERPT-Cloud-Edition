# ERPT Cloud Edition — panduan migrasi dan penerbitan

Pakej ini memindahkan ERPT v1.2.63 daripada Node.js/Express + `local-db.json` kepada Cloudflare Workers + D1 + R2. Frontend React/Vite dan laluan parser, penjadualan, semakan, Takwim, Bank RPT, akaun serta eksport dikekalkan. Adapter D1 menggantikan LocalStore hanya apabila aplikasi dijalankan pada Workers; mod Node.js asal masih menggunakan LocalStore.

## Kandungan dan keselamatan

- **GitHub public:** kod aplikasi, skema D1, migrasi dan panduan sahaja.
- **D1:** konfigurasi, Takwim, sumber, rekod, pelan RPT, baris pelan, audit dan akaun login.
- **R2:** fail sumber RPT, fail eksport lama dan templat sekolah.
- **Worker Secrets:** `ADMIN_SESSION_SECRET` dan `BOOTSTRAP_ADMIN_PASSWORD`.
- **JANGAN commit:** `server/data/local-db.json`, `server/data/auth-accounts.json`, `.env`, `.dev.vars`, `private-cloudflare-migration/`, `uploads/`, `exports/`, atau sebarang fail RPT/backup sekolah.

Fail ZIP sumber awam yang disediakan tidak mengandungi pangkalan data atau fail muat naik lama. Simpan `ERPT_v1.2.63_Legacy_Data_Backup_PRIVATE.zip` dan `ERPT_v1.2.63_Private_Cloudflare_Data_Import.zip` di lokasi peribadi sahaja.

## A. Sediakan akaun Cloudflare dan GitHub

1. Cipta repo GitHub **public** kosong dan muat naik hanya kandungan ZIP sumber Cloud Edition yang telah disanitasi.
2. Log masuk Cloudflare dan buka Workers & Pages.
3. Sediakan database D1 bernama `erpt-cloud-db` dan bucket R2 bernama `erpt-cloud-files`.
4. Salin `database_id` yang dipaparkan Cloudflare ke `wrangler.jsonc`, menggantikan `REPLACE_WITH_D1_DATABASE_ID`.
5. Jangan masukkan sebarang password, session secret, fail SQL data, manifest peribadi atau backup sekolah ke GitHub.

CLI Windows PowerShell (jalankan dari folder projek):

```powershell
npx wrangler login
npx wrangler d1 create erpt-cloud-db
npx wrangler r2 bucket create erpt-cloud-files
```

## B. Import data lama — sebelum Worker pertama kali dibuka

1. Extract `ERPT_v1.2.63_Legacy_Data_Backup_PRIVATE.zip` ke folder projek. Pastikan laluan `server/data/local-db.json`, `uploads/`, `exports/` dan `templates/` wujud. Dua template asas sudah ada dalam kod sumber; salinan legacy boleh menggantikannya hanya selepas disemak.
2. Extract `ERPT_v1.2.63_Private_Cloudflare_Data_Import.zip` ke folder projek sebagai `private-cloudflare-migration/`.
3. Pastikan `wrangler.jsonc` telah mempunyai D1 `database_id` yang sebenar.
4. Jalankan migrasi skema:

```powershell
npx wrangler d1 migrations apply erpt-cloud-db --remote
```

5. Import fail SQL data mengikut turutan nama (001, 002, ...):

```powershell
Get-ChildItem .\private-cloudflare-migration\sql\*_data.sql | Sort-Object Name | ForEach-Object {
  npx wrangler d1 execute erpt-cloud-db --remote --file=$_.FullName
  if ($LASTEXITCODE -ne 0) { throw "Import D1 gagal: $($_.Name)" }
}
```

6. Muat naik fail asal dan templat ke R2:

```powershell
node .\scripts\upload-r2-manifest.mjs --root . --manifest .\private-cloudflare-migration\r2-manifest.json --bucket erpt-cloud-files
```

**PENTING:** jangan deploy atau buka Worker sebelum skema dan import data selesai. Pakej v1.2.63 yang diterima tidak mengandungi `server/data/auth-accounts.json`; oleh itu hash akaun lama tidak boleh dipindahkan daripada ZIP itu. Import akan mengekalkan semua data RPT, tetapi akaun Admin cloud pertama perlu dicipta menggunakan secret baharu. Jika folder pemasangan aktif anda mempunyai `auth-accounts.json`, skrip migrasi akan mengimport akaun dan hash scrypt itu ke SQL peribadi; fail tersebut tidak boleh dikongsi.

## C. Rahsia login cloud

Sediakan secret melalui prompt Wrangler. Jangan tulis nilainya dalam `wrangler.jsonc`, `.env`, README atau GitHub:

```powershell
npx wrangler secret put ADMIN_SESSION_SECRET
npx wrangler secret put BOOTSTRAP_ADMIN_PASSWORD
```

- `ADMIN_SESSION_SECRET`: sekurang-kurangnya 32 aksara rawak.
- `BOOTSTRAP_ADMIN_PASSWORD`: 12–128 aksara, kata laluan unik dan sukar diteka. **Diperlukan untuk pakej yang disediakan ini** kerana ZIP yang diperiksa tiada fail akaun lama.
- `BOOTSTRAP_ADMIN_ID` ditetapkan sebagai `admin` dalam konfigurasi. Akaun pertama dicipta sebagai Admin 1 dan ditandakan perlu menukar kata laluan.
- Jika anda kemudian menjalankan migrasi daripada folder pemasangan yang mempunyai `auth-accounts.json`, skrip akan mengimport hash akaun. Dalam kes itu gunakan nilai `ADMIN_SESSION_SECRET` daripada `ADMIN_SESSION_SECRET.txt` yang dijana dan jangan set `BOOTSTRAP_ADMIN_PASSWORD` baharu sebelum import.
- Selepas log masuk, tukar kata laluan awal dan tambah Admin 2 serta akaun Guru melalui Tetapan. Akaun Guru kekal akaun kongsi seperti reka bentuk v1.2.63.

## D. Build, deploy dan hubungkan GitHub

Uji build secara lokal:

```powershell
npm ci
npm run build
npx wrangler deploy
```

Untuk auto-deploy GitHub, buka **Cloudflare Dashboard → Workers & Pages → Create application → GitHub**, pilih repo awam tadi dan tetapkan root directory `/`. Gunakan build command `npm ci && npm run build`; tetapkan deploy command `npx wrangler deploy`. Cloudflare boleh auto-deploy apabila perubahan dipush ke branch utama. Gunakan URL `*.workers.dev` untuk akses anywhere; custom domain tidak diperlukan.

## E. Pengesahan selepas deploy

1. Buka `https://<nama-worker>.<akaun>.workers.dev/api/health`; status mesti `ready` dan `storageDriver` mesti `d1`.
2. Log masuk dengan Admin pertama dan kata laluan bootstrap. Tukar kata laluan.
3. Semak bilangan kalendar, arkib, rekod sumber dan Bank RPT sebelum menerima penggunaan guru.
4. Buka fail RPT asal dalam Arkib, semak template sekolah, dan uji pratonton serta eksport Excel, DOCX dan CSV ePBD.
5. Uji semua laluan subjek yang digunakan sekolah, khususnya parser PDF/DOCX/XLSX/ZIP dan RPT dua pertemuan. Jangan buka operasi rasmi sehingga ujian ini lulus.
6. Simpan backup D1/eksport berkala di lokasi peribadi yang berasingan daripada akaun Cloudflare. D1 Time Travel tersedia automatik: Free boleh pulih ke titik masa dalam 7 hari (Paid 30 hari), tetapi Time Travel melindungi pangkalan data D1 sahaja, bukan objek fail dalam R2. Simpan backup fail R2 secara berasingan dan jangan bergantung pada Time Travel untuk memulihkan PDF/DOCX/XLSX.

## Had percuma dan prestasi

Kuota semasa pelan percuma (tertakluk perubahan Cloudflare): Workers 100,000 permintaan/hari, 10 ms CPU bagi setiap invocation dan 128 MB memori; D1 5 juta row reads/hari, 100,000 row writes/hari, 5 GB jumlah storan akaun (maksimum 500 MB setiap pangkalan data); R2 10 GB-month, 1 juta operasi Class A dan 10 juta operasi Class B sebulan. Egress R2 tidak dikenakan caj. Apabila had harian D1/Workers dicapai, operasi boleh gagal sehingga had reset.

**Had paling penting untuk ERPT:** parsing PDF/Word/Excel, pembinaan XLSX/DOCX dan ZIP boleh mengambil CPU lebih daripada 10 ms. Pengesahan kata laluan scrypt yang dikekalkan daripada login v1.2.63 juga memerlukan ujian CPU sebenar; jangan rendahkan kos hash semata-mata untuk memaksa aplikasi muat dalam had percuma. Aplikasi boleh deploy pada Free, tetapi login dan kerja dokumen berat belum boleh dijamin stabil pada Free. Jika ujian sebenar menunjukkan CPU limit, pilihan selamat ialah kekalkan scrypt dan naik taraf Workers Paid (minimum USD 5/bulan pada harga yang disemak), atau reka semula pemprosesan dokumen supaya berjalan secara berperingkat/di sisi pelanggan. Worker juga dikekalkan pada had fail 8 MB setiap fail dan 16 MB untuk satu kumpulan import bagi mengawal penggunaan memori.

Had login dalaman disimpan di D1 dan menggunakan HMAC-SHA256 IP, jadi ia dikongsi merentas isolate Worker tanpa menyimpan alamat IP mentah. Selepas 5 percubaan gagal dalam tetingkap 15 minit, IP tersebut disekat selama 15 minit. Perhatian: pengguna yang berkongsi satu IP awam (contohnya rangkaian NAT sekolah) turut berkongsi had ini; sekiranya perlu, tambah Cloudflare WAF/rate-limiting rule sebagai lapisan luar dan semak dasar had berdasarkan corak penggunaan sebenar. Tetapkan e-mel notifikasi penggunaan dan spending limit jika menggunakan pelan berbayar. Panduan rasmi: [Rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/) dan [Time Travel D1](https://developers.cloudflare.com/d1/reference/time-travel/).

## Semakan teknikal yang telah dibuat pada pakej migrasi ini

- Skema D1 dan 42 fail SQL import diuji menggunakan SQLite setempat.
- Semakan import: 1 Takwim, 1 sumber, 80 rekod sumber, 38 pelan, 3,741 baris pelan, 331 audit dan 28 objek fail/templat untuk R2.
- Kunci utama `plan_records` ialah gabungan `(plan_id, id)` bagi mengekalkan 19 ID baris yang berulang di antara pelan berlainan.
- Fail sumber aktif dipetakan kepada objek R2 `legacy/uploads/...`; laluan asal tidak dibuang daripada backup.
- Semakan sintaks JavaScript dibuat bagi adapter, Worker entrypoint dan skrip migrasi.
- **Belum dibuat:** deployment ke akaun sebenar, `npm ci`/Vite build dalam Cloudflare environment, pengujian parser/eksport di Workers Free, dan pengesahan log masuk pada URL cloud. Ini memerlukan akaun Cloudflare/GitHub serta ujian sebenar selepas deploy.
