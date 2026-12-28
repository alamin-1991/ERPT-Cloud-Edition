# Sistem Analisis RPT v1.2.63 — Cloud Edition

Sistem pengurusan Rancangan Pengajaran Tahunan (RPT) dengan aliran import PDF, Word, Excel dan CSV; semakan serta suntingan sumber; Bank RPT; Takwim; dan eksport.

Dokumentasi utama: [README](README.md) · [Laporan QA](QA_REPORT.md) · [Sejarah perubahan](CHANGELOG.md). Ketiga-tiga fail ini ialah salinan gabungan tunggal untuk sistem.


## Cloud Edition (Cloudflare)

Versi ini mempunyai adapter Cloudflare Workers + D1 + R2 tanpa mengubah aliran parser dan model data v1.2.63. Cara penyediaan GitHub public, import data lama, rahsia login, deployment dan semakan produksi diterangkan dalam [Panduan Migrasi Cloudflare](cloudflare/README.md). Laporan skop migrasi dan pengesahan data: [CLOUDFLARE_MIGRATION_REPORT.md](CLOUDFLARE_MIGRATION_REPORT.md).

**Keselamatan:** repo ini untuk kod sahaja. Jangan commit `local-db.json`, `auth-accounts.json`, `.env`, `.dev.vars`, `uploads/`, `exports/`, `private-cloudflare-migration/` atau backup data sekolah. Akaun Cloudflare dan Worker Secrets perlu disediakan sebelum deploy.

## Perubahan v1.2.51

Halaman Import RPT mempunyai ruang kerja dua kolum pada desktop: panel import di kiri dan matriks RPT sedia ada di kanan. Matriks menandakan status dengan `✓` (tersedia), `×` (tiada) dan `!` (perlu semak), serta memaparkan butiran melalui tooltip. Pada tablet dan telefon, panel import berada di atas matriks.

## Perubahan v1.2.52

- Semua subjek PDF standard: apabila satu minggu mengandungi beberapa blok pengajaran fizikal (ditandakan oleh permulaan semula kod Standard Kandungan dengan Standard Pembelajaran), setiap blok dijana sebagai baris/perjumpaan berasingan.
- Hanya kolum `MINGGU` digabung secara menegak. Kolum `TARIKH` diulang pada setiap baris perjumpaan; semua kolum kandungan dikekalkan berasingan.
- Laluan khas Bahasa Melayu dan Bahasa Inggeris kekal menggunakan pengesan baris masing-masing untuk mengelakkan tajuk terbalut menjadi perjumpaan palsu.
- Sains Tingkatan 1 KP2027 DOCX dan Sejarah Tingkatan 1 KP2027 DOCX tidak diubah. Sejarah PDF T2–T5 kekal bermula pada halaman fizikal 9 (indeks sifar 8), selepas halaman Takwim.
- Pembaikan diuji menggunakan jadual Sains Tingkatan 4 PDF yang menunjukkan dua blok SK dalam Minggu 2.

## Perubahan v1.2.54

- Membetulkan penjajaran baris perjumpaan kedua (dan seterusnya) dalam pratonton serta cetakan PDF standard. Baris sambungan hanya menggugurkan sel MINGGU; sel TARIKH kekal pada kolum kedua dan diulang bagi setiap perjumpaan.
- Menambah penanda khusus `standardPdfMeetingContinuation` dan helper bersama supaya pratonton aplikasi dan cetakan/PDF menggunakan aturan pengguguran sel yang sama.
- Jika sel TARIKH baris sambungan kosong akibat merge, pratonton memulihkan tarikh daripada baris pertama bagi minggu yang sama.
- Struktur kandungan lain, parser DOCX KP2027, laluan Bahasa Melayu/Bahasa Inggeris, Sains/Sejarah T1, PJPK, Takwim, Bank RPT dan database dikekalkan.


## Import PJPK daripada pakej DOCX T1–T5 v1.2.57

Pada halaman **Import RPT → Import berbilang RPT**, pilih ZIP `RPT_PJPK_DOCX_2027_Semua_Tingkatan.zip`. Sistem mengesan subjek PJPK, menetapkan Tingkatan `Auto / semua`, membaca lima dokumen DOCX Tingkatan 1–5 sebagai lima kumpulan sumber, dan mengabaikan dokumen Peralihan. Selepas pratonton, sahkan import; Bank RPT akan menerima satu sumber bagi setiap tingkatan. Gunakan tindakan **Jana semua RPT serentak** untuk membina lima RPT.

Profil DOCX PJPK mengekalkan header dan turutan 10 kolum sumber: `MINGGU`, `TARIKH`, `PERKARA`, `PJ / PK`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `AKTIVITI`, `BBM / EMK / KBAT`, `CATATAN`. Setiap baris/perjumpaan dikekalkan mengikut turutan DOCX. Baris cuti penggal tanpa nombor minggu ditandakan sebagai rekod kalendar supaya tidak menjadi minggu PdP berikutnya. Tahap kurikulum 2027 mengikuti pelaksanaan berperingkat: T1 KP2027, T2–T5 DSKP.

DOCX PJPK ini dipetakan kepada helaian template `PJPK TINGKATAN 1` hingga `PJPK TINGKATAN 5`; fail Peralihan tidak diimport.

## Pemasangan

1. Pasang Node.js versi yang disokong oleh `package.json`.
2. Jalankan `INSTALL_DEPENDENCIES.bat`.
3. Jalankan `RUN_WEBAPP.bat`.
4. Buka alamat localhost yang dipaparkan oleh aplikasi.

Arahan pembangunan:

```powershell
npm run check
npm test
npm run build
npm start
```

Sebelum menaik taraf, sandarkan `server/data/local-db.json`, `uploads/`, `exports/` jika digunakan dan `.env`. Semua panduan naik taraf versi terdahulu telah digabungkan dalam seksyen **Sejarah Panduan Naik Taraf** di bawah.


## Perubahan v1.2.55

- Pembetulan renderer pratonton dan cetakan untuk PDF standard: metadata merge lama yang menyenaraikan TARIKH atau kolum kandungan tidak lagi dibenarkan. Hanya kolum MINGGU menerima `rowSpan`.
- Baris perjumpaan kedua/ketiga diselaraskan semula dengan mengenal pasti baris sambungan berdasarkan MINGGU kosong, tarikh yang sama dan kandungan PdP. TARIKH diulang; jika metadata lama pernah mengosongkannya, tarikh dipulihkan daripada baris perjumpaan pertama.
- Paparan baris program/cuti PDF standard turut menggunakan sel MINGGU dan TARIKH berasingan sebelum sel kandungan yang digabung.
- Laluan eksport XLSX PDF standard kekal menggunakan kaedah yang sama seperti output Sains: tulis setiap perjumpaan pada baris fizikal tersendiri dan gabungkan lajur A (MINGGU) sahaja.
- Laluan DOCX KP2027, subjek Bahasa Melayu/Bahasa Inggeris, PJPK, parser, Takwim, Bank RPT dan database tidak diubah.

## Eksport Word (.docx) v1.2.57

Pada Paparan RPT, gunakan ikon **Muat Turun Word**. Dokumen Word menggunakan orientasi A4 landskap dan susun atur visual seperti Cetak/PDF, tetapi jadual dan teks boleh disunting. Kandungan, kolum dan baris dijana daripada preview RPT yang sama seperti eksport Excel. Jika takwim sasaran tersedia, halaman Takwim turut dimasukkan.


## Pembaikan v1.2.58 — Penjajaran perjumpaan kedua PJPK

- Memperbetulkan pratonton PJPK supaya baris perjumpaan kedua menandakan sel `MINGGU` dan `TARIKH` sebagai sel sambungan sebenar. Placeholder kosong tidak lagi ditambah semula selepas sel `rowSpan` yang telah digabungkan.
- Hanya dua sel pertama (MINGGU dan TARIKH) digabung mengikut struktur helaian PJPK. `PERKARA`, `PJ / PK`, `TAJUK`, SK, SP, AKTIVITI, BBM/EMK/KBAT dan CATATAN kekal pada kedudukan masing-masing.
- Metadata sambungan yang sama digunakan oleh eksport DOCX supaya baris kedua dalam Word tidak berganjak.
- Pembaikan khusus pada renderer PJPK; parser DOCX, rekod sumber, header sepuluh kolum, template, Bank RPT dan subjek lain tidak diubah.


## Padam semua arkib sumber — v1.2.59

Halaman **Backup & Data** kini menyediakan tindakan `Padam semua arkib (n)`. Tindakan memerlukan dua langkah pengesahan: dialog amaran dan frasa tepat `PADAM SEMUA ARKIB`. Server turut menyemak bilangan arkib semasa berbanding bilangan yang dipaparkan supaya arkib baharu tidak terpadam akibat senarai lapuk.

Tindakan ini memadam metadata arkib dan rekod ekstrak yang terikat kepada sumber, serta fail asal dalam storan tempatan. Bagi Google Drive Bridge, fail asal yang mempunyai ID Drive akan dipindahkan ke tong sampah. Ia **tidak** memadam RPT yang telah dijana/disimpan dalam Bank RPT, pelan janaan, Takwim, tetapan atau log aktiviti. Gunakan backup JSON sebelum tindakan pukal.

