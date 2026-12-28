# Pembaca DOCX KP2027 — v1.2.24

## Skop

Versi ini menambah dua profil pembacaan WordprocessingML khusus. Pemilihan profil memerlukan kedua-dua syarat: dokumen dikenal pasti sebagai KP2027 dan tujuh header jadual sepadan dengan header profil secara berurutan. Jika tidak sepadan, sistem menggunakan pembaca DOCX sedia ada.

## Profil Bahasa Inggeris KP2027 v5

Header dan susunan kolum dikekalkan tepat seperti fail Word:

1. `WEEK / DATES`
2. `SKILL`
3. `CONTENT STANDARD`
4. `LEARNING STANDARD`
5. `SUGGESTED ACTIVITIES`
6. `EMK & BBM`
7. `NOTES`

Listening, Speaking, Reading dan Writing ialah rekod baris yang berasingan. Sel WEEK / DATES dan NOTES yang digabung menegak melalui Word `vMerge` dipulihkan sebagai row span dalam editor/pratonton dan Excel. Nilai sel sumber tidak digabung menjadi satu rekod minggu.

## Profil Teknologi dan Digital KP2027

Header dan susunan kolum dikekalkan tepat seperti fail Word:

1. `MINGGU / TARIKH`
2. `PROJEK / TAJUK`
3. `STANDARD KANDUNGAN`
4. `STANDARD PEMBELAJARAN`
5. `CADANGAN AKTIVITI`
6. `EMK & BBM`
7. `CATATAN`

Bilangan baris setiap minggu berubah mengikut bilangan SP dalam dokumen. Setiap baris SP kekal sebagai rekod tersendiri. Sistem tidak memaksa empat baris kemahiran seperti profil Bahasa Inggeris.

## Pemetaan ke template sekolah yang dipersetujui

Fail Word ialah sumber bacaan sahaja. Header sumber tidak menjadi header output. Data dipetakan ke template sekolah `Template_RPT_Sekolah_2027_Takwim_Johor_v3.xlsx` dengan sembilan kolum: `MINGGU`, `TARIKH`, `PERKARA`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `AKTIVITI`, `BBM / EMK / KBAT`, `CATATAN`. PJPK sahaja menggunakan kolum tambahan `PJ / PK` seperti template PJPK.

- `SKILL` Bahasa Inggeris dipetakan sebagai `Kemahiran: ...` dalam `TAJUK`; empat baris sumber dalam satu minggu digabungkan mengikut minggu pada satu baris template, setiap nilai dipisahkan baris baharu.
- `PROJEK / TAJUK` Teknologi dan Digital dipetakan ke `TAJUK`; semua SP berbilang baris dikekalkan dalam `STANDARD PEMBELAJARAN` mengikut urutan sumber.
- `CONTENT STANDARD` / `STANDARD KANDUNGAN` dipetakan ke `STANDARD KANDUNGAN`; `LEARNING STANDARD` / `STANDARD PEMBELAJARAN` ke `STANDARD PEMBELAJARAN`.
- `SUGGESTED ACTIVITIES` / `CADANGAN AKTIVITI` ke `AKTIVITI`.
- `EMK & BBM` ke `BBM / EMK / KBAT`; kandungan asal dikekalkan.
- `NOTES` / `CATATAN` ke `CATATAN`.
- Maklumat orientasi/program dipetakan ke `PERKARA`; cuti dan acara takwim kekal pada baris takwim sasaran.
- Editor, pratonton, Excel, PDF/cetakan dan CSV RPT menggunakan template sekolah yang sama. CSV ePBD kekal menggunakan skema enam medan tersendiri.
- Profil hanya menambah kaedah membaca dokumen KP2027 yang headernya sepadan tepat; DSKP, PJPK dan pembaca format sedia ada tidak diubah.

## Rekod teknikal

- ID profil Bahasa Inggeris: `kp2027-english-v5`
- ID profil Teknologi dan Digital: `kp2027-technology-digital`
- Implementasi profil: `shared/kp2027-layout.js`
- Pembaca Word: `parseKP2027ProfileDocumentXml()` dalam `server/services/word-xml-parser.js`
- Penghala DOCX: `server/services/docx-parser.js`
- Editor: `client/src/App.jsx`
- Schema CSV/preview: `server/services/rpt-output-schema.js`
- Eksport workbook: `server/services/template-exporter.js`
