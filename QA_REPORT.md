# QA_REPORT — Sejarah Pengujian Sistem Analisis RPT

## Rekod ujian konsolidasi v1.2.61

Tarikh: 24 Disember 2026  
Sumber: pakej `ERPT.zip` yang dibekalkan.

### Keputusan ujian yang dijalankan semasa konsolidasi

- `npm run check`: **LULUS**.
- `npm test`: **304 lulus, 2 gagal daripada 306 ujian**.
- Dua kegagalan ialah ujian `PDF standard same-year` dalam `tests/standard-pdf-source-holidays.test.js`: (1) cuti 08/02–12/02 dijangka kekal sebagai baris tanpa nombor minggu tetapi hasil memadankannya sebagai M6; (2) sumber cuti daripada RPT dijangka menjadi teks utama, tetapi event sintetik takwim masih dipadankan. Kedua-duanya memerlukan pembaikan berasingan.
- `npm run build`: **BELUM DISAHKAN** pada Windows. Cubaan Linux gagal kerana `node_modules` mengandungi native binding Windows (`@rolldown/binding-win32-x64-msvc` dan `lightningcss-win32-x64-msvc`), bukan Linux. Build sebenar perlu diuji pada Windows selepas dependency dipasang mengikut `package-lock.json`.
- Ujian konsolidasi ini tidak mengubah parser subjek, template sekolah, database atau rekod RPT.

### Cara membaca sejarah QA

Semua laporan QA asal daripada root dan `docs/` digabungkan di bawah. Kandungan yang sama sepenuhnya hanya disimpan sekali. Jika versi sama mempunyai laporan khusus berbeza (contohnya ujian admin layout), kedua-duanya dikekalkan. Keputusan dalam laporan lama ialah keputusan pada masa versi tersebut diuji, bukan keputusan ujian baharu v1.2.61.

---

# Sejarah Laporan QA Mengikut Versi


## Versi 1.1.2


### QA Report — v1.1.2

*Sumber asal: `docs/QA_REPORT_v1.1.2.md`*

## Pemeriksaan dilaksanakan
- 25/25 ujian automatik lulus.
- Sintaks server, parser, date filter, scheduler, LocalStore dan GAS Store lulus `node --check`.
- Google Apps Script Bridge lulus pemeriksaan sintaks menggunakan Node.js.
- Ujian `LocalStore` membuktikan baris minggu `11.01.2027` dibuang daripada sumber dan RPT sedia ada, manakala `11.01.2027 – 15.01.2027` dikekalkan.
- Ujian memastikan migrasi tempatan berjalan sekali sahaja.
- Ujian penjanaan memastikan data sumber lama yang masih mengandungi tarikh tunggal tidak memasuki RPT baharu.
- Ujian mengesahkan catatan bertarikh tanpa nombor minggu yang mempunyai kandungan dikekalkan.

## Pemeriksaan fail RPT yang dibekalkan
Sembilan fail RPT individu KP2027 Tingkatan 1 dan workbook PJPK Tingkatan 1–5 diperiksa pada kolum MINGGU/TARIKH. Baris minggu bernombor dalam sampel tersebut menggunakan julat tarikh penuh; tiada minggu bernombor dengan satu tarikh sahaja ditemui. Peraturan baharu menangani rekod lama/malformed yang sudah terhasil dalam storan atau import masa depan.

## Belum disahkan
- `npm install` dan Vite production build pada Windows 11.
- Ujian browser sebenar selepas pemasangan.
- Deployment dan execution Apps Script Bridge dalam akaun Google Workspace KPM.


## Versi 1.2.0


### Laporan QA — Sistem Analisis dan Janaan RPT v1.2.0

*Sumber asal: `docs/QA_REPORT.md`*

Tarikh: 5 Disember 2026

## Ujian yang berjaya dalam persekitaran kerja

- `npm run check`: lulus untuk sintaks backend Node.js.
- `npm test`: 29 ujian unit lulus.
- Fail JSX `client/src/App.jsx` dan `client/src/components/TopNavigation.jsx` berjaya melalui parser/transpiler TypeScript untuk pengesahan sintaks JSX.
- `server/gas-bridge/Code.gs` diperiksa sintaks JavaScript selepas disalin sementara sebagai `.js`.
- Ujian khusus mengekalkan aliran RPT tahun semasa tanpa anjakan minggu dan aliran tahun sebelumnya berdasarkan takwim sasaran.
- Ujian storan memastikan kalendar bagi tahun berlainan tidak saling menindih dan takwim tahun lama tidak dipaparkan sebagai takwim tahun sasaran yang baharu.
- Ujian header meliputi beberapa struktur subjek, PJPK, kolum SK/SP yang berbeza dan pemilihan helaian tingkatan.
- Ujian penyimpanan pukal editor dan pembersihan tarikh minggu lulus.

## Binaan frontend dan ujian sebenar aplikasi

`npm install` tidak dapat diselesaikan dalam persekitaran pembinaan ini kerana pemasangan dependency npm tamat masa. Oleh itu:

- `node_modules` tidak disertakan dalam ZIP.
- `npm run build` belum berjaya dijalankan.
- Aplikasi belum diuji secara langsung dalam browser pada mesin pengguna.
- Upload dan parsing fail sebenar bagi DOC/DOCX/XLS/XLSX/PDF belum diuji secara runtime dalam persekitaran ini.

Pada Windows 11, jalankan `npm install` terlebih dahulu, kemudian `npm run check`, `npm test`, dan `npm run build`. Uji contoh DOC/DOCX/XLS/XLSX sebenar sebelum menggunakan hasil untuk dokumen rasmi.

## Had yang diketahui

- PDF imbasan imej belum mempunyai OCR.
- DOC lama menggunakan ekstrak teks; jadual kompleks/sel gabungan memerlukan semakan guru.
- Google Apps Script Bridge belum diuji melalui akaun Google Workspace KPM.
- Keserasian template sekolah baharu bergantung pada helaian dan susunan kolum yang sepadan; eksport PJPK memerlukan helaian PJPK khusus.
- Integrasi ePBD ditangguhkan dan tidak termasuk dalam versi ini.

**Status:** kod sumber v1.2.0 dan ujian unit backend tersedia untuk ujian setempat; belum ditandakan production-ready.


## Versi 1.2.1


### QA Report v1.2.1

*Sumber asal: `docs/QA_REPORT_v1.2.1.md`*

## Changes
- SP-first content resolution, with Tajuk/Subtajuk fallback when SP is absent or blank.
- Missing SK/SP columns alone are accepted source format variations.
- No synthetic SK or SP is created.
- Legacy v1.2.0 missing-SK warnings are hidden in API responses; old imported records receive SP/Tajuk content metadata when viewed.
- Export keeps Tajuk in the template's TAJUK column and does not mislabel it as SP.

## Validation
- Automated unit tests: 37/37 passed, including SP preference, Tajuk fallback, valid content without SP, empty-content review fallback, and arbitrary source-column order.
- `npm test` and `npm run check` both passed in this environment.
- Full Vite/browser validation is not claimed in this package environment because project dependencies are not installed here.


## Versi 1.2.2


### QA Report — Sistem Analisis RPT v1.2.2

*Sumber asal: `docs/QA_REPORT_v1.2.2.md`*

## Perubahan fungsi yang disemak

- Navigasi utama tidak lagi mengandungi menu `Janaan RPT` dan `RPT Editor`.
- `Analisis & Semakan Sumber` mengandungi editor jadual dinamik dan tindakan simpan ke Bank RPT.
- Bank RPT dikelompokkan mengikut Tingkatan dan dipaparkan sebagai kad mata pelajaran.
- Pemilihan kad membuka paparan penuh berasaskan worksheet template sekolah.
- Route `GET /api/plans/:id/preview` menggunakan output template exporter yang sama dengan eksport Excel.
- Pelan bagi `sourceId` yang sama dikemas kini pada penyimpanan semula untuk mengelakkan pendua.
- Eksport XLSX menggunakan `POST` seperti route backend.

## Ujian dijalankan

- `npm test`: 38/38 ujian lulus (semakan terkini).
- `npm run check`: sintaks fail backend lulus.
- Pemeriksaan sintaks JSX melalui TypeScript `transpileModule`: `App.jsx` dan `TopNavigation.jsx` lulus parsing.
- Struktur workbook template disemak: `TINGKATAN n` mempunyai 9 lajur; `PJPK TINGKATAN n` mempunyai 10 lajur termasuk `PJ / PK`.

## Belum disahkan

- `npm install` belum dijalankan dalam persekitaran semakan ini; tiada `node_modules` di dalam pakej.
- `npm run build` dan ujian browser end-to-end belum dapat disahkan.
- Laluan API preview menggunakan ExcelJS pada masa runtime; perlu diuji selepas dependency dipasang pada komputer Windows.
- Integrasi Google Sheets Bridge masih tertakluk kepada deployment dan kebenaran Workspace KPM.


## Versi 1.2.3


### QA Report v1.2.3

*Sumber asal: `docs/QA_REPORT_v1.2.3.md`*

## Sasaran pembaikan
Menyelesaikan ralat ExcelJS `Cannot read properties of undefined (reading 'sheets')` apabila fail template XLSX menggunakan elemen XML SpreadsheetML berawalan `x:`.

## Pemeriksaan dilaksanakan
- `npm test`: 41/41 ujian unit lulus.
- `npm run check`: pemeriksaan sintaks seluruh modul backend dan modul OOXML baharu lulus.
- Ujian normalisasi XML: 3 kes lulus (workbook bertag `x:`, workbook standard, dan workbook dengan default namespace sedia ada).
- Template asal mengandungi 13 helaian termasuk TINGKATAN 1–5 dan helaian PJPK. Selepas transformasi struktur XML yang sama, workbook boleh dibuka semula dan semua helaian wajib kekal.
- Paparan ralat frontend membezakan kegagalan membaca template daripada ID RPT yang benar-benar tiada.

## Had pengesahan
`npm install` tamat masa dalam persekitaran pembinaan ini. Oleh itu `vite build`, ujian browser, dan integrasi runtime sebenar ExcelJS + JSZip belum dapat dijalankan di sini. Jalankan arahan `npm install`, `npm run check`, `npm test`, dan `npm run build` pada komputer Windows sebelum penggunaan operasi.

## Keselamatan data
Hotfix tidak menulis semula workbook asal, pangkalan data, fail sumber, atau arkib upload. Ia membaca XLSX ke buffer, menormalkan tag XML SpreadsheetML dan menyerahkan buffer tersebut kepada ExcelJS. RPT sedia ada boleh dibuka semula tanpa import semula.


## Versi 1.2.4


### QA Report — v1.2.4

*Sumber asal: `docs/QA_REPORT_v1.2.4.md`*

## Skop
- Pengurusan katalog mata pelajaran dalam Tetapan Sistem.
- Penggunaan katalog dinamik pada dropdown Import RPT.
- Pemeliharaan data lama semasa naik taraf.
- Penyimpanan katalog LocalStore dan Google Apps Script Bridge.

## Pemeriksaan
- 46/46 ujian unit lulus (`npm test`).
- `node --check` backend dan modul katalog subjek lulus (`npm run check`).
- Ujian migrasi memastikan 15 subjek asal dipaparkan untuk pangkalan data lama.
- Ujian restart memastikan senarai subjek tersuai dan pemadaman manual tidak direset kepada senarai lalai.
- API kemas kini tetapan hanya menulis medan yang dihantar; kemas kini `subjects` tidak menimpa nama sekolah atau tahun sasaran.
- Kod GAS menyimpan `subjects` sebagai JSON di dalam CONFIG dan membacanya semula sebagai array.

## Batasan
`vite build` dan ujian browser sebenar belum dijalankan dalam persekitaran binaan ini kerana dependency frontend tidak dipasang. Uji pada Windows 11 selepas `npm install`. Jika menggunakan Google Sheets Bridge, deploy semula `Code.gs` yang disertakan.


## Versi 1.2.5


### QA Report — v1.2.5

*Sumber asal: `docs/QA_REPORT_v1.2.5.md`*

## Skop
- Header RPT dijana secara dinamik menggunakan `columnSchema` sebenar daripada setiap fail sumber.
- Pengekalan kolum sistem `MINGGU`, `TARIKH`, `PERKARA`, `AKTIVITI`, EMK (atau kolum gabungan EMK yang memang disediakan oleh sumber) dan `CATATAN`.
- Pengekalan label serta susunan kolum khusus sumber, termasuk kolum tambahan yang tidak dikenali.
- Penggunaan skema output sama untuk paparan penuh, Excel dan CSV.
- Kolum tetap yang tiada pada sumber ditambah sebagai ruang kosong; `SK`, `SP` atau `TAJUK` tidak dicipta.
- Nilai `BIDANG`, `SUBBIDANG`, `KEMAHIRAN`, `PJ / PK`, `TAJUK`, `SK`, `SP`, `BBM`, `EMK / KBAT` dan kolum tambahan kekal pada medan masing-masing.