## Versi pakej dan ujian (v1.2.61)

Versi v1.2.61 ialah kemasan dokumentasi dan penyelarasan nombor versi. Tiada parser, template sekolah, struktur database atau rekod RPT dirombak untuk versi ini.

### Keperluan

- Windows 11 64-bit.
- Node.js 22.12 atau lebih baharu.
- npm yang dipasang bersama Node.js.
- Sambungan Internet ketika memasang atau memasang semula dependency.

### Pemasangan / ujian pada Windows

1. Ekstrak ZIP ke folder baharu; jangan ekstrak menindih folder operasi lama.
2. Sandarkan dan kekalkan `server/data/local-db.json`, `uploads/`, `exports/` jika diperlukan, serta `.env`.
3. Jalankan `INSTALL_DEPENDENCIES.bat` untuk memasang dependency berpandukan `package-lock.json`.
4. Jalankan `RUN_WEBAPP.bat` dan buka alamat localhost yang dipaparkan.
5. Jalankan ujian semakan melalui Terminal VS Code:

```powershell
npm run check
npm test
npm run build
```

### Data dan keselamatan

- `server/data/local-db.json`, `.env`, `uploads/` dan `exports/` ialah data/konfigurasi peribadi. Jangan kongsi ZIP operasi yang mengandungi rahsia atau data sekolah.
- `.env.example` ialah templat konfigurasi. Jangan gantikan `.env` sedia ada tanpa sandaran.
- `node_modules/` dikekalkan dalam pakej ujian Windows ini. Jika dependency perlu dipasang semula, gunakan `INSTALL_DEPENDENCIES.bat`.
- Jalankan sistem pada localhost sahaja sehingga autentikasi semua laluan API dan konfigurasi akses rangkaian disahkan.

### Nota ujian pada persekitaran audit

Ujian semasa konsolidasi: `npm run check` lulus; `npm test` menghasilkan 304 lulus dan 2 gagal daripada 306 kes. Kedua-dua kegagalan ialah ujian pemetaan cuti PDF tahun sama pada `tests/standard-pdf-source-holidays.test.js`. Build Vite tidak dapat disahkan dalam Linux audit kerana folder `node_modules` di dalam pakej mempunyai native binding Windows; ujian build perlu dibuat pada Windows selepas pemasangan dependency.


---

# Sejarah Panduan Naik Taraf

Bahagian ini menggabungkan panduan lama sebagai rekod sejarah. Untuk pemasangan semasa, ikut arahan dalam bahagian **Versi pakej dan ujian (v1.2.61)**. Arahan lama yang menyebut salin-tindih fail hanya terpakai pada versi yang dinyatakan dan tidak patut digunakan untuk naik taraf baharu tanpa semakan.


## v1.2.31 — Naik taraf Sistem Analisis RPT ke v1.2.31

## Tujuan versi

Versi ini dibina semula daripada baseline v1.2.26 kerana ralat merged-cell bermula selepas pengembangan output Bahasa Inggeris diperkenalkan dalam v1.2.27.

## Pemasangan selamat (Windows 11)

1. Hentikan server sedia ada dengan `Ctrl + C`.
2. Salin keseluruhan folder projek semasa sebagai backup.
3. Ekstrak ZIP v1.2.31 ke folder baharu. Jangan ekstrak menindih folder lama.
4. Dari folder lama, salin data pengguna yang diperlukan ke folder baharu selepas membuat backup:
   - `server/data/local-db.json` (jika menggunakan Local JSON Store)
   - fail konfigurasi `.env` (jika ada)
   - fail sumber pengguna dalam `uploads/sources/`
   - template aktif pengguna jika bukan template asal dalam `templates/`
5. Jangan salin `node_modules` daripada folder lama.
6. Jalankan `INSTALL_DEPENDENCIES.bat` atau `npm install`.
7. Jalankan `RUN_WEBAPP.bat` atau `npm run dev`.
8. Buka alamat localhost yang dipaparkan oleh aplikasi.

## Apa yang berubah

- Sumber kod dan pemetaan umum kembali kepada baseline v1.2.26.
- Output Bahasa Inggeris dibina pada worksheet baharu yang menyalin gaya template tanpa mewarisi merge baris data lama.
- Setiap rekod kemahiran Bahasa Inggeris menjadi satu baris; Minggu dan Tarikh di-merge menegak sekali sahaja selepas semua baris ditulis.
- Pengurusan cuti tahun sumber/tahun sasaran dan pemulihan minggu cuti takwim sasaran dikekalkan.
- Laluan PJPK dan subjek lain tidak menggunakan pembinaan worksheet Bahasa Inggeris.

## Ujian yang tersedia

Rujuk bahagian **Versi 1.2.31** dalam `QA_REPORT.md`. Ujian penuh Vite/ExcelJS runtime perlu dibuat selepas `npm ci` pada komputer Windows.

## Perlindungan data

Pakej ZIP tidak mengandungi `local-db.json`, `.env` atau fail sumber pengguna. Jangan padam folder projek lama sehingga anda mengesahkan Bank RPT serta fail sumber boleh dibuka dalam versi baharu.


## v1.2.32 — Nota Pembaharuan v1.2.32

Versi ini hanya membuang teks pilihan yang ditandakan pada output template. Rupa bentuk, jadual, warna, lebar kolum, tajuk, nombor tahun utama, maklumat sekolah, tandatangan dan fungsi sedia ada dikekalkan.

Untuk pemasangan semasa, ikut arahan v1.2.61 di bahagian awal `README.md`. Nota ini dikekalkan sebagai sejarah; jangan gunakan pautan/pakej naik taraf versi lama. Jangan gantikan atau padam database dan fail sumber lama.


## v1.2.36 — Panduan Naik Taraf — v1.2.36

## Tujuan versi

Memulihkan pembacaan PDF buku RPT standard yang mempunyai halaman pengenalan pada halaman 1–8 dan jadual RPT bermula pada halaman 9. Parser mencari header jadual sebenar mulai halaman 9, menyokong header Bahasa Melayu dan Bahasa Inggeris, serta mengekalkan keserasian PDF lapan kolum terdahulu.

## Naik taraf dengan selamat pada Windows 11

1. Tutup WebApp yang sedang berjalan.
2. Salin keseluruhan folder projek semasa sebagai backup.
3. Pastikan backup merangkumi `server/data/local-db.json`, `uploads/`, `exports/` jika diperlukan, dan fail `.env`.
4. Ekstrak ZIP v1.2.36 ke folder projek baharu. Jangan ekstrak menindih folder versi lama.
5. Salin fail data pengguna daripada backup ke lokasi sepadan dalam folder baharu. Kekalkan `.env` lama; jangan gunakan `.env.example` untuk menggantikan konfigurasi sebenar.
6. Buka terminal VS Code pada folder baharu dan jalankan:

```bash
npm install
npm run check
npm test
npm run build
```

7. Jalankan `RUN_WEBAPP.bat` selepas arahan pemasangan dan ujian berjaya.
8. Import satu PDF contoh dahulu dan semak halaman mula, header, minggu, SK, SP, objektif, aktiviti serta catatan sebelum menyimpan ke Bank RPT.

## Perkara yang perlu disahkan

- PDF Bahasa Melayu (contoh Bahasa Melayu Tingkatan 2).
- PDF Bahasa Inggeris (contoh English Tingkatan 2 atau Additional Mathematics Tingkatan 4).
- PDF sains (contoh Biologi, Fizik atau Kimia Tingkatan 4).
- Halaman 1–8 tidak masuk sebagai rekod pengajaran.
- Parser mengesan header bermula halaman 9; jika header tiada pada halaman 9, ia terus mencari halaman berikutnya.
- Halaman 8 PDF ialah Takwim sumber sahaja. Takwim sasaran untuk penjanaan RPT tetap datang daripada modul Takwim yang diimport ke dalam sistem.

## Perlindungan data dan modul

Pakej kod tidak mengandungi `local-db.json`, fail `.env` pengguna atau PDF sumber yang dimuat naik. Perubahan kod hanya menyentuh laluan PDF dalam `server/services/file-parser.js`, `server/services/standard-rpt-pdf.js`, ujian PDF dan dokumentasi. Parser DOCX, XLSX, CSV, PJPK, KP2027, template dan Bank RPT tidak diubah.


## v1.2.37 — Naik Taraf v1.2.37

1. Buat salinan keselamatan folder projek semasa, khususnya `server/data/local-db.json`, `.env`, `uploads/sources/` dan `templates/active-template.xlsx` jika digunakan.
2. Ekstrak pakej v1.2.37 ke folder projek baharu.
3. Salin data setempat daripada backup ke folder baharu tanpa menimpa kod.
4. Jalankan `npm install`.
5. Jalankan `npm run check`, `npm test` dan `npm run build`.
6. Uji import PDF English (contoh RPT 2027 ENGLISH Tingkatan 2), DOCX English, PDF Biologi/Bahasa Melayu dan PJPK.

