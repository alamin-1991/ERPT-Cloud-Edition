# CHANGELOG — Sistem Analisis RPT

## v1.2.61 — Konsolidasi dokumentasi dan penyelarasan versi

- Menggabungkan semua `README_UPGRADE` ke dalam `README.md`.
- Menggabungkan laporan QA versi lama ke dalam `QA_REPORT.md`.
- Menggabungkan nota perubahan versi ke dalam fail ini.
- Menyelaraskan versi `package.json`, `package-lock.json`, health endpoint dan footer aplikasi kepada v1.2.61 melalui satu pemalar versi bersama.
- Tiada parser subjek, template sekolah, database atau data pengguna diubah untuk kerja konsolidasi ini.
- `shared/app-version.js` menjadi sumber versi untuk footer dan health endpoint. `package.json` serta `package-lock.json` diselaraskan kepada 1.2.61.
- `INSTALL_DEPENDENCIES.bat` menggunakan `npm ci` supaya pemasangan ikut lockfile.
- Pengujian konsolidasi: `npm run check` lulus; `npm test` 304/306 lulus dengan 2 isu pemetaan cuti PDF sedia ada; Vite build perlu diuji pada Windows.

---

## Sejarah changelog induk (asal daripada v1.2.59)

## v1.2.58 — PJPK DOCX: pembetulan penjajaran baris perjumpaan kedua

- Memperbetulkan flag sambungan PJPK dalam pratonton. Baris kedua kini secara eksplisit menyambung dua sel MINGGU/TARIKH yang telah `rowSpan`; tiada placeholder kosong ditambah semula.
- Semua kolum kandungan bermula semula pada kedudukan asal: PERKARA, PJ/PK, TAJUK, SK, SP, AKTIVITI, BBM/EMK/KBAT dan CATATAN.
- Metadata sambungan yang sama digunakan oleh eksport DOCX supaya dokumen Word turut mengekalkan gabungan dua sel awal sahaja.
- Parser DOCX PJPK, header sepuluh kolum, data sumber, template Excel, Bank RPT dan subjek lain tidak diubah.
- Ujian fokus PJPK/DOCX: 37/37 lulus; `npm run check` lulus. Suite penuh: 291 lulus, 2 kegagalan lama pemetaan cuti PDF, 1 skip.

---

# Changelog v1.2.51

## v1.2.51 — Import RPT dua kolum dan matriks ringkas

- Menukar halaman Import RPT kepada dua bahagian pada desktop: panel import di kiri dan jadual RPT sedia ada di kanan.
- Mengumpulkan aliran import berbilang fail, pratonton, simpan sumber dan import satu fail dalam panel kiri tanpa mengubah endpoint atau format data import.
- Memaparkan matriks subjek × Tingkatan 1–5 menggunakan simbol ringkas sahaja: `✓` tersedia, `×` tiada, `!` perlu semak (pendua atau rekod kosong).
- Memaparkan status terperinci melalui tooltip pada simbol; bilangan rekod dan status draf/disahkan tidak lagi memenuhi setiap sel jadual.
- Matriks ditapis mengikut tahun sasaran import dan kini menggunakan tahun sasaran sistem sebagai nilai awal.
- Susun atur responsif: desktop dua kolum; tablet/telefon menindan panel import di atas dan matriks di bawah. Matriks mempunyai scroll dalaman dan header jadual melekat.
- Selepas janaan pukal separa, callback refresh turut dipanggil supaya matriks memuatkan semula RPT yang berjaya disimpan.
- Tiada perubahan pada parser, skema output, Takwim, template, Bank RPT, storan atau database.


---

# Changelog v1.2.50

## v1.2.50 — Sokongan khusus subjek Sejarah Tingkatan 1–5

- Menambah profil DOCX KP2027 Sejarah Tingkatan 1 berdasarkan header sebenar `MINGGU / TARIKH | BIDANG / TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CADANGAN AKTIVITI | EMK & BBM | CATATAN`.
- Baris perjumpaan DOCX Sejarah T1 dikekalkan berasingan; MINGGU/TARIKH dan CATATAN hanya digabung apabila struktur merge dalam Word sumber mengesahkannya.
- Menambah profil PDF KSSM Sejarah T2–T5 tujuh kolum, dengan output MINGGU dan TARIKH dalam kolum berasingan.
- Menggunakan titik mula jadual standard halaman fizikal 9 (page index 8); halaman fizikal 8 ialah Takwim, bukan jadual RPT.
- Perubahan dipagar menggunakan subjek Sejarah dan format/tingkatan yang sepadan. Sains, Bahasa Melayu, Bahasa Inggeris, PJPK dan subjek lain tidak menerima profil ini.
- Menambah fixture dan ujian berdasarkan DOCX Sejarah T1 serta PDF Sejarah sebenar T2–T5.

---

# Changelog v1.2.49

## v1.2.49 — Jadual RPT sedia ada mengikut subjek dan tingkatan

- Menambah matriks subjek × Tingkatan 1–5 di halaman Import RPT.
- Status dikira daripada dokumen yang telah disimpan ke Bank RPT, mengikut tahun sasaran yang dipilih.
- Memaparkan status draf/disahkan, bilangan rekod dan tanda pendua.
- Fail sumber belum dijana tidak dikira sebagai RPT sedia ada.
- Tiada perubahan pada parser, database, Takwim, template sekolah atau eksport.

---

# Changelog v1.2.48

## v1.2.48 — Navigasi dipermudah dan akses sementara Backup & Data

- Mengeluarkan menu utama Eksport; semua tindakan eksport kekal pada Paparan RPT di Bank RPT.
- Mengeluarkan submenu Template Sekolah; template Excel terbina dalam kekal digunakan.
- Mengeluarkan langkah Eksport yang berulang daripada aliran kerja Dashboard.
- Menghapuskan skrin kata laluan dan butang log keluar daripada Backup & Data.
- Menambah pintasan tanpa login sementara hanya untuk endpoint Backup & Data apabila server bind ke loopback, storan local aktif dan NODE_ENV bukan production.
- Endpoint pengurusan sumber lain kekal menggunakan sesi pentadbir. Akses melalui rangkaian/production masih dilindungi.
- Tiada perubahan pada parser, data RPT, template Excel terbina dalam, Takwim atau database.

---

# Changelog v1.2.47

## v1.2.47 — Bar tindakan Paparan RPT sentiasa kelihatan

- Bar tindakan Paparan RPT menggunakan `position: sticky` dengan offset dinamik berdasarkan ketinggian header navigasi utama.
- Tindakan dipaparkan sebagai ikon Lucide: kembali, edit sumber, Excel, CSV RPT, CSV ePBD dan cetak/PDF.
- Nama tindakan dipaparkan melalui tooltip hover dan fokus papan kekunci; setiap butang turut mempunyai `aria-label` dan `title`.
- Susun atur disesuaikan untuk desktop, tablet dan telefon.
- Fungsi tindakan serta semua parser dan output RPT dikekalkan tanpa perubahan.

# Changelog v1.2.42

- Menambah profil DOCX KP2027 khusus untuk Bahasa Melayu Tingkatan 1 dengan header sumber tujuh kolum.
- Memintas parser Word generik bagi header tepat BM KP2027 T1 supaya rekod `1.0 MENDENGAR` tidak tersalah buang sebagai header.
- Menghala pratonton dan eksport BM KP2027 T1 DOCX ke susun atur output yang mengekalkan setiap baris kemahiran secara berasingan.
- Memisahkan Minggu dan Tarikh kepada kolum output berasingan serta mengekalkan baris Orientasi dan cuti.
- PDF BM DSKP Tingkatan 2–5, English, PJPK dan subjek lain tidak diubah.
- Ujian fokus 50/50 lulus; `npm run check` lulus. Suite penuh 246/249: dua kegagalan lama sama seperti baseline v1.2.41 dan satu ujian ExcelJS dilangkau kerana dependency tidak tersedia. Vite build/eksport sebenar belum disahkan dalam runtime Windows.

# Changelog

## v1.2.44 — Sains Tingkatan 1 KP2027 DOCX: kekalkan baris perjumpaan

- Sains Tingkatan 1 KP2027 DOCX sahaja menggunakan laluan output yang mengekalkan setiap baris sumber Word sebagai baris pengajaran tersendiri.
- MINGGU dan TARIKH dikongsi melalui gabungan menegak apabila minggu sama mempunyai lebih daripada satu baris sumber.
- Label BIDANG bernombor diwarisi pada baris sambungan sehingga tajuk bidang baharu bermula.
- Sel CATATAN hanya digabung apabila metadata DOCX mengesahkan sumber asal mempunyai sel menegak yang sama.
- Sains Tingkatan 2–5 PDF dan semua subjek lain kekal pada parser/output v1.2.42. Pembaikan Sains T2–T5 daripada pakej terdahulu tidak dimasukkan.


## v1.2.37 — Routing template Bahasa Inggeris untuk PDF/Word

- PDF buku RPT standard yang dipilih sebagai subjek `English` atau `Bahasa Inggeris` kini menggunakan schema output Bahasa Inggeris, bukan helaian PDF generik lapan kolum.
- Header English DSKP standard: `WEEK | DATES | THEME / TOPIC | CONTENT STANDARD | LEARNING STANDARD | OBJECTIVES | SUGGESTED ACTIVITIES | NOTES`.
- Pengenalan PDF bermula pada halaman 9 dan pengesanan header/kolum sedia ada dikekalkan. Minggu, tarikh, tema/topik, SK, SP, objektif, aktiviti dan notes dipetakan mengikut kedudukan sumber.
- PDF standard subjek selain Bahasa Inggeris kekal menggunakan laluan worksheet generik sedia ada.
- DOCX Bahasa Inggeris/KP2027/DSKP terus menggunakan English worksheet builder yang sama; template subjek lain dan PJPK tidak diarahkan ke template Bahasa Inggeris.
- Metadata profil PDF Bahasa Inggeris dikekalkan semasa normalisasi/simpan supaya pemilihan template masih betul apabila eksport atau pratonton dibuka semula.
- Tiada perubahan pada parser sumber PDF umum, DOCX umum, PJPK, Takwim, Bank RPT atau database.
- Ujian fokus: 41/41 lulus; `npm run check` lulus. Eksport XLSX/Vite penuh belum disahkan kerana `node_modules` tidak tersedia dalam persekitaran audit.

## v1.2.36 — Pemulihan parser PDF RPT standard

- Kembalikan pengesanan automatik jadual RPT buku sekolah bermula dengan imbasan muka surat 9 dan seterusnya.
- Sokong format jadual tujuh kolum Bahasa Melayu dan Bahasa Inggeris.
- Kekalkan keserasian format PDF lapan kolum lama yang mempunyai KOMPETENSI/COMPETENCY.
- Halaman kulit hadapan, isi kandungan, maklumat guru, jadual waktu dan Takwim tidak dimasukkan sebagai rekod pengajaran.
- Fallback generik buku RPT sekolah hanya membaca halaman selepas muka surat 8; fallback PDF umum tidak berubah.
- Simpan metadata halaman mula dan profil layout PDF untuk audit sumber.
- Tiada perubahan pada parser DOCX, XLSX, CSV, KP2027, PJPK, template atau Bank RPT.


## v1.2.35 — Pembacaan workbook PJPK Tingkatan 1–5

