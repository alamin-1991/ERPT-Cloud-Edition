# Pembacaan sumber PJPK gabungan — v1.2.15

## Tujuan

Sesetengah RPT PJPK menyimpan dua pelajaran dalam satu baris Excel. Contoh yang ditemui dalam `RPT_PJPK_Tingkatan_1-5_2027.xlsx` termasuk `PJ + PK` dan `PJ + PJ`. Setiap lajur kandungan mengandungi seksyen pelajaran bernombor 1 dan 2.

## Kaedah pembacaan

Parser khusus ini hanya diaktifkan apabila kedua-dua syarat dipenuhi:

1. Header sumber dikenal pasti mempunyai kolum `PJ / PK` (`domain`).
2. Subjek yang dipilih ialah PJPK / Pendidikan Jasmani dan Pendidikan Kesihatan.

Parser membaca senarai tajuk bernombor dalam kolum TAJUK. Setiap tajuk menjadi satu rekod pelajaran. Domain PJ atau PK diambil daripada label pada tajuk; jika label tiada, urutan domain pada kolum PJ/PK digunakan.

Bagi kolum SK, SP, Aktiviti dan BBM/EMK/KBAT, parser mencari heading bernombor yang sepadan dengan tajuk pelajaran. Baris nombor aktiviti seperti `1) Murid...` tidak dianggap tajuk pelajaran. Garis pemisah mendatar juga boleh menjadi sempadan alternatif apabila bilangan seksyen sepadan dengan bilangan pelajaran.

MINGGU, TARIKH dan PERKARA dikekalkan sebagai maklumat bersama untuk kedua-dua rekod. CATATAN umum dikekalkan sekali sahaja supaya tidak berulang pada output.

## Jika struktur tidak jelas

Jika kandungan sesuatu medan tidak mempunyai heading pelajaran atau pemisah yang boleh dipadankan, nilai asal tidak dibuang: ia kekal pada rekod pelajaran pertama dan rekod ditandakan `NEEDS_REVIEW` dengan nota yang menyenaraikan medan yang perlu diperiksa. Parser tidak meneka pembahagian.

## Contoh sebenar daripada fail yang diuji

| Helaian / baris | Sumber satu baris | Rekod yang terhasil |
|---|---|---|
| Tingkatan 2 / 76 | PJ + PK | PJ — Sepak Takraw; PK — Pemakanan / Kualiti Makanan |
| Tingkatan 3 / 20 | PJ + PJ | PJ — Tarian Zapin; PJ — Tarian Ngajat |
| Tingkatan 3 / 37 | PJ + PK | PJ — Olahraga / Lompat Kijang; PK — PEERS / Keselamatan, Eksploitasi |
| Tingkatan 4 / 22 | PJ + PK | PJ — Tennis; PK — PEERS / Kekeluargaan, Kemahiran Keibubapaan |

Semua empat baris menghasilkan lapan rekod pelajaran. Setiap rekod mengekalkan kandungan SK, SP, Aktiviti dan BBM/EMK/KBAT yang sepadan dengan tajuknya.

## Skop perubahan

Perubahan terhad kepada laluan matriks import Excel apabila subjek PJPK dipilih. Parser subjek lain, pembacaan PDF/DOCX/CSV, penjadualan takwim, skema KP2027, template sekolah dan eksport tidak diubah.