## Sumber contoh yang disemak
- RPT Sejarah, Pendidikan Moral, Sains dan PSV: `BIDANG`, `SUBBIDANG`, `STANDARD PEMBELAJARAN`.
- RPT Geografi: `BIDANG`, `TAJUK`, `STANDARD PEMBELAJARAN`.
- RPT Matematik: `TAJUK`, `SUBTAJUK`, `STANDARD PEMBELAJARAN`.
- RPT Bahasa Melayu, Bahasa Inggeris dan Bahasa Arab Komunikasi: `KEMAHIRAN`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`.
- RPT PJPK: `PERKARA`, `PJ / PK`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `BBM / EMK / KBAT`.

## Keputusan
- **55/55 ujian unit lulus** (`npm test`).
- Pemeriksaan sintaks backend lulus (`npm run check`).
- Parser TypeScript memeriksa sintaks JSX `client/src/App.jsx` dan lulus.
- Ujian khusus header dinamik meliputi 9 kes: format Sejarah/PSV/Moral/Sains, Geografi, BM, PJPK, sumber tidak lengkap, nama kolum EMK, pemetaan nilai kolum, CSV dinamik dan pelan lama tanpa `columnSchema`.
- Header sebenar baris 5 bagi fail RPT yang dibekalkan telah diperiksa dan dibandingkan dengan skema dinamik.

## Batasan
- `npm install` tamat masa dalam persekitaran binaan; oleh itu `vite build`, ujian browser sebenar dan ujian integrasi penulisan workbook melalui ExcelJS belum dapat dijalankan di sini.
- Selepas memasang pada Windows 11, jalankan `npm install`, `npm test`, `npm run check` dan `npm run build`; kemudian uji sekurang-kurangnya satu RPT Sejarah, Geografi, Bahasa Melayu dan PJPK sehingga paparan serta eksport Excel.


## Versi 1.2.6


### Laporan QA — Sistem Analisis RPT v1.2.6

*Sumber asal: `docs/QA_REPORT_v1.2.6.md`*

## Skop pembaikan
- Pembacaan DOCX daripada WordprocessingML asal, bukan jadual HTML hasil penukaran.
- Pengekalan sempadan jadual, sel gabungan mendatar/menegak, header dua tingkat dan jadual bersambung mengikut halaman.
- Pembacaan label minggu KP2027 serta nombor minggu DSKP dalam DOCX/XLSX.
- Pengesanan rangka kurikulum DSKP/KP2027 mengikut tahun sasaran dan Tingkatan.
- Paparan minggu/tarikh sekali bagi kumpulan rekod mingguan bersebelahan tanpa menggugurkan rekod kemahiran/SP.

## Pengesahan pada 15 fail DOCX KP2027 Tingkatan 1
Semua 15 fail yang dimuat naik dibaca terus daripada jadual Word asal:

| Fail / subjek | Rekod kandungan | Kumpulan minggu | Amaran pengenalan jadual |
|---|---:|---:|---:|
| Bahasa Arab Komunikasi | 143 | 44 | 0 |
| Bahasa Cina Komunikasi | 143 | 44 | 0 |
| Bahasa Arab | 148 | 44 | 0 |
| Bahasa Cina | 143 | 44 | 0 |
| Bahasa Inggeris | 143 | 44 | 0 |
| Bahasa Melayu | 143 | 44 | 0 |
| Geografi | 44 | 44 | 0 |
| Matematik | 44 | 44 | 0 |
| Pendidikan Moral | 44 | 44 | 0 |
| Pendidikan Islam | 247 | 44 | 0 |
| PJPK | 44 | 44 | 0 |
| PSV | 44 | 44 | 0 |
| Sains | 64 | 44 | 0 |
| Sejarah | 44 | 44 | 0 |
| Teknologi dan Digital | 44 | 44 | 0 |

Rekod lebih daripada 44 pada beberapa subjek ialah beberapa kemahiran/SP yang memang dirancang dalam minggu sama, bukan minggu tambahan. Parser mengekalkan rekod tersebut. Bagi Geografi, yang mempunyai satu rekod utama bagi setiap minggu, hasil parsing ialah tepat 44 rekod dan 44 kumpulan minggu.

## Keserasian DSKP lama yang diperiksa
- `RPT2026-GEO-T1.docx`: jadual utama dan jadual sambungan dikenal pasti; header dua tingkat, M1/M10, Standard Prestasi, Tahap Penguasaan, Tafsiran, Cadangan Aktiviti dan Strategi PdP dibaca. Parser menghasilkan 151 rekod daripada minggu 1–30. Sumber ini mempunyai bahagian Standard Prestasi tambahan; kandungan itu tidak dibuang.
- `2026 RPT PJPK T1 - T5.xlsx`: helaian PERALIHAN dan TINGKATAN 1–5 diperiksa. Helaian T2–T5 mempunyai minggu 1.0 hingga 43.0, header PJ/PK yang dipecahkan kepada dua baris, dan banyak rekod PJ serta PK pada minggu sama. Helper minggu membaca kesemua nilai 1.0–43.0 sebagai minggu penuh; helper header menggabungkan PJ/PK dan melangkau baris kedua header.
- Pemetaan peralihan: 2027 T1 KP2027 dan T2–T5 DSKP; 2028 T1–T2 KP2027; 2029 T1–T3; 2030 T1–T4; 2031 semua T1–T5; 2032 dan seterusnya semua KP2027.

## Ujian automatik
- `npm test`: **69/69 lulus**.
- `npm run check`: lulus.
- Parser sebenar 15/15 fail DOCX KP2027: berjaya; setiap fail mengesan kumpulan minggu 1–44 dan tiada amaran pengenalan jadual.
- Ujian UI helper: pengulangan minggu/tarikh dalam baris kemahiran yang sama disembunyikan secara visual; rekod kandungan tidak dibuang.

## Had pengesahan
- Dependency npm tidak dipasang dalam persekitaran pembinaan ini. Oleh itu `vite build`, ujian browser dan eksport XLSX terus menggunakan ExcelJS belum dijalankan di sini.
- Workbook PJPK DSKP diperiksa secara struktur menggunakan fail sebenar dan helper normalisasi; ujian import end-to-end SheetJS memerlukan `npm install` pada mesin pengguna.
- Satu DOCX DSKP lama dan satu workbook PJPK DSKP T1–T5 menjadi sampel regresi. Format DSKP lain masih perlu diuji apabila pengguna membekalkan sumber tambahan.


## Versi 1.2.7


### Laporan QA — v1.2.7 Admin Layout

*Sumber asal: `docs/QA_REPORT_v1.2.7-admin-layout.md`*

## Skop perubahan

1. Tab Arkib Fail Sumber dikeluarkan daripada halaman Bank RPT.
2. Arkib sumber dipindahkan ke Tetapan → Backup & Data.
3. Senarai, muat turun dan pemadaman arkib, backup JSON dan log audit dilindungi oleh sesi pentadbir di backend.
4. Subjek selain PJPK mengeksport satu baris kandungan yang kelihatan bagi setiap minggu. Baris sambungan template disembunyikan dan ketinggian baris induk ditambah supaya ruang asal untuk teks panjang dikekalkan.
5. PJPK mengekalkan dua baris kandungan bagi setiap minggu, diasingkan kepada PJ dan PK. Minggu dan tarikh kekal digabungkan secara menegak.
6. Tiada integrasi Gemini, DeepSeek atau penyedia AI dimasukkan.

## Keputusan ujian

- `npm test`: 86/86 ujian unit lulus.
- `npm run check`: lulus.
- Pemeriksaan sintaks JSX `App.jsx` menggunakan TypeScript `transpileModule`: lulus.
- Pemeriksaan statik aliran akses admin, paparan Bank RPT dan pemetaan row PJPK: selesai.

## Belum disahkan

- `npm run build` dan ujian browser sebenar belum dijalankan kerana dependency npm tidak tersedia dalam persekitaran pembinaan.
- Eksport XLSX sebenar melalui ExcelJS belum diuji secara integrasi dalam browser/Excel komputer pengguna. Semak satu subjek bukan PJPK dan satu PJPK selepas memasang.

## Konfigurasi wajib

Dalam `.env`, tetapkan `ADMIN_PASSWORD` dan `ADMIN_SESSION_SECRET`. Gunakan `ADMIN_COOKIE_SECURE=false` untuk localhost HTTP. Jika dihoskan melalui HTTPS, tukar kepada `true`.


### QA Report v1.2.7

*Sumber asal: `docs/QA_REPORT_v1.2.7.md`*

## Perubahan diuji
- Ujian helper sel gabungan dan pemetaan minggu: lulus.
- Regresi utama: sel sambungan `A7` dalam merged range `A6:A7` tidak boleh menimpa pemetaan minggu 1 daripada baris 6.
- Ujian penuh: `npm test` lulus 74/74.
- Semakan sintaks backend: `npm run check` lulus.

## Had pengesahan
Binaan Vite dan ujian UI dalam browser belum dijalankan dalam persekitaran ini. Ujian eksport ExcelJS bersepadu pada komputer pengguna perlu dibuat selepas memasang dependency.


## Versi 1.2.8


### QA Report v1.2.8 — Multi-Format Parser & Export

*Sumber asal: `docs/QA_REPORT_v1.2.8.md`*

## Keputusan automatik

- Node syntax checks: lulus.
- JSX transpile parse: 0 ralat.
- Unit tests: 97 lulus, 0 gagal.

## Sampel dokumen yang diuji

1. `RPT2026-GEO-T2(1).docx`
   - 84 rekod dibaca oleh parser Word XML.
   - 1 rekod cuti sumber diabaikan.
   - Minggu yang hilang labelnya (M10) dikenal pasti daripada perubahan julat tarikh.
   - SP dalam kumpulan M2–M3 dan M8–M9 diagihkan mengikut urutan.

2. `RPT2026-GEO-T3(1).docx`
   - 141 rekod dibaca oleh parser Word XML.
   - 1 rekod cuti sumber diabaikan.
   - 13 baris kosong/header perantara dibuang daripada rekod normal.
   - SP bagi kumpulan M2–M3 diagihkan mengikut urutan.

## Batasan pengesahan

- Dependencies projek tidak tersedia dalam persekitaran audit dan pemasangan npm tidak selesai; oleh itu `npm run build` serta ujian browser sebenar belum dapat dijalankan.
- PDF yang teksnya boleh diekstrak disokong oleh parser sedia ada. PDF imbasan yang memerlukan OCR belum disahkan dan masih memerlukan laluan OCR.
- Eksport Excel satu helaian disahkan melalui semakan kod dan sintaks; penghasilan fail XLSX sebenar memerlukan dependencies projek dipasang pada komputer pembangunan.
- PDF menggunakan dialog cetak browser dan perlu disimpan sebagai PDF oleh pengguna.


## Versi 1.2.9


### QA Report — Sistem Analisis RPT v1.2.9

*Sumber asal: `docs/QA_REPORT_v1.2.9.md`*

Tarikh: 13 Disember 2026

## Perubahan disahkan

- Skema subjek biasa: 9 kolum template sekolah.
- Skema PJPK: 10 kolum template sekolah termasuk PJ/PK.
- Pemetaan header tidak bergantung pada kedudukan lajur dalam RPT sumber.
- TP, Tafsiran, Standard Prestasi, Kriteria, Proses Kerja dan Strategi PdP tidak dibawa ke rekod RPT aktif.
- BBM/EMK/KBAT digabung ke satu kolum template.
- Komponen SP Psikomotor/Kognitif/Afektif dikekalkan dengan label semasa digabung ke SP.
- Objektif disimpan untuk CSV ePBD sahaja; tidak dimasukkan ke struktur template RPT.
- CSV ePBD mengekalkan enam header import yang ditetapkan. Objektif tidak direka jika tidak wujud.
- Rekod lama v1.2.8 dinormalisasi dan disimpan semula apabila sumber dibuka; fail arkib asal tidak diubah.

## Ujian automatik

- `npm run check`: lulus.
- `npm test`: 104 lulus, 0 gagal.

## Ujian dokumen sebenar

Parser WordprocessingML dan normalizer diuji terhadap dua dokumen DOCX Geografi yang disediakan dalam perbualan:

| Fail | Rekod dibaca | Rekod selepas penapisan cuti | Medan TP/Tafsiran dalam rekod aktif |
|---|---:|---:|
| RPT2026-GEO-T2(1).docx | 84 | 83 | 0 |
| RPT2026-GEO-T3(1).docx | 98 | 97 | 0 |

SK, SP, Aktiviti dan EMK yang dikenal pasti dikekalkan. Satu rekod cuti lama bagi setiap dokumen diabaikan. Sistem tidak mencipta tajuk atau objektif yang tiada.

## Batasan pengesahan

- `npm run build` belum dapat disahkan dalam persekitaran ini kerana dependency npm belum dipasang; modul `vite` dan `xlsx` tidak tersedia ketika audit. Jalankan `npm install` dahulu pada komputer Windows 11 sebelum `npm run build`.
- PDF imej/imbasan yang tidak mempunyai teks boleh pilih masih memerlukan OCR atau semakan manual.
- CSV ePBD dibina berdasarkan header import ePBD yang telah ditetapkan dalam projek. Jika konfigurasi import ePBD sebenar sekolah menggunakan header berbeza, padanan perlu disahkan pada fail import rasmi sebelum digunakan secara produksi.


## Versi 1.2.10


### QA Report v1.2.10

*Sumber asal: `docs/QA_REPORT_v1.2.10.md`*

## Perubahan diuji

- Header template sekolah tetap bagi subjek biasa dan PJPK.
- Pemetaan semula Bidang, Subbidang, Kemahiran, Tajuk dan Subtajuk KP2027 ke medan template.
- Deduplication BBM/EMK/KBAT berulang dalam minggu yang sama.
- Paparan editor menyembunyikan baris sambungan yang hanya mengulang bahan minggu.
- Eksport menyembunyikan minggu yang tiada kandungan.

## Keputusan

- `npm run check`: lulus.
- `npm test`: 110/110 ujian lulus.
- Ujian regresi KP2027 Sejarah, Geografi, Bahasa Melayu dan Matematik ditambah.
- Ujian baris bahan berulang ditambah.

## Had pengesahan

- `npm run build` belum dijalankan kerana dependency frontend belum dipasang dalam persekitaran audit ini. Jalankan `npm install` dan `npm run build` pada Windows 11.
- Pengesahan hujung-ke-hujung eksport XLSX/PDF memerlukan ExcelJS dan dependency projek terpasang.


## Versi 1.2.11


### QA Report v1.2.11

*Sumber asal: `docs/QA_REPORT_v1.2.11.md`*

## Skop

Pembaikan v1.2.11 memulihkan skema output dinamik yang digunakan oleh pendekatan sumber-aware v1.2.7. Ia membatalkan perubahan v1.2.10 yang memaksa setiap subjek menggunakan kolum `TAJUK` dan `STANDARD KANDUNGAN`.

## Semakan yang dijalankan

- `npm run check` — lulus.
- `npm run build` — belum dapat disahkan kerana arahan `vite` tiada dalam persekitaran audit (`sh: 1: vite: not found`); dependency belum dipasang.
- `npm test` — 111/111 ujian lulus.
- Transpilasi/semakan sintaks JSX `client/src/App.jsx` menggunakan TypeScript `transpileModule` — 0 ralat JSX.
- Ujian struktur KP2027 Sejarah, Geografi, Matematik, Bahasa Melayu, Pendidikan Moral, Sains dan PSV.
- Ujian PJPK dan komponen SP Psikomotor/Kognitif/Afektif.
- Ujian penapisan Tahap Penguasaan, Tafsiran dan kolum penilaian bukan sasaran.
- Ujian migrasi nilai `Bidang:`, `Subbidang:` dan `Kemahiran:` daripada kolum TAJUK lama v1.2.10.
- Ujian eksport CSV dinamik, CSV ePBD dan penggabungan BBM/EMK/KBAT.
- Ujian penjadualan takwim, pengagihan SP, pengesanan minggu DOCX, baris minggu kosong dan pemindahan maklumat Tingkatan 1.

## Keputusan struktur

- SK hanya dipaparkan apabila skema sumber mempunyai SK dan rekod mempunyai nilai SK.
- TAJUK tidak dipaksa untuk subjek yang menggunakan BIDANG/SUBBIDANG/KEMAHIRAN.
- Data Bidang/Subbidang/Kemahiran tidak lagi diratakan ke dalam TAJUK untuk rekod baharu.
- Baris minggu yang tiada kandungan tidak dieksport sebagai placeholder.
- Kolum penilaian TP/Tafsiran tidak dimasukkan dalam rekod aktif.

## Had pengesahan

- `npm run build` dan ujian eksport workbook hujung-ke-hujung belum dijalankan dalam persekitaran ini kerana dependency frontend/backend seperti Vite dan ExcelJS belum dipasang di folder kerja. Pasang dependency dengan `npm install` di Windows 11 sebelum menjalankan build dan uji eksport Excel dengan template sekolah.
- Migrasi rekod v1.2.10 diuji dengan rekod sintetik yang meniru format teks berlabel pada editor. Ujian pada pangkalan data pengguna sebenar perlu dilakukan pada salinan backup terlebih dahulu.
- CSV ePBD menggunakan enam header yang dikodkan dalam projek; keserasian import produksi perlu disahkan menggunakan satu fail contoh eksport/import daripada ePBD sebenar.


## Versi 1.2.12


### QA Report — v1.2.12

*Sumber asal: `docs/QA_REPORT_v1.2.12.md`*

## Skop
Layout eksport PDF dan Excel diseragamkan kepada Premium Academic Planner. Perubahan terhad pada template exporter, utiliti cetakan frontend, metadata versi, dokumentasi dan ujian baharu.

## Perubahan yang diperiksa
- Excel menggunakan warna navy pada tajuk dan header jadual, metadata sekolah/subjek, baris minggu berjalur, sempadan lembut dan penjajaran teks yang membalut.
- Header tajuk dan metadata di-merge semula mengikut bilangan kolum yang betul bagi setiap subjek/PJPK.
- Cetakan Excel menetapkan A4 landskap, fit-to-width, print area dan repeat title rows 1–5.
- PDF daripada kedua-dua halaman Paparan RPT dan Eksport menggunakan `client/src/rpt-print-layout.js` yang sama.
- HTML cetakan contoh 38 minggu berjaya dirender kepada PDF 3 halaman melalui WeasyPrint; header jadual berulang pada halaman kedua dan ketiga, serta semakan visual tidak menunjukkan pertindihan atau teks terpotong dalam sampel ujian.
- PDF mengekalkan kolum dinamik, lebar kolum, metadata, header berulang dan row-span minggu sambungan.
- CSV RPT dan CSV ePBD tidak diubah.

## Ujian
- `npm run check`: lulus.
- `npm test`: 115 ujian lulus.
- Ujian baharu `tests/rpt-print-layout.test.js`: 4/4 lulus.
- `App.jsx` melalui semakan transpile TypeScript: 0 ralat sintaks JSX.
- `npm run build`: belum disahkan kerana pemasangan dependency npm tamat pada had masa persekitaran ini dan Vite tidak tersedia. Jalankan selepas `npm install` pada Windows 11.
- Eksport XLSX berasaskan ExcelJS belum diuji end-to-end dalam persekitaran ini kerana ExcelJS tidak tersedia selepas pemasangan dependency tamat. Kod eksport dan templat asal tidak diubah dari segi kandungan; jalankan eksport sebenar selepas pemasangan dependency.

## Had yang diketahui
PDF menggunakan fungsi cetak pelayar (`Cetak / Simpan PDF`), bukan penjana PDF pelayan. Untuk mengekalkan warna latar PDF, aktifkan pilihan "Background graphics" dalam dialog cetakan Chrome/Edge jika pelayar tidak mencetak warna secara lalai. Sampel QA diuji pada renderer WeasyPrint; paparan Chrome/Edge sebenar masih perlu diperiksa oleh pengguna.


## Versi 1.2.13


### Laporan QA — Sistem Analisis RPT v1.2.13

*Sumber asal: `docs/QA_REPORT_v1.2.13.md`*

Tarikh semakan: 13 Disember 2026

## Ringkasan

v1.2.13 menambah sokongan khusus untuk PDF RPT standard sekolah yang bermula dengan jadual RPT pada muka surat 9. Ia mengekalkan pembacaan KP2027 dan DSKP sedia ada, mengekalkan skema subjek dinamik, dan menjana semula muka hadapan, takwim, jadual RPT serta pengesahan tanpa menyalin halaman pengenalan yang tidak diperlukan.

## Keputusan ujian automatik

| Pemeriksaan | Keputusan |
|---|---:|
| `npm run check` | Lulus |
| Ujian penuh `node --test tests/*.test.js` | 133 lulus, 0 gagal |
| Ujian fokus parser PDF standard, takwim, schema dan cetakan | 39 lulus, 0 gagal |
| `npm run build` | Belum dapat disahkan — `vite: not found` dalam persekitaran audit |

## Ujian terhadap susun atur PDF contoh

Sampel sebenar: `RPT 2027 TEKNOLOGI DAN DIGITAL Tingkatan 1 Kump B(1).pdf`.

Untuk menguji algoritma koordinat, teks dan kedudukan halaman 9–15 diekstrak menjadi fixture ujian PDF. Fixture itu digunakan untuk menguji parser khusus tanpa menganggap kandungan halaman 1–8 sebagai rekod PdP.

| Pemeriksaan | Keputusan |
|---|---:|
| Halaman jadual RPT dikenal pasti | 9–15 |
| Baris sumber yang dibaca | 44 |
| Baris dengan label minggu | 38 |
| Baris tarikh/perkara tanpa label minggu | 6 |
| Rekod selepas minggu julat dikembangkan | 48 |
| Minggu unik dikesan | M1–M42 (42 minggu) |
| Baris output RPT selepas pengumpulan minggu | 42 |
| Baris program minggu pertama | M1 dikenal pasti sebagai PERKARA |
| Baris UASA | M41 dan M42 dikenal pasti sebagai PERKARA |

Parser turut diuji untuk tarikh yang berada pada baris berasingan, minggu julat dan baris UASA yang teksnya terbelah antara lajur Standard Pembelajaran dan Objektif.

## Ujian takwim dan pratonton dokumen

- Takwim keluaran dibina melalui `buildCalendarPrintRows()` daripada data takwim yang dimuat naik, bukan daripada jadual takwim pada muka surat 8 PDF RPT sumber.
- Pratonton PDF ujian dirender melalui WeasyPrint kepada 10 halaman landskap: kulit hadapan, takwim, halaman jadual RPT berbilang muka surat dan halaman pengesahan.
- Semakan visual dibuat pada kulit hadapan (halaman pratonton 1), takwim (halaman pratonton 2), jadual RPT awal (halaman pratonton 3) dan sambungan jadual (halaman pratonton 4). Teks jadual dan header lapan kolum kelihatan.
- Pratonton PDF 10 halaman disediakan sebagai fail berasingan bersama pautan muat turun; ia tidak dimasukkan ke dalam ZIP projek.

## Had pengesahan

1. `node_modules` tidak tersedia dalam persekitaran audit. Oleh itu callback sebenar `pdf-parse` semasa memproses fail PDF di dalam server belum diuji secara end-to-end; parser geometri diuji dengan fixture koordinat yang diekstrak daripada fail PDF sebenar.
2. ExcelJS tidak tersedia untuk menulis dan membuka semula fail XLSX sebenar. Laluan eksport Excel disemak melalui kod, syntax check dan ujian struktur yang ada, tetapi fail XLSX akhir belum diuji secara runtime dalam persekitaran ini.
3. `npm run build` gagal kerana Vite belum dipasang. Jalankan `npm install` dan `npm run build` di Windows 11 sebelum penggunaan.
4. PDF imbasan yang tiada lapisan teks memerlukan OCR; parser khusus ini menyasarkan PDF berasaskan teks.

## Cadangan ujian penerimaan pada Windows

1. `npm install`
2. `npm run check`
3. `npm test`
4. `npm run build`
5. Import PDF RPT standard sebenar.
6. Import takwim tahun sasaran dalam modul Takwim.
7. Semak preview dan rekod RPT, kemudian eksport PDF dan Excel.
8. Sahkan Excel mempunyai `MUKA HADAPAN`, `TAKWIM <tahun>`, `RPT` dan `PENGESAHAN` apabila takwim tersedia.


## Versi 1.2.14


### Laporan QA — Sistem Analisis RPT v1.2.14

*Sumber asal: `docs/QA_REPORT_v1.2.14.md`*

## Skop perubahan

Versi ini hanya mengubah susun atur halaman **Eksport**. Panel kedua bertajuk “Eksport CSV mengikut Tingkatan” telah dibuang. Pilihan Tingkatan/Tahun dan tindakan CSV RPT serta CSV ePBD pukal dipindahkan ke dalam panel eksport utama yang sama.

## Fungsi yang dikekalkan

- Eksport Excel menggunakan template sekolah bagi RPT yang dipilih.
- Eksport CSV RPT bagi RPT yang dipilih.
- Eksport CSV ePBD bagi RPT yang dipilih.
- Cetak / Simpan PDF bagi RPT yang dipilih.
- Eksport CSV RPT dalam ZIP mengikut Tingkatan dan Tahun.
- Eksport CSV ePBD dalam ZIP mengikut Tingkatan dan Tahun.
- Pilihan Tingkatan dan Tahun serta kiraan RPT yang tersedia.

Tiada perubahan dibuat kepada endpoint eksport backend atau pemprosesan data RPT.

## Keputusan ujian

| Pemeriksaan | Keputusan |
|---|---|
| `npm run check` | Lulus |
| `npm test` | 137/137 lulus |
| Ujian satu panel utama sahaja | Lulus |
| Ujian pemindahan fungsi eksport pukal ke panel utama | Lulus |
| Ujian endpoint CSV RPT dan CSV ePBD dikekalkan | Lulus |
| Ujian tindakan Excel, CSV individu dan PDF dikekalkan | Lulus |
| Transpile / parse JSX `client/src/App.jsx` menggunakan TypeScript global | Lulus |
| `npm run build` | Belum disahkan; dependency Vite belum dipasang dalam persekitaran audit |

## Risiko / skop

Perubahan terhad kepada UI halaman Eksport dan gaya responsif. Laluan API, storan, pembacaan RPT, penjadualan takwim, template Excel dan penjanaan PDF tidak diubah.


## Versi 1.2.15


### Laporan QA — Sistem Analisis RPT v1.2.15

*Sumber asal: `docs/QA_REPORT_v1.2.15.md`*

## Skop

Pemulihan pembacaan RPT PJPK bagi Excel yang menyimpan dua pelajaran dalam satu baris dan memisahkan kandungan mengikut heading bernombor dalam sel.

## Pemeriksaan fail sebenar

Fail `RPT_PJPK_Tingkatan_1-5_2027(1).xlsx` diperiksa menggunakan pembaca workbook. Struktur helaian yang tersedia ialah PERALIHAN, TINGKATAN 1 hingga TINGKATAN 5 dan RUJUKAN TAKWIM. Helaian tingkatan mempunyai struktur kolum:

`MINGGU | TARIKH | PERKARA | PJ / PK | TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | AKTIVITI | BBM / EMK / KBAT | CATATAN`

Empat baris gabungan ditemui:

- Tingkatan 2, baris 76: PJ + PK (Sepak Takraw dan Pemakanan / Kualiti Makanan).
- Tingkatan 3, baris 20: PJ + PJ (Tarian Zapin dan Tarian Ngajat).
- Tingkatan 3, baris 37: PJ + PK (Olahraga / Lompat Kijang dan PEERS / Keselamatan, Eksploitasi).
- Tingkatan 4, baris 22: PJ + PK (Tennis dan PEERS / Kekeluargaan, Kemahiran Keibubapaan).

Empat baris sebenar tersebut diekstrak ke fixture ujian dan diproses oleh splitter baharu: 4 baris -> 8 rekod pelajaran. Domain setiap rekod dan laluan ke bucket PJ/PK eksport disahkan.

## Keputusan ujian

| Pemeriksaan | Keputusan |
|---|---|
| `npm run check` | Lulus |
| `npm test` | 143/143 lulus |
| PJ + PK dipisah kepada dua rekod | Lulus |
| PJ + PJ dipisah kepada dua rekod | Lulus |
| SK, SP, Aktiviti dan BBM/EMK/KBAT dipadankan mengikut tajuk pelajaran | Lulus pada empat baris contoh sebenar |
| Nombor tugasan aktiviti tidak disalah anggap sebagai sempadan pelajaran | Lulus |
| Rekod PJPK biasa satu pelajaran tidak diubah | Lulus |
| Medan yang tidak dapat dipisahkan dikekalkan dan ditandakan untuk semakan | Lulus |
| Regresi ujian seluruh projek | Lulus |

## Had pengesahan

Pemasangan dependency npm tamat pada had masa persekitaran. Oleh itu, ujian penuh `parseRPTFile()` yang memanggil pustaka `xlsx` terhadap fail asal belum dapat dijalankan di sini. Ujian splitter menggunakan kandungan sel sebenar yang diekstrak daripada workbook, dan `npm run check` serta 143 ujian automatik lulus. `npm run build` juga belum disahkan.

## Skop keselamatan perubahan

Hanya `server/services/file-parser.js` menerima sambungan kecil untuk memanggil splitter khusus PJPK, bersama fail baharu `server/services/pjpk-source-splitter.js`, ujian dan dokumentasi. Laluan parser bukan PJPK tidak memanggil splitter ini. Tiada perubahan dibuat kepada parser PDF, DOCX, CSV, KP2027, takwim atau eksport.


## Versi 1.2.16


### Laporan QA — Sistem Analisis RPT v1.2.16

*Sumber asal: `docs/QA_REPORT_v1.2.16.md`*

## Skop perubahan

Menambah aliran import berbilang fail mengikut subjek/tingkatan dan satu tindakan untuk menjana semua sumber yang diimport. Aliran import satu fail dikekalkan.

## Fungsi baharu

- Pilih sehingga 30 fail PDF, DOC, DOCX, XLS, XLSX atau CSV sekali gus.
- Tetapkan subjek, tingkatan dan tahun sumber secara berasingan bagi setiap fail.
- Tetapkan satu tahun sasaran/takwim untuk kumpulan import.
- Pilihan Auto membolehkan parser workbook memilih helaian mengikut tingkatan seperti aliran sedia ada.
- Pratonton menunjukkan fail berjaya/gagal, kumpulan yang dikenal pasti, rekod dan amaran.
- Batch upload membatalkan keseluruhan penyimpanan jika sekurang-kurangnya satu fail gagal diparse.
- Janaan batch membina semua dokumen dahulu dan menolak seluruh batch sebelum simpanan jika sumber, rekod atau takwim tidak lengkap.
- Pelan sedia ada bagi sourceId yang sama dikemas kini menggunakan ID pelan sedia ada, bukannya diduplikasi.

## Perlindungan fungsi sedia ada

- Endpoint `/api/sources/preview` dan `/api/sources/upload` untuk import satu fail tidak diubah.
- `file-parser.js`, `pjpk-source-splitter.js`, parser KP2027, DOCX, PDF standard, CSV, scheduler serta eksport sedia ada tidak diubah.
- Laluan import pukal memanggil `parseRPTFile` dan `prepareImportedGroup` sedia ada bagi setiap fail; tiada parser baharu untuk kandungan subjek.
- Fail diproses secara berurutan untuk mengawal penggunaan memori.

## Had operasi

- Maksimum 30 fail bagi satu batch.
- Saiz keseluruhan batch: maksimum `min(250 MB, max(80 MB, MAX_UPLOAD_MB × 4))`.
- Maksimum 200 sumber/kumpulan untuk satu tindakan penjanaan.
- Untuk storan Google Drive melalui Apps Script Bridge, setiap fail tertakluk pada had sedia ada 10 MB.
- Fail yang dipilih sebagai Auto memerlukan parser dapat mengenal pasti tahap daripada nama helaian, kandungan atau nama fail mengikut peraturan sedia ada.

## Keputusan ujian

| Pemeriksaan | Keputusan |
|---|---|
| `npm run check` | Lulus |
| `npm test` | 150/150 lulus |
| JSX `client/src/App.jsx` melalui TypeScript transpile diagnostics | 0 ralat |
| Janaan beberapa subjek dan tingkatan dengan takwim sasaran | Lulus |
| Batch ditolak sebelum simpanan jika takwim tiada | Lulus |
| Pelan sedia ada dikemas kini tanpa ID pendua | Lulus |
| UI berbilang fail + tetapan subjek/tingkatan bagi setiap fail | Lulus (semakan regresi UI) |
| Laluan import satu fail dikekalkan | Lulus (semakan regresi UI/API) |

## Had pengesahan

Dependency aplikasi tidak dipasang dalam persekitaran ini. Oleh itu, `npm run build` dan ujian HTTP hujung-ke-hujung menggunakan Express/Multer/XLSX belum dapat dijalankan di sini. Ujian unit, semakan sintaks backend dan diagnostik JSX berjaya. Jalankan `npm install`, `npm run build`, `npm run check` dan `npm test` pada Windows 11 sebelum penggunaan operasi.


## Versi 1.2.17


### Laporan QA — Sistem Analisis RPT v1.2.17

*Sumber asal: `docs/QA_REPORT_v1.2.17.md`*

## Skop pembaikan

Pembaikan memisahkan cuti daripada RPT sumber tahun sebelumnya dengan cuti dalam takwim tahun sasaran. Perubahan merangkumi import/pratonton, bacaan rekod sumber dan penjanaan satu/batch. Parser kandungan subjek (PJPK, KP2027, PDF, DOCX, XLSX dan CSV) tidak dirombak.

## Peraturan yang disahkan

- Jika `sourceYear < targetYear`, rekod cuti daripada RPT sumber lama dibuang dan anotasi cuti lama dikeluarkan daripada rekod PdP.
- Jika `sourceYear === targetYear`, cuti sumber dikekalkan. Baris cuti sahaja tidak dimasukkan ke dalam urutan minggu PdP, tetapi dipautkan semula kepada minggu/tarikh takwim sasaran.
- Untuk sumber tahun yang sama, minggu PdP dipadankan terus kepada nombor minggu takwim yang sama; jika minggu sasaran tiada hari persekolahan, kandungan PdP dialihkan ke minggu pengajaran berikutnya.
- Cuti sasaran dibina daripada `weeks[].holidayRaw`, `termBreaks[]` dan `publicHolidays[]` selepas penjadualan PdP.
- Cuti pada minggu separa dimasukkan ke Catatan apabila ada PdP, atau Perkara apabila tiada PdP.
- Minggu sifar hari persekolahan, contohnya M6 dan M19 dalam takwim Johor 2027, dikekalkan sebagai baris cuti dalam RPT.
- Empat cuti penggal/sekolah tanpa minggu dikekalkan sebagai baris bertarikh.
- Cuti umum di luar minggu sekolah kekal pada helaian Takwim; ia tidak menambah baris cuti hujung minggu dalam jadual pengajaran.
- CSV RPT memasukkan rekod kalendar sasaran; CSV ePBD hanya mengandungi medan kurikulum dan tidak memasukkan baris cuti sahaja.

## Ujian regresi

- `npm run check`: lulus.
- `npm test`: **159 lulus, 0 gagal**.
- Pengujian dasar tahun sumber: 2026 → 2027 membuang cuti sumber lama; 2027 → 2027 mengekalkan cuti sumber.
- Pengujian nama cuti termasuk Thaipusam dan Keputeraan Sultan Johor; frasa PdP seperti “Aktiviti selepas cuti umum” tidak tersalah dianggap sebagai cuti.
- Pengujian takwim Johor 2027 mengesahkan cuti separa, M6, M19, cuti penggal I, cuti pertengahan tahun, cuti penggal II dan cuti akhir persekolahan.
- Pengujian janaan memastikan baris cuti tidak mengubah susunan minggu kandungan PdP.

## Batasan pengesahan

- `npm run build` belum dijalankan kerana Vite tidak tersedia dalam persekitaran audit ini.
- Eksport XLSX melalui ExcelJS belum diuji secara langsung dengan dependency runtime terpasang. Fungsi eksport sedia ada dikekalkan dan laluan data rekod telah diuji pada peringkat unit.
- Sila jalankan pemasangan dependency dan uji satu RPT PDF/Excel sebenar pada Windows 11 sebelum penggunaan penuh.


## Versi 1.2.18


### Laporan QA — Sistem Analisis RPT v1.2.18

*Sumber asal: `docs/QA_REPORT_v1.2.18.md`*

## Isu yang dilaporkan

```text
[RPT API] TypeError: Cannot read properties of undefined (reading 'path')
    at persistBatchEntries
```

## Punca sebenar

Dalam `parseBatchEntries()`, parser membaca fail melalui `item.file.path`, tetapi objek Multer `item.file` tidak dimasukkan ke objek `entry` yang disimpan dalam array `entries`. Apabila endpoint `/api/sources/batch-upload` memanggil `persistBatchEntries(entries, rollback)`, fungsi tersebut cuba mengakses `entry.file.path` dan `entry.file.size`. Oleh sebab `entry.file` tidak wujud, Node.js menghasilkan TypeError tersebut.

## Pembaikan

1. Entri yang berjaya diparse kini menyimpan `file: item.file` bersama metadata dan kumpulan RPT.
2. `persistBatchEntries()` mengesahkan deskriptor melalui `requireBatchUploadedFile(entry)` sebelum menggunakan saiz atau laluan fail.
3. Akses simpanan tempatan (`fs.copyFile`) dan Google Drive/Apps Script Bridge (`fs.readFile`) menggunakan deskriptor fail yang telah disahkan.
4. Jika deskriptor tiada, sistem memulangkan mesej mesra yang meminta pratonton dan muat naik semula, bukan TypeError yang tidak jelas.
5. Pembersihan fail sementara dalam blok `finally` untuk endpoint preview dan upload dikekalkan.

## Skop yang tidak diubah

- Parser PDF, DOCX, XLSX, CSV, KP2027 dan PJPK.
- Dasar cuti/takwim tahun sumber dan sasaran.
- Penjanaan RPT satu fail dan pukal.
- Eksport Excel, PDF, CSV RPT dan CSV ePBD.
- Laluan import satu fail.

## Keputusan ujian

- `npm test`: 162 ujian lulus, 0 gagal.
- `npm run check`: lulus.
- Ujian tambahan memastikan entri batch mengekalkan objek fail Multer dan validasi memberi mesej jelas apabila deskriptor tiada.
- Build frontend belum disahkan dalam persekitaran ini kerana dependency Vite belum dipasang.


## Versi 1.2.19


### Laporan QA — Sistem Analisis RPT v1.2.19

*Sumber asal: `docs/QA_REPORT_v1.2.19.md`*

## Skop pembaikan

Memastikan baris cuti bagi minggu RPT dibina semula berdasarkan takwim sasaran apabila pelan Bank RPT lama tidak mempunyai rekod `targetCalendarEvent`.

## Perubahan

- `buildTargetCalendarEventRecords()` kini menyokong mod nota takwim autoritatif untuk membina rekod export berdasarkan takwim sasaran tanpa bergantung pada nota cuti dalam sumber lama.
- `ensureTargetCalendarEventRecords()` memperkayakan salinan rekod untuk export/pratonton, menggabungkan event sedia ada dan mengelakkan baris cuti berganda.
- `template-exporter.js` menggunakan rekod diperkaya untuk XLSX sekolah, XLSX PDF-standard dan preview/print HTML.
- `server/index.js` memperkayakan CSV RPT individu dan CSV RPT pukal. Endpoint CSV ePBD tidak berubah dan tidak memasukkan baris cuti sahaja.
- Rekod dalam Bank RPT dan fail sumber tidak ditulis semula oleh proses pemulihan ini.

## Ujian khusus

1. Plan lama tanpa event M6 menghasilkan baris `M6 08/02–12/02` dengan `CUTI TBC / AWAL RAMADHAN` dan `TAHUN BARU CINA` daripada takwim Johor 2027.
2. Cuti separa minggu dimasukkan ke CATATAN pada minggu yang mempunyai PdP.
3. Rekod takwim sedia ada digabung tanpa pendua.
4. Cuti penggal tanpa nombor minggu kekal sebagai baris PERKARA bertarikh.
5. CSV RPT memasukkan semula cuti sasaran untuk plan lama; CSV ePBD tidak mengandungi cuti sahaja.

## Keputusan

- `npm test`: 167/167 lulus.
- `npm run check`: lulus.
- Syntax check untuk `server/index.js`, `target-calendar-events.js` dan `template-exporter.js`: lulus.
- Ujian langsung penulisan XLSX/PDF belum dijalankan dalam persekitaran ini kerana dependency runtime tidak dipasang. Logik pembinaan baris standard, takwim dan CSV diuji tanpa dependency tersebut.

## Batasan

Pembaikan ini menggunakan data takwim yang tersimpan untuk `plan.targetYear`. Pastikan takwim tahun sasaran yang betul telah dipilih/dimuat naik. Jika takwim tidak mengandungi nama cuti atau julat tarikh yang diperlukan, sistem tidak mereka nama cuti.


## Versi 1.2.20


### Laporan QA — Sistem Analisis RPT v1.2.20

*Sumber asal: `docs/QA_REPORT_v1.2.20.md`*

Tarikh semakan: 14 Disember 2026

## Skop pembaikan

Pembaikan ini dikhususkan kepada PDF RPT standard yang tahun sumber sama dengan tahun sasaran. Ia menyelesaikan ketidakselarasan apabila nombor minggu dalam PDF tidak sama dengan indeks minggu dalam takwim yang diimport, khususnya apabila terdapat baris cuti tanpa label M.

Contoh daripada PDF Teknologi dan Digital Tingkatan 1 Kumpulan B 2027:

- M5: 01/02/2027–05/02/2027.
- Baris tanpa nombor M: 08/02/2027–12/02/2027 — `Cuti Tambahan KPM (Tahun Baharu Cina)`.
- M6: 15/02/2027–19/02/2027.
- M7: 22/02/2027–26/02/2027.

## Perubahan yang diuji

1. Baris cuti 08/02–12/02 kekal sebagai baris tanpa nombor minggu.
2. M6 kekal pada 15/02–19/02 dan M7 kekal pada 22/02–26/02 walaupun padanan minggu takwim mempunyai indeks berlainan.
3. Tarikh baris cuti tanpa nombor minggu dipaparkan bersama tahun.
4. Teks cuti dalam PDF menjadi sumber utama untuk badan jadual RPT bagi laluan PDF standard tahun yang sama.
5. Catatan cuti separa minggu dalam kolum CATATAN dikekalkan.
6. Baris cuti penggal dan cuti akhir persekolahan yang wujud dalam PDF dikekalkan.
7. Label cuti sintetik yang bercanggah daripada JSON takwim tidak ditambah pada badan RPT PDF standard tahun yang sama.
8. Helaian TAKWIM masih menggunakan data takwim yang diimport.
9. PDF standard tahun sebelumnya dan laluan XLSX, DOCX serta CSV menggunakan laluan sedia ada.
10. Rekod sumber dan pelan Bank RPT tidak ditulis semula semasa pemulihan pratonton/eksport.

## Fail ujian

- `tests/standard-pdf-source-holidays.test.js`
- `tests/standard-rpt-output.test.js`
- Suite regresi lain dalam `tests/*.test.js`.

## Keputusan

- `npm test`: **170/170 lulus**.
- `npm run check`: **lulus**.
- Semakan sintaks untuk backend JavaScript: **lulus**.
- Semakan integriti ZIP: dilaksanakan selepas pakej dibina.

## Batasan

- `npm run build` tidak disahkan dalam persekitaran audit ini kerana dependency frontend/Vite tidak dipasang.
- Eksport XLSX/PDF hujung-ke-hujung belum dijalankan dalam runtime aplikasi penuh. Pembinaan rekod, penjadualan tarikh, baris cuti dan pemformatan tarikh telah diuji melalui ujian automatik.
- PDF imbasan tanpa lapisan teks masih memerlukan OCR. PDF contoh yang dirujuk mempunyai lapisan teks.


## Versi 1.2.21


### QA Report — v1.2.21

*Sumber asal: `docs/QA_REPORT_v1.2.21.md`*

## Ringkasan

- Ujian automatik: **172 lulus, 0 gagal**.
- `npm run check`: lulus.
- JSX frontend `client/src/App.jsx`: TypeScript `transpileModule` diagnostics **0**.
- Ujian pembinaan semula cuti daripada rekod sumber PDF lama: lulus.
- Ujian full-week holiday row: `week:null`, `targetCalendarWeek` kekal metadata; tiada label M6/M19 pada baris cuti: lulus.
- Ujian peristiwa separa minggu dalam CATATAN: lulus.
- ZIP: integriti disahkan selepas pembungkusan.

## Ujian rujukan terhadap PDF yang dimuat naik

Menggunakan susun atur teks posisi yang telah diekstrak daripada fail `RPT 2027 TEKNOLOGI DAN DIGITAL Tingkatan 1 Kump B.pdf`, parser standard mengenal pasti 44 rekod pada halaman 9–15. Apabila rekod cuti-only dipadamkan daripada simulasi pelan lama tetapi disediakan semula melalui rekod sumber asal, output membina semula baris:

- 08/02/2027 – 12/02/2027 — Cuti Tambahan KPM (Tahun Baharu Cina)
- 08/03/2027 – 12/03/2027 — Cuti Penggal 1
- 17/05/2027 – 21/05/2027 — Cuti Tambahan KPM (Hari Raya Korban)
- 24/05/2027 – 04/06/2027 — Cuti Pertengahan Tahun
- 30/08/2027 – 03/09/2027 — Cuti Penggal 2
- 06/12/2027 – 31/12/2027 — Cuti Akhir Persekolahan

M5 kekal pada 01/02–05/02 dengan catatan cuti 05/02 di CATATAN. M6 kekal pada 15/02–19/02 dan M7 pada 22/02–26/02.

## Skop perubahan

Terhad kepada:

- pemulihan rekod cuti-only daripada `sourceId` semasa preview/export;
- pemaparan minggu penuh `schoolDays=0` sebagai baris tanpa nombor minggu;
- merge baris cuti B:H (atau B:G + H jika terdapat Catatan berasingan);
- penghantaran rekod sumber ke fungsi preview, Excel dan CSV RPT.

Parser PJPK, KP2027, Geografi, Sejarah, pembaca Excel/DOCX/CSV dan parser PDF umum tidak dirombak.

## Belum disahkan dalam persekitaran ini

Dependency runtime (termasuk ExcelJS dan Vite) tidak tersedia. Oleh itu `npm run build`, penjanaan XLSX menggunakan ExcelJS dan ujian PDF/Excel hujung-ke-hujung dalam browser perlu disahkan selepas `npm install` di Windows 11.


## Versi 1.2.22


### QA Report — v1.2.22

*Sumber asal: `docs/QA_REPORT_v1.2.22.md`*

## Fokus pembaikan

Pembaikan khusus bagi pengenalan PJPK semasa eksport Excel dan pratonton Bank RPT. Laluan export PJPK menggunakan helaian PJPK khusus serta mengekalkan satu rekod pelajaran pada satu baris fizikal. Laluan generic yang menggabungkan semua rekod seminggu tidak lagi digunakan apabila schema/rekod sumber menunjukkan PJ/PK.

## Semakan sumber

Fail `2026 RPT PJPK T1 - T5.xlsx` diperiksa pada aras workbook/worksheet. Ia mempunyai helaian PERALIHAN dan TINGKATAN 1–5. Header PJ/PK ialah header dua tingkat: `PJ` di baris pertama dan `PK` di baris kedua. Contoh T1 minggu 2 mempunyai dua baris fizikal berasingan:

- PJ — KECERGASAN - Kelenturan (2)
- PJ — KECERGASAN - Komposisi Badan (1)

Baris minggu berikutnya juga mengekalkan susunan asal termasuk PJ+PK dan PK+PJ. MINGGU/TARIKH yang hanya muncul pada baris pertama diwarisi oleh baris pelajaran kedua.

## Pengesahan automatik

- `npm run check` — lulus.
- `npm test` — 182/182 lulus.
- Ujian subjek alias PJPK — lulus.
- Ujian detection eksport dan parser melalui schema `domain` + nilai `PJ`/`PK` — lulus.
- Ujian PJ+PJ, PJ+PK, PK+PJ dan overflow — lulus.
- ZIP — integriti disahkan selepas pembungkusan.

## Batasan pengesahan

Pustaka `xlsx` dan `exceljs` tidak tersedia dalam runtime audit ini. Oleh itu, fail sumber disemak pada aras XLSX/OOXML menggunakan pembaca workbook, tetapi aliran `parseRPTFile()` hujung-ke-hujung dan penjanaan XLSX sebenar belum dijalankan dalam runtime ini. Sila uji satu RPT PJPK Tingkatan 1 selepas `npm install` pada Windows.

## Build dan ujian hujung-ke-hujung

- `npm run build` — belum berjaya dijalankan kerana `vite` tidak tersedia (`vite: not found`) dalam persekitaran audit ini.
- Import penuh melalui `parseRPTFile()` dan eksport Excel dengan ExcelJS belum dijalankan kerana dependency `xlsx` dan `exceljs` tidak dipasang dalam runtime.
- `client/src/App.jsx` diperiksa melalui TypeScript JSX transpilation; tiada diagnostic sintaks.

## Skop keselamatan perubahan

Fail yang diubah berkaitan PJPK: `pjpk-row-layout.js`, pengesanan PJPK khusus dalam `file-parser.js`, pengesanan layout PJPK dalam `template-exporter.js`, ujian PJPK dan metadata versi/dokumentasi. Aliran penjanaan/pemetaan kolum subjek lain tidak diubah.


## Versi 1.2.23


### QA Report — Sistem Analisis RPT v1.2.23

*Sumber asal: `docs/QA_REPORT_v1.2.23.md`*

Tarikh pengesahan: 14 Disember 2026

## Skop perubahan

Penambahan dua pembaca DOCX KP2027 berprofil khusus sahaja:

- Bahasa Inggeris Tingkatan 1 KP2027 v5.
- Teknologi dan Digital Tingkatan 1 KP2027.

Laluan parser sedia ada untuk DSKP, PJPK, PDF, Excel, CSV dan DOCX lain tidak diubah.

## Pengesahan sumber DOCX sebenar

Fail Word sebenar diekstrak kepada `word/document.xml` dan diuji terus menggunakan pembaca profil:

| Sumber | Profil dikesan | Rekod | Nombor minggu unik | Baris cuti |
|---|---|---:|---:|---:|
| Bahasa Inggeris KP2027 v5 | `kp2027-english-v5` | 147 | 44 | 6 |
| Teknologi dan Digital KP2027 | `kp2027-technology-digital` | 50 | 44 | 6 |

Header yang dipulangkan adalah tepat dan mengikut turutan Word:

**Bahasa Inggeris:** `WEEK / DATES`, `SKILL`, `CONTENT STANDARD`, `LEARNING STANDARD`, `SUGGESTED ACTIVITIES`, `EMK & BBM`, `NOTES`.

**Teknologi dan Digital:** `MINGGU / TARIKH`, `PROJEK / TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `CADANGAN AKTIVITI`, `EMK & BBM`, `CATATAN`.

Semakan contoh Minggu 2 Bahasa Inggeris menghasilkan empat rekod kemahiran berasingan. Minggu 2 Teknologi dan Digital menghasilkan dua rekod SP berasingan. Data tidak diringkaskan menjadi satu baris minggu.

## Ujian automatik

- `npm run check`: lulus.
- `npm test`: 187/187 lulus.
- Transpilasi sintaks `client/src/App.jsx`: 0 ralat.
- Transpilasi sintaks `client/src/rpt-print-layout.js`: 0 ralat.
- Pengesanan framework pada kedua-dua dokumen: `KP2027`.
- ZIP: `unzip -t` lulus; tiada ralat integriti.

## Batasan ujian

Persekitaran audit tidak mempunyai `node_modules`. Oleh itu, DOCX ZIP end-to-end melalui JSZip dan penjanaan workbook/PDF melalui ExcelJS/Vite tidak dapat dijalankan di sini. Pengesahan pada fail sebenar adalah pada peringkat `word/document.xml` dan pembaca WordprocessingML yang digunakan oleh laluan DOCX. Selepas `npm install` pada Windows 11, lakukan ujian import/pratonton/eksport sebenar.


## Versi 1.2.24


### QA Report — Sistem Analisis RPT v1.2.24

*Sumber asal: `docs/QA_REPORT_v1.2.24.md`*

## Skop perubahan

Memulihkan template sekolah `Template_RPT_Sekolah_2027_Takwim_Johor_v3.xlsx` sebagai satu-satunya struktur output bagi dua profil DOCX KP2027 baharu. Header Word ialah header sumber sahaja dan dipetakan ke kolum template sekolah.

## Header output disahkan

Subjek biasa: `MINGGU`, `TARIKH`, `PERKARA`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `AKTIVITI`, `BBM / EMK / KBAT`, `CATATAN`.

PJPK mengekalkan tambahan `PJ / PK` seperti template PJPK asal.

## Ujian automatik

- `node --test tests/*.test.js`: 190 lulus, 0 gagal.
- `npm run check`: lulus.
- Ujian profil Bahasa Inggeris dan Teknologi dan Digital: header Word dibaca; output schema dan CSV menggunakan header template sekolah.
- Ujian regresi parser DSKP, PJPK, takwim, cuti, import pukal, CSV ePBD dan fungsi lain: lulus.

## Ujian terhadap fail DOCX sebenar yang dimuat naik

| Fail | Rekod sumber dibaca | Header output |
|---|---:|---|
| RPT Bahasa Inggeris Tingkatan 1 KP2027 Kump B v5 | 147 | 9 header template sekolah |
| RPT Teknologi dan Digital Tingkatan 1 KP2027 Kump B | 50 | 9 header template sekolah |

Semakan contoh Minggu 2 menunjukkan empat kemahiran Bahasa Inggeris kekal sebagai empat kandungan berasingan yang akan dihimpunkan dalam sel template minggu yang sama. Teknologi dan Digital mengekalkan dua rekod SP sebagai dua kandungan berasingan dalam minggu yang sama.

## Batasan pengesahan

- `npm install` belum dijalankan dalam persekitaran audit; `npm run build` Vite belum disahkan.
- Eksport XLSX/PDF sebenar memerlukan dependency runtime dan belum dijalankan secara hujung-ke-hujung di sini. Penghasilan schema, CSV dan ujian logik pemetaan telah lulus.
- Template asal dalam `templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx` dikekalkan dan tidak ditulis semula.

## Perlindungan fungsi

Parser DOCX KP2027 khusus hanya menambah laluan pembacaan sumber. DSKP, PJPK, parser PDF/Excel/CSV, penyusun takwim, eksport ePBD dan import pukal tidak dirombak.


## Versi 1.2.25


### QA Report — Sistem Analisis RPT v1.2.25

*Sumber asal: `docs/QA_REPORT_v1.2.25.md`*

Tarikh: 15 Disember 2026
Asas: `Sistem_Analisis_RPT_v1.2.24_RestoreSchoolTemplate.zip`

## Skop perubahan

1. Normalisasi KP2027 Tingkatan 1 mengekalkan medan subjek asal (BIDANG, SUBBIDANG, KEMAHIRAN, TAJUK, SUBTAJUK, PROJEK, SK dan SP) dan tidak meratakannya ke medan TAJUK generik.
2. Skema output KP2027 Tingkatan 1 membina label khusus subjek, sambil mengekalkan MINGGU dan TARIKH sebagai kolum berasingan serta menyediakan PERKARA, AKTIVITI, BBM / EMK / KBAT dan CATATAN.
3. Exporter Excel, apabila skema mempunyai bilangan kolum sama seperti template, hanya menggantikan nilai teks header pada baris header. Ia tidak memasuki laluan ubah lebar kolum, gaya sel, border, merge atau geometri baris.
4. Tingkatan 2–5 kekal pada laluan skema sumber yang sedia ada. PJPK kekal menggunakan struktur 10 kolum khasnya.
5. Dasar cuti sumber tahun terdahulu dan Takwim tahun sasaran tidak diubah; ujian sedia ada mengesahkan cuti sumber lama ditapis dan cuti sasaran dikekalkan.

## Ujian

- `npm test`: **192 lulus, 0 gagal**.
- `npm run check`: **lulus**.
- Ujian khusus parser/schema KP2027 dan output: **32 lulus, 0 gagal**.
- Ujian termasuk header Sejarah, Geografi, Matematik, Bahasa, PJPK, Teknologi dan Digital; SK kosong tidak direka; Minggu/Tarikh kekal terpisah; Tingkatan 2–5 tidak ditukar kepada header KP2027; nilai BBM/EMK/KBAT dikekalkan.
- Ujian sedia ada bagi cuti sumber lama (2026) dibuang dan cuti tahun sasaran (2027) digunakan: lulus.

## Perlindungan fungsi

Perubahan kod hanya pada `server/services/template-record.js`, `server/services/rpt-output-schema.js` dan `server/services/template-exporter.js`. Ujian berkaitan dikemas kini/ditambah dalam `tests/kp2027-docx-profiles.test.js` dan `tests/rpt-output-schema.test.js`. Tiada perubahan dibuat pada parser PDF/DOCX/Excel/CSV, scheduler, storage, import pukal, Bank RPT, backup, authentication atau API Bridge selain nombor versi health response.

## Batasan ujian dan perkara belum siap

- `node_modules` tidak tersedia dalam persekitaran audit. `npm install`, `npm run build` Vite dan eksport Excel/PDF hujung-ke-hujung tidak dijalankan.
- ZIP asal hanya mengandungi template Excel `.xlsx` serta takwim `.xlsx`; tiada Word template induk `.docx`. Oleh itu, eksport DOCX yang mengekalkan rupa bentuk Word asal belum dilaksanakan atau disahkan. Jangan anggap fungsi Word output tersedia.
- Apabila fail Word template induk diberikan, perlu tambah laluan DOCX output secara berasingan dan ujian visual yang membandingkan layout asal dan hasil selepas isi data.


## Versi 1.2.26


### QA Report — Sistem Analisis RPT v1.2.26

*Sumber asal: `docs/QA_REPORT_v1.2.26.md`*

Tarikh audit: 15 Disember 2026  
Asas kod: pakej `Sistem_Analisis_RPT_v1.2.24_RestoreSchoolTemplate.zip` bersama pembaikan header dinamik v1.2.25 dan penjelasan format daripada tiga imej rujukan pengguna.

## Keputusan ringkas

- `npm test`: **198/198 lulus, 0 gagal**.
- `npm run check`: **lulus**.
- TypeScript transpile syntax `client/src/App.jsx`: **0 diagnostik**.
- Semakan sintaks `client/src/rpt-print-layout.js`: **0 diagnostik**.
- Integriti ZIP asal v1.2.24: `unzip -t` lulus.

## Peraturan header yang dilaksanakan

### Bahasa Inggeris KP2027

`WEEK | DATES | SKILL | CONTENT STANDARD | LEARNING STANDARD | SUGGESTED ACTIVITIES | EMK & BBM | NOTES`

- `WEEK / DATES` daripada sumber dipisahkan kepada `WEEK` dan `DATES`.
- Empat kemahiran Listening, Speaking, Reading dan Writing kekal sebagai rekod berasingan dalam sumber/editor.
- Header asal sumber digunakan mengikut susunan, bukan header generik sistem.

### Bahasa Inggeris DSKP

`WEEK | DATES | THEME / TOPIC | CONTENT STANDARD | LEARNING STANDARD | OBJECTIVES | SUGGESTED ACTIVITIES | NOTES`

- Format ini dikenal pasti berasingan daripada KP2027 melalui header sumber Bahasa Inggeris DSKP.
- Label `WEEK` dikekalkan dan medan julat tarikh daripada sel minggu diasingkan kepada `DATES`.
- `OBJECTIVES` kekal sebagai medan sendiri; tidak dipindahkan ke SP atau Aktiviti.

### KP2027 Tingkatan 1 mengikut sumber sebenar

Semakan WordprocessingML sebenar daripada fail sumber yang tersedia menunjukkan pemetaan dinamik berikut:

- Sejarah, Pendidikan Moral, Sains dan PSV: `MINGGU | TARIKH | BIDANG | SUBBIDANG | STANDARD PEMBELAJARAN | CATATAN`.
- Geografi: `MINGGU | TARIKH | BIDANG | TAJUK | STANDARD PEMBELAJARAN | CATATAN`.
- Matematik: `MINGGU | TARIKH | TAJUK | SUBTAJUK | STANDARD PEMBELAJARAN | CATATAN`.
- Bahasa Melayu: `MINGGU | TARIKH | KEMAHIRAN | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CATATAN`.
- Bahasa Cina dan Bahasa Arab/Arab Komunikasi: label dwibahasa dikekalkan; header minggu/tarikh tetap dipisahkan.
- Teknologi dan Digital: struktur sumber sebenar dikekalkan, sama ada profil DOCX khusus 7 kolum atau susunan fail sumber 5 kolum.
- Pendidikan Islam/Jawi: label Jawi sumber dikekalkan, dengan `TARIKH` berasingan.

Kolum yang tiada dalam fail sumber tidak ditambah secara automatik. Medan seperti TP, Tafsiran dan Standard Prestasi kekal dikecualikan daripada data RPT aktif.

### PJPK

- PJPK KP2027 yang menggunakan `MINGGU | BIDANG | SUBBIDANG | STANDARD PEMBELAJARAN | CATATAN` kekal dengan struktur sumber itu serta `TARIKH` berasingan.
- Layout dua pelajaran PJ/PK lama hanya diaktifkan jika sumber mempunyai kolum/domain `PJ / PK` atau rekod domain `PJ`/`PK`.
- Ujian regresi baharu mengesahkan kedua-dua keadaan tidak bercampur.

## Dasar Takwim

- Minggu, tarikh dan cuti output diambil daripada Takwim tahun sasaran.
- Cuti daripada RPT sumber tahun sebelumnya tidak dibawa sebagai cuti tahun sasaran.
- Julat tarikh sumber yang dibaca parser hanya membantu mengenal pasti minggu/susunan sumber; ia tidak mengatasi tarikh Takwim sasaran.

## Perlindungan fungsi sedia ada

- Tingkatan 2–5 kekal melalui laluan DSKP/KSSM sedia ada dan tidak menerima label KP2027 Tingkatan 1.
- Parser PDF, DOCX, XLSX dan CSV umum, import pukal, Bank RPT, storan, backup, takwim, CSV ePBD dan API Bridge dikekalkan.
- Template Excel asal tidak ditulis semula; ia dibaca semula semasa eksport. Apabila bilangan kolum berubah, gaya template digunakan semula untuk kolum dinamik.
- Tiada database atau fail sumber pengguna daripada pakej asal ditukar.

## Batasan pengesahan

- `node_modules` tidak tersedia dalam persekitaran audit. `npm install`, `npm run build` Vite dan eksport XLSX/PDF sebenar hujung-ke-hujung belum dijalankan.
- Pakej asas mengandungi template Excel `.xlsx`, bukan template Word induk `.docx`. Oleh itu laporan ini **tidak** mendakwa eksport Word dengan layout Word asal telah dilaksanakan.
- Imej rujukan menunjukkan struktur header dan paparan editor; fail Word induk berformat untuk eksport perlu dibekalkan secara berasingan jika eksport DOCX diperlukan.


## Versi 1.2.27


### QA Report — Sistem Analisis RPT v1.2.27

*Sumber asal: `docs/QA_REPORT_v1.2.27.md`*

## Perubahan

1. Bahasa Inggeris sahaja menggunakan output satu baris bagi setiap rekod kemahiran/pelajaran. Apabila satu minggu mempunyai beberapa kemahiran, blok minggu dikembangkan dengan menambah baris dan mengekalkan merge Minggu/Tarikh serta Catatan pada blok minggu itu.
2. Profil header DSKP Bahasa Inggeris dikenal pasti melalui set header sumber penuh dan tidak dihadkan kepada Tingkatan 1. KP2027 Bahasa Inggeris kekal menggunakan profil KP2027 tersendiri.
3. Rekod cuti minggu penuh daripada Takwim sasaran dipadankan ke minggu sasaran menggunakan `targetCalendarWeek`, supaya minggu seperti Minggu 6 tidak disembunyikan hanya kerana rekod cuti tiada `week` PdP.
4. Untuk Bahasa Inggeris, label cuti dipaparkan pada kolum kandungan pertama (SKILL atau THEME / TOPIC), berserta nota tiada PdP. Untuk subjek lain, label cuti dipaparkan dalam PERKARA seperti struktur sedia ada.
5. PJPK dan subjek bukan Bahasa Inggeris kekal menggunakan laluan output sedia ada.

## Pengesahan

- `npm test`: 199/199 lulus.
- `npm run check`: lulus.
- `node --check` untuk `template-exporter.js` dan `rpt-output-schema.js`: lulus.
- Build Vite dan ujian eksport Excel sebenar tidak dapat dijalankan dalam sesi ini kerana dependency projek tidak tersedia; pemasangan dependency tamat masa. Oleh itu, ujian runtime ExcelJS belum ditandakan lulus.

## Batasan

Template Word induk `.docx` belum tersedia dalam pakej asas. Versi ini membaiki output/editor/eksport workbook sekolah yang sedia ada; ia tidak mendakwa eksport Word induk sudah dilaksanakan.


## Versi 1.2.28


### QA Report — Sistem Analisis RPT v1.2.28

*Sumber asal: `QA_REPORT_v1.2.28.md`*

Tarikh audit: 16 Disember 2026

## Asas pembaikan

Pakej dibina sebagai salinan daripada Sistem Analisis RPT v1.2.27. Fail asal tidak ditindih. Template Excel asal, fail takwim, data setempat dan fail sumber pengguna tidak diubah secara langsung.

## Skop pembaikan

1. **Paparan RPT tersimpan / merged cells**
   - Pengembangan baris kemahiran Bahasa Inggeris memeriksa merge aktif dalam kolum Minggu dan Tarikh sebelum mengembangkan blok minggu.
   - Fungsi `mergeVerticalRangeSafely` mengesan julat merge bertindih, mengelakkan merge berulang bagi julat yang sudah tepat, dan mengesahkan semula keadaan sel sebelum merge baharu.
   - Laluan pemetaan span profil KP2027 turut menggunakan helper merge yang sama.

2. **Takwim tahun sasaran dan tahun sumber**
   - Tahun pada tarikh sebenar RPT diutamakan apabila sekurang-kurangnya 60% rekod bertarikh menunjukkan tahun yang sama. Tahun borang import menjadi fallback jika tarikh tidak menyatakan tahun atau tahun pada sumber bercampur.
   - Cuti sumber daripada tahun sebelum tahun sasaran ditapis. Cuti tahun sasaran dibina semula menggunakan Takwim yang dipilih.
   - Rekod pengajaran daripada RPT yang tahunnya sama dengan Takwim dipadankan kepada minggu sasaran berdasarkan julat tarikh sebenar.

3. **Minggu cuti tidak dilangkau**
   - Rekod cuti penuh dipaparkan pada nombor minggu Takwim dan julat tarikh yang betul.
   - Minggu penuh cuti kekal kelihatan walaupun tiada rekod pengajaran.
   - Untuk schema sumber khusus yang tiada kolum `PERKARA`, teks cuti dimasukkan pada kolum kandungan pertama selepas `MINGGU` dan `TARIKH`, tanpa menambah header generik.
   - Metadata `targetCalendarWeek` dikekalkan melalui normalisasi rekod.

## Keputusan ujian automatik

- `npm test`: **210/210 lulus**.
- `npm run check`: **lulus**.
- Ujian regresi termasuk `merged-cell-utils`, `source-holiday-policy`, `scheduler`, `target-calendar-output-enrichment` dan `standard-pdf-source-holidays`.

## Batasan pengesahan

- `node_modules` tidak tersedia dalam persekitaran audit. Pemasangan dependency tidak selesai dalam had masa yang tersedia.
- `npm run build` / Vite build belum disahkan.
- Eksport workbook ExcelJS sebenar dan paparan pratonton yang menggunakan ExcelJS belum dapat diuji hujung-ke-hujung. Ujian merge dibuat menggunakan unit tests worksheet tiruan dan ujian logik berkaitan.
- Oleh itu, pembaikan kod telah lulus ujian automatik, tetapi pengguna masih perlu mengesahkan buka semula RPT tersimpan dan eksport sebenar dalam runtime Windows 11 selepas memasang dependency.

## Perlindungan fungsi sedia ada

Perubahan dihadkan kepada pengendalian merge, metadata minggu Takwim, inferens tahun sumber, pemetaan minggu/tarikh dan ujian berkaitan. Template Excel asal tidak diubah. Parser subjek lain, PJPK, Bank RPT, storan sumber, backup dan CSV ePBD tidak sengaja dirombak.


## Versi 1.2.29


### QA Report — Sistem Analisis RPT v1.2.29

*Sumber asal: `docs/QA_REPORT_v1.2.29.md`*

Tarikh: 16 Disember 2026
Asas: salinan v1.2.28. Pakej asal tidak ditindih.

## Ralat yang dibaiki

Ralat yang dilaporkan semasa membuka semula RPT tersimpan:

`Paparan RPT gagal dimuatkan: Tidak dapat mengembangkan gabungan A27:A30; sel masih tergabung dengan A27.`

## Punca teknikal

Helper merge sebelum ini menggunakan alamat sel master sahaja (contohnya `A27`) untuk nyahgabung. Selepas baris dimasukkan/dikembangkan, julat merge sebenar boleh lebih besar daripada julat sasaran atau metadata registry ExcelJS boleh tidak sepadan dengan keadaan sel live. Nyahgabung master sahaja boleh meninggalkan anak sel masih merged, lalu pemeriksaan selepas itu menolak merge baharu.

## Pembaikan

1. `mergeVerticalRangeSafely()` kini mengenal pasti julat penuh menggunakan `top`, `bottom`, `left`, `right` daripada registry ExcelJS.
2. Keadaan sel live diimbas dan digabungkan (union) dengan registry untuk membetulkan julat yang ketinggalan selepas penyisipan baris.
3. Jika julat sasaran hanya sebahagian daripada merge yang lebih besar, keseluruhan julat lama dinyahgabung dahulu.
4. Semakan “sudah merged” hanya dianggap tepat apabila sempadan merge sebenar sama dengan julat sasaran, bukan sekadar apabila target berada di dalam merge yang lebih besar.
5. Pemeriksaan selepas nyahgabung dibuat semula; jika metadata masih menunjukkan merge, retry menggunakan julat penuh yang telah dikenal pasti.

## Ujian

- `node --test tests/merged-cell-utils.test.js`: **12/12 lulus**.
- `npm run check`: **lulus**.
- `npm test`: **212/212 lulus**.
- Ujian regresi baharu meliputi julat merge sebenar lebih besar daripada sasaran (`A27:A32` berbanding `A27:A30`) dan registry yang menyatakan `A27:A30` sedangkan sel live menunjukkan `A27:A32`.

## Skop dan batasan

Hanya `server/services/merged-cell-utils.js`, ujian berkaitan, nombor versi dan dokumentasi dikemas kini. Template Excel, parser, Bank RPT, data setempat, backup, fail sumber dan modul Takwim tidak diubah.

Dependency `exceljs` tidak berjaya dipasang dalam persekitaran pembinaan, maka ujian sebenar ExcelJS dan Vite build tidak dapat dijalankan di sini. Ujian unit simulasi meliputi tingkah laku merge yang menyebabkan ralat tersebut; pengguna perlu mengesahkan buka semula RPT dalam runtime Windows selepas memasang dependency.


## Versi 1.2.30


### QA Report — Sistem Analisis RPT v1.2.30

*Sumber asal: `docs/QA_REPORT_v1.2.30.md`*

Tarikh: 16 Disember 2026  
Asas: salinan v1.2.29. Pakej terdahulu tidak ditindih.

## Punca sebenar ralat berulang

Mesej yang dilaporkan ialah:

`Paparan RPT gagal dimuatkan: Tidak dapat mengembangkan gabungan A27:A30; sel masih tergabung dengan A27.`

Semakan kod menunjukkan `expandEnglishSkillWeekRows()` masih memanggil `worksheet.unMergeCells(masterAddress)` (contohnya `A27`) sebelum `spliceRows()`. Ini ialah panggilan terus yang tidak menggunakan helper selamat v1.2.29. ExcelJS memerlukan keseluruhan julat merge, contohnya `A27:A30`; jika hanya master diberikan, sel sambungan boleh kekal tergabung. Helper merge kemudian mengesan sel masih bergabung dan menghentikan pratonton.

## Pembaikan v1.2.30

1. Tambah `unmergeMergedRangeByMaster()` untuk mengira julat penuh daripada registry ExcelJS dan sel live.
2. Gabungkan bounds registry dengan julat live untuk menangani metadata yang ketinggalan selepas penyisipan baris.
3. `expandEnglishSkillWeekRows()` kini menggunakan helper tersebut bagi lajur Minggu dan Tarikh.
4. Tambah pemeriksaan keras sebelum `spliceRows()`; jika masih ada sel merged, sistem berhenti dengan mesej nyahgabung yang tepat, bukan meneruskan ke merge baharu.
5. Tiada perubahan dibuat pada parser, pengiraan Takwim, peraturan cuti, PJPK, Bank RPT, storan atau template.

## Ujian

- Ujian regresi full range `A27:A30`: ditambah.
- Ujian registry stale berbanding live `A27:A32`: ditambah.
- `npm test`: **214/214 lulus**.
- `npm run check`: **lulus**.
- `node --check` untuk `template-exporter.js` dan `merged-cell-utils.js`: **lulus**.

## Batasan

Ujian sebenar menggunakan ExcelJS runtime, buka semula RPT yang disimpan pada komputer pengguna dan Vite build perlu disahkan selepas dependency dipasang pada Windows 11. Pembaikan kali ini membetulkan panggilan terus yang tertinggal dan menguji helper yang digunakan oleh laluan pengembangan tersebut.


## Versi 1.2.31


### QA Report — Sistem Analisis RPT v1.2.31

*Sumber asal: `docs/QA_REPORT_v1.2.31.md`*

Tarikh binaan: 16 Disember 2026

## Asas pembinaan

Pakej ini dibina semula daripada kod sumber v1.2.26 kerana ralat merged-cell mula diperkenalkan apabila output Bahasa Inggeris dikembangkan dalam v1.2.27. Pemetaan subjek dan laluan parser daripada v1.2.26 dikekalkan sebagai baseline.

## Pembaharuan terhad

1. Bahasa Inggeris KP2027 dan DSKP: satu rekod kemahiran menjadi satu baris fizikal.
2. Worksheet Bahasa Inggeris dibina sebagai worksheet baharu dengan menyalin gaya/ukuran template. Merged cells data daripada worksheet asal tidak disalin.
3. Minggu/Tarikh digabung secara menegak sekali sahaja selepas semua baris kemahiran ditulis.
4. Laluan Bahasa Inggeris tidak memanggil `unMergeCells()` atau `spliceRows()` pada merge sedia ada seperti `A27:A28`.
5. Cuti penuh takwim sasaran kekal sebagai minggu bernombor. Rekod event dengan `week:null` dipadankan semula menggunakan `targetCalendarWeek`.
6. Tahun sumber diinfer daripada tahun yang tercetak pada tarikh dokumen apabila majoriti tarikh jelas. Cuti sumber tahun terdahulu ditapis; cuti takwim tahun sasaran dibina semula.
7. Header Bahasa Inggeris DSKP dikekalkan mengikut susunan sumber pada Tingkatan 2–5 apabila set header lengkap dikenal pasti.

## Fungsi yang dilindungi

- Parser PDF, DOCX, XLSX dan CSV selain profil pemetaan Bahasa Inggeris yang dinyatakan tidak dirombak.
- PJPK kekal menggunakan laluan khas PJ/PK sedia ada.
- Subjek KP2027 selain Bahasa Inggeris kekal menggunakan pemetaan sumber v1.2.26.
- Subjek Tingkatan 2–5 selain Bahasa Inggeris kekal menggunakan template dan laluan asal.
- Template asal tidak ditulis semula.
- Data tempatan `local-db.json`, fail `.env` dan fail sumber pengguna tidak dimasukkan atau diubah.

## Keputusan ujian yang benar-benar dijalankan

- `npm run check`: LULUS.
- Ujian terpilih `english-output-layout`, `source-holiday-policy`, `scheduler`, `target-calendar-output-enrichment` dan `rpt-output-schema`: 60/60 LULUS.
- Sintaks `template-exporter.js`, `scheduler.js`, `target-calendar-events.js` dan `server/index.js`: LULUS melalui `node --check`.
- Ujian penuh `npm test`: BELUM dijalankan kerana dependency projek (`exceljs`, Vite dan lain-lain) tidak tersedia; percubaan pemasangan dependency tidak berjaya dalam persekitaran binaan ini.
- Vite build dan eksport XLSX/PDF hujung-ke-hujung: BELUM disahkan.

## Ujian wajib pada Windows 11

1. `npm install`
2. `npm run check`
3. `npm test`
4. `npm run build`
5. Buka RPT Bahasa Inggeris tersimpan yang sebelum ini memaparkan ralat `A27:A28`.
6. Semak Minggu 2: Listening, Speaking, Reading dan Writing mesti menjadi baris berasingan.
7. Semak Minggu 6: CUTI 08–12 Februari 2027 mesti muncul sebagai Minggu 6.
8. Uji eksport Excel dan Cetak/PDF.
9. Uji satu RPT PJPK dan satu subjek bukan Bahasa Inggeris sebagai regresi.

**Status:** Pakej kod disediakan dengan pembaikan seni bina pada laluan BI; pengesahan runtime ExcelJS pada komputer pengguna masih diperlukan.


## Versi 1.2.32


### QA Report — Sistem Analisis RPT v1.2.32

*Sumber asal: `docs/QA_REPORT_v1.2.32.md`*

## Skop perubahan

Pembersihan teks yang ditandakan pada empat tangkap layar pengguna. Tiada perubahan dibuat kepada parser atau pemetaan kandungan.

## Perubahan output

1. Subjudul RPT: kekalkan `RPT SEKOLAH | TINGKATAN n`; buang akhiran `| TAHUN yyyy | TAKWIM JOHOR`. Lencana tahun di kepala halaman kekal.
2. Halaman Takwim: buang atribusi `Sumber: nama fail ...` dan keterangan `Baris berlorek: cuti / tiada persekolahan`; tajuk dan jadual Takwim kekal.
3. Muka hadapan: buang baris `Dokumen Kurikulum` / nama framework pada bawah Tingkatan.
4. Pengesahan: kekalkan `Jawatan:` tanpa nilai `Guru Mata Pelajaran`, `Ketua Panitia` atau `Guru Besar / Pengetua`. Label Nama, Tarikh, tajuk pengesahan dan garisan tandatangan kekal.

## Modul disentuh

- `client/src/rpt-print-layout.js`
- `shared/calendar-print-layout.js`
- `server/services/template-exporter.js`
- `tests/rpt-print-layout.test.js`
- `tests/calendar-print-layout.test.js`
- `package.json` dan `CHANGELOG.md`

## Perlindungan fungsi

Parser PDF/DOCX/XLSX/CSV, profil subjek KP2027/DSKP, PJPK, pengagihan minggu, peraturan cuti tahun sasaran, Bank RPT, database dan struktur template tidak diubah.

## Pengesahan

- Ujian khusus paparan RPT dan Takwim: **10/10 lulus**.
- `npm run check`: **lulus**.
- `npm test`: **209/211 lulus**. Dua ujian gagal ialah `PDF standard same-year` dalam `tests/standard-pdf-source-holidays.test.js`; ujian yang sama juga gagal pada pakej asal v1.2.31 (**208/210**), jadi tiada kegagalan baharu diperkenalkan oleh perubahan v1.2.32.
- Build Vite dan eksport Excel/PDF hujung-ke-hujung: belum disahkan kerana `node_modules` tidak disertakan dalam pakej asas.


## Versi 1.2.33


### QA Report — Sistem Analisis RPT v1.2.33

*Sumber asal: `docs/QA_REPORT_v1.2.33.md`*

## Skop

Memasukkan semua baris `TERM_BREAK` dan `SCHOOL_BREAK` daripada Takwim tahun sasaran ke dalam jadual RPT. Punca yang dikenal pasti: pembinaan worksheet khas Bahasa Inggeris hanya mengelompokkan rekod yang mempunyai nombor minggu, lalu rekod Cuti Penggal tanpa minggu tidak dimasukkan ke jadual walaupun telah dijana oleh modul takwim.

## Perubahan

1. `server/services/english-output-layout.js` kini mengekalkan rekod Cuti Penggal tanpa nombor minggu sebagai blok bertarikh dan menyusunnya secara kronologi bersama blok minggu.
2. `server/services/template-exporter.js` menulis baris khas dalam worksheet Bahasa Inggeris: kolum minggu kosong, tarikh penuh, nama cuti dalam ruang kandungan yang digabungkan secara mendatar. Tiada sel merge menegak template lama diubah.
3. Laluan subjek biasa dan PJPK terus mengisi slot cuti yang telah sedia ada pada template. Eksport kini gagal dengan mesej jelas jika slot template tidak mencukupi berbanding rekod cuti dalam Takwim.
4. `client/src/rpt-print-layout.js` memaparkan baris peristiwa/cuti dalam cetakan PDF dengan ruang kandungan digabungkan seperti layout template.
5. Template Excel asal, parser, pemetaan header, PJPK, database, Bank RPT dan data sumber tidak diubah.

## Takwim Johor 2027

Empat baris khas disahkan daripada data `termBreaks`:

- 06.03.2027 – 14.03.2027 — CUTI PENGGAL I TAHUN 2027.
- 22.05.2027 – 06.06.2027 — CUTI PERTENGAHAN TAHUN 2027.
- 28.08.2027 – 05.09.2027 — CUTI PENGGAL II TAHUN 2027.
- 04.12.2027 – 31.12.2027 — CUTI AKHIR PERSEKOLAHAN 2027.

Minggu 19 kekal 17.05.2027–21.05.2027; Cuti Pertengahan Tahun muncul selepasnya; Minggu 20 kekal 07.06.2027–11.06.2027.

Semua helaian template biasa dan PJPK yang diperiksa mempunyai empat slot cuti khas sedia ada pada baris 23, 43, 68 dan 95.

## Keputusan ujian

- Ujian fokus layout Bahasa Inggeris, enrichment takwim, paparan cetak/PDF: **25/25 lulus**.
- `npm run check`: **lulus**.
- `npm test`: **213 jumlah, 211 lulus, 2 gagal**.
- Dua kegagalan `standard-pdf-source-holidays.test.js` ialah kegagalan sedia ada dalam pakej baseline v1.2.32: ujian baseline mempunyai 211 ujian, 209 lulus dan dua kegagalan sama dengan assertion yang sama. Tiada kegagalan baharu dalam perubahan ini.

## Batasan

- `node_modules` tidak terdapat dalam persekitaran binaan. Oleh itu Vite build dan eksport ExcelJS hujung-ke-hujung tidak dijalankan di sini. Jalankan `npm install`, kemudian uji pratonton RPT dan eksport Excel/PDF pada Windows 11.


## Versi 1.2.34


### QA Report — Sistem Analisis RPT v1.2.34

*Sumber asal: `docs/QA_REPORT_v1.2.34.md`*

## Skop pembaikan

Baris Cuti Penggal, Cuti Pertengahan Tahun dan Cuti Akhir Persekolahan kini menggunakan satu sel gabungan lebar yang memaparkan nama cuti dan julat tarikh bersama. Kolum minggu kekal kosong pada baris khas tersebut.

## Perubahan output

- **Subjek biasa:** slot template asal yang mempunyai merge `C:I` diganti kepada satu sel `B:I`.
- **PJPK:** slot cuti menggunakan ruang lebih lebar template PJPK, iaitu satu sel `B:J`; lajur minggu di `A` dikekalkan kosong. Baris pengajaran PJ/PK tidak diubah.
- **Bahasa Inggeris KP2027/DSKP:** baris cuti menggunakan satu sel `B:H` yang menggabungkan nama cuti dan tarikh. Sel Minggu `A` kekal berasingan dan kosong.
- **RPT yang dibaca daripada PDF standard:** baris Cuti Penggal menggunakan satu sel `A:H`; baris program/UASA biasa mengekalkan format asal.
- **Paparan dan cetakan/PDF:** render baris cuti diselaraskan dengan gabungan sel dalam eksport Excel.

Contoh kandungan sel:

`CUTI PERTENGAHAN TAHUN 2027`

`22.05.2027 – 06.06.2027`

Tiada SK, SP, aktiviti PdP atau nombor minggu direka untuk baris cuti penggal.

## Fail kod yang berubah

- `server/services/standard-rpt-output.js`
- `server/services/term-break-merge.js` (modul baharu)
- `server/services/template-exporter.js`
- `client/src/App.jsx`
- `client/src/rpt-print-layout.js`
- `tests/standard-rpt-output.test.js`
- `tests/term-break-merge.test.js` (ujian baharu)
- `package.json`, `README.md`, `CHANGELOG.md`

Template Excel asal, parser, pemetaan subjek, PJPK lesson layout, Takwim, Bank RPT dan database tidak diubah.

## Keputusan ujian

- Ujian fokus label, layout BI, slot template biasa/PJPK dan merge: **15/15 lulus**.
- `npm run check`: **lulus**.
- Transpilasi sintaks `client/src/App.jsx` menggunakan TypeScript: **lulus**.
- `npm test`: **218 jumlah, 216 lulus, 2 gagal**.
- Dua kegagalan ialah ujian lama `standard-pdf-source-holidays.test.js` (ujian 162 dan 163). Kegagalan yang sama telah direkodkan dalam QA v1.2.33 (213 jumlah, 211 lulus); perubahan v1.2.34 tidak mengubah parser/aturan yang diuji oleh kedua-dua kes tersebut.

## Batasan pengesahan

Pemasangan dependency npm tamat masa dalam persekitaran audit dan `node_modules` tidak tersedia. Oleh itu Vite build serta eksport/pembukaan workbook ExcelJS secara hujung-ke-hujung belum dapat dijalankan di sini. Penggantian julat merge telah diuji menggunakan mock worksheet yang mengesahkan `C:I` → `B:I`, `C:J` → `B:J` dan `B:H` tanpa mengubah kolum minggu.

Ujian penerimaan akhir masih perlu dibuat pada Windows 11 selepas `npm install`, dengan membuka pratonton, eksport Excel dan cetakan/PDF untuk subjek biasa, Bahasa Inggeris dan PJPK.


## Versi 1.2.35


### QA Report — Sistem Analisis RPT v1.2.35

*Sumber asal: `docs/QA_REPORT_v1.2.35.md`*

## Asas versi

Berasaskan pakej v1.2.34. Perubahan pembangunan terhad kepada bacaan workbook PJPK T1–T5 dan pencegahan pendua baris cuti sumber PJPK yang sudah dibekalkan oleh Takwim sasaran.

## Audit workbook sebenar

Fail `RPT_PJPK_Tingkatan_1-5_2027(2).xlsx` diperiksa menggunakan pembaca workbook. Helaian, header dan rekod cuti sepadan seperti berikut:

| Helaian | Minggu bernombor | Baris pelajaran | Baris cuti penggal tanpa nombor |
|---|---:|---:|---:|
| TINGKATAN 1 | 44 | 84 | 4 |
| TINGKATAN 2 | 44 | 73 | 4 |
| TINGKATAN 3 | 44 | 72 | 4 |
| TINGKATAN 4 | 44 | 73 | 4 |
| TINGKATAN 5 | 44 | 73 | 4 |

Header setiap helaian T1–T5: `MINGGU`, `TARIKH`, `PERKARA`, `PJ / PK`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `AKTIVITI`, `BBM / EMK / KBAT`, `CATATAN`. Helaian `PERALIHAN` dan `RUJUKAN TAKWIM` tidak termasuk dalam pemilihan semua T1–T5.

Cuti penggal tanpa nombor minggu yang ditemui dalam setiap helaian: 06.03–14.03.2027, 22.05–06.06.2027, 28.08–05.09.2027, dan 04.12–31.12.2027. Cuti minggu bernombor seperti M6/M19 kekal berasingan daripada empat baris tersebut.

## Perubahan kod

- `server/services/pjpk-row-layout.js`: pengenalan baris cuti penggal PJPK tanpa nombor minggu.
- `server/services/file-parser.js`: baris tersebut tidak menerima `lastWeek + 1`; metadata `sourceTermBreakCalendarRow` ditambah. Minggu/tarikh bagi baris sambungan pelajaran tetap diwarisi seperti sebelumnya.
- `server/services/target-calendar-events.js`: baris sumber yang telah ditandakan sebagai cuti penggal PJPK tidak digandakan apabila Takwim sasaran sudah menjana baris cuti tersebut.
- `tests/pjpk-row-layout.test.js`, `tests/pjpk-multilevel-workbook.test.js`, `tests/target-calendar-output-enrichment.test.js`: ujian pemilihan helaian, header, urutan pelajaran, pengenalan cuti tanpa minggu dan pencegahan pendua.

## Keputusan ujian

- Ujian fokus parser PJPK, splitter PJPK dan kalendar: **36/36 lulus**.
- `npm run check`: **lulus**.
- `npm test`: **222/224 lulus**. Dua kegagalan masih dalam `tests/standard-pdf-source-holidays.test.js`; kedua-dua ujian yang sama turut gagal dalam baseline v1.2.34 (**216/218**), jadi ia bukan regresi perubahan PJPK ini.
- `npm run build`: belum dapat dijalankan kerana `vite` tidak tersedia dalam persekitaran audit (`node_modules` belum dipasang).

## Perlindungan skop

Tiada perubahan pada laluan Bahasa Inggeris, template Bahasa Inggeris, template subjek biasa, template PJPK, UI, storage, database atau Bank RPT. Tiada data pengguna dimasukkan ke dalam pakej kod.

## Ujian manual disyorkan

Selepas `npm install` pada Windows:
1. Import workbook PJPK dengan Tingkatan 1 sahaja dan semak rekod di Bank RPT.
2. Import workbook PJPK dengan pilihan semua Tingkatan dan pastikan lima kumpulan T1–T5 terbentuk secara berasingan.
3. Pastikan urutan PJ/PK dan baris sambungan kekal seperti sumber.
4. Pastikan empat cuti penggal muncul sekali sahaja di slot template yang betul.
5. Sahkan eksport Excel dan PDF untuk satu tingkatan, kemudian semua tingkatan.
6. Uji semula Bahasa Inggeris dan satu subjek biasa untuk memastikan ia tidak berubah.


## Versi 1.2.36


### QA Report — Sistem Analisis RPT v1.2.36

*Sumber asal: `docs/QA_REPORT_v1.2.36.md`*

## Skop

Pemulihan laluan pembacaan PDF buku RPT standard. Baseline ialah v1.2.35. Perubahan terhad kepada `standard-rpt-pdf.js`, laluan PDF dalam `file-parser.js`, ujian PDF, versi dan dokumentasi.

## Dapatan struktur fail contoh

Kelapan-lapan PDF yang dimuat naik mempunyai:
- Halaman 1: kulit hadapan dan maklumat subjek/tingkatan.
- Halaman 2–7: isi kandungan, Rukun Negara, FPK, Visi/Misi, Maklumat Guru dan Jadual Waktu.
- Halaman 8: Takwim Persekolahan 2027.
- Halaman 9: header dan jadual Rancangan Pengajaran Tahunan.
- Halaman akhir: pengesahan.

Parser mula mengimbas pada halaman 9 dan mengesan header jadual. Jika jadual bermula pada halaman selepas 9, halaman pertama yang headernya sepadan digunakan sebagai `sourcePdfPageStart`.

## Profil disokong

- Tujuh kolum Bahasa Melayu.
- Tujuh kolum Bahasa Inggeris.
- Keserasian lapan kolum lama yang mempunyai KOMPETENSI/COMPETENCY.

Bagi tujuh kolum, CATATAN/NOTES dipetakan dari kolum terakhir. Medan KOMPETENSI tidak direka.

## Semakan kepada lapan PDF sebenar

| Subjek | Tingkatan | Muka surat mula RPT | Halaman jadual dibaca | Rekod | Minggu selepas pengembangan |
|---|---:|---:|---:|---:|---:|
| Additional Mathematics | 4 | 9 | 9–14 (6) | 47 | 42 |
| Bahasa Melayu | 2 | 9 | 9–47 (39) | 47 | 42 |
| Biologi | 4 | 9 | 9–25 (17) | 47 | 42 |
| English | 2 | 9 | 9–35 (27) | 47 | 42 |
| Fizik | 4 | 9 | 9–16 (8) | 47 | 42 |
| Kimia | 4 | 9 | 9–16 (8) | 47 | 42 |
| Matematik | 2 | 9 | 9–15 (7) | 47 | 42 |
| Perniagaan | 4 | 9 | 9–12 (4) | 35 | 42 |

Pengesahan ini menggunakan teks dan kedudukan item daripada halaman PDF sebenar yang ditukar kepada fixture halaman untuk menguji pengelompokan baris dan geometri kolum. Ia bukan ujian penuh panggilan `pdf-parse` di backend.

## Ujian automatik

- Ujian fokus `tests/standard-rpt-pdf.test.js`: **9/9 lulus**.
- Ujian header Bahasa Melayu tujuh kolum: lulus.
- Ujian header Bahasa Inggeris tujuh kolum: lulus.
- Ujian keserasian header lapan kolum terdahulu: lulus.
- Ujian carian halaman RPT sebenar bermula selepas halaman 9: lulus.
- `npm run check`: **lulus**.
- `npm test`: **225/227 lulus**.

Dua ujian yang masih gagal ialah ujian lama `standard-pdf-source-holidays.test.js` yang sama seperti baseline sebelumnya: `PDF standard same-year: cuti 08/02-12/02...` dan `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama...`. v1.2.35 merekodkan baseline 222/224 dengan dua kegagalan ini; tiga ujian PDF baharu ditambah dan lulus dalam v1.2.36. Tiada kegagalan baharu dikenal pasti.

## Had pengesahan

- `npm install` tamat masa dalam persekitaran audit; tiada `node_modules` tersedia.
- Panggilan `pdf-parse` hujung-ke-hujung melalui backend belum dijalankan.
- `npm run build` Vite dan eksport ExcelJS/PDF sebenar belum diuji.
- PDF imbasan tanpa lapisan teks memerlukan OCR dan tidak diliputi.

## Ujian penerimaan pada Windows 11

1. Jalankan `npm install`.
2. Jalankan `npm run check` dan `npm test`.
3. Jalankan `npm run build`.
4. Import satu PDF Bahasa Melayu, satu PDF Bahasa Inggeris dan satu PDF subjek STEM.
5. Pastikan pratonton menunjukkan kandungan bermula daripada jadual RPT muka surat 9; muka surat 1–8 tidak menjadi rekod PdP.
6. Semak M1, cuti, UASA, minggu julat dan kandungan CATATAN.
7. Eksport Excel dan PDF, kemudian buka semula rekod daripada Bank RPT.


## Versi 1.2.37


### QA Report — Sistem Analisis RPT v1.2.37

*Sumber asal: `docs/QA_REPORT_v1.2.37.md`*

## Skop

Pembaikan khusus pemilihan template Bahasa Inggeris bagi import PDF/Word.

## Perubahan

- `standard-pdf-template-profile.js`: memetakan profil PDF tujuh kolum English kepada schema English DSKP; menyokong lapan kolum lama dengan `COMPETENCY`.
- `file-parser.js`: menyimpan schema sumber English dan metadata `sourcePdfTemplateProfile`, `sourcePdfLanguage`, `sourcePdfColumnCount`.
- `template-record.js`: mengekalkan metadata profil PDF melalui normalisasi rekod.
- `template-exporter.js`: PDF standard English tidak lagi dihantar kepada worksheet PDF generik; ia meneruskan laluan English worksheet builder seperti DOCX/XLSX English.
- Subjek bukan English kekal pada laluan PDF generik.

## Header output English DSKP

`WEEK | DATES | THEME / TOPIC | CONTENT STANDARD | LEARNING STANDARD | OBJECTIVES | SUGGESTED ACTIVITIES | NOTES`

Minggu dan tarikh dipisahkan. Data lain dipadankan mengikut kolum sumber halaman RPT yang dikesan bermula halaman 9.

## Ujian

- Ujian penghalaan PDF English/schema: 5/5 lulus.
- `tests/standard-rpt-pdf.test.js`: lulus.
- `tests/rpt-output-schema.test.js`: lulus.
- Jumlah ujian yang dijalankan khusus: 41/41 lulus.
- `npm run check`: lulus.

## Had pengesahan

Persekitaran binaan ini tidak mengandungi `node_modules`. Oleh itu Vite build, ExcelJS export hujung-ke-hujung dan ujian import PDF/DOCX melalui runtime Windows belum disahkan di sini. Selepas `npm install` pada Windows, uji satu PDF English, satu DOCX English, satu PDF Bahasa Melayu dan PJPK.

## Perlindungan skop

Tiada perubahan pada template PJPK, parser umum subjek bukan English, Takwim, Bank RPT atau database. Bahasa Inggeris menggunakan English headers/layout; subjek lain tidak dihantar ke laluan tersebut.


## Versi 1.2.38


### QA Report — Sistem Analisis RPT v1.2.38

*Sumber asal: `docs/QA_REPORT_v1.2.38.md`*

## Skop

Pembaikan khusus parser PDF English Tingkatan 2–5: setiap skill dibaca sebagai rekod/baris tersendiri, dengan kandungan pada CONTENT STANDARD, LEARNING STANDARD, OBJECTIVES, SUGGESTED ACTIVITIES dan NOTES dikekalkan sebaris dengan skill berkenaan.

## Pengesahan terhadap PDF sebenar yang dibekalkan

Keempat-empat fail PDF sebenar diuji pada semua halaman RPT bermula halaman 9:

| Sumber | Halaman jadual dibaca | Rekod kemahiran | Kemahiran pertama yang dikesan |
|---|---:|---:|---|
| English Tingkatan 2 | 27 | 234 | 1.0 Listening Skills |
| English Tingkatan 3 | 30 | 234 | 1.0 Listening |
| English Tingkatan 4 | 30 | 234 | 1.0 Listening Skills |
| English Tingkatan 5 | 38 | 234 | LISTENING |

Setiap fail menghasilkan enam rekod kemahiran bagi setiap 39 minggu pengajaran yang mempunyai kandungan: Listening, Speaking, Reading, Writing, Literature in Action dan Language Awareness. Kandungan kolum bagi setiap rekod diuji tidak kosong pada SK/SP bagi kemahiran biasa. Baris sambungan/wrapped text diserap ke rekod kemahiran yang sama.

## Regresi

- PDF Bahasa Melayu Tingkatan 2 diuji dengan parser yang sama tanpa mod English skill split; parser mengekalkan tingkah laku asal pengumpulan baris mengikut minggu.
- Ujian automatik fokus: 20/20 lulus (`standard-rpt-pdf`, `english-standard-pdf-template`, `english-output-layout`).
- `npm run check`: lulus.
- Full `npm test` dan Vite build tidak dijalankan kerana `node_modules` tidak tersedia dalam persekitaran audit.

## Fail yang diubah

- `server/services/standard-rpt-pdf.js`
- `server/services/file-parser.js`
- `tests/standard-rpt-pdf.test.js`
- `package.json`

## Perlindungan skop

Mod pemisahan hanya aktif apabila subjek import ialah `English` atau `Bahasa Inggeris`. Parser PDF subjek lain, parser DOCX/XLSX, PJPK, Takwim, eksport CSV ePBD dan modul lain tidak diubah.


## Versi 1.2.39


### QA Report — Sistem Analisis RPT v1.2.39

*Sumber asal: `docs/QA_REPORT_v1.2.39.md`*

## Tujuan

Membetulkan rekod cuti Minggu 6 yang tidak dipaparkan apabila PDF English mempunyai satu baris tarikh tanpa nombor minggu: `08/02 – 12/02 · MOE Additional Holiday (Tahun Baharu Cina)`.

## Pengesahan sumber

PDF sebenar English Tingkatan 2 diperiksa pada halaman 11–12:

- Halaman 11: M5 (01/02–05/02), kemudian baris tarikh tanpa M-number 08/02–12/02 dengan label MOE Additional Holiday.
- Halaman 12: sumber M6 bertarikh 15/02–19/02.
- Takwim sasaran Johor 2027: 08/02–12/02 ialah Minggu 6 `NO_SCHOOL`/0 hari sekolah; 15/02–19/02 ialah Minggu 7.

## Perubahan

1. `week-distributor.js` mengenali `MOE Additional Holiday`, `Additional Holiday`, `Public Holiday` dan `School Holiday` sebagai label cuti sumber.
2. `target-calendar-events.js` mengecualikan hanya English PDF daripada laluan khas same-year PDF yang mengutamakan teks sumber sahaja. English kini menggunakan rekod minggu cuti penuh dari Takwim sasaran dan menggabungkan label cuti sumber pada rekod yang sama. Laluan PDF subjek bukan-English tidak berubah.
3. Ujian tambahan mengesahkan parser mengeluarkan baris cuti tanpa minggu dan penghalaan menyusun M6/15–19 Feb kepada Minggu 7.

## Keputusan ujian

- Ujian fokus: 22 ujian; 20 lulus, termasuk ujian parser baris MOE Additional Holiday, pemetaan Minggu 6/7 dan perlindungan subjek bukan-English. Dua kegagalan lama dalam `standard-pdf-source-holidays.test.js` kekal.
- Full `npm test`: **235/237 lulus**.
- Baseline v1.2.38 sebelum perubahan: **232/234 lulus**; dua ujian gagal yang sama ialah: `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6` dan `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`. Kedua-duanya kekal isu ujian lama di luar skop English; tiada kegagalan baharu ditambah.
- `npm run check`: **lulus**.
- Vite build dan operasi penuh `pdf-parse` belum disahkan dalam runtime Windows kerana semua dependency deployment belum dipasang dalam persekitaran audit.

## Skop dilindungi

Tidak mengubah parser English skill-split, template English, PDF subjek bukan-English, DOCX/XLSX, PJPK T1–T5, template subjek lain, Takwim import, Bank RPT atau database.


## Versi 1.2.40


### QA Report — Sistem Analisis RPT v1.2.40

*Sumber asal: `docs/QA_REPORT_v1.2.40.md`*

## Isu yang diperbaiki

Paparan RPT bagi PDF DSKP bukan-English gagal apabila worksheet mengandungi rekod Cuti Penggal:

`Paparan RPT gagal dimuatkan: termBreakLabel is not defined`

## Punca sebenar

Dalam `server/services/template-exporter.js`, modul telah mengimport fungsi bernama `formatRPTTermBreakLabel` daripada `standard-rpt-output.js`, tetapi laluan `applyStandardPdfRPTWorksheet()` memanggil identifier `termBreakLabel(event, dates)` yang tidak pernah diisytiharkan.

Panggilan itu berlaku pada cabang PDF standard bukan-English ketika `entry.termBreak === true`. PDF DSKP yang mempunyai rekod `Cuti Penggal` akan melalui laluan tersebut dan mencetuskan `ReferenceError` semasa eksport/pratonton.

## Pembetulan

- Gantikan `termBreakLabel(event, dates)` dengan `formatRPTTermBreakLabel(event, dates)`.
- Kekalkan formatter sedia ada untuk memaparkan nama cuti dan julat tarikh dalam satu sel.
- Kemas kini versi aplikasi pada `/api/health` dan footer UI kepada `1.2.40`.
- Tambah ujian regresi yang memastikan exporter mengimport dan memanggil formatter yang sama.
- Tambah ujian integrasi pratonton DSKP lima subjek. Ujian ini akan berjalan apabila dependency `exceljs` dipasang; ia dilangkau dalam persekitaran audit ini kerana dependency tidak tersedia.

## Audit lima PDF contoh pengguna

| Fail PDF | Jadual RPT bermula | Rekod Cuti Penggal ditemui |
|---|---:|---|
| Geografi Tingkatan 2 | Muka surat 9 | Penggal 1 (m/s 9), Penggal 2 (m/s 12) |
| Kimia Tingkatan 4 | Muka surat 9 | Penggal 1 (m/s 10), Penggal 2 (m/s 14) |
| Matematik Tingkatan 2 | Muka surat 9 | Penggal 1 (m/s 10), Penggal 2 (m/s 13) |
| Perniagaan Tingkatan 4 | Muka surat 9 | Penggal 1 (m/s 9), Penggal 2 (m/s 11) |
| Prinsip Perakaunan Tingkatan 4 | Muka surat 9 | Penggal 1 (m/s 11), Penggal 2 (m/s 17) |

Audit halaman dibuat pada fail sebenar yang dimuat naik. Ia mengesahkan bahawa lima subjek DSKP tersebut mempunyai rekod cuti penggal yang akan memanggil laluan formatter berkenaan.

## Keputusan ujian

- `npm run check`: **Lulus**.
- Ujian fokus standard PDF/output/term-break: **25 lulus, 1 dilangkau**. Ujian yang dilangkau ialah pratonton ExcelJS hujung-ke-hujung kerana `node_modules` tidak tersedia dalam persekitaran audit.
- Full `npm test`: **237 lulus, 2 gagal, 1 dilangkau** daripada 240. Dua kegagalan sedia ada dalam `standard-pdf-source-holidays.test.js` sama seperti yang telah direkodkan pada QA v1.2.39:
  1. `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
  2. `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.
- Percubaan `npm install --no-audit --no-fund --ignore-scripts` tamat masa; oleh itu Vite build dan eksport ExcelJS sebenar belum disahkan dalam persekitaran ini.

## Skop yang tidak diubah

- Parser PDF halaman 9 dan pengesanan header.
- Pemetaan DSKP / KSSM serta penggabungan minggu sumber.
- PDF/DOCX Bahasa Inggeris dan pemisahan setiap kemahiran.
- Parser dan template PJPK Tingkatan 1–5.
- Template subjek sekolah, Takwim, Bank RPT, storan, database dan data pengguna.

Perubahan kod fungsian hanya pada panggilan formatter di `template-exporter.js`; selebihnya ialah versi, dokumentasi dan ujian regresi.


## Versi 1.2.41


### QA Report — Sistem Analisis RPT v1.2.41

*Sumber asal: `docs/QA_REPORT_v1.2.41.md`*

## Skop pembaikan

1. Pisahkan minggu dan tarikh apabila PDF RPT standard meletakkan kedua-duanya dalam satu sel/lajur.
2. Gunakan susunan Bahasa Melayu DSKP seperti English DSKP untuk sumber PDF dan Word DSKP.
3. Pecahkan rekod Bahasa Melayu DSKP yang mempunyai beberapa aspek/kandungan dalam satu minggu kepada baris rekod berasingan.
4. Pastikan paparan pratonton dan cetakan/PDF menggunakan dua kolum Minggu dan Tarikh.
5. Kekalkan rekod program/orientasi tanpa PdP sebagai baris acara, bukan baris kosong.

## Fail sebenar yang diperiksa

### PDF Bahasa Melayu DSKP

| Sumber | Tingkatan | Jadual RPT | Header sumber |
|---|---:|---:|---|
| RPT 2027 BAHASA MELAYU | 2 | Muka surat 9 | 7 kolum Bahasa Melayu |
| RPT 2027 BAHASA MELAYU | 3 | Muka surat 9 | 7 kolum Bahasa Melayu |
| RPT 2027 BAHASA MELAYU | 4 | Muka surat 9 | 7 kolum Bahasa Melayu |
| RPT 2027 BAHASA MELAYU | 5 | Muka surat 9 | 7 kolum Bahasa Melayu |

Keempat-empat sumber mempunyai struktur `MINGGU | TEMA / TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | OBJEKTIF | CADANGAN AKTIVITI | CATATAN`. Minggu bernombor dan julat tarikh berada dalam lajur pertama PDF. Dalam minggu yang sama, terdapat rekod kandungan berasingan (contohnya Mendengar dan Bertutur, Membaca, Menulis, Aspek Seni Bahasa/Tatabahasa dan PKJR). Parser mengekalkan turutan tersebut sebagai baris rekod individu. Tajuk yang terbalut pada baris fizikal kedua (contohnya “Kemahiran mendengar dan” + “bertutur”, atau “Aspek Seni Bahasa / Aspek” + “Tatabahasa”) disambung pada rekod yang sama, bukan dianggap rekod kemahiran baharu.

### PDF DSKP subjek lain

Lima contoh terdahulu (Geografi T2, Kimia T4, Matematik T2, Perniagaan T4 dan Prinsip Perakaunan T4) turut diperiksa: jadual RPT bermula pada muka surat 9 dan sumber mengandungi header DSKP tujuh kolum. Output PDF standard kini memaparkan `MINGGU` dan `TARIKH` secara berasingan untuk semua subjek, bukan hanya Bahasa Melayu.

### Word Bahasa Melayu

Fail sebenar yang diberikan ialah Bahasa Melayu Tingkatan 1 KP2027. Ia mempunyai profil tersendiri `MINGGU | KEMAHIRAN | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CATATAN`. Pembacaan Word mengenal pasti 143 rekod dan lima header tersebut. Oleh sebab ini KP2027, ia kekal pada laluan header khusus KP2027; tidak dipaksa kepada header DSKP T2–T5.

### Semakan teks PDF sebenar pada halaman 9–10

Susun atur teks berkoordinat daripada empat PDF BM diproses semula melalui parser selepas pembaikan tajuk terbalut:

| PDF | Rekod M2 | Pengesahan tajuk terbalut |
|---|---:|---|
| BM Tingkatan 2 | 5 | “Aspek Seni Bahasa / Aspek Tatabahasa” kekal satu rekod |
| BM Tingkatan 3 | 6 | “1.0 Kemahiran mendengar dan bertutur” kekal satu rekod |
| BM Tingkatan 4 | 5 | “Kemahiran Mendengar Dan Bertutur” kekal satu rekod |
| BM Tingkatan 5 | 5 | “1.0 KEMAHIRAN MENDENGAR DAN BERTUTUR” kekal satu rekod |

Lima PDF DSKP lain (Geografi, Kimia, Matematik, Perniagaan dan Prinsip Perakaunan) turut diperiksa pada halaman 9–10: MINGGU dan julat TARIKH diasingkan, termasuk julat minggu bergabung seperti M2–M3 dan M4–M5.

Fail Word BM Tingkatan 1 yang diberikan dibaca sebagai KP2027 dengan 143 rekod dan header sumber `MINGGU | KEMAHIRAN | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CATATAN`. Profil KP2027 T1 ini dikekalkan dengan kolum tarikh berasingan; ia tidak dipaksa menjadi profil DSKP T2–T5.

## Peraturan output

- PDF standard semua subjek: `MINGGU` dan `TARIKH` ialah dua kolum berasingan.
- Bahasa Melayu DSKP: `MINGGU | TARIKH | TEMA / TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | OBJEKTIF | CADANGAN AKTIVITI | CATATAN`.
- Setiap baris aspek Bahasa Melayu yang bermula dalam kolum Tema/Tajuk menjadi satu rekod; baris balutan teks yang tidak memulakan tajuk baharu diteruskan ke rekod sebelumnya.
- Program/orientasi dan cuti kekal sebagai acara; cuti penggal terus menggunakan sel gabungan lebar seperti yang ditetapkan.
- BM T1 KP2027 kekal menggunakan profil header KP2027 sumber.

## Keputusan ujian

- Fokus parser PDF, output schema, output standard, English row layout, dan print layout: **43/43 lulus**.
- `npm run check`: **lulus**.
- Full `npm test`: **244 lulus, 2 gagal, 1 dilangkau** daripada 247.
- Dua kegagalan suite penuh ialah ujian yang sama dalam baseline v1.2.40 (237 lulus, 2 gagal, 1 dilangkau):
  1. `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
  2. `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.
- Satu ujian pratonton ExcelJS DSKP lima subjek dilangkau kerana dependency `exceljs` tidak tersedia dalam persekitaran audit.
- Vite build dan eksport Excel/PDF hujung-ke-hujung belum diuji dalam runtime penuh kerana dependency deployment belum dipasang.

## Modul yang diubah

- `server/services/standard-pdf-template-profile.js`
- `server/services/rpt-output-schema.js`
- `server/services/standard-rpt-pdf.js`
- `server/services/standard-rpt-output.js`
- `server/services/template-exporter.js`
- `server/services/english-output-layout.js` (mengekalkan acara sumber tanpa PdP)
- `client/src/rpt-print-layout.js`
- Ujian regresi berkaitan.

Tiada fail database, `.env`, fail sumber upload, atau rekod pengguna dimasukkan dalam pakej.


## Versi 1.2.42


### QA Report — Sistem Analisis RPT v1.2.42

*Sumber asal: `docs/QA_REPORT_v1.2.42.md`*

## Tujuan
Membaiki bacaan dan penjanaan DOCX Bahasa Melayu Tingkatan 1 KP2027 sahaja. PDF Bahasa Melayu Tingkatan 2–5 telah betul dan tidak diubah.

## Punca sebenar
- DOCX SmartRPH Bahasa Melayu Tingkatan 1 menggunakan header tepat: `MINGGU / TARIKH | BIDANG / TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CADANGAN AKTIVITI | EMK & BBM | CATATAN`.
- Header ini belum mempunyai profil khusus dalam `exactKP2027ProfileForHeader()`. Dokumen jatuh ke parser Word generik.
- `isMostlyHeader()` pada parser generik tersalah menganggap baris data `1.0 MENDENGAR` sebagai header kerana kandungan baris mempunyai teks yang serupa dengan label header (termasuk frasa dalam CATATAN). Baris kemahiran pertama itu dibuang.
- Laluan output generik pula mengumpulkan beberapa kemahiran dalam minggu yang sama. Oleh itu, hasil BM T1 tidak memaparkan setiap kemahiran sebagai baris tersendiri.

## Perubahan
1. Tambah profil KP2027 khusus `kp2027-bahasa-melayu-t1` dengan tujuh kolum sumber.
2. Tambah pengesanan header tepat supaya DOCX BM T1 menggunakan pembaca KP2027 khusus, bukan parser Word generik.
3. Tambah pengenal output yang hanya aktif apabila subjek ialah Bahasa Melayu, profil sumber tepat BM KP2027 T1, dan rekod benar-benar datang daripada `DOCX_KP2027_PROFILE`.
4. Arahkan pratonton dan eksport DOCX tersebut ke pembina worksheet berasaskan baris sumber. Setiap kemahiran kekal sebagai baris berasingan; Minggu dan Tarikh dipisahkan kepada dua kolum dan sel menegak hanya digabung untuk label minggu/tarikh.
5. PDF Bahasa Melayu Tingkatan 2–5, Bahasa Inggeris, PJPK, subjek lain, Takwim, Bank RPT dan database tidak diubah.

## Pengesahan fail sebenar pengguna
Fail `RPT_Bahasa_Melayu_Tingkatan_1_KP2027_Kump_B.docx` diuji secara langsung:
- Profil dikesan: `kp2027-bahasa-melayu-t1`.
- Rekod diekstrak: 147.
- Rekod selepas normalisasi: 147.
- Minggu 2: `1.0 MENDENGAR`, `2.0 BERTUTUR`, `3.0 MEMBACA`, `4.0 MENULIS` — empat rekod berasingan.
- Minggu 1 Orientasi dikekalkan.
- Minggu 6 Cuti Tahun Baharu Cina dikekalkan sebagai rekod cuti.
- Skema output: `MINGGU | TARIKH | BIDANG / TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CADANGAN AKTIVITI | EMK & BBM | CATATAN`.

## Keputusan ujian
- Ujian fokus (KP2027 DOCX profile, English output layout, PDF English route dan output schema): **50/50 lulus**.
- `npm run check`: **lulus**.
- Suite penuh: **246 lulus, 2 gagal, 1 dilangkau daripada 249**.
- Baseline v1.2.41: **244 lulus, 2 gagal, 1 dilangkau daripada 247**. Dua ujian gagal yang sama dalam `tests/standard-pdf-source-holidays.test.js` juga gagal pada baseline v1.2.41:
  - `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
  - `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.
- Satu ujian ExcelJS preview dilangkau kerana dependency projek (`node_modules`) tidak tersedia dalam persekitaran audit.
- Vite build dan eksport DOCX/Excel hujung-ke-hujung belum disahkan dalam runtime Windows.

## Skop yang tidak diubah
- PDF Bahasa Melayu DSKP Tingkatan 2–5.
- PDF Bahasa Inggeris dan pemisahan skill English.
- DOCX Bahasa Inggeris KP2027/DSKP.
- PJPK Tingkatan 1–5.
- Parser PDF umum, XLSX, CSV, Takwim, template sekolah, Bank RPT dan database.


## Versi 1.2.43


### QA Report — Sistem Analisis RPT v1.2.43

*Sumber asal: `docs/QA_REPORT_v1.2.43.md`*

## Tujuan

Mengekalkan blok perjumpaan berasingan dalam PDF RPT Sains KSSM Tingkatan 2–5 apabila dua Standard Kandungan berada di bawah minggu/tarikh yang sama. Ini menyelaraskan paparan dengan sumber Sains Tingkatan 1 yang mempunyai baris kandungan berasingan dalam minggu yang sama tanpa menukar format kurikulum.

## Kaedah parser

- Pengaktifan hanya apabila subjek ialah `Sains`, tingkatan 2–5 dan profil PDF standard mempunyai tujuh kolum.
- Kolum `STANDARD KANDUNGAN` diperiksa untuk kod bernombor seperti `1.1`, `1.2`, `11.2` atau `11.3` pada permulaan blok.
- Apabila kod SK baharu ditemui dan blok aktif sebelumnya telah mempunyai kandungan, blok sebelumnya disimpan dan baris baharu dimulakan dengan minggu serta julat tarikh yang sama.
- Tajuk, SK, SP, objektif, aktiviti dan catatan kekal dipadankan dengan blok masing-masing.
- Baris sambungan/wrapped text kekal dalam blok yang sedang dibaca.
- Beberapa SP di bawah SK yang sama kekal dalam satu blok. Sistem tidak membahagikan SP sama rata atau mencipta perjumpaan yang tiada dalam sumber.
- Output/pratonton/eksport menggunakan laluan pengekalan baris sumber untuk rekod Sains yang ditandakan; tingkah laku pengumpulan minggu bagi subjek lain kekal lalai.

## Pengesahan pada PDF sebenar

Keempat-empat PDF RPT Sains 2027 Kumpulan B dianalisis bermula halaman jadual RPT. Kedudukan teks PDF diproses untuk menguji sempadan kolum dan fungsi parser yang sama.

| Tingkatan | Jumlah rekod | Rekod pengajaran | Blok kedua dalam minggu sama |
|---|---:|---:|---|
| Sains 2 | 47 | 39 | Tiada dikesan |
| Sains 3 | 47 | 39 | Tiada dikesan |
| Sains 4 | 52 | 44 | 5 minggu |
| Sains 5 | 47 | 39 | Tiada dikesan |

Minggu Sains Tingkatan 4 yang mempunyai dua blok:

| Minggu | Blok 1 | Blok 2 |
|---|---|---|
| M2 | 1.1 Peralatan perlindungan diri | 1.2 Pembuangan bahan sisa |
| M9 | 11.2 Graf Gerakan Linear | 11.3 Pecutan Graviti dan Jatuh Bebas |
| M17 | 3.1 Suhu badan | 3.2 Kadar denyutan nadi |
| M25 | 4.6 Teknologi Hijau dan Kehidupan | 5.1 Pembahagian Sel |
| M33 | 7.1 Sistem Endokrin Manusia | 7.2 Gangguan kepada Koordinasi Badan |

PDF Sains Tingkatan 2, 3 dan 5 yang diperiksa tidak menunjukkan permulaan blok SK kedua dalam minggu yang sama. Oleh itu, setiap minggu tersebut kekal satu rekod mengikut sumber; sistem tidak mereka perjumpaan kedua.

## Fail kod yang berubah

- `server/services/standard-rpt-pdf.js`
- `server/services/file-parser.js`
- `server/services/standard-rpt-output.js`
- `server/services/template-record.js`
- `server/services/template-exporter.js`
- `tests/standard-rpt-pdf.test.js`
- `tests/standard-rpt-output.test.js`
- Versi dan dokumentasi.

## Ujian automatik

- `node --test tests/standard-rpt-pdf.test.js tests/standard-rpt-output.test.js`: **28/28 lulus**.
- `npm run check`: **lulus**.
- `npm test`: **252 lulus, 2 gagal, 1 dilangkau daripada 255**.
- Dua ujian gagal ialah dua ujian `standard-pdf-source-holidays.test.js` berkaitan pemetaan cuti 08/02–12/02 dan event cuti daripada sumber. Kedua-dua kegagalan ini telah direkodkan sebagai kegagalan baseline dalam QA v1.2.42 dan tidak berkaitan perubahan Sains.
- Satu ujian preview ExcelJS dilangkau kerana dependency ExcelJS tidak tersedia.

## Batasan pengesahan

Pemasangan dependency (`npm install --ignore-scripts --no-audit --no-fund`) tamat masa dalam persekitaran audit. Oleh itu, Vite build serta pratonton/eksport ExcelJS hujung-ke-hujung belum dapat dijalankan. Ujian pada PDF sebenar mengesahkan pembacaan kedudukan teks/kolum dan pemisahan blok menggunakan parser, tetapi ujian integrasi penuh melalui runtime aplikasi pada Windows masih perlu dibuat selepas pemasangan dependency.

## Perlindungan regresi

- Laluan Sains Tingkatan 1 KP2027 DOCX tidak diubah.
- Pembaikan PDF Sains hanya diaktifkan untuk Tingkatan 2–5.
- Bahasa Melayu, Bahasa Inggeris, PJPK, subjek lain, Takwim, Bank RPT dan database tidak diubah.


## Versi 1.2.44


### QA Report — Sistem Analisis RPT v1.2.44

*Sumber asal: `docs/QA_REPORT_v1.2.44.md`*

## Tujuan

Membaiki output RPT Sains Tingkatan 1 KP2027 daripada DOCX supaya dua baris perjumpaan dalam minggu yang sama kekal sebagai dua baris output berasingan seperti susunan sumber Word.

## Punca

Parser DOCX generik telah mengekalkan baris fizikal Word sebagai rekod berasingan. Namun, laluan output template standard mengumpulkan semua rekod mengikut minggu dan menggabungkannya dalam satu baris.

## Perubahan

- Penghala output khusus `Sains` + Tingkatan `1` + framework `KP2027` + `DOCX_WORD_TABLE`.
- Setiap rekod fizikal Word menjadi satu baris output.
- MINGGU dan TARIKH digabung secara menegak bagi semua baris dalam minggu yang sama.
- Label BIDANG bernombor diekstrak daripada sel bidang pertama (contohnya `1.0 PENGENALAN SAINS`) dan diwarisi oleh baris sambungan hingga label baharu bermula. Rekod sumber tidak diubah; pewarisan hanya untuk output.
- CATATAN digabung menegak hanya apabila metadata Word menunjukkan sel menegak itu dikongsi dan teksnya sama.
- Preview mengekalkan row-span bagi MINGGU, TARIKH dan CATATAN yang digabung.

## Ujian fail sebenar

Fixture ujian diambil daripada `word/document.xml` fail `RPT Sains Tingkatan 1 KP2027 (Kump B) by SmartRPH(3).docx`. Parser mengenal pasti 64 rekod.

| Minggu | Baris sumber | Hasil output yang dijangka |
|---|---:|---|
| 5 | 2 | Dua baris: `(sambungan 1.2)` dan `1.3 Kuantiti Fizik dan Unitnya` |
| 7 | 2 | Dua baris: `1.4 Penggunaan Alat Pengukur dan Ralat` dan `1.5 Langkah dalam Penyiasatan Saintifik` |

Kedua-dua baris Minggu 5 mengekalkan tarikh `01.02.2027 – 05.02.2027`, label bidang `1.0 PENGENALAN SAINS`, SP masing-masing dan metadata CATATAN asal.

## Skop perlindungan

- Sains Tingkatan 2–5 PDF: tidak diubah.
- Sains Tingkatan 1 bukan KP2027 DOCX: tidak diubah.
- Bahasa Melayu, Bahasa Inggeris, PJPK dan subjek lain: tidak diubah.
- Takwim, Bank RPT dan database: tidak diubah.
- Pakej dibina daripada asas sumber v1.2.42; perubahan PDF Sains T2–T5 daripada pakej sebelumnya tidak dibawa masuk.

## Keputusan ujian

- Ujian fokus/parser/layout berkaitan (Sains T1 KP2027 DOCX, parser Word, KP2027 profiles, output schema, English row layout): **54/54 lulus**.
- `npm run check`: **lulus**.
- Full `npm test`: tidak dijalankan kerana folder projek tidak mengandungi `node_modules`.
- Build Vite serta eksport ExcelJS hujung-ke-hujung belum disahkan dalam persekitaran ini; jalankan selepas `npm install` pada Windows.


## Versi 1.2.45


### QA Report — Sistem Analisis RPT v1.2.45

*Sumber asal: `docs/QA_REPORT_v1.2.45.md`*

## Tujuan

Membaiki lapisan persembahan template bagi RPT Sains Tingkatan 1 KP2027 DOCX. Dalam v1.2.44, dua rekod kandungan sudah dijana sebagai dua baris, tetapi garis pemisah baris tidak kelihatan dengan jelas dan preview masih boleh mengeluarkan placeholder sel kosong di bawah lajur sumber yang digabung menegak.

## Perubahan

1. Eksport Excel: tambah garisan atas pada setiap baris sambungan perjumpaan, untuk semua lajur kandungan yang tidak digabung menegak. Kolum MINGGU, TARIKH dan CATATAN yang disahkan sebagai sel berkongsi tidak menerima garisan pemisah dalaman.
2. Pratonton RPT: rekodkan `continuationColumns` bagi sel sumber yang benar-benar berada dalam merge menegak. Ini mengelakkan sel placeholder tambahan bagi CATATAN dan mengekalkan jajaran lajur.
3. Paparan dalam aplikasi dan cetakan/PDF: gunakan kelas khusus `sains-t1-meeting-continuation` supaya garis pemisah perjumpaan jelas dan tidak menggunakan garis continuation yang terlalu pudar.
4. Helper `getSainsT1MeetingDividerColumnIndexes()` memulangkan lajur kandungan yang perlu menerima garis pemisah; pengujian mengesahkan lajur CATATAN yang dikongsi dikecualikan.

## Ujian sebenar dan regresi

- Fixture DOCX Sains Tingkatan 1 KP2027 yang sama dikekalkan: Minggu 5 dan Minggu 7 masing-masing mempunyai dua rekod sumber.
- Ujian parser dan output Sains T1: lulus.
- Ujian preview row-span, continuation columns dan divider CSS: lulus.
- Ujian fokus yang dijalankan: **14/14 lulus**.
- `npm run check`: **lulus**.
- TypeScript parser check ke atas `client/src/App.jsx` dengan JSX React: **lulus**.

## Batasan pengesahan

Folder projek tidak mempunyai `node_modules`. Percubaan memasang dependency tamat masa; oleh itu full `npm test`, Vite build dan eksport ExcelJS sebenar tidak dapat dijalankan dalam persekitaran audit. Kod eksport Excel telah ditambah untuk menetapkan border atas pada sel kandungan perjumpaan, tetapi pengesahan akhir workbook perlu dijalankan di Windows selepas dependency dipasang.

## Skop perlindungan

- Hanya laluan output Sains Tingkatan 1 KP2027 DOCX menerima garisan pemisah ini.
- Sains Tingkatan 2–5 PDF tidak diubah.
- Bahasa Melayu, Bahasa Inggeris, PJPK dan subjek lain tidak diubah.
- Takwim, template asal, Bank RPT dan database tidak diubah.


## Versi 1.2.46


### QA Report — Sistem Analisis RPT v1.2.46

*Sumber asal: `docs/QA_REPORT_v1.2.46.md`*

## Punca isu v1.2.45

Paparan masih kelihatan seperti satu baris panjang kerana pemisah baris perjumpaan dalam pratonton bergantung pada kelas CSS dan pengesanan kesinambungan merge. Dalam penggunaan sebenar, gaya sempadan tidak kelihatan seperti pemisah fizikal yang dikehendaki. Pengesanan laluan Sains T1 juga perlu menerima variasi label subjek yang digunakan dalam metadata pelan.

## Pembetulan

1. Laluan Sains T1 menerima subjek `Sains` dan `Sains Tingkatan 1`, dengan syarat Tingkatan 1, kerangka KP2027 dan format DOCX yang disahkan.
2. Format sumber yang diterima ialah `DOCX_WORD_TABLE` dan `DOCX_KP2027_PROFILE`.
3. Pratonton aplikasi menetapkan `borderTop` secara terus pada setiap sel kandungan bagi baris perjumpaan kedua. Sel MINGGU/TARIKH dan CATATAN yang digabung tidak menghasilkan sel placeholder atau garis pemisah dalaman.
4. Eksport Excel mengekalkan dua baris fizikal, merge menegak MINGGU/TARIKH, dan merge CATATAN hanya apabila metadata sumber mengesahkan merge tersebut.
5. Cetakan/PDF menggunakan kelas pemisah khusus Sains T1.

## Susunan yang dijangka

| Kolum | Perjumpaan 1 | Perjumpaan 2 |
|---|---|---|
| MINGGU | Digabung menegak | — |
| TARIKH | Digabung menegak | — |
| BIDANG / TAJUK | Sel berasingan | Sel berasingan |
| STANDARD KANDUNGAN | Sel berasingan | Sel berasingan |
| STANDARD PEMBELAJARAN | Sel berasingan | Sel berasingan |
| CADANGAN AKTIVITI | Sel berasingan | Sel berasingan |
| EMK & BBM | Sel berasingan | Sel berasingan |
| CATATAN | Satu kotak gabungan, kandungan dipaparkan sekali | — |

## Ujian

- Ujian fokus Sains T1, pengesanan laluan, Minggu 5/Minggu 7, merge CATATAN, preview dan divider: **16/16 lulus**.
- `npm run check`: **lulus**.
- Suite penuh: **254 lulus, 2 gagal, 1 dilangkau daripada 257**.
- Dua kegagalan lama dalam `tests/standard-pdf-source-holidays.test.js` (kes cuti 08/02–12/02 dan pemilihan sumber teks cuti) juga gagal dalam baseline terdahulu; tiada kaitan dengan perubahan Sains T1.
- Satu ujian pratonton ExcelJS dilangkau kerana dependency ExcelJS tidak dipasang dalam persekitaran audit.
- Build Vite dan eksport workbook sebenar belum dapat disahkan tanpa pemasangan dependency projek.

## Skop perlindungan

- Hanya Sains Tingkatan 1 KP2027 DOCX menggunakan susun atur perjumpaan khusus ini.
- Sains Tingkatan 2–5 tidak diubah.
- Bahasa Melayu, Bahasa Inggeris, PJPK dan semua subjek lain tidak diubah.
- Takwim, template asal, Bank RPT dan database tidak diubah.


## Versi 1.2.47


### QA Report — Sistem Analisis RPT v1.2.47

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.47_StickyActions.md`*

## Tujuan

Menambah baik halaman **Paparan RPT** supaya bar tindakan tidak hilang apabila pengguna menatal dokumen yang panjang. Butang dipaparkan sebagai ikon sahaja dan nama tindakan diterangkan melalui tooltip.

## Perubahan

1. Menggantikan bar tindakan teks penuh dengan enam ikon Lucide: Kembali ke Bank RPT, Semak/Edit Sumber, Eksport Excel, Eksport CSV RPT, CSV ePBD dan Cetak/PDF.
2. Meletakkan bar tindakan pada kedudukan `position: sticky` tepat di bawah header navigasi utama.
3. Mengukur ketinggian header dengan `ResizeObserver` supaya offset sticky menyesuaikan diri apabila navigasi membalut pada saiz skrin berbeza.
4. Menambah tooltip hover serta `focus-within` untuk pengguna papan kekunci. Setiap butang turut mempunyai `aria-label` dan `title`.
5. Menambah susun atur responsif untuk desktop, tablet dan telefon.
6. Mengemaskini versi pada `package.json`, health endpoint dan footer aplikasi kepada v1.2.47.

## Keputusan ujian

- Ujian baharu bar tindakan/tooltip/responsif/version: **4/4 lulus**.
- `npm run check`: **lulus**.
- Transpilasi sintaks JSX `client/src/App.jsx` menggunakan TypeScript: **lulus**.
- `npm test`: **258 lulus, 2 gagal, 1 dilangkau daripada 261**.
- Dua ujian gagal yang sama telah wujud pada baseline v1.2.46 dan berkaitan tingkah laku cuti PDF lama dalam `tests/standard-pdf-source-holidays.test.js`:
  - `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
  - `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.
- Satu ujian ExcelJS dilangkau kerana dependency tidak tersedia dalam persekitaran audit.
- Build Vite tidak dijalankan kerana `node_modules` tidak disertakan dalam pakej sumber. Jalankan `npm install` dan `npm run build` di Windows sebelum deployment.

## Skop perlindungan

- Perubahan hanya pada UI halaman Paparan RPT, versi health endpoint, metadata pakej dan dokumentasi.
- Fungsi setiap butang kekal menggunakan callback/API asal.
- Parser PDF/DOCX/XLSX/CSV, output RPT, susunan dua perjumpaan Sains Tingkatan 1, Sains Tingkatan 2–5, subjek lain, Takwim, template sekolah, Bank RPT dan database tidak diubah.


## Versi 1.2.48


### QA Report — Sistem Analisis RPT v1.2.48

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.48.md`*

## Tujuan

Memudahkan navigasi aplikasi berdasarkan maklum balas pengguna:
- Menu utama **Eksport** dibuang kerana tindakan eksport telah tersedia pada Paparan RPT dalam Bank RPT.
- Menu **Template Sekolah** dibuang daripada submenu Tetapan kerana template sekolah telah disertakan dalam projek.
- Skrin kata laluan **Backup & Data** dibuang sementara sehingga kaedah login baharu dibangunkan.

## Perubahan

1. Top Navigation kini memaparkan Dashboard, Takwim, Bank RPT dan Tetapan.
2. Submenu Tetapan hanya mengandungi Tetapan Sistem dan Backup & Data.
3. Langkah Eksport yang berulang dikeluarkan daripada aliran kerja Dashboard; langkah Bank RPT menerangkan bahawa eksport dibuat terus melalui paparan RPT.
4. Backup & Data terus memuatkan arkib sumber dan log aktiviti tanpa borang kata laluan atau butang log keluar. Butang muat turun backup JSON dan tindakan arkib dikekalkan.
5. Template Excel terbina dalam kekal pada `templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx` dan terus digunakan oleh proses eksport.

## Had keselamatan akses tanpa login

Akses sementara hanya diaktifkan untuk endpoint yang digunakan oleh halaman Backup & Data apabila semua syarat berikut dipenuhi:
- server bind kepada `127.0.0.1`, `localhost` atau `::1`;
- `STORAGE_DRIVER=local`; dan
- `NODE_ENV` bukan `production`.

Pintasan ini tidak digunakan pada endpoint pengurusan sumber API yang lain. Jika server dibuka pada host rangkaian (contohnya `0.0.0.0`), menggunakan Google Sheets Bridge, atau berjalan dalam production, sesi pentadbir masih diwajibkan. Jangan expose port server ke rangkaian sebelum kaedah login baharu siap.

## Keputusan ujian

- Ujian navigasi: pengesahan menu Eksport dan Template Sekolah tiada, Backup & Data kekal dalam Tetapan.
- Ujian UI Backup & Data: tiada borang login/logout; endpoint data masih dipanggil.
- Ujian keselamatan pintasan: localhost + storan local + bukan production dibenarkan; host rangkaian, storan GAS dan production kekal memerlukan pengesahan.
- `npm run check`: **lulus**.
- `node --check server/config.js` dan `node --check server/services/admin-session.js`: **lulus**.
- Transpilasi sintaks JSX menggunakan TypeScript: **0 ralat** untuk `client/src/App.jsx` dan `client/src/components/TopNavigation.jsx`.
- `npm test`: **263 lulus, 2 gagal, 1 dilangkau daripada 266**. Dua kegagalan yang sama telah wujud pada baseline v1.2.47 dalam `tests/standard-pdf-source-holidays.test.js`:
  1. `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
  2. `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.
- Satu ujian ExcelJS dilangkau kerana dependency tidak tersedia.
- `npm run build` belum dapat dijalankan kerana `node_modules` tidak disertakan (`vite: not found`). Jalankan `npm install` dan `npm run build` pada Windows sebelum deployment.

## Skop yang dikekalkan

- Butang Eksport Excel, CSV RPT, CSV ePBD dan Cetak/PDF pada Paparan RPT kekal.
- Template Excel terbina dalam dan pemetaan eksport tidak diubah.
- Parser PDF/DOCX/XLSX/CSV, Sains Tingkatan 1, Sains Tingkatan 2–5, subjek lain, Takwim, Bank RPT dan database tidak diubah.


## Versi 1.2.49


### QA Report — Sistem Analisis RPT v1.2.49

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.49.md`*

## Tujuan

Menambah senarai RPT yang telah tersedia dalam Bank RPT pada halaman Import RPT, dalam bentuk matriks mata pelajaran × Tingkatan 1–5, supaya guru boleh menyemak rekod sedia ada sebelum memuat naik fail baharu.

## Pelaksanaan

- Halaman Import RPT menerima senarai `plans` daripada snapshot sebenar storan.
- Matriks dibina daripada RPT yang telah dijana dan disimpan ke Bank RPT, ditapis menggunakan tahun sasaran import pukal yang dipilih.
- Setiap baris ialah satu mata pelajaran berdaftar; lajur menunjukkan Tingkatan 1 hingga Tingkatan 5.
- Status sel: `Ada RPT` bersama status Draf/Disahkan dan bilangan rekod, atau `Belum ada`.
- Lebih daripada satu plan pada subjek, tingkatan dan tahun sasaran yang sama ditandakan `Semak` untuk mengesan kemungkinan pendua.
- Plan kosong ditandakan `Perlu semak kandungan`.
- Fail sumber yang baru diarkibkan tetapi belum dijana ke Bank RPT tidak dikira sebagai RPT sedia ada. Nota ini dipaparkan di bawah jadual.

## Ujian khusus

- Matriks memaparkan plan yang sepadan dengan tahun sasaran dan subjek/tingkatan yang betul.
- Normalisasi nama subjek mengabaikan perbezaan huruf besar/kecil dan ruang berulang.
- Label aras seperti `Tingkatan 1` dan nilai angka disokong.
- Pendua dikesan dan jumlah rekod dikira.
- Statistik slot Ada/Belum Ada/pendua diuji.
- Integrasi halaman Import RPT dan CSS matriks diuji.
- Ujian berkaitan import pukal dan bar tindakan RPT turut dijalankan.
- Ujian fokus: **14/14 lulus**.
- `npm run check`: **lulus**.
- TypeScript JSX parse check untuk `client/src/App.jsx`: **lulus**.

## Suite penuh

- `npm test`: **268 lulus, 2 gagal, 1 dilangkau daripada 271**.
- Dua kegagalan ialah ujian lama dalam `tests/standard-pdf-source-holidays.test.js`:
  1. `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
  2. `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.
- Kedua-dua kegagalan yang sama, dengan hasil assertion sama, turut wujud dalam log baseline v1.2.48. Perubahan v1.2.49 tidak menyentuh parser atau logik cuti PDF.
- Satu ujian pratonton ExcelJS dilangkau kerana dependency ExcelJS tidak dipasang dalam persekitaran audit.

## Batasan pengesahan

`node_modules` tidak tersedia. Oleh itu Vite production build dan semakan visual dalam browser belum dapat dijalankan. Pemasangan dependency perlu dibuat pada Windows 11 sebelum pengesahan akhir UI.

## Skop perlindungan

- Tiada perubahan kepada parser PDF, DOCX, XLSX atau CSV.
- Tiada perubahan kepada struktur Bank RPT atau database.
- Tiada perubahan kepada Takwim, template sekolah, eksport, PJPK, atau pembaikan Sains Tingkatan 1.
- Jadual baharu hanya membaca data `plans` sedia ada; ia tidak menambah, mengubah atau memadam rekod.


## Versi 1.2.50


### QA Report — Sistem Analisis RPT v1.2.50

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.50.md`*

## Skop
Menambah bacaan dan output khusus Sejarah Tingkatan 1–5 berdasarkan fail sebenar yang dibekalkan. Perubahan dihadkan pada profil Sejarah.

## Sejarah Tingkatan 1 — DOCX KP2027
Fail rujukan: `RPT_Sejarah_Tingkatan_1_KP2027_Kump_B.docx`.

- Header sebenar dipadankan kepada profil `kp2027-sejarah-t1`: `MINGGU / TARIKH | BIDANG / TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CADANGAN AKTIVITI | EMK & BBM | CATATAN`.
- Parser membaca 51 rekod sumber.
- Minggu 2, 8 dan 9 masing-masing mempunyai dua rekod perjumpaan yang kekal berasingan.
- Minggu/tarikh berkongsi dan CATATAN yang merge secara menegak dalam Word dikekalkan berdasarkan metadata merge sebenar, bukan digandakan menjadi baris baharu.
- Orientasi, cuti dan cuti penggal kekal sebagai acara.
- Skema output memisahkan MINGGU dan TARIKH.

## Sejarah Tingkatan 2–5 — PDF KSSM
Empat PDF sebenar diperiksa dan diproses menggunakan susun atur teks berkoordinat daripada semua halaman bermula halaman fizikal 9.

| Sumber | Halaman fizikal | Halaman jadual RPT dibaca | Baris RPT dikenal pasti | Baris acara bukan PdP |
|---|---:|---:|---:|---:|
| Sejarah Tingkatan 2 | 14 | 9–13 | 47 | 6 |
| Sejarah Tingkatan 3 | 15 | 9–14 | 47 | 6 |
| Sejarah Tingkatan 4 | 15 | 9–14 | 47 | 6 |
| Sejarah Tingkatan 5 | 15 | 9–14 | 47 | 6 |

Nota halaman: halaman fizikal 8 ialah `TAKWIM PERSEKOLAHAN 2027`; header dan jadual RPT bermula halaman fizikal 9. Dalam pengindeksan sifar, halaman fizikal 9 ialah index 8. Parser tidak menggunakan halaman Takwim sebagai rekod PdP.

Header tujuh kolum dipetakan kepada profil `SEJARAH_DSKP`. Output menggunakan `MINGGU | TARIKH | TEMA / TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | OBJEKTIF | CADANGAN AKTIVITI | CATATAN`. Minggu dan julat tarikh dipisahkan.

## Ujian
- Ujian Sejarah DOCX dan PDF khusus: **5/5 lulus**.
- Ujian regresi Sains T1 + Sejarah T1/PDF: **12/12 lulus**.
- `npm run check`: **lulus**.
- Full `npm test`: **273 lulus, 2 gagal, 1 dilangkau daripada 276**.
- Dua kegagalan ialah ujian sedia ada dalam `tests/standard-pdf-source-holidays.test.js`: (1) cuti 08/02–12/02 sepatutnya kekal baris tanpa nombor minggu; (2) keutamaan teks cuti sumber berbanding event sintetik. Kedua-dua kegagalan yang sama telah direkodkan pada baseline v1.2.49; perubahan v1.2.50 tidak menyentuh polisi cuti tersebut.
- Satu ujian preview ExcelJS dilangkau kerana dependency `exceljs` tidak dipasang dalam persekitaran audit.
- Build Vite dan eksport ExcelJS sebenar belum dapat dijalankan kerana `node_modules` tidak tersedia. Ujian eksport akhir perlu dilakukan pada Windows selepas `npm install`.

## Fail kod utama yang berubah
- `shared/kp2027-layout.js`
- `server/services/word-xml-parser.js`
- `server/services/sains-t1-output-layout.js` (helper bersama bagi Sains/Sejarah T1)
- `server/services/standard-pdf-template-profile.js`
- `server/services/rpt-output-schema.js`
- `server/services/template-exporter.js`
- `client/src/App.jsx` / `client/src/styles.css`
- Fixture ujian Sejarah DOCX dan PDF di `tests/fixtures/`.

## Perlindungan skop
- Sejarah T1 DOCX KP2027 sahaja menggunakan profil Word khas Sejarah.
- Sejarah T2–T5 PDF sahaja menggunakan profil PDF tujuh kolum Sejarah.
- Sains T1, Sains T2–T5, Bahasa Melayu, Bahasa Inggeris, PJPK dan subjek lain mengekalkan laluan asal.
- Tiada perubahan pada Takwim, Bank RPT, data pengguna atau database.


## Versi 1.2.51


### QA Report — Sistem Analisis RPT v1.2.51

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.51.md`*

## Skop

Menukar halaman Import RPT kepada susun atur dua kolum yang lebih ringkas tanpa mengubah parser atau model data.

## Perubahan UI

1. Panel kiri mengandungi import berbilang fail, pilihan tahun sasaran, jadual pemetaan fail, pratonton, simpan sumber, janaan pukal dan import satu RPT.
2. Panel kanan memaparkan matriks subjek × Tingkatan 1–5 berdasarkan RPT yang benar-benar disimpan dalam Bank RPT.
3. Sel matriks menggunakan simbol ringkas: `✓` ada RPT, `×` belum ada, `!` perlu semak kerana pendua atau rekod kosong.
4. Maklumat status, bilangan rekod dan pendua disediakan melalui tooltip. Sel tidak lagi mengulang perkataan “Ada RPT”, “Belum ada” atau butiran rekod pada setiap baris.
5. Tahun sasaran matriks mengikuti nilai tahun sasaran import dan nilai awal menggunakan tetapan tahun sasaran sistem.
6. Desktop menggunakan dua kolum; tablet/telefon menindan panel import dahulu dan matriks selepasnya. Jadual kanan mempunyai scroll dalaman dan header melekat.
7. Hasil janaan pukal separa turut memanggil refresh parent supaya status yang berjaya disimpan dimuat semula.

## Keputusan ujian

- Ujian matriks status, penapisan tahun, pendua dan pemetaan subjek: lulus.
- Ujian Import RPT serta janaan pukal: lulus.
- Ujian bar tindakan Sticky Action Bar dan versi health endpoint: lulus.
- Ujian fokus UI import/availability dan batch-import: **15/15 lulus**.
- `npm run check`: **lulus**.
- JSX `client/src/App.jsx` diperiksa dengan TypeScript `transpileModule`: **tiada ralat sintaks**.
- Suite penuh `npm test`: **274 lulus, 2 gagal, 1 dilangkau daripada 277**.

## Kegagalan lama dan had ujian

Dua ujian gagal ialah kes sedia ada dalam `tests/standard-pdf-source-holidays.test.js`:
1. `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
2. `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.

Kedua-dua kegagalan yang sama direkodkan pada baseline v1.2.50 dan tidak disentuh oleh perubahan UI v1.2.51. Satu ujian preview ExcelJS dilangkau kerana dependency `exceljs` tidak tersedia. `node_modules` tidak terdapat dalam pakej audit; oleh itu Vite build dan eksport ExcelJS hujung-ke-hujung belum dapat dijalankan.

## Skop yang tidak diubah

- Parser PDF, DOCX, XLSX dan CSV.
- Profil Sains, Sejarah, Bahasa Melayu, Bahasa Inggeris, PJPK dan subjek lain.
- Takwim, Bank RPT, template sekolah terbina dalam, eksport dan struktur database.


## Versi 1.2.52


### QA Report — Sistem Analisis RPT v1.2.52

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.52.md`*

## Tujuan

Memisahkan beberapa blok pengajaran/perjumpaan yang berada dalam satu minggu di dalam PDF RPT standard, untuk semua subjek yang menggunakan susunan jadual standard. Hanya kolum `MINGGU` digabung secara menegak; kolum `TARIKH` dan semua kolum kandungan kekal berasingan pada setiap baris.

## Peraturan parser

- Satu baris/perjumpaan baharu dikenal pasti apabila kolum `STANDARD KANDUNGAN` bermula semula dengan kod bernombor (contohnya `1.2`, `5.1`, `K5.1.5`) dan kolum `STANDARD PEMBELAJARAN` pada baris fizikal yang sama turut mengandungi kandungan.
- Baris balutan yang tidak mempunyai kod SK baharu kekal disambungkan pada perjumpaan semasa.
- Pengenal generik tidak digunakan untuk laluan khas Bahasa Melayu dan Bahasa Inggeris, kerana kedua-duanya mempunyai peraturan khusus bagi baris aspek/kemahiran dan tajuk terbalut.
- Pengesanan ini tidak bergantung pada nama subjek, maka boleh digunakan untuk Sains, Sejarah dan subjek PDF standard lain yang mempunyai susunan kolum yang sama.

## Pengesahan sumber PDF sebenar — Sains Tingkatan 4

Fail: `RPT 2027 SAINS Tingkatan 4 Kump B(1).pdf`

- Jumlah halaman: 17.
- Halaman fizikal 8 mengandungi Takwim Persekolahan 2027.
- Jadual RPT bermula pada halaman fizikal 9 (indeks sifar 8); titik mula PDF sedia ada dikekalkan.
- Minggu 2 mempunyai dua blok Standard Kandungan yang berasingan:
  1. `1.1 Peralatan perlindungan diri` dengan SP `1.1.1`.
  2. `1.2 Pembuangan bahan sisa` dengan SP `1.2.1` hingga `1.2.4`.
- Kedua-dua blok diekstrak sebagai dua rekod. Objektif, aktiviti, nota dan SK/SP dikekalkan pada rekod masing-masing.

Ujian menggunakan fixture yang diekstrak daripada jadual halaman 9 PDF sebenar.

## Susunan output

- Baris perjumpaan 1 dan 2 (atau lebih) dipaparkan sebagai baris berasingan.
- `MINGGU` digabung secara menegak untuk semua baris yang berkongsi minggu.
- `TARIKH` diulang pada setiap baris perjumpaan.
- `TEMA / TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `OBJEKTIF`, `CADANGAN AKTIVITI`, `KOMPETENSI` dan `CATATAN` tidak digabung secara automatik.
- Peraturan yang sama digunakan pada pratonton, eksport Excel dan cetakan/PDF.

## Perlindungan regresi

- Sejarah T2–T5 PDF terus bermula pada halaman fizikal 9; ujian fixture Sejarah kekal lulus.
- Sejarah T1 KP2027 DOCX tidak diubah.
- Sains T1 KP2027 DOCX tidak diubah.
- Bahasa Melayu dan Bahasa Inggeris kekal menggunakan pemisah khusus masing-masing.
- PJPK, parser DOCX/XLSX/CSV, Takwim, Bank RPT dan database tidak diubah.

## Keputusan ujian

- Ujian fokus parser PDF, output PDF dan Sejarah: **28/28 lulus**.
- `npm run check`: **lulus**.
- Semakan sintaks JSX melalui TypeScript (`tsc`): **lulus**.
- Suite penuh `npm test`: **277 lulus, 2 gagal, 1 dilangkau daripada 280**.
- Dua kegagalan sedia ada dalam `tests/standard-pdf-source-holidays.test.js` berkaitan padanan cuti PDF tahun sama:
  1. `cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
  2. `cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.
  Kedua-duanya telah direkodkan sebagai kegagalan baseline dalam versi terdahulu; bukan kegagalan baharu daripada pemisahan perjumpaan.
- Satu ujian ExcelJS dilangkau kerana dependency projek tidak tersedia.
- Build Vite dan eksport workbook ExcelJS hujung-ke-hujung belum disahkan dalam persekitaran ini kerana `node_modules` tiada. Ujian eksport sebenar perlu dijalankan pada Windows selepas pemasangan dependency.

## Fail utama yang diubah

- `server/services/standard-rpt-pdf.js`
- `server/services/standard-rpt-output.js`
- `server/services/template-exporter.js`
- `client/src/App.jsx`
- `client/src/rpt-print-layout.js`
- `tests/standard-rpt-pdf.test.js`
- `tests/standard-rpt-output.test.js`
- `tests/fixtures/sains-t4-pdf-week2-two-meetings.json`

Tiada fail database, `.env`, rekod Bank RPT atau PDF sumber penuh pengguna dimasukkan dalam pakej.


## Versi 1.2.53


### QA Report — Sistem Analisis RPT v1.2.53

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.53.md`*

## Tujuan

Membaiki salah penjajaran kolum bagi perjumpaan kedua dan seterusnya pada PDF standard. Dalam output sebelumnya, sel MINGGU yang digabung kadangkala menyebabkan TARIKH turut digugurkan daripada DOM preview, lalu kandungan selepasnya nampak bergerak satu kolum.

## Perubahan

1. Tambah helper `shouldOmitRPTContinuationCell()` yang digunakan bersama oleh pratonton dalam aplikasi dan cetakan/PDF.
2. Tambah penanda khusus `standardPdfMeetingContinuation`; pada baris sambungan PDF standard hanya kolum MINGGU digugurkan. Kolum TARIKH dan semua kolum kandungan kekal pada indeks asal.
3. Pratonton standard PDF menyimpan tarikh mengikut minggu dan memulihkannya pada baris sambungan jika sel tarikh kosong akibat merge.
4. Sel Week master kekal menggunakan rowspan bagi keseluruhan bilangan perjumpaan; kandungan perjumpaan kedua kekal berasingan.

## Pengesahan

- Ujian `rpt-print-layout` dan `standard-rpt-output`: **20/20 lulus**.
- Ujian khusus baharu membuktikan perjumpaan kedua memaparkan TARIKH pada kolum kedua, TAJUK/TEMA pada kolum ketiga dan SK pada kolum keempat.
- Ujian helper mengesahkan PDF standard hanya menggugurkan MINGGU, manakala peraturan merge menegak Word masih dikekalkan.
- `npm run check`: **lulus**.
- `npm test`: **279 lulus, 2 gagal, 1 dilangkau** daripada 282.

## Kegagalan suite penuh yang diketahui

Dua kegagalan yang sama telah direkodkan sebagai kegagalan baseline versi terdahulu dalam `tests/standard-pdf-source-holidays.test.js`:
- `PDF standard same-year: cuti 08/02-12/02 kekal sebagai baris tanpa nombor minggu, bukan M6`.
- `PDF standard same-year: cuti daripada RPT menjadi sumber teks utama, event sintetik takwim dibuang ketika eksport lama`.

Satu ujian ExcelJS pratonton dilangkau kerana dependency `exceljs` tidak tersedia dalam persekitaran audit.

## Batasan pengesahan

- Build Vite dan eksport workbook ExcelJS hujung-ke-hujung belum diuji kerana `node_modules` tidak disediakan dalam persekitaran ini.
- Pengesahan akhir pada Windows 11 masih diperlukan untuk menyemak pratonton, cetakan/PDF dan fail Excel sebenar menggunakan PDF Kimia/Biologi yang mengalami isu.

## Perlindungan skop

- Parser PDF dan aturan mengenal pasti blok perjumpaan tidak diubah.
- Laluan Bahasa Melayu/Bahasa Inggeris, Sejarah PDF T2–T5, Sains T1 DOCX dan Sejarah T1 DOCX dikekalkan.
- PJPK, Takwim, Bank RPT, template sekolah dan database tidak diubah.


## Versi 1.2.54


### QA Report — Sistem Analisis RPT v1.2.54

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.54.md`*

## Fokus ujian
Mengesahkan bahawa jadual PDF standard dengan dua perjumpaan dalam minggu yang sama hanya menggabungkan kolum MINGGU dan mengekalkan TARIKH pada kolum kedua.

## Punca yang ditemui
Dua laluan paparan mempunyai fallback rowSpan lama (`index < 2`):
- `client/src/rpt-print-layout.js` untuk cetakan/PDF.
- `client/src/App.jsx` untuk pratonton dalam aplikasi.

Bagi `STANDARD_PDF`, fallback itu menggabungkan kolum 0 dan 1 (MINGGU dan TARIKH). Apabila baris kedua tidak merender sel TARIKH, semua sel kandungan seterusnya kelihatan berganjak satu kolum.

## Perubahan
- Fallback paired WEEK+DATE dimatikan untuk `STANDARD_PDF`.
- Baris perjumpaan PDF ditandakan/dirender sebagai week-only continuation.
- DOCX yang menggunakan merge MINGGU/TARIKH masih menggunakan peraturan lama melalui laluan bukan PDF standard.

## Ujian
- `node --test tests/rpt-print-layout.test.js`: 11/11 lulus.
- Ujian khusus mengesahkan sel MINGGU sahaja mempunyai `rowspan="2"`.
- Ujian khusus mengesahkan sel TARIKH tidak mempunyai rowspan dan hadir pada baris perjumpaan kedua.
- `npm run check`: lulus.
- `npm test`: 279 lulus, 2 gagal, 1 skip (282 jumlah). Dua kegagalan ialah ujian sedia ada dalam `standard-pdf-source-holidays.test.js` berkaitan penomboran cuti PDF; bukan dalam fail/laluan yang diubah. Satu ujian dilangkau.
- Build Vite dan eksport XLSX hujung-ke-hujung tidak disahkan dalam persekitaran ini kerana `node_modules` tiada.

## Perlindungan skop
Tiada perubahan kepada parser PDF, DOCX, data Bank RPT, Takwim, template sekolah, atau database. Tiada fail data pengguna dimasukkan ke dalam pakej.


## Versi 1.2.55


### QA Report — Sistem Analisis RPT v1.2.55

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.55.md`*

## Tujuan
Membaiki paparan perjumpaan kedua/ketiga bagi semua subjek PDF standard yang sebelum ini masih menunjukkan TARIKH atau kolum kandungan berganjak.

## Punca
Renderer boleh menerima metadata lama `rowSpanColumns` dan `continuationColumns` yang masih menganggap TARIKH (atau CATATAN) turut digabung. Apabila sel TARIKH pada baris perjumpaan kedua tersembunyi, semua kandungan selepasnya kelihatan berganjak. Paparan React juga menggunakan susunan `colSpan` lama bagi baris program/cuti PDF standard.

## Perubahan
1. Helper `normalizeStandardPdfMeetingRows()` menormalkan semula kumpulan perjumpaan PDF standard.
2. Bagi PDF standard, semua `rowSpanColumns` selain indeks 0 (MINGGU) dibuang.
3. Bagi PDF standard, `continuationColumns` dihadkan kepada indeks 0 sahaja; arahan lama untuk menyembunyikan TARIKH dan kolum kandungan diabaikan.
4. Baris perjumpaan kedua/ketiga dikenal pasti semula daripada MINGGU kosong dalam kumpulan minggu yang sama.
5. TARIKH dipulihkan daripada perjumpaan pertama jika metadata lama pernah mengosongkan sel TARIKH baris sambungan.
6. `App.jsx` menerima `layoutType` ketika merender pratonton dan mengendalikan baris program/cuti PDF dengan sel MINGGU, TARIKH dan kandungan acara pada kedudukan yang betul.
7. `rpt-print-layout.js` menggunakan normalisasi yang sama untuk cetakan/PDF.
8. Laluan eksport XLSX PDF standard kekal menulis setiap perjumpaan pada baris fizikal berasingan dan hanya menggabungkan kolum MINGGU.

## Ujian
- Ujian fokus `rpt-print-layout` dan `standard-rpt-output`: **21/21 lulus**.
- Kes regresi baharu mensimulasikan metadata lama yang menggabungkan MINGGU, TARIKH dan CATATAN; output dinormalkan supaya hanya MINGGU menerima `rowSpan`, TARIKH dipulihkan pada perjumpaan kedua dan semua kandungan kekal pada kolum asal.
- `npm run check`: **lulus**.
- Semakan sintaks JSX `client/src/App.jsx` melalui TypeScript transpile: **lulus**.
- Suite penuh `npm test`: **280 lulus, 2 gagal, 1 dilangkau daripada 283**.
- Dua kegagalan suite penuh ialah ujian sedia ada `standard-pdf-source-holidays.test.js` berkaitan pemetaan cuti PDF 08/02–12/02 dan sumber cuti tahun sama. Kegagalan tersebut bukan pada ujian paparan/penjajaran dan telah direkodkan dalam baseline versi terdahulu.
- Satu ujian ExcelJS dilangkau kerana dependency ExcelJS tidak tersedia dalam persekitaran audit.

## Batasan
Build Vite dan eksport ExcelJS hujung-ke-hujung belum dapat dijalankan kerana `node_modules` tidak disertakan dalam persekitaran audit. Ujian penerimaan akhir masih perlu dibuat pada Windows 11 selepas pemasangan dependency.

## Skop perlindungan
Parser PDF tidak diubah. DOCX KP2027, profil Sains T1, Sejarah T1, Bahasa Melayu, Bahasa Inggeris, PJPK, Takwim, Bank RPT, matriks Import RPT dan database tidak diubah.


## Versi 1.2.56


### QA Report — Sistem Analisis RPT v1.2.56

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.56.md`*

## Tujuan
Menambah fungsi muat turun Word (.docx) dengan A4 landskap dan rupa visual seperti paparan Cetak/PDF.

## Pelaksanaan
- Butang ikon Muat Turun Word ditambah pada Paparan RPT.
- Endpoint `GET /api/plans/:id/export/docx` membina preview RPT daripada plan, template, tetapan sekolah dan takwim semasa, kemudian menjana DOCX.
- DOCX dibina menggunakan OOXML dan JSZip (JSZip sudah menjadi dependency projek).
- Dokumen mengandungi kulit hadapan, halaman Takwim jika tersedia, jadual RPT, footer bernombor halaman dan halaman pengesahan.
- A4 landskap; jadual RPT menggunakan header berulang dan gaya warna navy/teal.

## Ujian yang dijalankan
- Ujian DOCX baharu: **5/5 lulus**.
- `npm run check`: **lulus**.
- `npm test`: **284 lulus, 2 gagal, 1 dilangkau daripada 287**.
- Dua kegagalan ialah ujian baseline sedia ada `standard-pdf-source-holidays.test.js` berkaitan pemetaan cuti PDF 08/02–12/02 dan peristiwa cuti tahun sama; kedua-duanya bukan ujian DOCX.
- Satu ujian ExcelJS dilangkau kerana dependency ExcelJS tiada dalam persekitaran audit.
- JSX `App.jsx` disemak menggunakan TypeScript transpile: **lulus**.
- Fail OOXML contoh dizip dan dibuka/ditukar kepada PDF oleh LibreOffice: berjaya, A4 landskap, 4 halaman contoh (kulit, takwim, RPT dan pengesahan). Jadual dua perjumpaan memaparkan MINGGU merge dan TARIKH berulang.

## Batasan pengesahan
- `npm install` tamat masa dalam persekitaran audit; `node_modules` tiada. Oleh itu endpoint sebenar yang menggunakan JSZip, build Vite dan eksport DOCX hujung-ke-hujung melalui server belum dijalankan di sini.
- Pakej mengguna JSZip yang sudah tersenarai dalam dependencies projek; tiada dependency baharu ditambah.
- Pengesahan akhir muat turun melalui aplikasi perlu dibuat pada Windows selepas menjalankan `INSTALL_DEPENDENCIES.bat`.

## Perlindungan regresi
- Tiada parser PDF/DOCX, schema data, template Excel atau database diubah.
- Eksport Excel, CSV, ePBD dan Cetak/PDF dikekalkan.
- Peraturan PDF standard hanya MINGGU merge; TARIKH diulang dalam Word juga.


## Versi 1.2.57


### Laporan QA — Sistem Analisis RPT v1.2.57

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.57.md`*

## Skop versi

Menambah aliran import pakej DOCX PJPK 2027 untuk Tingkatan 1–5. Fail DOCX Peralihan tidak diproses. Setiap tingkatan menjadi satu kumpulan sumber berasingan supaya boleh disemak dan dijana secara berasingan atau serentak.

## Kandungan ZIP sumber yang diperiksa

ZIP yang dibekalkan mempunyai enam dokumen:

- `RPT_PJPK_Peralihan_2027.docx` — dikecualikan.
- `RPT_PJPK_Tingkatan_1_2027.docx` — diproses.
- `RPT_PJPK_Tingkatan_2_2027.docx` — diproses.
- `RPT_PJPK_Tingkatan_3_2027.docx` — diproses.
- `RPT_PJPK_Tingkatan_4_2027.docx` — diproses.
- `RPT_PJPK_Tingkatan_5_2027.docx` — diproses.

Profil ZIP mengenal pasti nama fail T1–T5 sahaja. ZIP perlu dipilih melalui **Import RPT → Import berbilang RPT**. Subjek PJPK, Tingkatan `Auto / semua` dan tahun sumber 2027 dipilih secara automatik berdasarkan nama ZIP.

## Header dan pemetaan

Kelima-lima DOCX mempunyai 10 kolum dengan susunan yang sama:

1. MINGGU
2. TARIKH
3. PERKARA
4. PJ / PK
5. TAJUK
6. STANDARD KANDUNGAN
7. STANDARD PEMBELAJARAN
8. AKTIVITI
9. BBM / EMK / KBAT
10. CATATAN

Pemetaan medan parser:

- `PERKARA` → `event`
- `PJ / PK` → `domain`
- `TAJUK` → `title`
- `STANDARD KANDUNGAN` → `sk`
- `STANDARD PEMBELAJARAN` → `sp`
- `AKTIVITI` → `activity`
- `BBM / EMK / KBAT` → `bbmEmkKbat`
- `CATATAN` → `notes`

Template Excel sekolah sedia ada mempunyai helaian `PJPK TINGKATAN 1` hingga `PJPK TINGKATAN 5`; setiap helaian mempunyai 10 kolum dengan header tepat seperti sumber DOCX. Template dan logik output PJPK dua baris pengajaran setiap minggu digunakan semula.

## Ujian pada lima DOCX sebenar

Parser Word dijalankan terus pada `word/document.xml` setiap dokumen. Bilangan rekod yang berjaya dibaca:

| Tingkatan | Jumlah rekod dibaca | Rekod pengajaran | Baris cuti penggal tanpa nombor minggu | Rekod Minggu 2 |
|---|---:|---:|---:|---:|
| 1 | 88 | 84 | 4 | 2 |
| 2 | 83 | 79 | 4 | 2 |
| 3 | 82 | 78 | 4 | 2 |
| 4 | 83 | 79 | 4 | 2 |
| 5 | 83 | 79 | 4 | 2 |
| **Jumlah** | **419** | **399** | **20** | **10** |

- Setiap fail mempunyai 4 baris cuti penggal tanpa minggu bernombor. Baris ini ditandakan sebagai rekod kalendar dan tidak mengalihkan kandungan selepasnya ke minggu yang salah.
- Minggu 2 bagi setiap tingkatan mempunyai dua rekod perjumpaan berasingan.
- Baris pengajaran lain dikekalkan mengikut turutan sebenar dokumen; parser tidak memaksa semua minggu mempunyai tepat dua perjumpaan.
- Header/output schema disahkan sama untuk semua lima tingkatan.

## Kurikulum berperingkat 2027

Penetapan kurikulum menggunakan tingkatan sebenar, bukan tajuk muka hadapan DOCX yang dikongsi:

- Tingkatan 1: KP2027.
- Tingkatan 2–5: DSKP.

## Ujian automatik

- Ujian fokus PJPK DOCX, layout PJPK, template workbook, eksport DOCX, toolbar dan import ZIP UI: **45/45 lulus**.
- `npm run check`: **lulus**.
- JSX `client/src/App.jsx` melalui TypeScript `transpileModule`: **lulus**.
- `npm test`: **290 lulus, 2 gagal, 1 dilangkau daripada 293**.
- Dua kegagalan suite penuh ialah ujian sedia ada `standard-pdf-source-holidays.test.js` tentang pemetaan cuti PDF 08/02–12/02. Isu ini bukan pada parser PJPK DOCX dan telah wujud dalam baseline sebelum v1.2.57.
- Satu ujian ExcelJS dilangkau kerana dependency ExcelJS tidak tersedia dalam persekitaran audit.

## Had pengesahan

`node_modules` tidak tersedia dan pemasangan dependency penuh tidak dapat diselesaikan dalam persekitaran audit. Oleh itu, import ZIP melalui endpoint Express/JSZip, build Vite, eksport ExcelJS, dan janaan lima RPT hujung-ke-hujung belum dapat diuji dalam persekitaran ini. Ujian parser bagi lima DOCX sebenar dibuat terus pada XML setiap fail; ujian ZIP end-to-end perlu dibuat pada Windows 11 selepas `INSTALL_DEPENDENCIES.bat`.

## Perlindungan skop

- Hanya profil DOCX PJPK dan aliran import ZIP PJPK ditambah.
- DOCX Peralihan sengaja diabaikan.
- Parser subjek lain, PDF standard, Sains/Sejarah, Bahasa Melayu, Bahasa Inggeris, PJPK sedia ada daripada format lain, Takwim, Bank RPT, eksport Word/Excel/PDF dan data sedia ada dikekalkan.
- ZIP sumber guru tidak dimasukkan ke dalam pakej aplikasi atau database. Pengguna memilih ZIP sendiri semasa import.


## Versi 1.2.58


### Laporan QA — Sistem Analisis RPT v1.2.58

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.58.md`*

## Tujuan
Membetulkan penjajaran kolum bagi perjumpaan kedua dan seterusnya untuk PJPK DOCX Tingkatan 1–5.

## Punca dikenal pasti
Pratonton `previewRPTTemplate()` mengesan baris sambungan PJPK daripada merge MINGGU/TARIKH, tetapi membina flag `continuation` hanya untuk laluan output bahasa. Bagi PJPK, flag ini menjadi `false`. Renderer lalu memasukkan semula placeholder kosong untuk MINGGU dan TARIKH walaupun sel utama sudah menggunakan `rowSpan`, menyebabkan kolum PJ/PK dan semua kandungan selepasnya bergerak daripada kedudukan header.

## Perubahan
1. Menambah `buildPJPKPreviewContinuationMetadata()` yang memberikan `continuation:true` dan `continuationColumns:[0,1]` pada baris sambungan PJPK.
2. `template-exporter.js` menggunakan metadata itu apabila membina pratonton PJPK.
3. Renderer HTML menggugurkan dua placeholder MINGGU/TARIKH pada baris sambungan, tetapi mengekalkan semua kolum kandungan bermula pada kedudukan ketiga.
4. Eksport DOCX menggunakan `continuation` dan `continuationColumns` yang sama; sel MINGGU/TARIKH disambung menegak, teks isi baris kedua kekal pada lajur asal.
5. Penulisan data ke template Excel tidak diubah; parser DOCX dan rekod sumber juga tidak diubah.

## Ujian yang dijalankan
- `npm run check`: LULUS.
- Ujian fokus PJPK DOCX, row layout, splitter, toolbar dan eksport DOCX: **37/37 LULUS**.
- `npm test`: **291 lulus, 2 gagal, 1 dilangkau daripada 294**.
- Dua kegagalan ialah ujian sedia ada `standard-pdf-source-holidays.test.js` berkaitan pemetaan cuti 08/02–12/02 dan cuti sumber tahun sama. Kegagalan tersebut bukan pada PJPK dan telah wujud dalam baseline terdahulu.
- Satu ujian ExcelJS dilangkau kerana dependency ExcelJS tiada dalam persekitaran audit.

## Batasan pengesahan
Build Vite serta preview/eksport Excel sebenar memerlukan `npm install` dan perlu disahkan dalam runtime Windows 11. Ujian unit mengesahkan kontrak row-span dan penjajaran sel untuk HTML/DOCX.

## Skop perlindungan
Parser DOCX PJPK, lima dokumen sumber, header sepuluh kolum, pemetaan Tingkatan 1–5, template Excel, Sains, Sejarah, Bahasa Melayu, Bahasa Inggeris, subjek PDF lain, Takwim, Bank RPT dan database tidak diubah.


## Versi 1.2.59


### Laporan QA — Sistem Analisis RPT v1.2.59

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.59.md`*

## Tujuan
Menambah tindakan Padam Semua Arkib dalam Backup & Data dengan pengesahan berlapis dan perlindungan terhadap data Bank RPT.

## Ujian khusus
- LocalStore memadam semua metadata sumber arkib dan rekod berkaitan: lulus.
- Rekod ekstrak yang tidak mempunyai sumber padanan dikekalkan: lulus.
- Pelan janaan RPT kekal: lulus.
- Tetapan dan Takwim kekal: lulus.
- Jumlah arkib lapuk ditolak dan tiada data dipadam: lulus.
- `npm run check`: lulus.

## Suite penuh
- `npm test`: 295 lulus, 2 gagal, 1 dilangkau (daripada 298).
- Dua ujian gagal ialah `standard-pdf-source-holidays.test.js` berkaitan pemetaan cuti PDF 08/02–12/02 dan label cuti tahun sama; isu ini sudah wujud pada versi asas sebelum perubahan v1.2.59.
- Satu ujian ExcelJS dilangkau kerana dependency ExcelJS tidak tersedia dalam persekitaran audit.

## Batasan
Build Vite dan endpoint berjalan sebenar belum disahkan. Ujian UI dan API perlu dibuat selepas dependency dipasang pada Windows. Jika menggunakan GAS Bridge, `Code.gs` perlu dideploy semula.

## Skop keselamatan data
Endpoint pukal berada di bawah `requireBackupDataAccess`. Tindakan memerlukan frasa pengesahan `PADAM SEMUA ARKIB` dan expectedCount yang sepadan. Penghapusan tidak menyentuh Bank RPT, plans, Takwim, tetapan atau audit log.


## Versi 1.2.60


### QA Report — Sistem Analisis RPT v1.2.60

*Sumber asal: `QA_REPORT_Sistem_Analisis_RPT_v1.2.60.md`*

## Pendidikan Islam Jawi source PDFs

| Tingkatan | Halaman PDF | Profil | Rekod | Rekod bernombor minggu |
|---|---:|---|---:|---:|
| 1 | 88 | Jawi 8 kolum | 125 | 119 |
| 2 | 55 | Jawi 7 kolum | 92 | 86 |
| 3 | 49 | Jawi 7 kolum | 86 | 80 |
| 4 | 49 | Jawi 7 kolum | 86 | 80 |
| 5 | 49 | Jawi 7 kolum | 86 | 80 |

- All five files detected the RPT header on page 9.
- Page 8 calendar and earlier pages are excluded from RPT content parsing.
- Week/date tokens are recovered from the first physical Jawi column.
- M2 multiple meeting rows remain separate; T1 preserves Quran, Hadith and Jawi rows, while T2–T5 preserve the source's multiple lesson rows.
- Jawi header labels are retained in the output schema.

## Test results

- New Jawi parser/output tests: 6 passed.
- `npm run check`: passed.
- Full test suite: 301 passed, 2 failed, 1 skipped (304 total).
- Existing failures:
  - `tests/standard-pdf-source-holidays.test.js`: same-year holiday row count expected 6 but received 7.
  - `tests/standard-pdf-source-holidays.test.js`: synthetic holiday record expected null target week but received 6.
- Skipped: ExcelJS-dependent template preview test because dependencies are not installed.
- Vite build and real ExcelJS export were not run because `node_modules` is absent.

## Scope

No changes were made to other subject parser profiles or existing database records.


# QA — v1.2.62 Paparan PJPK

## Perubahan diuji
- Helper lebar PJPK mengenali label `PJPK`, `Pendidikan Jasmani dan Kesihatan`, dan variasi nama penuh.
- Lebar kolum 10-lajur PJPK ialah `[6,14,10,10,10,10,10,10,10,10]` dan jumlahnya 100%.
- Paparan RPT menggunakan `colgroup` dan kelas CSS khusus PJPK; cetakan/PDF menggunakan pembahagian lebar yang sama.
- Jadual responsif mengekalkan lebar minimum 1180px pada skrin sempit dan membenarkan tatal mendatar.

## Skop
Perubahan terhad kepada lebar paparan jadual PJPK. Parser DOCX PJPK, pemisahan perjumpaan, template Excel, database, dan paparan subjek lain tidak diubah.

## Keputusan
Keputusan ujian terperinci direkodkan selepas `npm test`, `npm run check` dan cubaan `npm run build` dalam persekitaran audit.

# QA — v1.2.62 Paparan PJPK lebar penuh

## Skop
- Paparan RPT PJPK Tingkatan 1–5: jadual menggunakan lebar penuh ruang dokumen dan tidak lagi tertumpu di sebelah kiri.
- Sepuluh kolum PJPK diberi lebar eksplisit berjumlah tepat 100% (`6, 14, 10, 10, 10, 10, 10, 10, 10, 10`).
- Cetakan/PDF menggunakan pembahagian lebar yang sama.
- Skrin kecil mengekalkan lebar minimum 1180px dengan tatal mendatar.
- Parser, data, template Excel, pemisahan perjumpaan dan subjek lain tidak diubah.

## Keputusan
- Ujian fokus PJPK display layout: **4/4 lulus**.
- `npm run check`: **lulus**.
- `npm test`: **308 lulus, 2 gagal daripada 310**.
- Dua kegagalan kekal dalam `tests/standard-pdf-source-holidays.test.js` dan berkaitan pemetaan cuti PDF tahun sama (baris 08/02–12/02 serta pemetaan event sintetik). Perubahan PJPK tidak menyentuh modul cuti.
- `npm run build` tidak dapat dijalankan dalam persekitaran Linux ini: binary Vite tidak mempunyai permission executable dan apabila dipanggil melalui Node, binding Rolldown Linux tiada kerana `node_modules` dalam ZIP disediakan untuk Windows. Pada Windows, jalankan `INSTALL_DEPENDENCIES.bat` / `npm ci` kemudian `npm run build`.

## Fail yang berubah
- `client/src/App.jsx`
- `client/src/styles.css`
- `client/src/rpt-print-layout.js`
- `client/src/pjpk-display-layout.js` (baharu)
- `tests/pjpk-display-layout.test.js` (baharu)
- `shared/app-version.js`, `package.json`, `package-lock.json`
- `README.md`, `QA_REPORT.md`, `CHANGELOG.md`
- `docs/PJPK_DISPLAY_WIDTH_v1.2.62.md` (baharu)


# QA v1.2.63 — Sistem Login Dua Admin dan Guru Bersama

## Ujian baharu
- Bootstrap Admin `admin` / `admin123` tanpa menyimpan kata laluan plaintext.
- Menyediakan Admin 2 dan Guru bersama menggunakan ID unik.
- Hash kata laluan scrypt, semakan sesi bertandatangan HMAC dan tamat sesi.
- Perubahan kelayakan membatalkan sesi slot akaun yang berubah sahaja.
- Penolakan ID pendua, kata laluan lemah dan penutupan Admin utama.
- Menu Guru tidak memaparkan Tetapan.
- Semua API memerlukan sesi; API Tetapan, template dan `/api/admin/*` hanya untuk Admin.

Ujian fokus autentikasi dan navigasi: 13/13 lulus pada semakan awal. Keputusan suite penuh dan semakan Windows perlu dirujuk selepas build terakhir.

## Keputusan akhir QA v1.2.63

- `npm run check`: **lulus**.
- JSX transpile/syntax parse (`client/src/App.jsx`, `client/src/components/TopNavigation.jsx`): **lulus**.
- Ujian fokus auth, role menu dan kawalan sesi: **13/13 lulus**.
- Ujian integrasi API manual pada backend tempatan: **lulus** untuk aliran Admin login, Admin 2 login, Guru bersama login, muatan `/api/initial` sebagai Guru dan penolakan 403 bagi `/api/auth/accounts`, `/api/settings` serta `/api/admin/backup` bagi Guru.
- Kata laluan tidak ditemui sebagai teks asal dalam `auth-accounts.json`; storan menggunakan hash scrypt.
- Suite penuh: **312 lulus, 2 gagal daripada 314**. Dua kegagalan ialah ujian sedia ada pemetaan cuti PDF 8–12 Februari (minggu cuti tanpa nombor dan keutamaan teks cuti sumber PDF); ia tidak berkaitan dengan perubahan login.
- `npm run build` belum berjaya dalam persekitaran audit kerana `node_modules` yang dibekalkan tidak mempunyai binary Vite/Rolldown yang boleh dijalankan pada Linux (`vite: Permission denied` / native binding tidak tersedia). Pemasangan bersih `npm ci` pada Windows 11 perlu dibuat sebelum ujian build akhir.

### Batasan dan tindakan penerimaan

- Akaun Admin 1 diwujudkan secara automatik pada pemasangan pertama. Akaun Admin 2 perlu diaktifkan oleh Admin 1 di Tetapan.
- Akaun Guru bersama perlu diwujudkan oleh Admin melalui Tetapan; belum ada kelayakan Guru lalai.
- Akses Backup & Data dan semua endpoint `/api/admin/*` hanya Admin.
- Guru masih boleh menggunakan Dashboard, Takwim, Bank RPT, Import, Analisis, edit RPT dan eksport. Menu Tetapan tidak dipaparkan kepada Guru.
- Semua endpoint API selain `/api/health` dan handshake `/api/auth/*` memerlukan sesi sah.