Jangkaan: English PDF/DOCX menggunakan header Bahasa Inggeris; subjek lain kekal menggunakan template masing-masing.


## v1.2.38 — Naik Taraf v1.2.38 — English PDF Skill Rows

## Skop pembaikan

Khusus untuk PDF RPT Bahasa Inggeris / English Tingkatan 2–5 dalam format buku RPT sekolah 2027.

- Setiap kemahiran dalam lajur THEME / TOPIC (Listening, Speaking, Reading, Writing, Literature in Action dan Language Awareness) menjadi satu rekod/baris berasingan.
- CONTENT STANDARD, LEARNING STANDARD, OBJECTIVES, SUGGESTED ACTIVITIES dan NOTES dikekalkan pada baris kemahiran yang sama.
- Baris teks yang bersambung kerana pembalutan perkataan (wrapped lines) terus ditambah kepada kemahiran semasa sehingga label kemahiran seterusnya bermula.
- WEEK dan DATES diwarisi oleh semua rekod kemahiran dalam minggu berkenaan.
- Pemisahan diaktifkan hanya apabila subjek import ialah English / Bahasa Inggeris.

## Tidak diubah

- PDF Bahasa Melayu dan subjek lain.
- Laluan DOCX/XLSX Bahasa Inggeris.
- Parser PJPK, DSKP/KP2027 subjek lain, Takwim, cuti, editor dan eksport CSV ePBD.

## Ujian

Ujian fokus termasuk pemisahan enam kemahiran, kesinambungan teks berbalut dan regresi bukan-English.


## v1.2.39 — Naik Taraf v1.2.39 — English PDF Week 6 Holiday Mapping

## Apa yang dibaiki

Untuk PDF English/Bahasa Inggeris format buku RPT sekolah 2027:

1. Parser mengenali baris tarikh tanpa nombor minggu yang mengandungi label seperti `MOE Additional Holiday (Tahun Baharu Cina)`.
2. Baris tersebut disimpan sebagai cuti sumber dan tidak diproses sebagai kandungan PdP.
3. Jika PDF English menggunakan tahun yang sama dengan Takwim, minggu cuti penuh dijana daripada Takwim sasaran. Label cuti daripada PDF sumber digabungkan dengan catatan Takwim pada minggu yang sama.
4. Kandungan PdP bertarikh `15/02 – 19/02` dipadankan kepada Minggu 7 Takwim; Minggu 6 kekal sebagai cuti.
5. Susunan skill English sedia ada kekal: Listening, Speaking, Reading, Writing, Literature in Action dan Language Awareness berada pada baris masing-masing.

## Tidak diubah

- Bahasa Melayu dan PDF subjek lain.
- DOCX/XLSX Bahasa Inggeris.
- PJPK Tingkatan 1–5.
- Template PJPK, template subjek biasa dan template English.
- Parser halaman 9, Takwim, Bank RPT, storage dan CSV ePBD.

## Pemasangan

1. Ekstrak ZIP ke folder baharu.
2. Backup `local-db.json`, `.env` dan `uploads/sources/` daripada folder kerja semasa.
3. Pasang dependency (`npm install`) dan jalankan `npm run check` serta `npm test`.
4. Uji PDF English Tingkatan 2–5, khususnya baris cuti 08/02–12/02 dan PdP 15/02–19/02.

Jangan padam database atau folder versi terdahulu sebelum import, pratonton, simpan dan eksport diuji pada komputer Windows.


## v1.2.40 — Naik taraf Sistem Analisis RPT v1.2.40

## Skop

Versi ini membaiki satu ralat JavaScript pada laluan paparan/eksport PDF standard bagi subjek bukan Bahasa Inggeris:

`termBreakLabel is not defined`

Punca: `template-exporter.js` mengimport `formatRPTTermBreakLabel` tetapi satu lokasi memanggil nama `termBreakLabel` yang tidak wujud.

## Pemasangan

1. Hentikan server lama dengan `Ctrl+C`.
2. Buat salinan sandaran folder projek.
3. Ekstrak ZIP v1.2.40 ke folder baharu.
4. Salin `server/data/local-db.json`, `.env` dan kandungan `uploads/sources/` daripada projek lama ke lokasi yang sama dalam folder baharu, jika digunakan.
5. Jalankan `INSTALL_DEPENDENCIES.bat`.
6. Jalankan `RUN_WEBAPP.bat`.
7. Buka aplikasi dan tekan `Ctrl+F5`.
8. Buka semula RPT DSKP yang sebelum ini gagal.

Jangan padam projek lama atau database asal sehingga pengujian selesai.

## Perubahan yang tidak dibuat

- Tiada parser diubah.
- Tiada template diubah.
- English PDF/DOCX dan pemisahan kemahiran tidak diubah.
- PJPK T1–T5 tidak diubah.
- Takwim, Bank RPT, struktur database dan data sumber tidak diubah.


## v1.2.41 — Naik taraf ke Sistem Analisis RPT v1.2.41

1. Hentikan server semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek.
3. Ekstrak ZIP v1.2.41 ke folder baharu.
4. Jika digunakan, salin salinan data daripada projek lama ke folder baharu:
   - `server/data/local-db.json`
   - semua fail dalam `uploads/sources/`
   - `.env`
5. Jangan padam folder projek lama atau pangkalan data asal.
6. Jalankan `INSTALL_DEPENDENCIES.bat` dan kemudian `RUN_WEBAPP.bat`.
7. Buka aplikasi dan tekan `Ctrl + F5`.

## Ujian disyorkan

- PDF Bahasa Melayu T2, T3, T4 dan T5: semak satu minggu dengan beberapa aspek; setiap aspek perlu menjadi baris berasingan dan tajuk yang terbalut (contohnya “mendengar dan bertutur”) tidak boleh menjadi baris tambahan.
- PDF Geografi/Kimia/Matematik/Perniagaan/Prinsip Perakaunan: pastikan MINGGU dan TARIKH menjadi dua kolum.
- Word Bahasa Melayu DSKP (jika ada): guna header BM DSKP yang sama.
- Word Bahasa Melayu T1 KP2027: pastikan header KEMAHIRAN/SK/SP/CATATAN khas KP2027 kekal.
- English dan PJPK: pastikan profil masing-masing masih digunakan.

Nota: Ujian penuh runtime ExcelJS/Vite perlu dibuat selepas `npm install` pada komputer Windows. Jangan import semula atau padam Bank RPT semata-mata untuk menguji versi ini.


## v1.2.42 — Naik taraf ke Sistem Analisis RPT v1.2.42

1. Hentikan server semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek sedia ada.
3. Ekstrak ZIP v1.2.42 ke folder baharu.
4. Jika digunakan, salin data daripada projek lama ke folder baharu:
   - `server/data/local-db.json`
   - semua fail dalam `uploads/sources/`
   - `.env`
5. Jangan padam folder projek lama atau pangkalan data asal.
6. Jalankan `INSTALL_DEPENDENCIES.bat` dan kemudian `RUN_WEBAPP.bat`.
7. Buka aplikasi dan tekan `Ctrl + F5`.

## Ujian khusus yang disyorkan

1. Import `RPT_Bahasa_Melayu_Tingkatan_1_KP2027_Kump_B.docx` sebagai Bahasa Melayu, Tingkatan 1, KP2027.
2. Semak Minggu 2: `1.0 MENDENGAR`, `2.0 BERTUTUR`, `3.0 MEMBACA` dan `4.0 MENULIS` mesti muncul sebagai empat baris berasingan.
3. Pastikan MINGGU dan TARIKH dipaparkan dalam kolum berasingan.
4. Semak Minggu 1 Orientasi dan Minggu 6 cuti kekal.
5. Simpan, buka semula dan semak pratonton serta eksport.
6. Uji satu PDF BM Tingkatan 2–5 sedia ada untuk memastikan laluan PDF tidak berubah.

Jangan import semula semua sumber atau padam Bank RPT untuk ujian ini. Gunakan salinan folder dan database yang telah disandarkan.

## Skop v1.2.42

Pembaikan khusus pada profil DOCX Bahasa Melayu Tingkatan 1 KP2027. Tiada perubahan pada parser PDF BM T2–T5, English, PJPK, subjek lain, Takwim atau database.

## Batasan pengesahan

Ujian Node dan `npm run check` dijalankan. Build Vite dan eksport ExcelJS sebenar perlu disahkan pada Windows selepas pemasangan dependency.


## v1.2.43 — Naik taraf ke Sistem Analisis RPT v1.2.43

1. Hentikan server semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek sedia ada.
3. Ekstrak ZIP v1.2.43 ke folder baharu.
4. Salin data pengguna daripada projek lama jika diperlukan: `server/data/local-db.json`, fail dalam `uploads/sources/`, template tersuai dan `.env`.
5. Jangan padam folder projek lama atau pangkalan data asal.
6. Jalankan `INSTALL_DEPENDENCIES.bat` dan kemudian `RUN_WEBAPP.bat`.
7. Buka aplikasi dan tekan `Ctrl + F5`.

## Ujian penerimaan khusus Sains

