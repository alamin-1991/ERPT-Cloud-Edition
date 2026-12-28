# Laporan perubahan ERPT v1.2.63 Cloud Edition — tanpa R2

## Keputusan seni bina
- Frontend dan backend: Cloudflare Workers.
- Rekod, Takwim, Bank RPT, tetapan dan akaun: Cloudflare D1.
- Fail sumber, templat dan arkib: Google Drive private melalui Google Apps Script Bridge.
- Cloudflare R2: tidak digunakan; binding R2 dibuang daripada `wrangler.jsonc`.

## Perubahan kod
- Ditambah `server/storage/google-drive-storage.js` untuk upload, download dan delete melalui bridge berautentikasi.
- `server/gas-bridge/Code.gs` ditambah action `driveUpload`, `driveGet` dan `driveDelete`; fail dicipta dalam folder private Drive.
- Laluan upload arkib dan batch import Cloudflare kini menyimpan fail ke Drive dan metadata `driveFileId` ke D1.
- Laluan muat turun arkib kini memulangkan fail melalui Worker selepas sesi ERPT disahkan; tidak lagi redirect pengguna ke pautan Drive awam.
- Template sekolah disimpan dalam folder Drive private dan `templateDriveFileId` direkod dalam D1.
- Ditambah `scripts/migrate-files-to-google-drive.mjs` untuk memindahkan objek dalam manifest legacy dan mengemas kini metadata D1.
- Konfigurasi dan dokumentasi R2 diganti dengan D1 + Google Drive.

## Kekangan dan perkara belum disahkan
- Apps Script Web App perlu dideploy dan diuji menggunakan akaun Google yang dibenarkan oleh polisi organisasi.
- Google Drive menggunakan kuota storan akaun Google dan kuota Apps Script; ia bukan storan tanpa had.
- Had fail aplikasi kekal 8 MB dan had batch 16 MB; bridge menolak payload yang melebihi had konservatif.
- Deployment sebenar, ujian end-to-end Google Drive dan build Vite dalam persekitaran pengguna belum dilakukan.
- `npm run build` tidak dapat disahkan dalam persekitaran penyediaan ini kerana pemasangan dependency tidak lengkap.
- `npm run check` lulus. Ujian: 311 lulus; 4 kegagalan yang sama turut wujud pada pakej sumber asal v1.2.63 (dua ujian regex/kontrak lama dan dua ujian cuti PDF); dua ujian baharu Google Drive lulus.
- Jangan gunakan untuk operasi sekolah sebenar sehingga ujian deploy dan upload/download fail berjaya.