- Menambah pengendalian khusus untuk workbook `RPT_PJPK_Tingkatan_1-5_2027.xlsx` yang mempunyai helaian `TINGKATAN 1` hingga `TINGKATAN 5`, bersama helaian tambahan `PERALIHAN` dan `RUJUKAN TAKWIM`.
- Import satu tingkatan memilih helaian bernama yang sepadan; import semua tingkatan mengasingkan lima helaian T1–T5 kepada kumpulan masing-masing dan tidak memasukkan `PERALIHAN` atau `RUJUKAN TAKWIM`.
- Header sumber sepuluh kolum dikekalkan: `MINGGU`, `TARIKH`, `PERKARA`, `PJ / PK`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `AKTIVITI`, `BBM / EMK / KBAT`, `CATATAN`.
- Setiap baris fizikal pelajaran menjadi rekod tersendiri. Baris sambungan yang tidak mengulang MINGGU/TARIKH mewarisi minggu/tarikh sebelumnya; turutan PJ, PK, PJ+PJ dan PK+PJ tidak disusun semula.
- Baris `CUTI PENGGAL`, `CUTI PERTENGAHAN TAHUN` dan `CUTI AKHIR PERSEKOLAHAN` yang tiada nombor minggu tidak menerima nombor minggu rekaan dan tidak mengalihkan minggu PdP selepasnya.
- Baris cuti sumber PJPK ditandakan sebagai rekod kalendar sahaja. Apabila Takwim tahun sasaran sudah mengandungi cuti tersebut, output menggunakan rekod Takwim dan tidak menggandakan rekod cuti sumber. Cuti mingguan bernombor seperti M6/M19 kekal melalui laluan minggu biasa.
- Perubahan hanya pada `file-parser.js`, `pjpk-row-layout.js`, `target-calendar-events.js`, ujian PJPK/kalendar, dokumentasi dan nombor versi. Tiada perubahan pada Bahasa Inggeris, parser subjek lain, template PJPK, template sekolah, UI, storan atau database.
- Ujian fokus: 36/36 lulus; `npm run check` lulus. Suite penuh: 222/224 lulus; dua kegagalan dalam `standard-pdf-source-holidays.test.js` sama seperti baseline v1.2.34 (216/218). Vite build/eksport XLSX sebenar tidak disahkan kerana `node_modules` tiada dalam persekitaran audit.

## v1.2.34 — Cuti Penggal sebagai satu sel lebar dengan nama dan tarikh

- Baris Cuti Penggal/Cuti Pertengahan Tahun/Cuti Akhir Persekolahan kini memaparkan nama cuti dan julat tarikh dalam satu sel gabungan lebar, dengan nombor minggu dibiarkan kosong.
- Subjek biasa dan PJPK menggunakan julat kandungan template `B:last`; sel merge asal `C:I` / `C:J` pada slot cuti ditanggalkan dan diganti sebagai satu sel sahaja.
- Bahasa Inggeris KP2027/DSKP menggunakan satu sel `B:H` untuk nama dan tarikh cuti; tiada lagi pemisahan antara kolum Tarikh dan Skill bagi baris cuti.
- RPT daripada PDF standard menggunakan satu sel `A:H` khusus untuk cuti penggal; baris program/UASA biasa mengekalkan susun atur sedia ada.
- Paparan RPT dan cetakan/PDF diselaraskan supaya baris cuti khas dirender sebagai satu sel gabungan yang sama seperti eksport Excel.
- PJPK mengekalkan lebar templatnya (B:J) tetapi baris cuti penggal bukan lagi dua sel berasingan; baris PdP PJ/PK tidak berubah.
- Menambah ujian khusus untuk penggantian merge `C:I` → `B:I`, `C:J` → `B:J`, dan `B:H` untuk Bahasa Inggeris.
- Ujian sasaran: 15/15 lulus; `npm run check` lulus. Suite penuh: 215 ujian, 213 lulus, 2 kegagalan sedia ada dalam `standard-pdf-source-holidays.test.js` yang turut direkodkan dalam QA baseline v1.2.33 (211/213). Build Vite/eksport ExcelJS hujung-ke-hujung tidak dijalankan kerana pemasangan dependency tamat masa dalam persekitaran audit.

## v1.2.33 — Baris Cuti Penggal daripada Takwim sasaran dalam semua RPT

- Bahasa Inggeris KP2027 dan DSKP kini memasukkan rekod Cuti Penggal/Cuti Akhir Persekolahan yang tidak mempunyai nombor minggu sebagai baris khas bertarikh dalam jadual RPT.
- Baris Cuti Penggal disusun mengikut tarikh sebenar di antara minggu akademik; contoh Cuti Pertengahan Tahun 22.05.2027–06.06.2027 berada selepas Minggu 19 dan sebelum Minggu 20.
- Baris Cuti Penggal menggunakan sel Minggu kosong, Tarikh berasingan dan satu ruang kandungan gabungan yang memaparkan nama cuti, sepadan dengan slot khas dalam template sekolah. Tiada SK/SP/aktiviti PdP direka untuk tempoh cuti.
- Subjek biasa dan PJPK terus menggunakan slot Cuti Penggal sedia ada dalam template (baris 23, 43, 68 dan 95). Jika bilangan rekod cuti melebihi slot template, eksport memaparkan ralat jelas dan tidak menggugurkan rekod secara senyap.
- Cuti mingguan penuh seperti Minggu 6 dan Minggu 19 kekal sebagai minggu bernombor; cuti penggal di luar minggu menjadi baris berasingan.
- Cetakan/PDF memaparkan baris Cuti Penggal sebagai satu baris khas dengan tarikh dan ruang kandungan digabungkan.
- Tidak mengubah parser sumber, pemetaan header KP2027/DSKP, template sekolah, struktur PJPK, Takwim, Bank RPT, database atau fail sumber.
- Ujian fokus: 25/25 lulus; `npm run check`: lulus. Suite penuh: 213 ujian, 211 lulus dan 2 kegagalan lama yang turut wujud dalam baseline v1.2.32 (209/211).

## v1.2.32 — Pembersihan teks pilihan template

- Buang frasa `TAHUN {tahun} | TAKWIM JOHOR` daripada subjudul paparan RPT; tahun masih dipaparkan pada lencana tahun di kepala halaman.
- Buang baris atribusi nama fail sumber dan keterangan lorekan daripada halaman Takwim cetakan serta helaian Takwim eksport.
- Buang label fallback `Dokumen Kurikulum` daripada muka hadapan RPT.
- Kekalkan label `Jawatan:` tetapi kosongkan tiga nilai jawatan yang telah ditandakan.
- Tidak mengubah parser, pemetaan subjek, baris minggu, cuti, PJPK, struktur header atau kandungan Bank RPT.
- Pengesahan: ujian khusus 10/10 lulus; `npm run check` lulus; `npm test` 209/211 dengan dua kegagalan yang sama seperti baseline v1.2.31 (208/210).

## 15 Disember 2026 — v1.2.26: Header Bahasa Inggeris mengikut KP2027/DSKP, profil subjek dan PJPK dipisahkan

- Bahasa Inggeris KP2027 menggunakan urutan `WEEK`, `DATES`, `SKILL`, `CONTENT STANDARD`, `LEARNING STANDARD`, `SUGGESTED ACTIVITIES`, `EMK & BBM`, `NOTES`.
- Bahasa Inggeris DSKP menggunakan urutan `WEEK`, `DATES`, `THEME / TOPIC`, `CONTENT STANDARD`, `LEARNING STANDARD`, `OBJECTIVES`, `SUGGESTED ACTIVITIES`, `NOTES`.
- Minggu dan tarikh yang bercantum dalam satu sel/kolum dipisahkan kepada dua medan. Label `WEEK/DATES` dinormalkan kepada dua header berasingan; label bukan Inggeris menggunakan `MINGGU/TARIKH`.
- KP2027 mengekalkan header subjek yang benar-benar terdapat pada fail sumber. Medan generik seperti PERKARA, AKTIVITI atau EMK tidak disuntik apabila sumber tidak memilikinya.
- PJPK KP2027 yang menggunakan BIDANG/SUBBIDANG/SP tidak menggunakan semula layout PJ/PK lama. Layout PJ/PK dua pelajaran masih aktif untuk sumber DSKP yang mempunyai domain PJ/PK.
- Tingkatan 2–5 mengekalkan laluan DSKP/KSSM sedia ada; dasar Takwim tahun sasaran tidak diubah.
- Ujian: 198/198 lulus, `npm run check` lulus, `App.jsx` dan `rpt-print-layout.js` tiada diagnostik sintaks.
- Vite build dan eksport XLSX/PDF sebenar belum disahkan kerana `node_modules` tidak tersedia dalam persekitaran audit.

## 15 Disember 2026 — v1.2.25: Header KP2027 mengikut subjek tanpa mengubah layout template

- Tingkatan 1 KP2027 kini mengekalkan medan subjek yang wujud dalam sumber dan memaparkan label yang sepadan: BIDANG, SUBBIDANG, KEMAHIRAN, TAJUK, SUBTAJUK, PROJEK, STANDARD KANDUNGAN dan STANDARD PEMBELAJARAN. Medan kosong tidak direka.
- Minggu dan Tarikh kekal dipisahkan. Tarikh sumber tidak mengatasi Takwim tahun sasaran.
- Bagi template Excel sekolah yang disertakan, jika skema output mempunyai bilangan kolum sama dengan template, exporter hanya menukar nilai header pada baris header. Saiz/lebar kolum, border, merge, gaya, tinggi baris dan susun atur sedia ada tidak diubah. Layout khas PJPK dikekalkan.
- Tingkatan 2–5 tidak melalui pemetaan label KP2027 Tingkatan 1; laluan skema sumber sedia ada digunakan.
- Cuti sumber tahun sebelumnya terus ditapis mengikut dasar sedia ada; cuti output dibina daripada Takwim tahun sasaran sahaja.
- BBM/EMK/KBAT dikekalkan dan digabungkan pada ruang bahan template. Data TP/Tafsiran tidak dimasukkan ke RPT.
- Pembaikan terhad kepada normalisasi rekod KP2027, pembinaan skema output dan laluan pemeliharaan layout exporter. Parser lain, import pukal, storage, Bank RPT, backup dan CSV ePBD tidak dirombak.
- Ujian: 192/192 lulus; `npm run check` lulus. `npm install`, Vite build dan eksport Excel/PDF hujung-ke-hujung belum dijalankan dalam persekitaran audit kerana `node_modules` tidak tersedia.
- Had: pakej v1.2.24 mengandungi template Excel, bukan template output Word `.docx`. Eksport Word dengan layout induk belum boleh disiapkan atau diuji tanpa fail Word template sebenar.

## 14 Disember 2026 — v1.2.24: Pulihkan template sekolah sebagai output utama

- `Template_RPT_Sekolah_2027_Takwim_Johor_v3.xlsx` kembali menjadi template output. Header dalam fail Word KP2027 hanya digunakan untuk mengenal pasti dan membaca kandungan, bukan menggantikan header template.
- Output KP2027 menggunakan sembilan kolum template sekolah: MINGGU, TARIKH, PERKARA, TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN, AKTIVITI, BBM / EMK / KBAT, CATATAN. PJPK kekal dengan kolum PJ / PK tambahan.
- Bahasa Inggeris: SKILL dipetakan ke TAJUK dengan label Kemahiran; empat rekod kemahiran seminggu disatukan mengikut minggu dalam sel template yang sepadan.
- Teknologi dan Digital: PROJEK / TAJUK dipetakan ke TAJUK; semua baris SP, SK, aktiviti dan EMK/BBM dikekalkan mengikut turutan sumber.
- Editor, pratonton, Excel, PDF/cetakan dan CSV RPT kembali menggunakan header template sekolah. CSV ePBD tidak berubah.
- Parser sumber baharu hanya membaca dan memetakan; parser DSKP, PJPK dan fungsi lain yang telah berfungsi tidak diubah.
- Ujian regresi: 190/190 lulus; `npm run check` lulus. Kedua-dua DOCX sebenar diuji: 147 rekod Bahasa Inggeris dan 50 rekod Teknologi dan Digital; kedua-duanya menghasilkan header template sekolah.
- Eksport XLSX/PDF hujung-ke-hujung dan Vite build belum dapat diuji di persekitaran audit kerana dependency runtime belum dipasang.

## 14 Disember 2026 — v1.2.23: Profil DOCX KP2027 untuk Bahasa Inggeris v5 dan Teknologi dan Digital