1. Import satu PDF Sains Tingkatan 4 sebagai Sains, Tingkatan 4, KSSM.
2. Semak Minggu 2: `1.1 Peralatan perlindungan diri` dan `1.2 Pembuangan bahan sisa` mesti menjadi dua rekod dengan MINGGU/TARIKH yang sama.
3. Semak Minggu 9, 17, 25 dan 33; kedua-dua blok Standard Kandungan mesti kekal berasingan.
4. Semak Tingkatan 2, 3 dan 5; satu blok dalam sumber mesti kekal satu rekod, tidak ditambah perjumpaan rekaan.
5. Pastikan beberapa SP dalam SK yang sama masih kekal dalam rekod yang sama.
6. Semak simpan/buka semula Bank RPT, pratonton, eksport Excel dan cetakan/PDF.
7. Jalankan ujian regresi untuk Sains Tingkatan 1 KP2027 DOCX dan sekurang-kurangnya satu fail subjek bukan Sains.

Jangan import semula semua sumber atau padam Bank RPT semata-mata untuk ujian ini. Gunakan salinan folder dan database yang telah disandarkan.


## v1.2.44 — Naik taraf ke Sistem Analisis RPT v1.2.44

1. Hentikan server semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek sedia ada, termasuk `server/data/local-db.json`, `uploads/`, `templates/` dan `.env`.
3. Ekstrak ZIP v1.2.44 ke folder baharu. Jangan ekstrak menindih folder versi lama.
4. Jika mahu meneruskan data lama, salin database, fail sumber dan `.env` daripada backup ke folder baharu.
5. Jalankan `INSTALL_DEPENDENCIES.bat` jika dependency belum dipasang.
6. Jalankan `RUN_WEBAPP.bat`.
7. Import semula atau jana semula **Sains Tingkatan 1 KP2027 daripada DOCX** dalam salinan ujian dan semak Minggu 5. Dua rekod sumber mesti muncul sebagai dua baris kandungan berasingan; MINGGU 5 dan TARIKH dikongsi melalui sel menegak.
8. Semak Minggu 7 juga: `1.4 Penggunaan Alat Pengukur dan Ralat` dan `1.5 Langkah dalam Penyiasatan Saintifik` perlu menjadi dua baris berasingan.
9. Pastikan label BIDANG `1.0 PENGENALAN SAINS` diwarisi pada baris kedua, dan CATATAN tidak digandakan jika ia satu sel gabungan asal.

## Skop

Pembaikan hanya untuk subjek Sains, Tingkatan 1, framework KP2027, format DOCX. Sains Tingkatan 2–5 PDF kekal pada laluan v1.2.42. Bahasa Melayu, Bahasa Inggeris, PJPK, subjek lain, Takwim, Bank RPT dan database tidak diubah.

**Nota:** pakej ini dibina semula daripada asas projek v1.2.42 yang dibekalkan. Pembaikan PDF Sains Tingkatan 2–5 yang pernah dimasukkan dalam pakej v1.2.43 terdahulu tidak dibawa ke pakej ini kerana skop sebenar yang diminta ialah Sains Tingkatan 1 sahaja.


## v1.2.45 — Naik taraf Sistem Analisis RPT v1.2.45

1. Hentikan server semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek, termasuk `server/data`, `uploads`, `templates`, `exports` dan `.env`.
3. Ekstrak ZIP v1.2.45 ke folder baharu. Jangan ekstrak menindih folder lama.
4. Salin data daripada salinan sandaran ke folder baharu jika diperlukan. Jangan padam atau gantikan database asal tanpa sandaran.
5. Jalankan `INSTALL_DEPENDENCIES.bat` jika dependency belum dipasang.
6. Jalankan `RUN_WEBAPP.bat` dan muat semula aplikasi dengan `Ctrl + F5`.

## Ujian penerimaan khusus

1. Jana semula RPT Sains Tingkatan 1 daripada DOCX KP2027.
2. Semak Minggu 5: dua rekod kandungan mesti berada pada dua baris fizikal. Garisan mendatar kelihatan antara BIDANG/SUBBIDANG/SP/AKTIVITI/EMK dan BBM.
3. Semak Minggu 7: dua rekod juga dipaparkan dengan garisan pemisah yang sama.
4. MINGGU dan TARIKH kekal digabung menegak bagi dua perjumpaan dalam minggu tersebut.
5. CATATAN hanya digabung apabila sumber Word memang menandakan sel itu sebagai sel menegak yang dikongsi.
6. Uji satu RPT subjek lain dan satu Sains Tingkatan 2–5 untuk memastikan format asalnya tidak berubah.

Perubahan v1.2.45 membaiki persembahan baris template/preview. Parser sumber yang telah betul dalam v1.2.44 tidak diubah.


## v1.2.46 — Naik Taraf v1.2.46 — Sains Tingkatan 1 KP2027 DOCX

## Skop

Pembaikan khusus paparan dua perjumpaan bagi **Sains Tingkatan 1 KP2027 yang diimport daripada DOCX**.

## Bentuk output yang dikehendaki

- Setiap perjumpaan mempunyai baris fizikal sendiri.
- Kolum BIDANG/TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN, AKTIVITI dan EMK/BBM dipisahkan antara perjumpaan.
- MINGGU dan TARIKH digabung menegak untuk minggu yang mempunyai lebih daripada satu perjumpaan.
- CATATAN sahaja dikekalkan sebagai satu sel gabungan menegak apabila metadata DOCX mengesahkan sel asal dikongsi. Kandungan catatan dipaparkan sekali dalam kotak tersebut.
- Minggu yang hanya mempunyai satu perjumpaan kekal satu baris.

## Punca pembetulan

Laluan khas Sains T1 perlu mengenal pasti nama subjek `Sains` atau `Sains Tingkatan 1`, Tingkatan 1, kerangka KP2027 dan sumber Word DOCX. Pengenalan format sumber diperluas untuk menerima kedua-dua penanda DOCX standard dan DOCX KP2027 profile. Pratonton aplikasi juga meletakkan border atas secara terus pada setiap sel kandungan baris perjumpaan kedua, bukan bergantung pada cascade CSS sahaja.

## Langkah pemasangan

1. Tutup aplikasi.
2. Buat salinan sandaran folder projek, `.env`, `server/data`, `uploads`, `templates` dan database/storan sedia ada.
3. Ekstrak ZIP v1.2.46 ke folder baharu.
4. Salin `.env` lama ke folder baharu jika projek menggunakannya. Jangan salin atau gantikan database dengan fail kosong.
5. Jalankan `npm install` jika dependency belum tersedia.
6. Jalankan `npm run check` dan `npm test`.
7. Jalankan aplikasi dan buka Bank RPT Sains Tingkatan 1 untuk jana semula pratonton daripada sumber DOCX asal.

## Perhatian

Jangan import semula fail sumber sebagai dokumen baharu jika rekod asal masih wujud dan anda hanya mahu menguji paparan. Gunakan fungsi jana semula/kemas kini sumber sedia ada jika tersedia.


## v1.2.47 — Naik taraf Sistem Analisis RPT v1.2.47

## Tujuan

Membaiki kebolehgunaan halaman Paparan RPT. Bar tindakan kini kekal kelihatan di bawah header navigasi apabila pengguna menatal dokumen panjang. Butang menggunakan ikon dengan tooltip nama tindakan.

## Cara naik taraf pada Windows 11

1. Hentikan aplikasi semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek, termasuk `server/data`, `uploads`, `templates` dan `.env`.
3. Ekstrak ZIP v1.2.47 ke folder projek baharu. Jangan ekstrak menindih folder lama.
4. Salin database `server/data/local-db.json`, fail sumber dalam `uploads/` dan `.env` daripada sandaran ke lokasi sepadan dalam folder baharu. Jangan gantikan `.env` dengan `.env.example`.
5. Jalankan `INSTALL_DEPENDENCIES.bat` jika dependency belum dipasang.
6. Jalankan `RUN_WEBAPP.bat` dan buka aplikasi.
7. Buka Bank RPT, pilih mana-mana dokumen, kemudian scroll ke bawah. Bar tindakan sepatutnya kekal di bawah navigasi utama.
8. Halakan penuding ke setiap ikon untuk melihat nama tindakan. Cuba juga fokus dengan papan kekunci (Tab).

## Skop

- Perubahan hanya pada UI halaman Paparan RPT, versi health endpoint dan dokumentasi.
- Semua tindakan masih menjalankan fungsi asal.
- Parser PDF/DOCX/XLSX/CSV, output RPT, Sains Tingkatan 1 dua perjumpaan, subjek lain, Takwim, template sekolah, Bank RPT dan database tidak diubah.


## v1.2.48 — Naik taraf ke Sistem Analisis RPT v1.2.48

1. Hentikan server lama dengan `Ctrl + C`.
2. Backup keseluruhan folder projek, khususnya `server/data/local-db.json`, `uploads/`, `templates/` dan `.env`.
3. Ekstrak ZIP v1.2.48 ke folder baharu; jangan timpa folder versi lama.
4. Salin data pengguna dan `.env` daripada backup ke folder baharu. Kekalkan template Excel terbina dalam.
5. Jalankan `INSTALL_DEPENDENCIES.bat`, kemudian `RUN_WEBAPP.bat`.
6. Pastikan aplikasi dibuka pada komputer yang sama melalui localhost.

