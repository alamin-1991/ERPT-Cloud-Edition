# Peraturan Output Cuti Penggal — v1.2.33

## Sumber autoritatif

Semua cuti penggal dan cuti akhir persekolahan datang daripada `termBreaks` pada Takwim tahun sasaran yang dipilih. Cuti yang tercetak pada RPT sumber tahun terdahulu tidak digunakan sebagai pengganti cuti tahun sasaran.

## Baris yang dijana

Rekod tanpa nombor minggu dipaparkan sebagai satu baris khas di antara minggu akademik mengikut tarikh mula. Kolum MINGGU/WEEK dikekalkan kosong; kolum TARIKH/DATES menunjukkan julat penuh; ruang kandungan yang sepadan memaparkan nama cuti. Tiada nombor minggu akademik ditambah, digugurkan atau dianjak.

Contoh Takwim Johor 2027:

| Kedudukan | Minggu / Baris | Tarikh | Perkara |
|---|---|---|---|
| Selepas M9 | Baris khas | 06.03.2027 – 14.03.2027 | CUTI PENGGAL I TAHUN 2027 |
| Selepas M19 | Baris khas | 22.05.2027 – 06.06.2027 | CUTI PERTENGAHAN TAHUN 2027 |
| Selepas M31 | Baris khas | 28.08.2027 – 05.09.2027 | CUTI PENGGAL II TAHUN 2027 |
| Selepas M44 | Baris khas | 04.12.2027 – 31.12.2027 | CUTI AKHIR PERSEKOLAHAN 2027 |

Minggu bernombor yang tiada hari persekolahan, seperti Minggu 6 dan Minggu 19, kekal dipaparkan sebagai minggu bernombor dengan catatan cuti mingguan. Ia tidak menggantikan baris Cuti Penggal yang berada di luar julat minggu.

## Mengikut layout subjek

- **Bahasa Inggeris KP2027 dan DSKP:** output worksheet dibina tanpa mewarisi merge menegak lama. Setiap Cuti Penggal menjadi satu baris tersendiri; WEEK dikosongkan, DATES dikekalkan, nama cuti mengisi ruang kandungan (SKILL atau THEME/TOPIC) yang digabungkan merentasi baki kolum kandungan.
- **Subjek lain dan PJPK:** empat slot Cuti Penggal/Cuti Akhir yang telah tersedia pada template sekolah diisi mengikut kronologi. Nombor minggu pada baris sebelum dan selepas cuti tidak berubah.
- **Cetak/PDF:** baris khas dipaparkan dengan tarikh dan ruang kandungan yang digabungkan, seperti template.

Jika takwim yang dimuat naik mempunyai lebih banyak tempoh cuti daripada slot yang disediakan oleh template, eksport berhenti dengan mesej yang jelas; rekod tambahan tidak dibuang secara senyap.

## Perlindungan

Tiada perubahan kepada parser PDF/DOCX/XLSX/CSV, pemetaan header subjek, PJPK, penyimpanan Bank RPT, database, fail sumber atau fail template asal.