- Menambah pembaca WordprocessingML khusus untuk dua header KP2027 yang disahkan daripada fail sumber terkini: Bahasa Inggeris v5 dan Teknologi dan Digital.
- Bahasa Inggeris mengekalkan tepat 7 kolum: WEEK / DATES, SKILL, CONTENT STANDARD, LEARNING STANDARD, SUGGESTED ACTIVITIES, EMK & BBM, NOTES. Setiap kemahiran kekal pada barisnya sendiri (Listening, Speaking, Reading, Writing).
- Teknologi dan Digital mengekalkan tepat 7 kolum: MINGGU / TARIKH, PROJEK / TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN, CADANGAN AKTIVITI, EMK & BBM, CATATAN. Bilangan rekod setiap minggu mengikut jumlah SP sebenar dalam Word.
- Mengekalkan susunan baris, nilai sel, label minggu/tarikh, baris cuti dan sel gabungan menegak (`vMerge`) daripada dokumen Word.
- Editor, pratonton, eksport Excel, PDF/cetakan dan CSV menggunakan profil kolum yang sama; tiada kolum sistem tambahan dipaksa masuk ke dalam jadual profil ini.
- Laluan khusus hanya dipilih apabila framework KP2027 dan keseluruhan 7 header yang tepat dikesan. Fail DSKP, PJPK, PDF, Excel, CSV dan profil DOCX sedia ada kekal melalui parser sedia ada.
- Pengesahan pada XML sebenar fail yang dimuat naik: Bahasa Inggeris 147 rekod / 44 nombor minggu / 6 baris cuti; Teknologi dan Digital 50 rekod / 44 nombor minggu / 6 baris cuti.
- Ujian regresi: 187/187 lulus; `npm run check` lulus; semakan sintaks JSX 0 ralat. Pemasangan JSZip/ExcelJS/Vite tidak tersedia dalam persekitaran audit, maka aliran DOCX ZIP dan eksport XLSX/PDF hujung-ke-hujung perlu disahkan selepas `npm install` pada Windows.

## 14 Disember 2026 — v1.2.22: Pemulihan pengenalan layout PJPK dan dua baris pelajaran

- Pengenalan PJPK tidak lagi bergantung pada satu label subjek tertentu; nama panjang/varian dalam katalog disokong.
- Exporter mengesahkan identiti PJPK melalui nama subjek dan skema `PJ / PK` bersama data domain, supaya tidak terjatuh ke laluan eksport umum yang menggabungkan dua pelajaran dalam satu baris.
- Pratonton Bank RPT menggunakan pengesanan PJPK yang sama seperti eksport Excel, bagi mengekalkan dua baris pelajaran dan rowspan MINGGU/TARIKH.
- Parser subjek lain, penjadualan, takwim, janaan pukal dan eksport lain tidak diubah.

## 14 Disember 2026 — v1.2.21: Baris khas cuti penuh seperti RPT sumber

- Minggu penutupan sekolah penuh yang mempunyai `schoolDays=0` kini disimpan sebagai rekod `week:null` bersama `targetCalendarWeek` untuk metadata. Ia dipaparkan sebagai baris tanpa nombor M dengan tarikh dan nama cuti, bukan sebagai M6/M19 dan bukan sebagai CATATAN minggu sebelumnya.
- Bagi PDF RPT standard tahun yang sama, pratonton dan eksport mendapatkan semula rekod cuti-only daripada sumber asal (`sourceId`) apabila rekod cuti tersebut hilang daripada pelan lama di Bank RPT.
- Laluan pemulihan digunakan pada pratonton RPT, eksport Excel dan CSV RPT individu/pukal. Data pelan asal tidak ditulis semula.
- Baris cuti tanpa CATATAN menggunakan merge B:H. Jika H mempunyai catatan berasingan, merge B:G dan kekalkan H.
- RPT tahun sebelumnya juga memaparkan penutupan minggu penuh daripada takwim sasaran sebagai baris khas tanpa nombor minggu.
- Minggu PdP selepas cuti tidak diubah; cuti separa minggu kekal pada CATATAN minggu pengajaran.
- Ujian: 172/172 lulus; `npm run check` lulus; JSX frontend 0 diagnostics.

## 14 Disember 2026 — v1.2.20: Pemulihan cuti berdasarkan RPT PDF sumber

- Pengesahan akhir: 170/170 ujian automatik lulus dan `npm run check` lulus.

- Bagi PDF standard yang tahun sumbernya sama dengan tahun sasaran, teks dan tarikh cuti dalam RPT yang dimuat naik menjadi sumber utama untuk bahagian jadual RPT. Teks cuti sintetik daripada `holidayRaw` takwim tidak menggantikannya.
- Baris cuti tanpa nombor minggu (contohnya 08/02–12/02) dikekalkan sebagai baris cuti tanpa nombor M; tarikh dipaparkan lengkap dengan tahun.
- Label minggu pengajaran PDF standard dikekalkan berdasarkan tarikh sumber yang dipadankan dengan tarikh takwim. Contoh: M6 kekal pada 15/02–19/02, bukan dipindahkan ke minggu cuti 08/02–12/02.
- Catatan cuti separa minggu yang berada dalam CATATAN sumber dikekalkan dengan teks asal. Cuti penggal dan cuti akhir persekolahan yang berada pada baris tarikh berasingan turut dikekalkan.
- Halaman Takwim masih menggunakan data takwim yang diimport; perubahan keutamaan sumber ini hanya untuk badan RPT PDF standard tahun yang sama. Format sumber lain dan PDF tahun sebelumnya kekal melalui laluan sedia ada.
- Ujian regresi khusus membandingkan RPT PDF standard tahun yang sama dengan takwim yang mempunyai label/indeks minggu berbeza.

## 13 Disember 2026 — v1.2.19: Pemulihan baris cuti pada minggu RPT

- Membina semula baris cuti/perkara terus daripada takwim sasaran apabila RPT lama dibuka untuk pratonton atau dieksport, termasuk pelan Bank RPT yang telah dijana sebelum pembaikan terkini.
- Minggu tanpa hari persekolahan seperti M6 (08/02–12/02) kini dipaparkan sebagai baris PERKARA dengan nama cuti yang digabung daripada `holidayRaw` dan cuti umum bertindih pada takwim import.
- Cuti separa minggu dimasukkan ke CATATAN minggu yang mempunyai PdP; cuti penggal kekal sebagai baris PERKARA bertarikh.
- Pemulihan dibuat pada salinan output/pratonton sahaja. Rekod sumber dan pelan tersimpan tidak diubah secara senyap.
- Eksport Excel, PDF/pratonton dan CSV RPT individu/pukal menggunakan rekod cuti yang diperkaya. CSV ePBD sengaja tidak memasukkan rekod cuti sahaja.
- Rekod cuti sasaran sedia ada digabungkan tanpa pendua; parser PDF/DOCX/Excel/CSV, PJPK, KP2027, import pukal dan penjadualan kandungan PdP tidak dirombak.
- Ujian: 167/167 lulus; `npm run check` lulus. Ujian meliputi M6, cuti separa minggu, cuti penggal, plan lama yang tiada baris cuti dan pencegahan pendua.
- Pengeksport XLSX/PDF sebenar belum dijalankan di persekitaran ini kerana dependency runtime belum dipasang; pembinaan baris output dan CSV diuji secara automatik.

## 13 Disember 2026 — v1.2.18: Pembaikan simpanan import pukal

- Membetulkan ralat `Cannot read properties of undefined (reading 'path')` dalam `persistBatchEntries`.
- Mengekalkan objek fail sementara Multer pada setiap entri yang berjaya diparse sehingga fail disalin ke simpanan tempatan atau dihantar ke Google Drive.
- Menambah validasi mesej ralat yang jelas jika metadata fail sementara tiada.
- Laluan import satu fail, parser subjek, logik cuti/takwim, janaan pukal dan eksport tidak diubah.

## 13 Disember 2026 — v1.2.17: Pemulihan cuti tahun sasaran dan dasar tahun sumber

- Baiki punca kehilangan cuti pada peringkat import/pratonton: rekod cuti hanya ditapis jika `sourceYear` lebih rendah daripada `targetYear`.
- RPT tahun yang sama dengan tahun sasaran mengekalkan rekod cuti sumber. Baris cuti dipisahkan daripada urutan PdP supaya tidak mengalih minggu pengajaran.
- Penjanaan menggabungkan semula cuti berdasarkan takwim sasaran (`holidayRaw`, `termBreaks`, `publicHolidays`) selepas kandungan PdP dijadualkan.
- Cuti separa minggu dipaparkan bersama rekod minggu; minggu tanpa hari persekolahan seperti M6 dan M19 dikekalkan sebagai perkara/cuti; cuti penggal tanpa minggu kekal sebagai baris bertarikh.
- Cuti umum yang jatuh di luar minggu sekolah kekal pada helaian Takwim sahaja supaya jadual PdP tidak dipenuhi cuti hujung minggu.
- Pembetulan dasar digunakan pada import satu fail, import pukal, pembacaan rekod sumber, janaan satu RPT dan janaan pukal.
- Ujian regresi meliputi cuti lama dibuang, cuti tahun sama dikekalkan, minggu selepas cuti tidak dianjak, cuti separa, M6/M19, empat cuti penggal dan CSV ePBD yang tidak mengandungi baris takwim.
- Pengesahan: 159/159 ujian automatik lulus; `npm run check` lulus.
- Build Vite dan eksport XLSX secara langsung belum disahkan dalam persekitaran audit kerana dependency runtime belum dipasang.

## 13 Disember 2026 — v1.2.15: Pemulihan pembacaan RPT PJPK gabungan

- Tambah pembaca sumber khusus PJPK sahaja untuk baris Excel yang mengandungi lebih daripada satu pelajaran dalam baris yang sama.
- Pecahkan `PJ + PK`, `PJ + PJ` atau pasangan lain yang dilabel dalam sel TAJUK kepada rekod pelajaran berasingan.
- Padankan SK, SP, Aktiviti dan BBM/EMK/KBAT kepada pelajaran berdasarkan nombor serta tajuk seksyen dalam setiap sel; pembilang aktiviti biasa tidak dianggap sebagai sempadan pelajaran.
- Kekalkan minggu, tarikh dan perkara umum untuk setiap rekod pelajaran; catatan bersama disimpan sekali supaya tidak berganda.
- Jika medan mempunyai kandungan gabungan tetapi tiada tanda pemisah yang boleh dipadankan, kandungan dikekalkan pada rekod pertama dan kedua-dua rekod ditandakan untuk semakan guru.
- Import PJPK biasa yang mengandungi satu pelajaran tidak diubah. Parser untuk subjek lain, PDF, DOCX, KP2027, jadual takwim dan eksport tidak disentuh.
- Ujian: 143/143 lulus; `npm run check` lulus. Empat baris gabungan sebenar dalam fail PJPK yang dimuat naik berjaya dipecahkan kepada rekod pelajaran yang berasingan.
- `npm install` tidak berjaya diselesaikan dalam persekitaran audit (masa tamat); ujian import menyeluruh melalui pakej `xlsx` perlu disahkan selepas dependency dipasang pada Windows.

## 13 Disember 2026 — v1.2.14: Satu panel eksport

- Buang panel kedua “Eksport CSV mengikut Tingkatan” daripada halaman Eksport.
- Pindahkan pilihan Tingkatan/Tahun dan butang CSV RPT serta CSV ePBD pukal ke dalam panel eksport utama.
- Kekalkan eksport Excel (template sekolah), CSV RPT individu, CSV ePBD individu dan Cetak/Simpan PDF.
- Kekalkan kedua-dua endpoint eksport pukal mengikut Tingkatan tanpa mengubah logik backend.
- Tambah susun atur responsif untuk kawalan eksport pukal dalam panel yang sama.
- Tambah 4 ujian regresi UI untuk mengesahkan satu panel sahaja dan semua tindakan eksport dikekalkan.
- Pengesahan: 137/137 ujian lulus, `npm run check` lulus, App.jsx berjaya diparse.

## 13 Disember 2026 — v1.2.13: PDF standard muka surat 9+ dan takwim