## Perubahan paparan
- Menu utama Eksport telah dibuang. Gunakan butang eksport dalam Paparan RPT di Bank RPT.
- Menu Template Sekolah telah dibuang. Template terbina dalam kekal digunakan secara automatik.
- Backup & Data boleh dibuka tanpa kata laluan dalam mod pembangunan localhost.

## Had akses sementara
Akses tanpa login hanya diaktifkan apabila server bind kepada `127.0.0.1`, `localhost` atau `::1`, storan `local` aktif dan `NODE_ENV` bukan `production`. Host rangkaian seperti `0.0.0.0` serta production tetap memerlukan sesi pentadbir. Jangan expose port aplikasi ke rangkaian sebelum sistem login baharu siap.

## Ujian selepas pemasangan
- Menu utama hanya memaparkan Dashboard, Takwim, Bank RPT dan Tetapan.
- Submenu Tetapan hanya memaparkan Tetapan Sistem dan Backup & Data.
- Backup & Data memaparkan arkib sumber, log aktiviti dan butang muat turun backup.
- Butang eksport Excel, CSV RPT, CSV ePBD dan Cetak/PDF kekal pada Paparan RPT.
- Pastikan data Bank RPT sedia ada masih dipaparkan.


## v1.2.49 — Naik taraf ke Sistem Analisis RPT v1.2.49

1. Hentikan server semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek, terutamanya `server/data/local-db.json`, `uploads/`, `exports/` (jika digunakan) dan `.env`.
3. Ekstrak ZIP v1.2.49 ke folder baharu; jangan timpa folder versi lama.
4. Salin database, `uploads/` dan `.env` daripada backup ke lokasi sepadan dalam folder baharu. Jangan gantikan template terbina dalam.
5. Jalankan `INSTALL_DEPENDENCIES.bat`, kemudian `RUN_WEBAPP.bat`.
6. Buka halaman Import RPT. Jadual `Senarai RPT sedia ada mengikut subjek dan tingkatan` berada di dalam panel import berbilang fail, di bawah pilihan Tahun Sasaran/Takwim.
7. Uji tahun sasaran yang mempunyai RPT sedia ada dan pastikan sel memaparkan `Ada RPT`. Uji tahun yang belum mempunyai RPT dan pastikan sel memaparkan `Belum ada`.
8. Semak sel `Semak` sekiranya lebih daripada satu RPT wujud untuk subjek, tingkatan dan tahun sasaran yang sama.

## Nota status

Jadual membaca RPT yang telah dijana dan disimpan dalam Bank RPT. Fail sumber yang hanya diimport/diarkibkan tetapi belum dijana tidak dikira sebagai RPT sedia ada. Status jadual berubah apabila tahun sasaran import pukal ditukar.

Tiada migrasi atau perubahan database diperlukan. Jangan padam folder projek lama sehingga import, Bank RPT dan eksport versi baharu disahkan.


## v1.2.50 — Naik taraf ke Sistem Analisis RPT v1.2.50

1. Hentikan aplikasi semasa dengan `Ctrl + C`.
2. Buat salinan sandaran folder projek. Pastikan `server/data/local-db.json`, `uploads/`, `exports/` (jika digunakan) dan `.env` disimpan.
3. Ekstrak ZIP v1.2.50 ke folder baharu. Jangan ekstrak menindih folder versi lama.
4. Salin database, `uploads/` dan `.env` daripada backup ke lokasi sepadan dalam folder baharu. Kekalkan template sekolah terbina dalam.
5. Jalankan `INSTALL_DEPENDENCIES.bat`, kemudian `RUN_WEBAPP.bat`.
6. Dalam Import RPT, uji DOCX `RPT_Sejarah_Tingkatan_1_KP2027_Kump_B.docx` dengan Mata Pelajaran `Sejarah`, Tingkatan `1`, dan framework `KP2027`.
7. Semak Minggu 2, 8 dan 9: setiap perjumpaan mesti muncul sebagai baris berasingan. MINGGU/TARIKH dan CATATAN dikongsi mengikut merge DOCX asal.
8. Uji PDF Sejarah Tingkatan 2, 3, 4 dan 5. Header jadual RPT dikesan bermula halaman fizikal 9. Halaman fizikal 8 ialah Takwim dan tidak boleh masuk sebagai rekod PdP.
9. Semak output RPT: `MINGGU` dan `TARIKH` mesti menjadi dua kolum berasingan; kolum Tema/Tajuk, SK, SP, Objektif, Aktiviti dan Catatan dikekalkan.
10. Selepas pengujian, pastikan fail subjek lain masih boleh diimport menggunakan laluan asal. Jangan padam database atau import semula semua sumber untuk ujian ini.

## Nota ujian
- Ujian fokus Sejarah: 5/5 lulus.
- Ujian regresi Sains T1 dan Sejarah T1: 12/12 lulus.
- `npm run check`: lulus.
- Suite penuh: 273 lulus, 2 gagal (ujian cuti PDF lama yang sama seperti baseline v1.2.49), 1 dilangkau kerana ExcelJS tidak dipasang dalam persekitaran audit.
- Build Vite dan eksport ExcelJS hujung-ke-hujung perlu disahkan pada Windows selepas pemasangan dependency.


## v1.2.51 — Naik taraf ke Sistem Analisis RPT v1.2.51

## Perubahan

Halaman Import RPT kini menggunakan susun atur dua bahagian pada desktop:

- **Kiri:** Import berbilang RPT, pratonton, simpan sumber dan import satu RPT.
- **Kanan:** Matriks RPT sedia ada mengikut subjek dan Tingkatan 1–5.

Simbol matriks:
- `✓` — RPT tersedia.
- `×` — RPT belum ada.
- `!` — perlu semak (lebih daripada satu RPT pada slot yang sama atau terdapat rekod kosong).

Arahkan penuding ke simbol untuk melihat status, bilangan RPT dan bilangan rekod. Matriks menggunakan tahun sasaran yang dipilih dalam panel import dan dikira daripada RPT yang disimpan dalam Bank RPT.

## Langkah naik taraf pada Windows 11

1. Hentikan aplikasi semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek, termasuk `server/data/local-db.json` jika wujud, `uploads/`, `exports/` dan `.env`.
3. Ekstrak ZIP v1.2.51 ke folder baharu. Jangan ekstrak menindih folder versi lama.
4. Salin database, `uploads/`, `exports/` (jika diperlukan) dan `.env` daripada backup ke folder versi baharu. Kekalkan template terbina dalam v1.2.51.
5. Jalankan `INSTALL_DEPENDENCIES.bat` jika dependency belum dipasang, kemudian `RUN_WEBAPP.bat`.
6. Buka halaman Import RPT dan semak bahawa panel import berada di kiri serta matriks RPT di kanan. Pada skrin kecil, panel import dipaparkan dahulu dan matriks di bawah.
7. Tukar tahun sasaran dan sahkan matriks bertukar mengikut tahun. Semak tooltip pada `✓`, `×` dan `!`.
8. Uji pratonton dan import fail tanpa mengesahkan/menjana RPT dahulu; status `✓` hanya dikira daripada RPT yang sudah disimpan dalam Bank RPT.
9. Jana satu kumpulan RPT dan kembali ke halaman Import RPT untuk mengesahkan matriks menggunakan data Bank RPT terkini.

## Perlindungan data dan skop

- Tiada migrasi atau perubahan format database.
- Tiada perubahan pada parser DOCX/PDF/XLSX/CSV, pemetaan subjek, Takwim, template sekolah terbina dalam, Bank RPT, eksport atau proses semakan.
- Pembaikan Sejarah T1–T5 dan semua pembaikan terdahulu dikekalkan.

## Pengesahan audit

- `npm run check`: lulus.
- JSX `App.jsx` diperiksa menggunakan parser TypeScript: lulus.
- Suite penuh: 274 lulus, 2 kegagalan lama berkaitan ujian cuti PDF, 1 ujian ExcelJS dilangkau.
- Build Vite dan eksport ExcelJS hujung-ke-hujung perlu disahkan pada Windows selepas dependency dipasang (`node_modules` tidak disertakan dalam ZIP).


## v1.2.52 — Panduan Naik Taraf — Sistem Analisis RPT v1.2.52

## Tujuan

Versi ini menambah pemisahan perjumpaan untuk semua PDF RPT standard yang mempunyai beberapa blok Standard Kandungan dalam minggu yang sama. Setiap blok menjadi baris pengajaran tersendiri; hanya MINGGU digabung, TARIKH diulang pada setiap baris.

## Naik taraf pada Windows 11

