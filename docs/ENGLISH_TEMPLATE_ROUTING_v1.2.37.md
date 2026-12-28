# Penghalaan Template Bahasa Inggeris — v1.2.37

## Peraturan pemilihan

Apabila subjek yang dipilih ialah `English` atau `Bahasa Inggeris`, sistem menggunakan English worksheet builder. Ia terpakai untuk PDF standard buku RPT dan DOCX/Word yang mempunyai schema Bahasa Inggeris atau profil KP2027 Bahasa Inggeris.

### PDF standard buku RPT

- Sistem masih mula mengimbas jadual RPT pada halaman 9 dan mengesan header sebenar.
- Jika subjek ialah English/Bahasa Inggeris, profil PDF tujuh kolum dipetakan kepada: `WEEK`, `THEME / TOPIC`, `CONTENT STANDARD`, `LEARNING STANDARD`, `OBJECTIVES`, `SUGGESTED ACTIVITIES`, `NOTES`.
- Schema output memisahkan `WEEK` dan `DATES`, menjadikan lapan header output: `WEEK | DATES | THEME / TOPIC | CONTENT STANDARD | LEARNING STANDARD | OBJECTIVES | SUGGESTED ACTIVITIES | NOTES`.
- PDF English lapan kolum lama mengekalkan kolum `COMPETENCY` tambahan.
- Rekod diteruskan melalui English worksheet builder yang digunakan oleh DOCX/XLSX English. Gaya asas diambil daripada worksheet template sekolah yang aktif; header dan susunan kolum menggunakan schema English.

### DOCX/Word

- DOCX English DSKP menggunakan schema English DSKP apabila header sumber lengkap dikenal pasti.
- DOCX English KP2027 menggunakan profil KP2027 Bahasa Inggeris yang sedia ada.
- Kedua-duanya menggunakan English worksheet builder; tidak melalui template umum subjek.

### Perlindungan subjek lain

- PDF standard bukan English kekal menggunakan worksheet PDF generik sedia ada.
- BM, Biologi, Fizik, Kimia, Matematik, Additional Mathematics, Perniagaan dan subjek lain tidak dihantar ke laluan English hanya kerana PDF mempunyai pengesanan halaman 9.
- PJPK terus menggunakan template khas PJPK.
- Takwim, cuti penggal, Bank RPT dan database tidak diubah.

## Nota template

Pakej v1.2.36 mengandungi satu workbook template sekolah (`Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx`), bukan fail Excel induk English berasingan. Oleh itu, English worksheet khusus dibina menggunakan gaya/dimensi template aktif tetapi memakai header dan susunan English yang betul. Tiada fail template luaran baharu direka atau direka semula.