- Tambah parser khusus PDF RPT standard yang bermula pada muka surat 9; muka surat pengenalan 2–7 tidak menjadi rekod PdP.
- Baca lapan kolum standard: Minggu, Tema/Tajuk, SK, SP, Objektif, Cadangan Aktiviti, Kompetensi dan Catatan.
- Padankan tarikh pada baris berasingan dan sokong minggu gabungan seperti M11–M12, M13–M14 dan M41–M42.
- Pulihkan baris program/UASA yang menggunakan sel gabungan supaya tidak tersalah dimasukkan sebagai SK, SP atau Objektif.
- Baris cuti/perkara tanpa nombor minggu dikenal pasti berasingan daripada rekod PdP.
- Kenali label DK 2027 sebagai KP2027.
- PDF eksport: kulit hadapan + takwim berdasarkan data takwim import + RPT + pengesahan; halaman contoh 2–7 tidak dijana.
- Excel untuk PDF standard: helaian MUKA HADAPAN, TAKWIM <tahun> (jika takwim tersedia), RPT dan PENGESAHAN. Helaian takwim menggunakan data import yang sama seperti PDF.
- Kekalkan laluan PDF umum sebagai fallback jika jadual lapan kolum standard tidak dikesan.
- Ujian penuh: 133/133 lulus; `npm run check` lulus. Build frontend belum disahkan kerana Vite tidak tersedia dalam persekitaran audit.

## 13 Disember 2026 — v1.2.12: Layout eksport PDF dan Excel

- Menyatukan identiti visual eksport PDF dan Excel kepada gaya Premium Academic Planner: navy, biru kelabu lembut, aksen teal, kad metadata dan jadual bersempadan nipis.
- Mengekalkan skema kolum dinamik mengikut subjek; header metadata Excel dimerge semula secara dinamik agar selari dengan bilangan kolum yang dieksport.
- Menetapkan cetakan Excel kepada A4 landskap, fit-to-width, print area dan repeat title rows.
- PDF daripada Paparan RPT dan halaman Eksport menggunakan utiliti HTML/CSS yang sama, dengan lebar kolum dinamik, metadata, header jadual berulang dan row-span sambungan yang betul.
- CSV RPT dan CSV ePBD tidak disentuh.

# Changelog

## v1.2.37 — Routing template Bahasa Inggeris untuk PDF/Word

- PDF buku RPT standard yang dipilih sebagai subjek `English` atau `Bahasa Inggeris` kini menggunakan schema output Bahasa Inggeris, bukan helaian PDF generik lapan kolum.
- Header English DSKP standard: `WEEK | DATES | THEME / TOPIC | CONTENT STANDARD | LEARNING STANDARD | OBJECTIVES | SUGGESTED ACTIVITIES | NOTES`.
- Pengenalan PDF bermula pada halaman 9 dan pengesanan header/kolum sedia ada dikekalkan. Minggu, tarikh, tema/topik, SK, SP, objektif, aktiviti dan notes dipetakan mengikut kedudukan sumber.
- PDF standard subjek selain Bahasa Inggeris kekal menggunakan laluan worksheet generik sedia ada.
- DOCX Bahasa Inggeris/KP2027/DSKP terus menggunakan English worksheet builder yang sama; template subjek lain dan PJPK tidak diarahkan ke template Bahasa Inggeris.
- Metadata profil PDF Bahasa Inggeris dikekalkan semasa normalisasi/simpan supaya pemilihan template masih betul apabila eksport atau pratonton dibuka semula.
- Tiada perubahan pada parser sumber PDF umum, DOCX umum, PJPK, Takwim, Bank RPT atau database.
- Ujian fokus: 41/41 lulus; `npm run check` lulus. Eksport XLSX/Vite penuh belum disahkan kerana `node_modules` tidak tersedia dalam persekitaran audit.

## 13 Disember 2026 — v1.2.16: Import dan janaan berbilang subjek/tingkatan

- Menambah aliran import berbilang fail sehingga 30 fail dalam satu sesi.
- Setiap fail boleh ditetapkan kepada subjek, tingkatan dan tahun sumber yang berbeza; tahun sasaran/takwim ditetapkan untuk seluruh kumpulan.
- Helaian workbook berbilang tingkatan boleh dibaca dengan pilihan Auto dan dipisahkan kepada sumber bagi setiap tingkatan.
- Menambah pratonton kumpulan yang menunjukkan status setiap fail, tingkatan dikenal pasti, jumlah rekod dan amaran sebelum import. Batch tidak disimpan secara separa apabila ada fail gagal dibaca.
- Menambah janaan pukal melalui satu tindakan bagi semua sumber yang diimport; semua sumber, rekod dan takwim disahkan serta semua pelan dibina sebelum pelan mula disimpan.
- Batch parsing berjalan secara berurutan untuk mengehadkan penggunaan memori. Had batch: 30 fail dan 200 kumpulan sumber.
- Import satu fail dan parser khusus PJPK, KP2027, PDF standard, DOCX, CSV serta eksport sedia ada tidak diubah.
- Ujian: 150/150 lulus; `npm run check` lulus; JSX frontend berjaya diparse tanpa diagnostic.
- Build Vite belum disahkan kerana dependency belum dipasang dalam persekitaran ujian.

## 13 Disember 2026 — v1.2.11: Pemulihan skema dinamik KP2027

- Pulihkan skema kolum dinamik mengikut struktur sumber dan subjek; tidak lagi memaksa semua RPT mempunyai TAJUK dan STANDARD KANDUNGAN.
- Kekalkan BIDANG/SUBBIDANG untuk Sejarah, Moral, Sains dan PSV; BIDANG/TAJUK untuk Geografi; TAJUK/SUBTAJUK untuk Matematik; KEMAHIRAN/SK/SP untuk Bahasa.
- Kolum pilihan yang kosong seperti TAJUK atau SK tidak dipaparkan.
- Migrasi data v1.2.10 memulihkan label Bidang/Subbidang/Kemahiran daripada kolum TAJUK tanpa mengubah fail arkib asal.
- Kekalkan penapisan TP/Tafsiran, takwim sasaran, eksport dinamik, pemindahan BBM/EMK/KBAT Tingkatan 1 dan struktur PJPK.
- Ujian automatik: 111/111 lulus.

---

## 13 Disember 2026 — Pemetaan Template Sekolah & CSV ePBD

- Tukar struktur rekod aktif kepada medan yang diperlukan oleh template sekolah sahaja.
- RPT subjek biasa menggunakan 9 kolum tetap; PJPK menggunakan 10 kolum termasuk PJ/PK.
- Parser memadankan medan berdasarkan nama header, bukan susunan kolum fail sumber.
- Abaikan Tahap Penguasaan, Tafsiran, Standard Prestasi, Kriteria, Proses Kerja dan Strategi PdP yang tidak diperlukan oleh template.
- Kekalkan Bidang/Subbidang/Kemahiran sebagai konteks tajuk apabila kolum Tajuk tiada.
- Kekalkan Objektif sebagai medan khusus untuk CSV ePBD, tanpa menambahkannya ke template RPT.
- Tambah eksport CSV ePBD mengikut satu RPT serta eksport ZIP CSV ePBD mengikut Tingkatan.
- Migrasi rekod sumber v1.2.8 kepada model template bersih apabila rekod dibuka; arkib fail asal tidak diubah.
- Ujian: 104/104 lulus; dua fail DOCX Geografi sebenar berjaya dibaca dan dinormalisasi tanpa medan TP/Tafsiran.
- Semakan build frontend belum dapat disahkan dalam persekitaran audit kerana dependencies npm (termasuk Vite dan xlsx) tidak tersedia.

---

# Changelog v1.2.8

## 13 Disember 2026 — Multi-Format Parser & Export

- Tambah enjin agihan SP automatik mengikut urutan untuk minggu bergabung.
- Sokong agihan berasingan bagi beberapa lajur SP, termasuk format PJPK.
- Sokong pemisahan SP bernombor dan perenggan tanpa nombor; agihan seimbang secara berurutan.
- Tandakan agihan yang tidak mempunyai unit SP mencukupi untuk semakan guru.
- Infer minggu sumber yang tidak dilabel berdasarkan perubahan julat tarikh dalam dokumen; tarikh sumber tidak digunakan sebagai tarikh RPT akhir.
- Abaikan rekod cuti tahun lama dan bersihkan anotasi cuti yang melekat pada aktiviti/catatan; kekalkan program, ujian dan peperiksaan.
- Seragamkan penjadualan untuk RPT tahun semasa dan tahun sebelumnya menggunakan takwim sasaran.
- Langkau minggu takwim sasaran yang mempunyai sifar hari persekolahan.
- Nyahaktifkan pembersihan rekod automatik berdasarkan tarikh sumber yang tidak lengkap.
- Sumber DOCX lama v1.2.7 yang masih menyimpan metadata merged-cell boleh dipulihkan agihan SP-nya apabila dibuka, tanpa membuang fail sumber asal.
- Asingkan helaian eksport Excel kepada satu RPT setiap fail.
- CSV kini satu baris bagi setiap minggu; tambah eksport CSV satu tingkatan sebagai ZIP yang mengandungi fail setiap RPT.
- Kemas antara muka dengan mengurangkan penerangan dan notis bantuan berulang.
- Tiada integrasi Gemini API.
- Ujian: 97/97 lulus; semakan sintaks Node dan JSX lulus.

---

# Changelog v1.2.7 Admin Layout (13 Disember 2026)

- Mengeluarkan tab Arkib Fail Sumber daripada Bank RPT.
- Memindahkan pengurusan arkib ke Backup & Data dengan pengesahan pentadbir.
- Menambah kata laluan pentadbir dalam `.env`, cookie sesi HttpOnly/SameSite Strict, tamat tempoh sesi dan had percubaan log masuk.
- Melindungi endpoint arkib, muat turun sumber, padam sumber, backup penuh dan audit menggunakan sesi pentadbir.
- Mengurangkan metadata sumber yang dihantar ke frontend biasa; laluan fail tempatan dan URL Drive tidak dihantar dalam `/api/initial`.
- Mata pelajaran selain PJPK kini menggunakan satu baris fizikal bagi setiap minggu; baris sambungan template disembunyikan semasa eksport.
- PJPK kekal dua baris kandungan setiap minggu dan rekod PJ/PK dipisahkan ke baris masing-masing.
- Paparan RPT dan cetakan/PDF mengekalkan gabungan sel MINGGU/TARIKH untuk PJPK.

# Changelog

## v1.2.37 — Routing template Bahasa Inggeris untuk PDF/Word

- PDF buku RPT standard yang dipilih sebagai subjek `English` atau `Bahasa Inggeris` kini menggunakan schema output Bahasa Inggeris, bukan helaian PDF generik lapan kolum.
- Header English DSKP standard: `WEEK | DATES | THEME / TOPIC | CONTENT STANDARD | LEARNING STANDARD | OBJECTIVES | SUGGESTED ACTIVITIES | NOTES`.
- Pengenalan PDF bermula pada halaman 9 dan pengesanan header/kolum sedia ada dikekalkan. Minggu, tarikh, tema/topik, SK, SP, objektif, aktiviti dan notes dipetakan mengikut kedudukan sumber.
- PDF standard subjek selain Bahasa Inggeris kekal menggunakan laluan worksheet generik sedia ada.
- DOCX Bahasa Inggeris/KP2027/DSKP terus menggunakan English worksheet builder yang sama; template subjek lain dan PJPK tidak diarahkan ke template Bahasa Inggeris.
- Metadata profil PDF Bahasa Inggeris dikekalkan semasa normalisasi/simpan supaya pemilihan template masih betul apabila eksport atau pratonton dibuka semula.
- Tiada perubahan pada parser sumber PDF umum, DOCX umum, PJPK, Takwim, Bank RPT atau database.
- Ujian fokus: 41/41 lulus; `npm run check` lulus. Eksport XLSX/Vite penuh belum disahkan kerana `node_modules` tidak tersedia dalam persekitaran audit.

## 13 Disember 2026 — v1.2.16: Import dan janaan berbilang subjek/tingkatan

