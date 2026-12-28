# Peraturan Pembacaan Workbook PJPK Tingkatan 1–5 — v1.2.35

## Fail yang diaudit

`RPT_PJPK_Tingkatan_1-5_2027(2).xlsx` yang diberikan untuk semakan. Fail mempunyai helaian:

- `PERALIHAN`
- `TINGKATAN 1`
- `TINGKATAN 2`
- `TINGKATAN 3`
- `TINGKATAN 4`
- `TINGKATAN 5`
- `RUJUKAN TAKWIM`

Setiap helaian TINGKATAN 1–5 menggunakan header pada baris 5 dan julat A1:J95. Helaian rujukan takwim bukan kandungan PdP. Import semua tingkatan memilih helaian T1–T5 sahaja; PERALIHAN tidak termasuk dalam pilihan yang diminta.

## Header sumber PJPK

| Kolum | Header | Medan parser |
|---:|---|---|
| A | MINGGU | `week` |
| B | TARIKH | `dates` |
| C | PERKARA | `event` |
| D | PJ / PK | `domain` |
| E | TAJUK | `title` |
| F | STANDARD KANDUNGAN | `sk` |
| G | STANDARD PEMBELAJARAN | `sp` |
| H | AKTIVITI | `activity` |
| I | BBM / EMK / KBAT | `bbmEmkKbat` |
| J | CATATAN | `notes` |

## Cara baca baris pelajaran

1. Setiap baris fizikal yang mempunyai kandungan PJ/PK ialah satu rekod pelajaran.
2. Jika MINGGU dan TARIKH kosong pada baris sambungan, parser mewarisi kedua-dua nilai daripada rekod minggu yang sama. Kandungan pelajaran tidak digabung ke baris sebelumnya.
3. Turutan asal dikekalkan. Contoh `PJ + PJ`, `PJ + PK` dan `PK + PJ` tidak disusun semula mengikut kategori.
4. Jika sesuatu baris mengandungi dua pelajaran bernombor dalam satu baris, splitter PJPK sedia ada memecahkannya jika tajuk/penanda setiap pelajaran boleh dipadankan. Jika pemisahan kandungan tidak jelas, kandungan asal dikekalkan dan rekod ditandakan untuk semakan.
5. Jadual ringkasan aspek/subbidang/bilangan jam di hujung helaian bukan rekod PdP. Parser berhenti apabila mengenal pasti header ringkasan tersebut.

## Baris cuti penggal dalam sumber

Baris cuti penggal pada workbook tidak mempunyai nombor MINGGU, tetapi mempunyai julat TARIKH dan nama cuti dalam PERKARA. Empat julat yang ditemui dalam setiap helaian ialah:

| Tarikh | PERKARA |
|---|---|
| 06.03.2027 – 14.03.2027 | CUTI PENGGAL I TAHUN 2027 |
| 22.05.2027 – 06.06.2027 | CUTI PERTENGAHAN TAHUN 2027 |
| 28.08.2027 – 05.09.2027 | CUTI PENGGAL II TAHUN 2027 |
| 04.12.2027 – 31.12.2027 | CUTI AKHIR PERSEKOLAHAN 2027 |

Parser mengenal pasti baris ini sebagai `sourceTermBreakCalendarRow`. Ia tidak menganggap baris tersebut sebagai minggu PdP yang baharu dan tidak menaikkan nombor minggu bagi rekod selepasnya. Takwim tahun sasaran kekal autoritatif bagi tarikh dan label akhir; baris sumber yang sepadan tidak ditambah sekali lagi, supaya cuti tidak berganda.

Cuti penuh yang mempunyai nombor minggu, contohnya M6 `CUTI TBC / AWAL RAMADHAN` dan M19 `CUTI HARI RAYA AIDILADHA / HARI WESAK`, bukan baris cuti penggal tanpa nombor. Ia kekal sebagai rekod minggu bernombor dan diproses melalui laluan minggu biasa.

## Pemetaan kepada template PJPK

- Output T1 menggunakan helaian `PJPK TINGKATAN 1`, T2 menggunakan `PJPK TINGKATAN 2`, dan seterusnya hingga T5.
- Template PJPK sepuluh kolum dan susunan dua slot pelajaran setiap minggu dikekalkan.
- Setiap pelajaran kekal satu baris dalam urutan sumber; minggu/tarikh dikekalkan sebagai maklumat bersama untuk pasangan pelajaran.
- Empat slot cuti penggal yang tersedia pada template diisi daripada Takwim sasaran. Baris cuti kekal satu sel lebar mengikut pembaikan v1.2.34.
- Tiada perubahan dibuat kepada Bahasa Inggeris, template subjek biasa atau laluan parser subjek lain.

## Had pengesahan

Struktur, header, minggu dan baris cuti bagi fail XLSX sebenar telah diperiksa. Ujian automatik parser/pemetaan/pengekalan urutan serta penghapusan pendua cuti lulus. Persekitaran audit tidak mempunyai dependency npm; oleh itu import XLSX melalui runtime penuh, eksport ExcelJS dan Vite build mesti disahkan selepas `npm install` pada komputer Windows.
