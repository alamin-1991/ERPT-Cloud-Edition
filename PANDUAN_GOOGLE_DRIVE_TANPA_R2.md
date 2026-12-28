# Panduan ERPT Cloud Edition tanpa Cloudflare R2

## A. Perkara yang sudah berubah dalam kod

- `wrangler.jsonc` tidak lagi mempunyai `r2_buckets`.
- Cloudflare D1 kekal sebagai database.
- Fail sumber dan template disimpan dalam Google Drive private melalui `server/gas-bridge/Code.gs`.
- Worker membaca dan menghantar fail melalui bridge selepas sesi ERPT disahkan; ia tidak menghantar pengguna ke pautan Drive awam.
- R2 tidak perlu diaktifkan atau dicipta.

## B. Kemas kini repository GitHub yang sudah diterbitkan

1. Muat turun ZIP Cloud Edition baharu tanpa R2.
2. Extract ZIP.
3. Salin kandungan folder `ERPT_Cloud_Edition` ke folder repository tempatan `ERPT-Cloud-Edition` yang digunakan oleh GitHub Desktop.
4. Benarkan Windows menggantikan fail yang sama. Jangan padam folder `.git` tersembunyi milik repository tempatan.
5. Pastikan fail `.gitignore` kekal dan jangan salin data backup sekolah atau folder `private-cloudflare-migration` ke repository.
6. Buka GitHub Desktop, semak senarai Changes, kemudian commit dan push ke `main`.

## C. Sediakan Google Apps Script Bridge

1. Log masuk ke akaun Google khusus ERPT.
2. Buka https://script.google.com/ dan cipta projek baharu.
3. Buka fail `server/gas-bridge/Code.gs` daripada source code baharu.
4. Gantikan kandungan `Code.gs` dalam editor Apps Script dengan keseluruhan kandungan fail tersebut.
5. Simpan projek.
6. Pilih fungsi `rptBridgeSetup` dan tekan Run. Beri kebenaran Google Drive dan Google Sheets apabila diminta.
7. Buka Execution log dan salin `RPT_BRIDGE_SECRET`. Jangan kongsi secret ini dan jangan simpan dalam GitHub.
8. Pilih Deploy → New deployment → Web app.
9. Execute as: Me. Tetapkan akses yang membolehkan panggilan server-to-server mengikut polisi akaun/organisasi. Jika organisasi melarang akses tersebut, jangan pintas polisi; minta pentadbir meluluskan kaedah integrasi yang dibenarkan.
10. Deploy dan salin URL Web app yang berakhir dengan `/exec`.

## D. Tetapkan Worker

1. Dalam folder projek, gantikan `REPLACE_WITH_D1_DATABASE_ID` dalam `wrangler.jsonc` dengan ID D1 sebenar.
2. Gantikan `SET_GOOGLE_APPS_SCRIPT_WEB_APP_URL` pada `GAS_BRIDGE_URL` dengan URL Web app.
3. Simpan fail. URL bridge ialah konfigurasi; secret tidak boleh dimasukkan ke dalam fail.
4. Jalankan `npx wrangler secret put GAS_BRIDGE_SECRET` dan masukkan secret yang diperoleh daripada Apps Script.
5. Sediakan `ADMIN_SESSION_SECRET` dan `BOOTSTRAP_ADMIN_PASSWORD` menggunakan arahan Wrangler seperti panduan Cloudflare.

## E. Import data dan fail lama

1. Pastikan migrasi skema D1 dan 42 fail SQL peribadi telah selesai.
2. Extract `ERPT_v1.2.63_Legacy_Data_Backup_PRIVATE.zip` ke folder projek tempatan. Ia mengandungi `uploads/`, `exports/`, `server/data/local-db.json` dan template.
3. Extract `ERPT_v1.2.63_Private_Cloudflare_Data_Import.zip` ke folder projek sebagai `private-cloudflare-migration/`.
4. Dalam PowerShell, dari folder projek, tetapkan URL dan secret bridge untuk sesi itu:

```powershell
$env:GAS_BRIDGE_URL = "URL_WEB_APP_ANDA"
$env:GAS_BRIDGE_SECRET = "SECRET_BRIDGE_ANDA"
```

5. Pastikan `npx wrangler login` telah dibuat dan D1 ID betul.
6. Jalankan `npm run migrate:drive` sekali sahaja. Skrip membaca manifest lama, memindahkan fail ke folder Google Drive private dan mengemas kini metadata sumber aktif serta template dalam D1.
7. Semak fail `private-cloudflare-migration/google-drive-migration-map.private.json`. Fail ini sensitif dan mesti kekal di komputer peribadi; `.gitignore` mengecualikannya.
8. Jangan jalankan skrip migrasi berulang kali tanpa menyemak peta migrasi kerana ia boleh menghasilkan salinan fail pendua dalam Drive.

## F. Had dan ujian

- Upload ERPT dihadkan kepada 8 MB setiap fail dan 16 MB untuk satu batch. Apps Script Bridge juga mempunyai had payload konservatif.
- Google Drive Free menggunakan ruang akaun Google (15 GB dikongsi dengan Gmail dan Google Photos) dan tertakluk kuota Apps Script.
- Pastikan folder Drive kekal private. Jangan gunakan Anyone with the link.
- Uji upload dan download PDF, DOCX, XLSX, ZIP, upload template, delete arkib dan eksport sebelum digunakan secara rasmi.
- Cloudflare Workers Free masih mempunyai had CPU. Parser PDF/Office, ZIP dan scrypt perlu diuji di Worker sebenar; perubahan storan tidak menghapuskan had CPU.