- Menambah aliran import berbilang fail sehingga 30 fail dalam satu sesi.
- Setiap fail boleh ditetapkan kepada subjek, tingkatan dan tahun sumber yang berbeza; tahun sasaran/takwim ditetapkan untuk seluruh kumpulan.
- Helaian workbook berbilang tingkatan boleh dibaca dengan pilihan Auto dan dipisahkan kepada sumber bagi setiap tingkatan.
- Menambah pratonton kumpulan yang menunjukkan status setiap fail, tingkatan dikenal pasti, jumlah rekod dan amaran sebelum import. Batch tidak disimpan secara separa apabila ada fail gagal dibaca.
- Menambah janaan pukal melalui satu tindakan bagi semua sumber yang diimport; semua sumber, rekod dan takwim disahkan serta semua pelan dibina sebelum pelan mula disimpan.
- Batch parsing berjalan secara berurutan untuk mengehadkan penggunaan memori. Had batch: 30 fail dan 200 kumpulan sumber.
- Import satu fail dan parser khusus PJPK, KP2027, PDF standard, DOCX, CSV serta eksport sedia ada tidak diubah.
- Ujian: 150/150 lulus; `npm run check` lulus; JSX frontend berjaya diparse tanpa diagnostic.
- Build Vite belum disahkan kerana dependency belum dipasang dalam persekitaran ujian.

## 1.0.1 — 5 December 2026
- Fixed Bank RPT, Agihan and Tetapan dropdown menus appearing behind or being clipped by page content.
- Removed the horizontal scroll container that clipped vertical dropdown overflow.
- Added explicit stacking order for the sticky header, navigation row, open menu item and dropdown panel.
- Navigation wraps on narrower screens to keep dropdown panels visible.


## 1.0.2 — 5 December 2026

- Dropdown Bank RPT, Agihan dan Tetapan dipaparkan melalui React portal pada `document.body`.
- Kedudukan dropdown dikira berdasarkan kedudukan butang pencetus dan dilaras semasa resize/scroll.
- Dropdown ditutup apabila klik di luar menu atau tekan Escape.
- Penetapan z-index tinggi dan fixed positioning mengelakkan dropdown terpotong oleh stacking context/scroll container header.


## 1.0.3 — 5 December 2026
- Fixed dropdown lookup returning the `children` array instead of the complete menu item.
- Extracted dropdown selection and viewport positioning into pure helpers with unit tests.
- Added defensive inline fixed-position and stacking styles to the portal panel.

## v1.1.0 — RPT Editor paparan jadual
- Menggantikan editor rekod satu demi satu dengan jadual suntingan pukal.
- Semua medan RPT utama boleh disunting terus dalam sel jadual.
- Menambah carian, penapis minggu, penunjuk perubahan dan butang simpan/batal pukal.
- Menambah endpoint API dan storan pukal untuk LocalStore serta Google Sheets GAS Bridge.
- Menambah ujian penyimpanan beberapa rekod dalam satu transaksi.


## v1.1.1 — Format RPT dinamik mengikut fail sumber
- RPT Editor dan paparan Analisis menggunakan schema kolum sebenar daripada fail import.
- Format KP2027 Tingkatan 1 dikekalkan mengikut subjek; kolum SK hanya dipaparkan jika wujud dalam sumber.
- Struktur khas Geografi, Sejarah/Moral/Sains/PSV, BM/BI, Bahasa Arab Komunikasi, Matematik dan PJPK disokong.
- Helaian `RUJUKAN TAKWIM` dan helaian bukan tingkatan tidak diimport sebagai rekod RPT; workbook PJPK memilih helaian tingkatan berdasarkan pilihan pengguna.
- Header tidak dikenali disimpan sebagai medan tambahan supaya kandungan asal tidak hilang.
- Cetak/PDF dan eksport CSV menggunakan schema sumber, bukan satu set kolum tetap.
- Semakan baris tanpa SK tidak diberi amaran palsu apabila sumber memang tidak menyediakan kolum SK.


## v1.1.2 — Penapisan minggu bertarikh tidak lengkap
- Baris RPT yang mempunyai nombor minggu tetapi satu tarikh sahaja (contohnya `11.01.2027`) dibuang semasa import.
- Julat tarikh penuh mula–akhir dikekalkan.
- Penjanaan menapis semula rekod lama sebelum agihan.
- Mod Local menjalankan migrasi satu kali ke atas rekod sumber dan RPT sedia ada; rekod lain tidak disentuh.
- GAS Bridge ditambah tindakan pembersihan; aplikasi kekal berjalan jika deployment Bridge lama belum dikemas kini dan membersihkan rekod terpilih secara lazy apabila dibuka.
- Catatan cuti tanpa nombor minggu dengan kandungan kekal.
- Ditambah ujian tarikh dan ujian migrasi storan.


## v1.2.0 — Aliran kerja Import → Analisis → Janaan → Bank RPT
- Menghapuskan menu dan halaman Agihan serta Agihan Masa daripada navigasi.
- Memisahkan aliran RPT tahun semasa daripada RPT tahun sebelumnya.
- Menambah pratonton import dan pengasingan workbook mengikut Tingkatan.
- Menjadikan Bank RPT sebagai senarai hasil janaan; arkib sumber asal dipisahkan.
- Menyimpan takwim berasingan mengikut tahun dan meminta pengesahan untuk penggantian tahun yang sama.
- Menambah pilihan template sekolah `.xlsx` dan mengekalkan nama/path template pada storan Local serta GAS.
- Menambah sokongan ekstrak DOC lama dengan amaran semakan struktur jadual.
- Menambah ujian aliran tahun semasa/tahun sebelumnya dan kalendar pelbagai tahun.

## v1.2.1 — Fleksibiliti kandungan RPT semasa
- SP menjadi kandungan utama apabila kolum/nilai SP wujud.
- Jika SP tiada atau kosong, Tajuk (serta Subtajuk jika ada) menjadi kandungan utama.
- Ketiadaan kolum SK atau SP tidak lagi dianggap amaran import dengan sendirinya.
- Rekod tanpa SP tidak lagi ditandakan memerlukan semakan jika Tajuk membekalkan kandungan.
- Kandungan Tajuk kekal pada medan TAJUK semasa eksport; sistem tidak menyalin Tajuk ke ruangan SP dan tidak mereka SK/SP.

- Membuang amaran ketiadaan SK lama yang telah tersimpan daripada paparan tanpa mengubah data arkib.
- Menormalkan rekod import lama ketika dibaca supaya SP/Tajuk ditentukan semula dan status semakan dikemas kini secara selamat.


## v1.2.2 — Bank RPT sebagai katalog dan editor sumber tunggal
- Menghapuskan menu Janaan RPT dan RPT Editor daripada navigasi utama.
- Memindahkan fungsi editor jadual ke Analisis & Semakan Sumber; guru boleh mengedit terus dan menyimpan ke Bank RPT dalam satu tindakan.
- Tindakan simpan mengemas kini pelan RPT sedia ada untuk sumber yang sama dan mengelakkan dokumen pendua.
- Menukar Bank RPT kepada katalog kad mengikut Tingkatan dan mata pelajaran seperti direktori subjek.
- Klik kad membuka paparan penuh menggunakan data helaian template sekolah sebenar.
- Paparan penuh menyediakan eksport Excel, CSV dan cetak/Simpan PDF; cetakan menggunakan struktur template yang sama.
- Memperbaiki kaedah eksport Excel supaya menggunakan kaedah HTTP POST yang ditetapkan oleh API.


## v1.2.3 — Pembaikan paparan workbook template

- Membaiki ralat ExcelJS `Cannot read properties of undefined (reading 'sheets')` apabila template sekolah menggunakan awalan XML `x:` pada elemen SpreadsheetML.
- Menormalkan XML dalam salinan buffer XLSX sebelum ExcelJS membaca atau memproses template. Fail template asal tidak diubah.
- Paparan RPT kini membezakan ralat pemprosesan template daripada RPT yang benar-benar tidak ditemui. Guru boleh cuba semula atau kembali ke Bank RPT; rekod yang telah disimpan kekal.
- Import/pengesahan template Excel turut menggunakan normalisasi yang sama.


## v1.2.4 — Tetapan katalog mata pelajaran
- Menambah senarai Mata Pelajaran di dalam Tetapan Sistem.
- Mengekalkan 15 subjek sedia ada sebagai katalog permulaan untuk pangkalan data versi terdahulu.
- Menambah fungsi Tambah Subjek, pengesanan nama pendua dan tindakan Padam secara manual bagi setiap baris.
- Perubahan katalog hanya mempengaruhi pilihan subjek untuk import baharu; rekod RPT, arkib sumber dan dokumen terdahulu tidak dipadam atau ditukar.
- Menggunakan katalog subjek tetapan secara dinamik dalam dropdown Import RPT.
- Menyimpan katalog ke LocalStore atau Google Sheets Apps Script Bridge.
- Mengelakkan kemas kini katalog subjek daripada menimpa nama sekolah atau tahun sasaran.
- Menambah ujian migrasi untuk memastikan subjek tersuai kekal selepas restart dan subjek yang dipadam tidak ditambah semula secara automatik.


## v1.2.5 — Header output dinamik mengikut subjek
- Mengekalkan kolum sistem MINGGU, TARIKH, PERKARA, AKTIVITI, EMK dan CATATAN pada setiap RPT yang dijana.
- Kolum khusus subjek diambil daripada header fail sumber sebenar dan dikekalkan dengan label serta susunan asalnya, termasuk BIDANG, SUBBIDANG, KEMAHIRAN, PJ/PK, TAJUK, SK, SP, BBM, OBJEKTIF dan kolum tambahan.
- Tidak mencipta TAJUK atau SK bagi sumber yang tidak menggunakan kolum tersebut; contohnya Sejarah/PSV/Moral/Sains kekal dengan BIDANG, SUBBIDANG dan SP.
- RPT Geografi, Matematik, Bahasa Melayu/Inggeris/Arab Komunikasi dan PJPK mengekalkan struktur header masing-masing.
- Header output digunakan bersama oleh paparan penuh, eksport Excel dan CSV supaya kandungan tidak digabungkan ke kolum yang salah.
- Editor Analisis & Semakan memaparkan kolum tetap sistem bersama semua kolum sumber; kolum tetap yang tiada pada sumber boleh diisi guru.
- Menambah ujian regresi bagi format RPT sebenar dan dokumen RPT yang belum lengkap.


## v1.2.6 — Parser DOCX KP2027 dan keserasian DSKP berperingkat
- Menggantikan pembacaan DOCX berasaskan jadual HTML dengan pembacaan jadual WordprocessingML asal daripada `word/document.xml`; mengelakkan jadual utama terpecah kepada banyak jadual kecil selepas penukaran HTML.
- Membaca sel gabungan Word (`gridSpan`, `vMerge`), header dua tingkat DSKP, baris sambungan merentas halaman, dan sel minggu yang mengandungi beberapa minggu.
- Memisahkan label minggu serta julat tarikh yang digabung dalam satu sel KP2027 tanpa menggandakan rekod minggu.
- Menyokong nombor minggu DSKP seperti `M1`, `M10`, `1.0` hingga `43.0`; tidak menganggap nombor subtopik `1.1` sebagai minggu.
- Menambah pemetaan peralihan KP2027/DSKP mengikut tahun sasaran dan Tingkatan: T1 pada 2027, T1–T2 pada 2028, berperingkat sehingga semua T1–T5 KP2027 pada 2031; 2032 dan seterusnya KP2027 untuk semua Tingkatan.
- Label eksplisit kurikulum dalam dokumen/nama fail diutamakan; amaran peralihan tidak menukar atau mereka kandungan sumber.
- Semua rekod kemahiran/SP dalam minggu yang sama dikekalkan. Jadual semakan memaparkan minggu/tarikh sekali bagi rekod bersebelahan dalam kumpulan minggu yang sama; eksport menghimpunkan nilai pada baris minggu yang sama.
- Menambah sokongan header DSKP dua tingkat seperti `STANDARD PRESTASI` → `TAHAP PENGUASAAN` dan `TAFSIRAN`, serta header PJ/PK yang dipisahkan ke baris kedua dalam Excel.
- Ujian regresi: 15/15 DOCX KP2027 Tingkatan 1 berjaya dibaca (44 minggu setiap fail), sampel DOCX DSKP 2026 dan workbook PJPK DSKP 2026 T2–T5 diperiksa; 69/69 ujian unit lulus.


## v1.2.7 — Pembaikan baris minggu berganda semasa paparan/eksport