1. Hentikan aplikasi semasa (`Ctrl + C`).
2. Buat sandaran keseluruhan folder projek semasa. Pastikan sandaran merangkumi `server/data/local-db.json`, `uploads/`, `exports/` jika digunakan, dan `.env`.
3. Ekstrak ZIP v1.2.52 ke folder projek baharu. Jangan ekstrak menindih folder lama.
4. Salin fail data pengguna daripada sandaran ke lokasi sepadan dalam folder baharu. Kekalkan `.env` sedia ada; jangan gantikan dengan `.env.example`.
5. Jalankan `INSTALL_DEPENDENCIES.bat`.
6. Jalankan `npm run check` dan `npm test`.
7. Jalankan `RUN_WEBAPP.bat` dan buka aplikasi. Tekan `Ctrl + F5`.

## Ujian penerimaan dicadangkan

- Import PDF Sains Tingkatan 4 yang dibekalkan. Semak Minggu 2: `1.1 Peralatan perlindungan diri` dan `1.2 Pembuangan bahan sisa` mesti menjadi dua baris/perjumpaan.
- Pastikan kolum MINGGU sahaja bergabung menegak. Tarikh minggu mesti dipaparkan berulang pada setiap baris perjumpaan.
- Semak SK, SP, objektif, aktiviti dan catatan tidak bercampur antara dua perjumpaan.
- Uji PDF Sejarah Tingkatan 2–5: halaman fizikal 8 kekal sebagai Takwim, jadual RPT bermula pada halaman fizikal 9.
- Uji PDF Bahasa Melayu dan Bahasa Inggeris untuk memastikan tajuk terbalut tidak menghasilkan rekod palsu.
- Uji Sains Tingkatan 1 dan Sejarah Tingkatan 1 DOCX KP2027 untuk memastikan struktur dua perjumpaan sedia ada kekal.

## Skop perlindungan

Perubahan parser generik hanya digunakan pada PDF standard selain laluan khusus Bahasa Melayu dan Bahasa Inggeris. Tiada perubahan dibuat pada parser DOCX/XLSX/CSV, profil Sains T1 DOCX, profil Sejarah T1 DOCX, PJPK, Takwim, Bank RPT atau database.

## Catatan pengesahan

Ujian Node dijalankan. Build Vite dan eksport ExcelJS hujung-ke-hujung perlu disahkan pada Windows selepas pemasangan dependency.


## v1.2.53 — Panduan Naik Taraf — Sistem Analisis RPT v1.2.53

## Tujuan

Membaiki susunan kolum pada baris perjumpaan kedua dan seterusnya bagi semua subjek yang menggunakan PDF RPT standard. Hanya MINGGU digabung secara menegak. TARIKH kekal dalam kolum kedua dan diulang bagi setiap perjumpaan.

## Naik taraf pada Windows 11

1. Hentikan aplikasi semasa (`Ctrl + C`).
2. Buat sandaran keseluruhan folder projek. Pastikan sandaran merangkumi `server/data/local-db.json`, `uploads/`, `exports/` jika digunakan, dan `.env`.
3. Ekstrak ZIP v1.2.53 ke folder projek baharu. Jangan ekstrak menindih folder lama.
4. Salin data pengguna daripada sandaran ke lokasi sepadan dalam folder baharu. Kekalkan `.env` sedia ada.
5. Jalankan `INSTALL_DEPENDENCIES.bat`.
6. Jalankan `npm run check` dan `npm test`.
7. Jalankan `RUN_WEBAPP.bat` dan buka aplikasi. Tekan `Ctrl + F5`.

## Ujian penerimaan

1. Import PDF yang mempunyai dua blok SK dalam minggu sama, contohnya PDF Sains Tingkatan 4 atau PDF Kimia/Biologi Tingkatan 4.
2. Semak Minggu dengan dua perjumpaan: MINGGU digabung menegak; TARIKH muncul pada kolum kedua untuk kedua-dua baris.
3. Pastikan TAJUK/TEMA kekal pada kolum ketiga, SK kolum keempat, SP kolum kelima, dan seterusnya.
4. Semak pratonton dalam aplikasi dan Cetak/PDF. Eksport Excel juga perlu dibuka untuk pengesahan akhir selepas dependency dipasang.
5. Uji Sejarah PDF T2–T5, Bahasa Melayu/Inggeris, Sains T1 DOCX dan Sejarah T1 DOCX untuk regresi.

## Skop perlindungan

Pembaikan terhad kepada susunan sel sambungan dalam pratonton/cetakan PDF standard. Logik parser dan pemisahan perjumpaan, eksport data, Sains T1/Sejarah T1 DOCX, PDF Sejarah, PJPK, subjek lain, Takwim, Bank RPT dan database tidak diubah.


## v1.2.54 — Naik taraf Sistem Analisis RPT v1.2.54

1. Hentikan aplikasi semasa (`Ctrl + C`).
2. Sandarkan keseluruhan folder projek, khususnya `server/data/local-db.json`, `uploads/` dan `.env` jika wujud.
3. Ekstrak ZIP v1.2.54 ke folder baharu. Jangan ekstrak menindih folder lama.
4. Salin fail data pengguna dan `.env` daripada sandaran ke folder baharu jika digunakan.
5. Jalankan `INSTALL_DEPENDENCIES.bat`.
6. Jalankan `RUN_WEBAPP.bat` dan buka semula aplikasi dengan `Ctrl + F5`.

## Ujian penerimaan
- Buka RPT PDF Biologi atau Kimia yang mempunyai dua perjumpaan dalam satu minggu.
- Pastikan kolum MINGGU sahaja digabung menegak.
- Pastikan TARIKH kekal pada kolum kedua pada kedua-dua baris.
- Pastikan TEMA/TAJUK, SK, SP, objektif, aktiviti, EMK/BBM dan catatan berada pada kolum masing-masing.
- Semak pratonton aplikasi dan cetakan/PDF.
- Semak DOCX Sains T1 dan Sejarah T1 supaya merge asal tidak berubah.

Jangan padam atau import semula keseluruhan Bank RPT untuk ujian ini.


## v1.2.55 — Naik taraf ke Sistem Analisis RPT v1.2.55

1. Hentikan aplikasi semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek, termasuk `server/data/local-db.json`, `uploads/`, `exports/` jika digunakan, dan `.env`.
3. Ekstrak ZIP v1.2.55 ke folder baharu. Jangan ekstrak menindih folder lama.
4. Salin data pengguna daripada backup ke folder baharu. Jangan gantikan `.env` dengan `.env.example`.
5. Jalankan `INSTALL_DEPENDENCIES.bat` dan kemudian `RUN_WEBAPP.bat`.
6. Tekan `Ctrl + F5` selepas aplikasi dibuka.

## Ujian penerimaan

- Buka semula RPT Biologi Tingkatan 4 yang mempunyai perjumpaan kedua.
- Pastikan MINGGU digabung, tetapi TARIKH muncul dalam kolum kedua bagi setiap perjumpaan.
- Pastikan TEMA / TAJUK, SK, SP, OBJEKTIF, AKTIVITI, KOMPETENSI dan CATATAN berada pada kolum asal dan tidak berganjak.
- Semak baris program/orientasi dan cuti PDF standard supaya tarikh tidak direntangkan merentasi seluruh jadual.
- Uji Cetak/PDF dan Eksport Excel.
- Uji satu PDF Sains Tingkatan 4 yang telah digunakan sebelum ini untuk memastikan output kekal sama dan betul.

Jangan padam atau import semula database untuk memasang pembaikan ini. Pembaikan hanya pada normalisasi metadata pratonton dan paparan jadual.


## v1.2.56 — Naik taraf ke Sistem Analisis RPT v1.2.56

1. Hentikan aplikasi semasa dengan `Ctrl + C`.
2. Buat salinan sandaran keseluruhan folder projek, termasuk `server/data/local-db.json`, `uploads/`, `exports/` jika digunakan, dan `.env`.
3. Ekstrak ZIP v1.2.56 ke folder baharu. Jangan ekstrak menindih folder lama.
4. Salin data pengguna daripada backup ke folder baharu. Jangan gantikan `.env` dengan `.env.example`.
5. Jalankan `INSTALL_DEPENDENCIES.bat` dan kemudian `RUN_WEBAPP.bat`.
6. Buka Bank RPT, pilih satu RPT, kemudian klik ikon Word untuk memuat turun fail `.docx`.

## Ujian penerimaan

- Pastikan Word membuka fail tanpa amaran pemulihan dokumen.
- Semak orientasi halaman A4 landskap.
- Pastikan kulit hadapan, Takwim (jika tersedia), jadual RPT dan halaman pengesahan dipaparkan.
- Semak header jadual berulang apabila jadual bersambung ke halaman seterusnya.
- Untuk PDF yang mempunyai dua perjumpaan dalam satu minggu, hanya kolum MINGGU digabung. TARIKH dan semua kolum kandungan mesti kekal pada kedudukan masing-masing.
- Pastikan teks dalam jadual boleh disunting dalam Microsoft Word.
- Uji sekali lagi eksport Excel dan Cetak/PDF untuk memastikan fungsi sedia ada tidak terjejas.

## Skop

Versi ini menambah satu fungsi eksport DOCX dan tidak mengubah parser, template Excel, Bank RPT, Takwim, database, atau kandungan rekod sedia ada. DOCX menggunakan model preview template yang sama supaya kandungan konsisten antara Word, Excel dan Cetak/PDF.


