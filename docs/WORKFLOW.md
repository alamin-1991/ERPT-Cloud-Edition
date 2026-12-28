# Workflow Sistem Analisis RPT v1.2.2

## 1. Takwim dan template

- Takwim sekolah diimport mengikut tahun dan disimpan berasingan. Takwim 2028 tidak menindih takwim 2027. Penggantian takwim bagi tahun yang sama memerlukan pengesahan.
- Takwim sasaran diperlukan untuk proses RPT tahun sebelumnya.
- Template sekolah aktif dipilih melalui Tetapan → Template Sekolah. Templat asal dalam pakej tidak diubah.

## 2. Import RPT

Pengguna memilih tahun sumber, tahun sasaran, tingkatan dan mata pelajaran. Workbook dengan helaian Tingkatan 1–5 boleh diproses secara Auto; helaian rujukan takwim dan cuti umum dikecualikan. Pratonton dipaparkan sebelum import disahkan. Fail asal diarkibkan dan data ekstrak disimpan berasingan.

## 3. RPT tahun semasa

Contoh 2027 → 2027. Sistem membaca jadual dan header asal, kemudian menyusun rekod ke template. Kandungan, minggu, tarikh dan urutan sumber dikekalkan. Tiada pemindahan atau pengagihan semula topik.

## 4. RPT tahun sebelumnya

Contoh 2026 → 2027. Kandungan sumber dikekalkan; minggu dan tarikh sasaran dipadankan dengan takwim tahun sasaran. Minggu dengan sifar hari persekolahan dicadangkan ke minggu pengajaran seterusnya dan ditandakan untuk semakan. Cuti separa dikekalkan.

## 5. Analisis, editor dan Bank RPT

- Parser membaca struktur mendatar dan header sebenar fail. Kolum SK/SP digunakan hanya jika hadir dalam sumber; kolum tambahan disimpan.
- Struktur yang tidak pasti dikekalkan sebagai teks asal untuk semakan guru, bukan diteka.
- Analisis & Semakan Sumber ialah satu-satunya ruang semakan dan editor. Guru membetulkan semua baris secara terus dalam jadual dinamik dan menyimpan perubahan dalam satu tindakan.
- Tindakan Simpan ke Bank RPT menyusun hasil menggunakan takwim dan template sasaran, kemudian menyimpannya. Pemprosesan semula sumber yang sama mengemas kini dokumen sedia ada.
- Bank RPT ialah katalog kad mengikut Tingkatan dan mata pelajaran. Arkib fail asal kekal pada tab berasingan.
- Klik kad RPT membuka paparan penuh daripada helaian template sekolah yang sama dengan eksport Excel. Semakan/edit sumber boleh dicapai dari paparan ini.

## 6. Eksport

Paparan RPT penuh menyediakan eksport Excel template sekolah, CSV dan cetakan/Simpan PDF. Menu Eksport juga menyediakan cara memilih dokumen dalam Bank RPT dan menghasilkan format yang sama.

## 7. Had semasa

PDF imbasan memerlukan OCR yang belum disediakan. DOC lama dibaca melalui ekstrak teks dan jadual kompleks perlu disemak. Deployment Google Apps Script Bridge masih perlu diuji dalam akaun Workspace sebenar. Integrasi ePBD tidak termasuk dalam versi ini.
