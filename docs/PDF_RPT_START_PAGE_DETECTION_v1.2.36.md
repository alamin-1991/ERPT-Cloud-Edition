# Pemulihan Pembacaan PDF RPT Standard — v1.2.36

## Tujuan

Memulihkan pembacaan PDF buku RPT yang mempunyai halaman pengenalan sebelum jadual RPT. Sistem mula mengimbas dari halaman 9, kemudian mengesan halaman pertama jadual sebenar berdasarkan header jadual. Nombor halaman 9 ialah titik mula imbasan bagi format buku ini, bukan arahan untuk menganggap semua halaman selepasnya sebagai kandungan PdP.

## Aliran pembacaan

1. Baca teks dan kedudukan item bagi setiap halaman PDF.
2. Abaikan halaman 1–8 daripada laluan rekod RPT.
3. Bermula halaman 9, cari baris header yang mempunyai medan minggu, tajuk/topik, Standard Kandungan, Standard Pembelajaran, objektif, aktiviti dan catatan.
4. Halaman pertama yang memenuhi padanan header direkod sebagai `sourcePdfPageStart`.
5. Teruskan membaca halaman yang mempunyai header jadual berulang sehingga halaman pengesahan atau halaman tanpa jadual.
6. Jika header khusus tidak dapat dikenal pasti tetapi buku RPT sekolah mempunyai halaman awal standard, fallback generik hanya menggunakan teks halaman 9 dan seterusnya. Halaman pengenalan dan Takwim tidak dicampurkan ke data PdP.
7. PDF umum yang tidak menggunakan struktur buku sekolah masih menggunakan fallback generik asal.

## Profil header disokong

### Profil sekolah 2027 — tujuh kolum Bahasa Melayu

1. `MINGGU`
2. `TEMA / TAJUK`
3. `STANDARD KANDUNGAN`
4. `STANDARD PEMBELAJARAN`
5. `OBJEKTIF`
6. `CADANGAN AKTIVITI`
7. `CATATAN`

### Profil sekolah 2027 — tujuh kolum Bahasa Inggeris

1. `WEEK`
2. `THEME / TOPIC`
3. `CONTENT STANDARD`
4. `LEARNING STANDARD`
5. `OBJECTIVES`
6. `SUGGESTED ACTIVITIES`
7. `NOTES`

### Keserasian format terdahulu — lapan kolum

Sokongan lama yang mempunyai medan `KOMPETENSI / COMPETENCY` dikekalkan. Parser memilih tujuh atau lapan kolum melalui header yang dibaca.

## Pemetaan medan

| Kolum sumber 7 kolum | Medan dalaman |
|---|---|
| WEEK / MINGGU | week |
| THEME / TOPIC atau TEMA / TAJUK | title |
| CONTENT STANDARD atau STANDARD KANDUNGAN | sk |
| LEARNING STANDARD atau STANDARD PEMBELAJARAN | sp |
| OBJECTIVES atau OBJEKTIF | objective |
| SUGGESTED ACTIVITIES atau CADANGAN AKTIVITI | activity |
| NOTES atau CATATAN | notes |

Bagi format tujuh kolum, medan `competency` tidak direka. CATATAN dipetakan daripada kolum ketujuh, bukan dialihkan ke kolum kelapan.

## Halaman dan fail contoh yang diperiksa

Kesemua lapan PDF contoh menggunakan buku sekolah dengan halaman awal 1–8 dan jadual RPT bermula pada halaman 9. Pengesahan geometri dibuat daripada kandungan halaman sebenar dan item teks berkoordinat.

| Fail | Halaman PDF | Halaman jadual dibaca | Rekod sumber | Minggu selepas julat dikembangkan |
|---|---:|---:|---:|---:|
| Additional Mathematics Tingkatan 4 | 15 | 9–14 | 47 | 42 |
| Bahasa Melayu Tingkatan 2 | 48 | 9–47 | 47 | 42 |
| Biologi Tingkatan 4 | 26 | 9–25 | 47 | 42 |
| English Tingkatan 2 | 36 | 9–35 | 47 | 42 |
| Fizik Tingkatan 4 | 17 | 9–16 | 47 | 42 |
| Kimia Tingkatan 4 | 17 | 9–16 | 47 | 42 |
| Matematik Tingkatan 2 | 16 | 9–15 | 47 | 42 |
| Perniagaan Tingkatan 4 | 13 | 9–12 | 35 | 42 |

Perniagaan mempunyai lebih banyak julat minggu gabungan, maka bilangan rekod sumber lebih rendah; selepas `M2–M3` dan julat lain dikembangkan, 42 minggu dikenal pasti.

## Peraturan yang dikekalkan

- Halaman Takwim pada halaman 8 PDF sumber tidak menjadi sumber Takwim sasaran. Sistem masih menggunakan Takwim yang diimport ke modul Takwim.
- Baris program/orientasi, cuti dan UASA yang dibaca pada halaman RPT dikekalkan sebagai rekod PERKARA/acara apabila boleh dikenal pasti.
- Minggu julat dikekalkan dalam rekod sumber dan dikembangkan oleh laluan minggu sedia ada.
- Tiada Standard Kandungan, Standard Pembelajaran atau objektif direka apabila sumber tidak menyediakannya.
- Parser DOCX, XLSX, CSV, KP2027, PJPK dan template sedia ada tidak diubah.

## Batasan pengesahan

- Ujian unit parser PDF menggunakan data geometri halaman sebenar daripada lapan PDF contoh lulus.
- Pemasangan dependency npm tamat masa dalam persekitaran audit. Oleh itu, panggilan `pdf-parse` sebenar melalui backend, Vite build dan eksport Excel/PDF runtime perlu disahkan selepas `npm install` pada Windows.
- PDF imbasan tanpa lapisan teks tidak disokong oleh laluan ini dan memerlukan OCR.