- `weekRowMap` kini mendaftar minggu hanya daripada sel master bagi merged range Excel.
- Sel sambungan seperti `A6:A7` tidak lagi dianggap baris minggu kedua walaupun ExcelJS memulangkan nilai master untuk sel sambungan.
- Paparan workbook mengabaikan baris sambungan sel minggu yang digabungkan.
- Salinan gaya dan pembersihan kolum tidak lagi menulis ke merged child cells.
- Penambahan ujian regresi untuk memastikan week 1 kekal pada baris template pertama.

## v1.2.10 — Baris minggu berisi sahaja dan pemulihan bacaan KP2027

- Header output RPT dikekalkan tetap mengikut template sekolah: subjek biasa 9 kolum dan PJPK 10 kolum.
- Minggu yang tiada kandungan pengajaran/acara tidak lagi memaparkan baris kosong dalam eksport Excel/PDF preview; baris minggu kosong disembunyikan.
- Editor menyembunyikan baris sambungan yang hanya mengulang nilai BBM/EMK/KBAT minggu yang sama. Rekod asal kekal dalam storan untuk audit.
- Nilai BBM/EMK/KBAT yang sama berulang dalam minggu sama dieksport sekali sahaja.
- Data Bidang, Subbidang dan Kemahiran dikekalkan daripada pembacaan KP2027, tetapi pemetaannya ke kolum TAJUK dalam versi ini telah digantikan oleh pemeliharaan kolum khusus sumber dalam v1.2.11.


## v1.2.24 — Pulihkan template sekolah sebagai output utama

- Memulihkan `Template_RPT_Sekolah_2027_Takwim_Johor_v3.xlsx` sebagai template output untuk profil KP2027 baharu.
- Header Word KP2027 kini dianggap header sumber sahaja dan dipetakan ke sembilan kolum template sekolah; PJPK kekal menggunakan kolum PJ / PK tambahan.
- Bahasa Inggeris: `SKILL` dipetakan ke `TAJUK` dengan label Kemahiran; empat rekod kemahiran satu minggu digabungkan mengikut minggu, bukan dipaparkan sebagai empat kolum sumber.
- Teknologi dan Digital: `PROJEK / TAJUK` dipetakan ke `TAJUK`; setiap SP dikekalkan dan disusun dalam sel minggu yang sama.
- `EMK & BBM` dipetakan ke `BBM / EMK / KBAT`; aktiviti, SK, SP dan catatan dipetakan ke medan template.
- Editor, Excel, PDF/cetakan dan CSV RPT menggunakan header template sekolah; CSV ePBD kekal berasingan.
- Parser sumber KP2027 dan parser sedia ada tidak diubah.


## v1.2.31 — Pulih baseline pemetaan dan bina semula output Bahasa Inggeris tanpa unmerge

- Baseline diambil semula daripada v1.2.26 untuk mengekalkan parser dan pemetaan subjek yang stabil.
- Bahasa Inggeris KP2027/DSKP menjana satu baris fizikal bagi setiap kemahiran; Minggu/Tarikh digabung menegak sekali sahaja pada worksheet baharu yang tidak mewarisi merge template.
- Laluan ini tidak memanggil `unMergeCells`, `spliceRows` atau mengembangkan merge sedia ada. Laluan PJPK dan subjek lain kekal menggunakan exporter asal.
- Cuti penuh Takwim kekal pada nombor minggu sasaran; tahun sumber diinfer daripada tarikh dokumen apabila jelas dan cuti tahun terdahulu ditapis.
- Menambah ujian untuk susunan kemahiran, minggu cuti sasaran, tarikh sasaran dan header BI DSKP Tingkatan 2–5.


# Changelog — v1.2.41

## Pemisahan Minggu/Tarikh PDF dan layout Bahasa Melayu DSKP

- Output PDF standard untuk semua subjek memisahkan `MINGGU` dan `TARIKH` kepada kolum berasingan, termasuk paparan cetak.
- Mengemas kini worksheet PDF standard kepada sembilan medan dengan minggu pada kolum A dan tarikh pada kolum B; rekod cuti/program dikekalkan pada kolum kandungan tanpa menggabungkan minggu dengan tarikh.
- Bahasa Melayu DSKP PDF dan DOCX menggunakan susunan kolum Bahasa Melayu setara English DSKP, tanpa kolum KOMPETENSI yang tiada dalam sumber.
- Parser PDF Bahasa Melayu memecahkan baris aspek/kandungan berasingan dalam minggu yang sama dan mengekalkan urutan sumber.
- BM KP2027 Tingkatan 1 terus menggunakan profil header KP2027 khusus daripada sumber.
- Cetakan/PDF untuk layout standard memaparkan tarikh pada kolum tersendiri dan memelihara merge baris acara/cuti.
- Tiada perubahan pada parser English, PJPK, Takwim, Bank RPT atau database.

# Changelog — v1.2.45

## Pemisah visual baris perjumpaan Sains Tingkatan 1 KP2027 DOCX

- Baris kandungan Perjumpaan 1 dan Perjumpaan 2 kini mempunyai garisan pemisah mendatar yang jelas dalam eksport Excel.
- Pratonton RPT dan cetakan/PDF mengekalkan baris perjumpaan berasingan dengan pemisah yang jelas.
- Sel CATATAN yang digabung menegak tidak lagi menghasilkan sel placeholder tambahan pada baris sambungan; lajur selepas gabungan kekal sejajar.
- Minggu/Tarikh dan CATATAN yang benar-benar dikongsi kekal digabung menegak.
- Perubahan hanya aktif untuk Sains Tingkatan 1 KP2027 DOCX. Sains T2–T5, subjek lain, PJPK, Takwim, Bank RPT dan database tidak diubah.


# Changelog — v1.2.52

## Pemisahan perjumpaan bagi semua PDF RPT standard

- Parser PDF standard kini memulakan rekod/perjumpaan baharu apabila kod Standard Kandungan bermula semula pada baris fizikal baharu dan Standard Pembelajaran turut tersedia. Baris balutan tanpa kod baharu kekal dalam perjumpaan sebelumnya.
- Aturan ini umum untuk subjek PDF standard, termasuk Sains dan Sejarah, tanpa mengubah laluan khas Bahasa Melayu dan Bahasa Inggeris.
- Output Excel, pratonton dan cetakan/PDF mengekalkan setiap perjumpaan sebagai baris berasingan. Hanya kolum MINGGU digabung secara menegak; TARIKH diulang pada setiap perjumpaan.
- Sejarah T2–T5 kekal mengimbas jadual bermula halaman fizikal 9 selepas Takwim pada halaman 8.
- Sains T1 KP2027 DOCX, Sejarah T1 KP2027 DOCX, subjek bukan PDF, PJPK, Takwim, Bank RPT dan database tidak diubah.


# Changelog — v1.2.53

## Penjajaran semula perjumpaan kedua PDF standard

- Memperincikan penanda baris sambungan PDF standard supaya hanya kolum MINGGU digugurkan pada baris kedua dan seterusnya; TARIKH kekal sebagai sel kolum kedua.
- Pratonton Paparan RPT dan cetakan/PDF berkongsi helper yang sama untuk mengelakkan bilangan sel berbeza antara baris.
- Pratonton mengulang TARIKH daripada baris pertama minggu yang sama jika sel TARIKH baris sambungan kosong akibat merge.
- Kolum SK, SP, objektif, aktiviti, kompetensi dan catatan kekal pada kedudukan asal.
- Perubahan tidak menyentuh parser PDF, pemecahan blok perjumpaan, format DOCX KP2027, template asal, Takwim, Bank RPT atau database.

# Changelog — v1.2.55

## Pemulihan penjajaran perjumpaan kedua PDF standard

- Pratonton dan cetakan/PDF menapis metadata merge lama: hanya MINGGU dibenarkan menerima rowSpan.
- TARIKH dan kolum kandungan sentiasa kekal sebagai sel fizikal pada setiap baris perjumpaan.
- Baris perjumpaan kedua/ketiga dikenal pasti semula daripada minggu kosong dalam kumpulan yang sama; TARIKH dipulihkan jika metadata lama pernah mengosongkannya.
- Paparan React membetulkan baris program/cuti PDF standard supaya MINGGU, TARIKH dan kandungan acara berada pada kolum masing-masing.
- Laluan DOCX KP2027, parser PDF, eksport XLSX standard, Takwim, Bank RPT dan database tidak diubah.

## v1.2.56 — Eksport Word A4 Landskap

- Menambah butang **Muat Turun Word (.docx)** pada Paparan RPT.
- DOCX menggunakan kandungan dan susunan kolum yang sama dengan output Excel/preview, tetapi reka letak visual mengikuti paparan Cetak/PDF.
- Dokumen menggunakan A4 landskap, halaman kulit hadapan, jadual Takwim jika tersedia, jadual RPT berwarna, header jadual berulang pada halaman seterusnya dan halaman pengesahan.
- Sel MINGGU sahaja digabung untuk perjumpaan berbilang dalam PDF standard; TARIKH diulang dan semua kandungan perjumpaan kekal pada kolum masing-masing.
- Tiada perubahan pada parser, template Excel, database atau rekod RPT sedia ada.


# Changelog — v1.2.57

## Import pakej PJPK DOCX Tingkatan 1–5

- Menambah pembacaan ZIP PJPK yang mengandungi fail DOCX berasingan bagi Tingkatan 1 hingga 5. Pakej dikenal pasti melalui nama fail `RPT_PJPK_Tingkatan_1_2027.docx` hingga `RPT_PJPK_Tingkatan_5_2027.docx`.
- Fail `RPT_PJPK_Peralihan_2027.docx` sengaja diabaikan; hanya T1–T5 diproses. ZIP diterima melalui aliran **Import Berbilang RPT** dan menghasilkan kumpulan sumber berasingan bagi setiap tingkatan.
- Header dan susunan sepuluh kolum DOCX PJPK dikekalkan tepat: MINGGU, TARIKH, PERKARA, PJ / PK, TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN, AKTIVITI, BBM / EMK / KBAT, CATATAN.
- Setiap baris/perjumpaan dikekalkan mengikut susunan sumber. Template sekolah PJPK `PJPK TINGKATAN 1` hingga `PJPK TINGKATAN 5` digunakan untuk output.
- Baris cuti penggal yang tidak mempunyai nombor minggu ditandakan sebagai rekod kalendar dan tidak dialihkan ke minggu PdP selepas cuti.
- Kurikulum sumber mengikut pelaksanaan berperingkat 2027: T1 KP2027; T2–T5 DSKP.
- Parser subjek lain, pembacaan PDF standard, profil DOCX Sains/Sejarah/Bahasa, eksport DOCX landskap, Takwim, Bank RPT dan database dikekalkan.


## v1.2.59 — Padam Semua Arkib

- Menambah butang merah `Padam semua arkib (n)` di panel Arkib fail sumber asal.
- Perlindungan dua langkah: dialog amaran + frasa tepat `PADAM SEMUA ARKIB`.
- Server mengesahkan bilangan arkib semasa untuk mengelakkan pemadaman berdasarkan senarai yang sudah lapuk.
- Padam metadata sumber, rekod ekstrak berkaitan dan fail asal tempatan; Google Drive Bridge memindahkan fail Drive asal ke tong sampah.
- Bank RPT, pelan janaan, Takwim, tetapan dan log aktiviti dikekalkan.


## v1.2.60 — Pendidikan Islam PDF Jawi

- Bacaan PDF Pendidikan Islam bermula pada muka surat 9.
- Profil Jawi RTL khusus: 8 kolum Tingkatan 1 (termasuk Kompetensi), 7 kolum Tingkatan 2–5.
- Header output dikekalkan dalam Jawi dan reka bentuk jadual menggunakan tema template sekolah.
- Pemisahan perjumpaan berbilang rekod dikekalkan; hanya kolum Minggu/Tarikh digabung menegak.
- Pratonton, cetakan/PDF dan DOCX menyokong susunan kanan-ke-kiri.

---

# Nota terperinci tambahan mengikut versi


## v1.2.38 — Catatan tambahan