## v1.2.57 — Panduan Naik Taraf — Sistem Analisis RPT v1.2.57

## Perubahan utama
Menyokong import satu pakej ZIP PJPK yang mengandungi DOCX Tingkatan 1–5. Fail Peralihan tidak diproses. Setiap tingkatan akan menjadi sumber berasingan dalam Bank RPT.

## Naik taraf pada Windows 11
1. Hentikan aplikasi semasa (`Ctrl + C`).
2. Buat sandaran keseluruhan folder projek, termasuk `server/data/local-db.json`, `uploads/`, `exports/` jika digunakan, dan `.env`.
3. Ekstrak ZIP v1.2.57 ke folder projek baharu; jangan ekstrak menindih folder lama.
4. Salin fail data pengguna dan `.env` daripada sandaran ke folder baharu. Jangan gantikan `.env` dengan `.env.example`.
5. Jalankan `INSTALL_DEPENDENCIES.bat`.
6. Jalankan `npm run check` dan `npm test`.
7. Jalankan `RUN_WEBAPP.bat`, buka aplikasi dan tekan `Ctrl + F5`.

## Cara import pakej PJPK
1. Buka **Import RPT → Import berbilang RPT**.
2. Pilih fail `RPT_PJPK_DOCX_2027_Semua_Tingkatan.zip`.
3. Sistem akan memilih PJPK, `Auto / semua` dan tahun sumber 2027 secara automatik. Semak tahun sasaran/takwim.
4. Klik **Baca & pratonton**. Pastikan lima kumpulan Tingkatan 1–5 dikenal pasti. Fail Peralihan tidak disenaraikan.
5. Semak header 10 kolum dan bilangan rekod setiap tingkatan; kemudian klik **Sahkan & simpan fail**.
6. Selepas sumber disimpan, klik **Jana semua 5 RPT serentak**. Semak setiap RPT sebelum pengesahan akhir.

## Perkara yang perlu disemak
- Header kekal: `MINGGU | TARIKH | PERKARA | PJ / PK | TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | AKTIVITI | BBM / EMK / KBAT | CATATAN`.
- Minggu yang mempunyai dua perjumpaan mengekalkan dua baris kandungan mengikut turutan sumber; minggu dengan satu perjumpaan kekal satu baris.
- Baris cuti penggal tidak dikira sebagai minggu PdP dan takwim sasaran digunakan untuk penjadualan.
- T1 menggunakan KP2027; T2–T5 menggunakan DSKP untuk tahun 2027.
- Template Excel menggunakan helaian PJPK Tingkatan 1–5 yang telah tersedia.

## Perlindungan data
Pakej ZIP sumber tidak dimasukkan ke dalam kod aplikasi dan tidak ditambah ke database secara automatik. Hanya fail yang dipilih pengguna melalui Import Berbilang akan disimpan. Pembaikan ini tidak memadam atau mengubah Bank RPT sedia ada.

## Pengesahan dan had
Ujian parser DOCX sebenar bagi lima fail sumber, ujian fokus PJPK, `npm run check` dan ujian susun atur PJPK dijalankan. Build Vite, endpoint ZIP dengan JSZip dan eksport Excel/Word hujung-ke-hujung perlu disahkan pada Windows selepas dependency dipasang.


## v1.2.58 — Panduan Naik Taraf — Sistem Analisis RPT v1.2.58

## Tujuan
Pembaikan penjajaran baris perjumpaan kedua/lanjutan untuk PJPK DOCX Tingkatan 1–5. Sebelum ini preview boleh memasukkan semula placeholder MINGGU/TARIKH selepas sel utama sudah digabung (`rowSpan`), lalu kolum PJ/PK dan kandungan selepasnya kelihatan berganjak.

## Naik taraf Windows 11
1. Hentikan server semasa (`Ctrl + C`).
2. Sandarkan keseluruhan folder projek, khususnya `server/data/local-db.json`, `uploads/`, `exports/` dan `.env`.
3. Ekstrak ZIP v1.2.58 ke folder baharu (jangan tindih folder lama).
4. Salin data pengguna daripada backup ke folder baharu. Kekalkan `.env` sendiri.
5. Jalankan `INSTALL_DEPENDENCIES.bat`, kemudian `RUN_WEBAPP.bat`.
6. Buka semula RPT PJPK dalam Bank RPT dan tekan `Ctrl + F5`.

## Ujian penerimaan PJPK
- Buka PJPK Tingkatan 1 dan semak Minggu 2 yang mempunyai dua baris PJ.
- Pastikan hanya MINGGU dan TARIKH dikongsi secara menegak.
- Pastikan PERKARA, PJ/PK, TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN, AKTIVITI, BBM/EMK/KBAT dan CATATAN kekal sejajar di bawah header masing-masing.
- Ulang ujian pada PJPK Tingkatan 2–5.
- Uji Cetak/PDF dan Muat Turun Word; kandungan perjumpaan kedua mestilah tidak berganjak.

## Skop perlindungan
Tiada perubahan pada parser DOCX PJPK atau data sumber. Header asal 10 kolum dikekalkan. Tiada perubahan pada Sains, Sejarah, Bahasa Melayu, Bahasa Inggeris, PDF subjek lain, Takwim, Bank RPT atau database.

## Batasan pengesahan
Ujian unit dan sintaks Node dijalankan dalam pakej binaan. Build Vite, eksport ExcelJS hujung-ke-hujung dan ujian DOCX daripada server sebenar perlu disahkan pada Windows selepas dependency dipasang.


## v1.2.59 — Panduan Naik Taraf — Sistem Analisis RPT v1.2.59

## Perubahan

Menambah tindakan **Padam semua arkib** pada halaman Backup & Data.

## Cara guna

1. Buka **Backup & Data**.
2. Muat turun backup JSON terlebih dahulu sebagai langkah berjaga-jaga.
3. Dalam panel **Arkib fail sumber asal**, tekan **Padam semua arkib (n)**.
4. Baca dialog amaran. Ia memadam fail sumber asal dan rekod ekstrak arkib, tetapi tidak memadam RPT yang telah disimpan dalam Bank RPT.
5. Sahkan dialog dan taip tepat `PADAM SEMUA ARKIB`.
6. Selepas berjaya, senarai arkib dimuat semula secara automatik.

## Apa yang dipadam

- Semua metadata sumber arkib.
- Semua rekod ekstrak yang berkaitan dengan ID sumber tersebut.
- Fail sumber asal dalam `uploads/sources` untuk Local mode.
- Fail asal Google Drive yang mempunyai `driveFileId` dipindahkan ke tong sampah dalam GAS Bridge mode.

## Apa yang tidak dipadam

- RPT yang telah dijana/disimpan dalam Bank RPT.
- Pelan janaan RPT.
- Takwim dan tetapan sistem.
- Log aktiviti.
- Rekod ekstrak yatim yang tidak lagi mempunyai sumber arkib (untuk mengelakkan pemadaman data yang tidak dikenal pasti).

## Naik taraf Windows 11

1. Hentikan backend dengan `Ctrl + C`.
2. Muat turun backup JSON dan buat salinan folder projek serta `.env`.
3. Ekstrak ZIP v1.2.59 ke folder baharu.
4. Salin `server/data/local-db.json`, folder `uploads/`, `exports/` jika digunakan dan `.env` ke lokasi sepadan.
5. Jalankan `INSTALL_DEPENDENCIES.bat`, kemudian `RUN_WEBAPP.bat`.
6. Buka aplikasi dan tekan `Ctrl + F5`.

Jika menggunakan Google Apps Script Bridge, kemas kini/deploy semula `server/gas-bridge/Code.gs` supaya tindakan `deleteAllSources` tersedia.


## v1.2.60 — Panduan naik taraf v1.2.60

1. Muat turun dan ekstrak ZIP v1.2.60 ke folder baharu.
2. Simpan salinan `data/`, database tempatan, fail `.env` dan fail template sekolah daripada pemasangan sedia ada.
3. Salin data dan konfigurasi yang diperlukan ke folder baharu. Jangan padam database lama.
4. Jalankan `INSTALL_DEPENDENCIES.bat`.
5. Jalankan `RUN_WEBAPP.bat`.
6. Buka Import RPT dan pilih subjek **Pendidikan Islam** serta Tingkatan 1–5 yang berkenaan.
7. Muat naik PDF sumber Pendidikan Islam. Sistem mula membaca kandungan RPT pada muka surat 9.
8. Semak pratonton sebelum menyimpan dan menjana template.

## Profil Pendidikan Islam

- Tingkatan 1: lapan kolum Jawi, termasuk KOMPETENSI.
- Tingkatan 2–5: tujuh kolum Jawi.
- Header jadual output dikekalkan dalam tulisan Jawi seperti PDF sumber.
- Reka bentuk jadual menggunakan tema template sekolah.
- Minggu yang mempunyai beberapa rekod perjumpaan dikekalkan sebagai baris berasingan; hanya kolum pertama (MINGGU/TARIKH dalam sumber) digabung secara menegak.

