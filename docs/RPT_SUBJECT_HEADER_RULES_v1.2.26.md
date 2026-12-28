# Peraturan Header RPT Mengikut Tingkatan/Subjek — v1.2.26

## Prinsip utama

Fail yang dimuat naik ialah **sumber data** yang dibaca oleh WebApp. Header sumber digunakan untuk mengenal pasti letak dan maksud data. Output jadual menggunakan profil header yang sesuai dengan subjek/kurikulum, sementara gaya paparan sistem dan gaya template Excel sekolah dikekalkan.

`MINGGU` dan `TARIKH` sentiasa dua medan berasingan. Jika sumber menggabungkannya dalam satu kolum/sel, parser memecahkan nombor minggu dan julat tarikh.

## Bahasa Inggeris — dua format yang berbeza

### KP2027 (contoh imej sumber 1)

| Susunan | Header output |
|---:|---|
| 1 | WEEK |
| 2 | DATES |
| 3 | SKILL |
| 4 | CONTENT STANDARD |
| 5 | LEARNING STANDARD |
| 6 | SUGGESTED ACTIVITIES |
| 7 | EMK & BBM |
| 8 | NOTES |

`WEEK / DATES` dalam dokumen asal menjadi `WEEK` dan `DATES`. Skill empat kemahiran dikekalkan sebagai rekod berasingan mengikut urutan sumber. `EMK & BBM` kekal satu kolum; `NOTES` kekal sendiri.

### DSKP (contoh imej sumber 3)

| Susunan | Header output |
|---:|---|
| 1 | WEEK |
| 2 | DATES |
| 3 | THEME / TOPIC |
| 4 | CONTENT STANDARD |
| 5 | LEARNING STANDARD |
| 6 | OBJECTIVES |
| 7 | SUGGESTED ACTIVITIES |
| 8 | NOTES |

`OBJECTIVES` tidak digabung ke dalam `LEARNING STANDARD` atau `SUGGESTED ACTIVITIES`.

## KP2027 Tingkatan 1 — contoh struktur sumber yang diaudit

| Subjek/profil | Header selepas pemisahan minggu/tarikh |
|---|---|
| Sejarah, Moral, Sains, PSV | MINGGU, TARIKH, BIDANG, SUBBIDANG, STANDARD PEMBELAJARAN, CATATAN |
| Geografi | MINGGU, TARIKH, BIDANG, TAJUK, STANDARD PEMBELAJARAN, CATATAN |
| Matematik | MINGGU, TARIKH, TAJUK, SUBTAJUK, STANDARD PEMBELAJARAN, CATATAN |
| Bahasa Melayu | MINGGU, TARIKH, KEMAHIRAN, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN, CATATAN |
| Bahasa Cina/Komunikasi | MINGGU, TARIKH, header dwibahasa KEMAHIRAN, SK, SP, CATATAN seperti sumber |
| Bahasa Arab/Arab Komunikasi | header minggu dan medan Arab dikekalkan; TARIKH berasingan |
| Pendidikan Islam (Jawi) | header Jawi sumber dikekalkan; TARIKH berasingan |
| Teknologi dan Digital | PROJEK/KANDUNGAN PEMBELAJARAN/SP/CATATAN atau profil DOCX khusus mengikut header fail sebenar |
| PJPK KP2027 | MINGGU, TARIKH, BIDANG, SUBBIDANG, STANDARD PEMBELAJARAN, CATATAN |

Jadual ini ialah panduan untuk header yang benar-benar diperhatikan pada fail sumber yang disediakan. Parser tetap membaca header fail yang dimuat naik; ia tidak memaksa profil yang tidak sepadan.

## PJPK — beza KP2027 dan DSKP lama

- **KP2027:** jika sumber mempunyai BIDANG/SUBBIDANG/SP dan tidak mempunyai domain PJ/PK, gunakan header sumber tersebut. Jangan tambahkan header PJ/PK.
- **DSKP/PJPK lama:** jika sumber mengandungi kolum/domain PJ/PK dan baris dengan nilai PJ atau PK, kekalkan laluan layout dua pelajaran PJ/PK yang sedia ada.
- Turutan pelajaran sumber tidak disusun semula.

## Tingkatan 2–5

Teruskan menggunakan parser dan pemetaan DSKP/KSSM sedia ada. Header KP2027 Tingkatan 1 tidak dikenakan ke sumber Tingkatan 2–5. Template/susunan yang telah digunakan untuk Tingkatan 2–5 tidak dirombak dalam pembaikan ini.

## Takwim sasaran dan cuti

- Takwim tahun sasaran ialah sumber autoritatif untuk nombor minggu, tarikh dan cuti.
- Cuti daripada RPT tahun sumber lama (contohnya 2026) tidak menjadi cuti untuk RPT tahun sasaran 2027.
- Jika sumber lama mempunyai minggu/tarikh/cuti, ia hanya digunakan sebagai petunjuk kandungan/urutan semasa membaca, bukan sebagai jadual sasaran.
- Minggu cuti dalam Takwim sasaran dikekalkan dan ditandakan sebagai CUTI; kandungan PdP tidak dijadualkan pada minggu tanpa pengajaran.

## Perlindungan data dan kandungan

- Jangan cipta SK, SP, Objektif, Aktiviti, BBM, EMK atau KBAT yang tidak wujud dalam sumber.
- Jangan masukkan TP, Tafsiran atau Standard Prestasi ke dalam RPT jika tidak diminta oleh template sasaran.
- Jika pemetaan header tidak pasti, kekalkan data untuk semakan guru dan jangan membuat padanan secara tekaan.