- Fix: PDF English Tingkatan 2–5 kini menghasilkan satu rekod bagi setiap skill.
- Fix: kandungan SK, SP, Objectives, Suggested Activities dan Notes tidak lagi dihimpunkan merentasi semua skill dalam minggu yang sama.
- Fix: wrapped lines disambung kepada skill yang sedang dibaca sehingga tajuk skill seterusnya dikesan.
- Fix: WEEK dan DATES dikekalkan pada setiap rekod skill dalam minggu yang sama.
- Scope: perubahan parser dihadkan kepada subjek English/Bahasa Inggeris sahaja.
- Regression tests: English PDF split and non-English parser preservation.


## v1.2.39 — Catatan tambahan

## Pembetulan cuti Minggu 6 untuk PDF English

- Kenal pasti baris cuti tanpa nombor minggu yang menggunakan frasa Inggeris `MOE Additional Holiday`, `Additional Holiday`, `Public Holiday` atau `School Holiday`.
- Baris sumber `08/02 – 12/02 · MOE Additional Holiday (Tahun Baharu Cina)` kini dikenali sebagai rekod cuti, bukan rekod PdP yang tidak mempunyai minggu.
- Untuk PDF standard English/Bahasa Inggeris tahun sama dengan Takwim sasaran, baris cuti penuh dijana daripada Takwim sasaran. Label cuti PDF sumber digabungkan pada baris Takwim yang sepadan, bukan menggantikan rekod Takwim.
- Tarikh `15/02 – 19/02` daripada baris sumber `M6` dipadankan mengikut tarikh kepada Minggu 7 Takwim kerana 08/02–12/02 ialah Minggu 6 tanpa PdP.
- Laluan PDF standard subjek bukan-English mengekalkan dasar sedia ada. PDF/DOCX English terus menggunakan template English dan pemisahan skill sedia ada.

## Fail kod

- `server/services/week-distributor.js`
- `server/services/target-calendar-events.js`
- `tests/standard-rpt-pdf.test.js`
- `tests/standard-pdf-source-holidays.test.js`

## Ujian

- PDF reader focused suite: 21 ujian dijalankan; 19 lulus dan 2 assertion legacy yang sudah gagal dalam baseline v1.2.38 kekal gagal. Ujian parser baris MOE Additional Holiday dan ujian end-to-end English Minggu 6 baharu lulus.
- Full `npm test`: 235/237 lulus. Baseline v1.2.38: 232/234 lulus; dua kegagalan lama ialah ujian `standard-pdf-source-holidays` yang sama dan bukan regresi pembaikan ini.
- `npm run check`: lulus.
- Vite build dan ujian `pdf-parse` hujung-ke-hujung tidak disahkan kerana persekitaran pakej tidak memasang semua dependency.


## v1.2.40 — Catatan tambahan

## Fix paparan RPT DSKP: `termBreakLabel is not defined`

- Membetulkan panggilan formatter baris cuti penggal dalam laluan eksport/pratonton PDF standard bukan-English.
- Menggunakan `formatRPTTermBreakLabel(event, dates)`, iaitu fungsi yang memang diimport daripada `standard-rpt-output.js`.
- Tiada perubahan dibuat pada parser PDF, pengesanan halaman mula RPT, English PDF skill rows, PJPK T1–T5, schema subjek, takwim, Bank RPT atau database.
- Menambah ujian regresi supaya pemanggilan identifier yang tidak diisytiharkan tidak berulang.


## v1.2.41 — Catatan tambahan

## Pemisahan Minggu/Tarikh PDF dan layout Bahasa Melayu DSKP

- Output PDF standard untuk semua subjek memisahkan `MINGGU` dan `TARIKH` kepada kolum berasingan, termasuk paparan cetak.
- Mengemas kini worksheet PDF standard kepada sembilan medan dengan minggu pada kolum A dan tarikh pada kolum B; rekod cuti/program dikekalkan pada kolum kandungan tanpa menggabungkan minggu dengan tarikh.
- Bahasa Melayu DSKP PDF dan DOCX menggunakan susunan kolum Bahasa Melayu setara English DSKP, tanpa kolum KOMPETENSI yang tiada dalam sumber.
- Parser PDF Bahasa Melayu memecahkan baris aspek/kandungan berasingan dalam minggu yang sama dan mengekalkan urutan sumber. Tajuk yang terbalut antara dua baris fizikal disambung semula agar tidak menghasilkan rekod palsu.
- BM KP2027 Tingkatan 1 terus menggunakan profil header KP2027 khusus daripada sumber.
- Cetakan/PDF untuk layout standard memaparkan tarikh pada kolum tersendiri dan memelihara merge baris acara/cuti.
- Tiada perubahan pada parser English, PJPK, Takwim, Bank RPT atau database.


## v1.2.43 — Catatan tambahan

- Menambah pengesanan blok pengajaran Sains KSSM Tingkatan 2–5 berdasarkan permulaan kod Standard Kandungan dalam kolum sumber PDF.
- Jika minggu dan tarikh yang sama mengandungi dua blok SK, sistem memisahkannya kepada dua rekod dengan minggu/tarikh diwarisi; SP, objektif dan aktiviti kekal dengan blok asal masing-masing.
- Mengekalkan baris sumber individu semasa pratonton dan eksport standard supaya rekod bagi minggu yang sama tidak digabung semula.
- Tidak memecahkan beberapa SP yang berada di bawah satu SK. Tidak mencipta perjumpaan kedua apabila sumber hanya mempunyai satu blok.
- Skop pengaktifan dihadkan kepada subjek tepat Sains, Tingkatan 2–5 dan profil PDF standard tujuh kolum.
- Sains Tingkatan 1 KP2027 DOCX, BM T2–T5, English, PJPK, subjek lain, Takwim, Bank RPT dan database tidak diubah.
- Ujian fokus parser/output: 29/29 lulus; `npm run check`: lulus. Suite penuh: 251 lulus, 2 gagal (dua ujian cuti sumber PDF lama yang sama seperti baseline terdahulu), 1 dilangkau kerana dependency ExcelJS tiada. Build Vite dan eksport Excel sebenar belum dapat disahkan kerana pemasangan dependency tamat masa.


## v1.2.44 — Catatan tambahan

- Sains Tingkatan 1 KP2027 DOCX sahaja mengekalkan satu baris fizikal sumber sebagai satu baris pengajaran output.
- MINGGU/TARIKH digabung menegak untuk minggu yang mempunyai beberapa baris; kolum kandungan setiap perjumpaan kekal terpisah.
- Label BIDANG bernombor diwarisi merentasi baris sambungan sehingga bidang baharu muncul.
- CATATAN digabung menegak hanya apabila metadata sel gabungan Word dan kandungan sepadan.
- Sains Tingkatan 2–5, semua subjek lain, Takwim, Bank RPT dan database tidak diubah. Asas projek ialah v1.2.42; patch PDF Sains T2–T5 daripada pakej terdahulu tidak dibawa masuk.


## v1.2.45 — Catatan tambahan

## Sains Tingkatan 1 KP2027 DOCX — pembaikan pemisah baris perjumpaan

- Kekalkan bacaan dua rekod perjumpaan yang telah betul dalam v1.2.44.
- Tambah garisan pemisah mendatar yang jelas antara baris kandungan perjumpaan dalam eksport Excel.
- Pratonton RPT dan cetakan/PDF menggunakan kelas baris khusus supaya sempadan perjumpaan tidak menjadi terlalu pudar.
- Baris sambungan tidak lagi mengeluarkan sel kosong tambahan bagi lajur sumber yang digabung secara menegak (contohnya CATATAN).
- Minggu, tarikh dan CATATAN yang benar-benar dikongsi kekal digabung menegak.

## Skop perlindungan

Perubahan hanya aktif untuk Sains Tingkatan 1 KP2027 daripada DOCX melalui laluan output khusus. Parser/eksport Sains Tingkatan 2–5, Bahasa Melayu, Bahasa Inggeris, PJPK, subjek lain, Takwim, Bank RPT dan database tidak diubah.


## v1.2.46 — Catatan tambahan

## Fixed — Sains Tingkatan 1 KP2027 DOCX only

- Kekalkan dua perjumpaan dalam minggu sama sebagai dua baris kandungan berasingan.
- Gabungkan MINGGU dan TARIKH secara menegak.
- Gabungkan CATATAN hanya apabila DOCX mengesahkan sel asal dikongsi; kandungan catatan dipaparkan sekali dalam satu kotak.
- Tambah garis pemisah yang jelas pada sel kandungan baris perjumpaan kedua dalam pratonton aplikasi.
- Laluan khusus menerima penanda sumber `DOCX_WORD_TABLE` dan `DOCX_KP2027_PROFILE`, serta nama subjek `Sains` / `Sains Tingkatan 1`.
- Tiada perubahan kepada Sains Tingkatan 2–5 atau parser/output subjek lain.


## v1.2.47 — Catatan tambahan

- Bar tindakan pada halaman Paparan RPT melekat di bawah header navigasi apabila pengguna scroll.
- Tindakan dipaparkan sebagai ikon Lucide sahaja; nama tindakan muncul melalui tooltip hover/focus.
- Offset sticky mengikut ketinggian header sebenar menggunakan ResizeObserver.
- Pautan/tindakan asal tidak diubah: Bank RPT, Edit Sumber, Excel, CSV RPT, CSV ePBD dan Cetak/PDF.
- Tiada perubahan pada parser, data, template RPT, Takwim, Bank RPT atau struktur database.


## v1.2.48 — Catatan tambahan

## UI / Navigation
- Remove top-level Export menu. Export controls remain on the RPT view inside Bank RPT.
- Remove Template Sekolah from the Settings dropdown. The built-in school workbook template remains configured and is still used by exports.
- Remove the redundant Export step from the Dashboard workflow.

## Backup & Data access
- Remove the admin password form and logout flow from the Backup & Data page.
- Load source archive and audit data directly when the page opens.
- Add a temporary local-development-only bypass for the Backup & Data endpoints: loopback host + local storage + non-production `NODE_ENV`.
- Keep strict admin-session checks on other source-management API routes, and for Backup & Data when running on network-bound hosts or production deployments.

## Scope protection
- No changes to PDF/DOCX/XLSX parsers, curriculum mapping, RPT records, Sains T1 special output, Bank RPT export controls, built-in workbook template, calendar or database schema.


## v1.2.49 — Catatan tambahan

## Senarai RPT sedia ada mengikut subjek dan tingkatan

- Menambah jadual matriks pada halaman Import RPT dengan baris mata pelajaran dan lajur Tingkatan 1–5.
- Status dibina secara dinamik daripada RPT yang benar-benar telah dijana dan disimpan dalam Bank RPT bagi tahun sasaran import pukal yang dipilih.
- Setiap sel memaparkan `Ada RPT` atau `Belum ada`; status Draf/Disahkan dan bilangan rekod turut ditunjukkan.
- Jika lebih daripada satu RPT wujud pada subjek, tingkatan dan tahun sasaran yang sama, sel ditandakan `Semak` untuk membantu mengesan pendua.
- Fail yang baru diarkibkan tetapi belum dijana ke Bank RPT tidak dikira sebagai RPT sedia ada; perkara ini diterangkan di bawah jadual.
- Tiada perubahan kepada parser, penjanaan, eksport, Takwim, template sekolah, Bank RPT atau database.


## v1.2.50 — Catatan tambahan

## Sokongan khusus subjek Sejarah

### Sejarah Tingkatan 1 — DOCX KP2027
- Tambah profil `kp2027-sejarah-t1` yang mengenal pasti tujuh kolum header sumber sebenar.
- Mengekalkan setiap baris perjumpaan sebagai rekod tersendiri. Minggu 2, 8 dan 9 pada fail rujukan masing-masing mempunyai dua rekod sumber.
- Output menggunakan `MINGGU | TARIKH | BIDANG / TAJUK | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CADANGAN AKTIVITI | EMK & BBM | CATATAN`.
- Sel MINGGU/TARIKH dan CATATAN dikongsi hanya apabila merge menegak dalam DOCX sumber mengesahkannya.
- Baris orientasi/cuti/kalendar dikekalkan sebagai acara, bukan rekod PdP rekaan.