Backup JSON disyorkan sebelum naik taraf. Jangan gantikan atau kosongkan database sedia ada.


## v1.2.60 — README_UPGRADE_v1.2.60

Sistem Analisis RPT v1.2.60

Pendidikan Islam PDF Jawi support added for Tingkatan 1-5.
RPT parsing begins on PDF page 9.
Tingkatan 1 uses 8 Jawi columns (includes KOMPETENSI).
Tingkatan 2-5 use 7 Jawi columns.
The Jawi header is retained and school-template styling is applied.
The complete v1.2.60 instructions are retained in the historical upgrade notes in this README; use the current v1.2.61 setup instructions above.


## Nota hotfix lama — HOTFIX SISTEM ANALISIS RPT v1.2.3

HOTFIX SISTEM ANALISIS RPT v1.2.3

Sasaran: projek v1.2.2 yang memaparkan ralat
"Cannot read properties of undefined (reading 'sheets')" ketika membuka RPT selepas disimpan.

LANGKAH SELAMAT
1. Hentikan aplikasi dalam Terminal VS Code dengan Ctrl+C.
2. Sandarkan folder server/data, uploads, templates dan fail .env.
3. Ekstrak ZIP hotfix ini.
4. Salin kandungan folder RPT_Hotfix_v1.2.3 ke akar projek Sistem_Analisis_RPT_Node_v1.2.2. Benarkan fail kod digantikan.
5. Jangan padam server/data/local-db.json atau fail dalam uploads.
6. Jalankan npm run check, npm test dan npm run dev.
7. Buka semula Bank RPT dan pilih kad RPT yang sudah disimpan. Tidak perlu import semula sumber atau jana semula.

Nota:
- Hotfix tidak mengubah fail template asal. Ia menormalkan OOXML dalam memori sebelum ExcelJS membaca workbook.
- Tiada dependency baharu diperkenalkan; JSZip telah disenaraikan dalam package v1.2.2.
- Jika npm package pada projek lama belum dipasang, jalankan npm install dahulu.


## Nota hotfix lama — HOTFIX v1.2.7 — ARKIB ADMIN & SUSUNAN BARIS TEMPLATE

HOTFIX v1.2.7 — ARKIB ADMIN & SUSUNAN BARIS TEMPLATE

PAKEJ INI DIBINA DI ATAS SISTEM v1.2.7.
Tiada Gemini API, DeepSeek atau fungsi janaan AI dimasukkan.

PERUBAHAN
1. Tab Arkib Fail Sumber dikeluarkan daripada Bank RPT.
2. Arkib dipindahkan ke Tetapan > Backup & Data dan hanya dibuka selepas log masuk pentadbir.
3. Backend melindungi senarai arkib, muat turun fail asal, padam arkib, backup JSON dan log audit.
4. Subjek selain PJPK: satu baris kelihatan bagi setiap minggu. Baris sambungan template disembunyikan dan ketinggian baris utama ditambah supaya teks panjang tidak terpotong.
5. PJPK: kekal dua baris kandungan (PJ dan PK); minggu/tarikh kekal merged.

CARA PASANG
1. Hentikan aplikasi dengan Ctrl+C.
2. Buat salinan sandaran folder server/data, uploads, templates dan fail .env.
3. Ekstrak ZIP hotfix ke akar folder projek v1.2.7. Kekalkan struktur folder di dalam ZIP dan benarkan fail kod digantikan.
4. JANGAN gantikan atau padam fail .env sedia ada dan jangan padam server/data.
5. Buka .env sedia ada. Tambahkan tetapan ini jika belum wujud:

   ADMIN_PASSWORD=KATA_LALUAN_PENTADBIR_ANDA
   ADMIN_SESSION_SECRET=RAHSIA_RAWAK_PANJANG
   ADMIN_SESSION_HOURS=8
   ADMIN_COOKIE_SECURE=false

6. Jana rahsia sesi menggunakan PowerShell/Terminal:

   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

   Salin hasilnya ke ADMIN_SESSION_SECRET. Jangan kongsi kata laluan atau rahsia ini.
7. ADMIN_COOKIE_SECURE=false hanya untuk localhost HTTP. Jika aplikasi dihoskan melalui HTTPS, tetapkan true.
8. Jalankan:

   npm test
   npm run check
   npm run dev

9. Buka Tetapan > Backup & Data. Log masuk menggunakan ADMIN_PASSWORD.

PENTING
- Jika ADMIN_PASSWORD atau ADMIN_SESSION_SECRET belum ditetapkan, akses Backup & Data akan kekal terkunci.
- Pengguna biasa tidak dapat melihat senarai arkib, memuat turun fail sumber atau memadam arkib melalui API backend.
- Memadam arkib sumber akan memadam salinan fail asal dan rekod ekstrak sumber. RPT tersusun yang telah disimpan dalam Bank RPT tidak dipadam.
- Fail backup JSON ialah backup pangkalan data. Fail asal DOC/DOCX/XLS/XLSX masih boleh dimuat turun secara berasingan melalui senarai arkib pentadbir.
- Jangan padam projek lama sehingga anda mengesahkan RPT dalam Bank RPT masih boleh dibuka.


## Perubahan v1.2.62

- Paparan RPT PJPK Tingkatan 1–5 menggunakan lebar jadual penuh pada ruang dokumen; ruang kosong di sebelah kanan dikurangkan.
- Menetapkan lebar 10 kolum PJPK secara eksplisit (MINGGU, TARIKH, PERKARA, PJ/PK, TAJUK, SK, SP, AKTIVITI, BBM/EMK/KBAT, CATATAN) supaya jumlah lebar tepat 100%.
- Reka letak cetak/PDF menggunakan pembahagian lebar kolum PJPK yang sama.
- Pada skrin kecil, jadual mengekalkan lebar minimum dan boleh ditatal mendatar tanpa memampatkan teks secara keterlaluan.
- Tiada perubahan pada parser, rekod sumber, Bank RPT, Takwim atau template Excel.


## Log masuk dan peranan pengguna (v1.2.63)

ERPT kini menggunakan autentikasi untuk semua endpoint API.

- Akaun awal Admin 1: ID `admin`, kata laluan `admin123`.
- Admin 1 boleh menukar ID/kata laluan dan menyediakan akaun Admin 2 melalui Tetapan → Akaun dan Kawalan Akses.
- Admin 1 dan Admin 2 mempunyai akses penuh termasuk Tetapan dan Backup & Data.
- Admin boleh menyediakan satu ID dan kata laluan Guru bersama. Semua guru menggunakan kelayakan yang sama.
- Guru boleh menggunakan Dashboard, Takwim, Bank RPT, Import, Analisis dan eksport tetapi tidak melihat menu Tetapan.
- Backend turut menguatkuasakan peranan. Menyembunyikan menu bukan satu-satunya kawalan.
- Kata laluan disimpan sebagai hash scrypt dalam `server/data/auth-accounts.json`; sesi menggunakan cookie HttpOnly, SameSite=Strict dan tandatangan HMAC.
- `server/data/auth-accounts.json` ialah fail persendirian yang mesti dikekalkan semasa naik taraf. Ia tidak dimasukkan ke Git.
- Tukar kata laluan awal Admin sebaik sahaja pemasangan. Admin baharu memerlukan kata laluan sekurang-kurangnya 10 aksara; Guru sekurang-kurangnya 8 aksara.

Pada pemasangan pertama tanpa fail akaun sedia ada, log masuk menggunakan `admin` / `admin123`. Selepas log masuk, buka Tetapan dan tetapkan Admin 2 serta akaun Guru bersama. Jangan kongsi fail `.env`, `auth-accounts.json` atau database.

### Naik taraf ke v1.2.63

1. Tutup ERPT versi lama sebelum menyalin atau menggantikan fail aplikasi.
2. Buat backup `server/data/local-db.json`, `server/data/auth-accounts.json`, `.env`, `uploads/` dan `templates/`.
3. Ekstrak pakej v1.2.63 ke folder baharu.
4. Salin database, fail akaun keselamatan, `.env`, arkib `uploads/` dan template aktif daripada pemasangan lama ke lokasi sepadan.
5. Jalankan `INSTALL_DEPENDENCIES.bat`, kemudian `RUN_WEBAPP.bat`.
6. Log masuk menggunakan ID/kata laluan yang telah ditetapkan. Untuk pemasangan pertama tanpa `auth-accounts.json`: `admin` / `admin123`.
7. Di Tetapan → Akaun dan Kawalan Akses, tukar kata laluan Admin 1, aktifkan Admin 2 dan tetapkan satu ID/kata laluan Guru bersama.

Jangan padam `server/data/auth-accounts.json` semasa naik taraf. Fail tersebut menyimpan hash kata laluan dan rahsia sesi. Jika fail ini hilang, sistem akan menjana semula akaun awal `admin` / `admin123`.


## Cloud Edition tanpa R2

Cloud deployment menggunakan D1 untuk data dan Google Drive private melalui Apps Script Bridge untuk fail. Ikut `cloudflare/README.md`. Jangan commit `.env`, `.dev.vars`, `private-cloudflare-migration/`, fail backup atau data sekolah.