### Sejarah Tingkatan 2–5 — PDF KSSM
- Profil PDF tujuh kolum Sejarah dikesan daripada header sumber.
- Output memisahkan `MINGGU` dan `TARIKH`, sambil mengekalkan Tema/Tajuk, SK, SP, Objektif, Aktiviti dan Catatan.
- Jadual RPT bermula pada halaman fizikal 9 (indeks 0-based 8). Halaman fizikal 8 mengandungi Takwim Persekolahan 2027 dan tidak dibaca sebagai jadual PdP.
- Sumber PDF sebenar T2–T5 diuji penuh: 47 baris RPT dikenal pasti bagi setiap fail; 6 baris acara bukan PdP turut dikekalkan.

### Skop regresi
- Profil hanya aktif untuk Sejarah dengan padanan format/tingkatan yang ditetapkan.
- Tiada perubahan pada parser Sains, Bahasa Melayu, Bahasa Inggeris, PJPK atau subjek lain.
- Takwim, Bank RPT, sistem import pukal, template sekolah dan database tidak diubah.


## v1.2.52 — Catatan tambahan

## Pemisahan perjumpaan bagi semua PDF RPT standard

- Parser mengenal pasti permulaan blok pengajaran seterusnya apabila kod Standard Kandungan bermula semula pada baris fizikal baharu dan Standard Pembelajaran tersedia. Teks balutan tanpa kod baharu kekal dalam rekod semasa.
- Setiap blok pengajaran bagi minggu yang sama menjadi baris/perjumpaan tersendiri.
- Hanya kolum MINGGU digabung secara menegak. TARIKH diulang pada setiap baris, dan semua kolum kandungan kekal berasingan.
- Laluan khusus Bahasa Melayu dan Bahasa Inggeris kekal berasingan untuk mengelakkan false split pada tajuk yang terbalut.
- Pembacaan Sejarah PDF T2–T5 kekal bermula pada halaman fizikal 9 selepas halaman Takwim 8.
- Sains T1 DOCX KP2027, Sejarah T1 DOCX KP2027, subjek bukan PDF, PJPK, Takwim, Bank RPT dan database tidak diubah.


## v1.2.54 — Catatan tambahan

## Punca
Paparan pratonton dan cetakan mempunyai fallback `rowSpan` lama yang menggunakan `index < 2`. Untuk jadual PDF standard, syarat ini menyebabkan kedua-dua kolum MINGGU dan TARIKH menerima `rowspan`, walaupun data eksport hanya menetapkan MINGGU untuk digabung. Sel TARIKH pada baris perjumpaan kedua lalu hilang dan semua sel selepasnya kelihatan berganjak satu kolum.

## Pembaikan
- Dalam `client/src/rpt-print-layout.js`, fallback paired WEEK+DATE kini tidak digunakan untuk `STANDARD_PDF`.
- Dalam `client/src/App.jsx`, fallback `rowSpan` turut dihadkan supaya tidak digunakan pada `standardPdfMeetingContinuation` / `weekOnlyContinuation`.
- Baris sambungan PDF hanya menyembunyikan sel MINGGU. TARIKH dan semua kolum kandungan dirender sebagai sel fizikal berasingan.
- Laluan DOCX KP2027 dan peraturan merge sedia ada tidak diubah.

## Skop
Pembaikan lapisan UI/pratonton/cetakan untuk semua subjek PDF standard yang mempunyai beberapa perjumpaan dalam minggu yang sama. Tiada perubahan kepada parser PDF, data rekod, template sekolah, Takwim atau database.


## v1.2.55 — Catatan tambahan

## Punca
Pratonton boleh menerima metadata lama `rowSpanColumns` atau `continuationColumns` yang masih menganggap TARIKH turut digabung. Apabila baris kedua tidak mengeluarkan sel TARIKH, semua kandungan selepasnya kelihatan berganjak. Paparan React juga menggunakan susunan `colSpan` lama bagi baris program/cuti PDF standard.

## Pembaikan
- Normalisasi pratonton PDF standard menapis semua `rowSpanColumns` kecuali indeks 0 (MINGGU).
- Metadata `continuationColumns` bagi PDF standard dihadkan kepada indeks 0 sahaja; arahan lama untuk menyembunyikan TARIKH dan kolum kandungan diabaikan.
- Baris perjumpaan kedua/ketiga dikenal pasti semula melalui MINGGU kosong dalam kumpulan minggu yang sama. TARIKH dipulihkan daripada baris pertama jika sel lama kosong.
- Pratonton aplikasi dan cetakan/PDF menggunakan helper normalisasi yang sama.
- Baris program/cuti dalam pratonton React memaparkan MINGGU, TARIKH dan kandungan pada kedudukan kolum berasingan.
- XLSX standard PDF kekal dengan baris perjumpaan berasingan dan merge MINGGU sahaja.

## Skop
Semua subjek PDF standard yang mempunyai lebih daripada satu perjumpaan dalam minggu yang sama. Parser PDF tidak diubah. DOCX KP2027, Bahasa Melayu, Bahasa Inggeris, PJPK, Takwim, Bank RPT dan database dikekalkan.


## v1.2.56 — Catatan tambahan

## Fungsi baharu
- Menambah ikon **Muat Turun Word (.docx)** pada bar tindakan Paparan RPT.
- Menambah endpoint `GET /api/plans/:id/export/docx`.
- DOCX dibina daripada preview template RPT yang sama seperti PDF/Cetak; kandungan tidak diekstrak semula atau diubah.

## Reka letak
- A4 landskap.
- Kulit hadapan dengan nama subjek, tingkatan, tahun, sekolah, nama guru dan kelas.
- Halaman Takwim jika takwim tahun sasaran tersedia.
- Jadual RPT menggunakan warna navy/teal, header jadual berulang, border kemas dan teks boleh diedit.
- Halaman pengesahan dengan ruang disediakan/disemak/disahkan.
- Footer bernombor halaman.

## Integriti susunan jadual
- Untuk PDF standard, MINGGU sahaja digabung secara menegak.
- TARIKH dipaparkan semula untuk setiap perjumpaan.
- TEMA/TAJUK, SK, SP, objektif, aktiviti, kompetensi dan catatan kekal pada kolum masing-masing.
- Penggabungan sedia ada bagi format DOCX KP2027 dikekalkan melalui metadata pratonton.

## Perlindungan
- Tiada parser, template Excel, Takwim, Bank RPT atau database diubah.
- Eksport XLSX, CSV, ePBD dan Cetak/PDF kekal tersedia.


## v1.2.58 — Catatan tambahan

## v1.2.58 — PJPK DOCX: pembetulan penjajaran baris perjumpaan kedua

- Membaiki bug pada `previewRPTTemplate`: baris sambungan PJPK sebelum ini mendapat `continuation:false` kerana flag tersebut hanya diaktifkan untuk layout bahasa. Akibatnya placeholder MINGGU dan TARIKH dipaparkan semula walaupun kedua-duanya telah `rowSpan` dalam baris utama.
- Menambah `buildPJPKPreviewContinuationMetadata()` yang menghasilkan `continuation:true` dan `continuationColumns:[0,1]` bagi baris kedua/lanjutan PJPK.
- Renderer HTML dan DOCX kini menggugurkan dua sel placeholder MINGGU/TARIKH pada baris sambungan. Semua sel kandungan (PERKARA, PJ/PK, TAJUK, SK, SP, AKTIVITI, BBM/EMK/KBAT, CATATAN) kekal berada pada indeks/kolum asal.
- Tidak mengubah parser DOCX PJPK, pemecahan rekod PJ/PK, 10 header sumber, template Excel, export Excel data-writing, Takwim, Bank RPT atau database.
- Menambah ujian regresi yang mengesahkan baris sambungan menggugurkan hanya dua sel pertama dan mengekalkan kolum kandungan.


## v1.2.59 — Catatan tambahan

1. Butang `Padam semua arkib (n)` ditambah pada halaman Backup & Data.
2. Pengesahan dua langkah: `window.confirm` dan frasa tepat `PADAM SEMUA ARKIB`.
3. Endpoint pukal menyemak `expectedCount`; jika jumlah arkib berubah, tindakan dibatalkan dengan HTTP 409.
4. LocalStore menghapuskan semua sumber dan hanya rekod ekstrak yang terikat kepada sumber tersebut dalam satu mutasi.
5. Fail asal tempatan dalam `uploads/sources` dipadam dengan pemeriksaan laluan; Drive Bridge mengalih fail asal ke tong sampah.
6. Bank RPT, pelan janaan, Takwim, tetapan dan audit log dikekalkan.


## v1.2.60 — Catatan tambahan

## Pendidikan Islam PDF Jawi (Tingkatan 1–5)

- Added a dedicated right-to-left Jawi PDF profile for Pendidikan Islam.
- Reads RPT content starting from page 9; pages 1–8 remain excluded from RPT content parsing.
- Detects the seven-column Jawi layout for Tingkatan 2–5 and the eight-column layout for Tingkatan 1 (additional KOMPETENSI column).
- Keeps the source Jawi header labels in the generated RPT table; the table uses the existing school-template visual design.
- Reconstructs RTL cell text while preserving Western week/date tokens in their original order.
- Detects numbered teaching blocks within the same week as separate meeting records; does not collapse Qur'an, Hadith and other lesson rows.
- Maintains week/date in the first combined Jawi column, with vertical merge on that column only when multiple meeting rows share a week.
- Adds RTL handling for Excel worksheet, browser preview/print PDF and Word DOCX output.
- Adds regression fixtures and tests using the five supplied Pendidikan Islam PDFs.

## Scope protection

- Existing Sains, Sejarah, Bahasa Melayu, Bahasa Inggeris, PJPK and other subject profiles are unchanged.
- Existing archive bulk-delete action and prior project features are retained.

## Validation

- `npm run check`: passed.
- Full test suite: 301 passed, 2 failed (existing same-year PDF holiday mapping assertions), 1 skipped (ExcelJS dependency unavailable in the audit environment).
- New Pendidikan Islam Jawi tests: 6/6 passed.
- Vite build and actual ExcelJS workbook export were not run because `node_modules` is not installed in this environment.


## v1.2.62 — Paparan jadual PJPK lebar penuh

- Meluaskan jadual PJPK supaya memenuhi ruang dokumen dan tidak tertumpu ke kiri.
- Menetapkan colgroup 10 kolum PJPK dengan jumlah 100% untuk pratonton, cetakan dan PDF.
- Mengekalkan susunan kolum, pemisahan perjumpaan, dan semua kandungan asal.


## v1.2.63 — Login Admin dan Guru

- Tambah login ID + kata laluan dengan sesi cookie HttpOnly dan role-based access control.
- Sediakan dua slot Admin; Admin 1 bootstrap `admin` / `admin123`, Admin 2 diwujudkan oleh Admin melalui Tetapan.
- Sediakan satu akaun Guru bersama yang boleh digunakan oleh semua guru dengan ID/kata laluan sama.
- Sembunyikan menu Tetapan untuk Guru; semua API selain handshake login dan health memerlukan sesi yang sah.
- API Tetapan, template, arkib, audit dan Backup & Data dihadkan kepada Admin.
- Kata laluan di-hash menggunakan scrypt; sesi ditandatangani HMAC dan tamat mengikut tempoh konfigurasi.
- Simpan maklumat akaun di `server/data/auth-accounts.json`, di luar database RPT dan dikecualikan daripada Git.
- Tambah ujian akaun, sesi, peranan menu dan kawalan akses.

## Nota keselamatan v1.2.63

Akaun dan sesi disimpan berasingan daripada `local-db.json`. Semasa naik taraf, salin `server/data/auth-accounts.json` untuk mengekalkan ID/kata laluan dan mengelakkan reset bootstrap. Jangan kongsikan fail tersebut.


## Cloud Edition storage update — no R2
- Cloudflare D1 kekal sebagai database.
- Fail disimpan dalam Google Drive private melalui Apps Script Bridge.
- Upload, download, delete dan template Cloudflare dipindahkan daripada R2 ke Drive.
- Ditambah skrip migrasi objek legacy ke Google Drive.
