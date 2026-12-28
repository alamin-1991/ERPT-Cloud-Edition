# Cuti dan label minggu berdasarkan PDF RPT sumber — v1.2.20

## Tujuan

Membaiki penukaran minggu apabila indeks `calendar.weeks[].week` tidak sama dengan nombor minggu pengajaran yang dicetak dalam PDF RPT. Contoh dalam RPT Teknologi dan Digital Tingkatan 1 Kumpulan B 2027 menunjukkan 08/02–12/02 sebagai baris cuti tanpa nombor M, manakala M6 ialah 15/02–19/02.

## Peraturan khusus PDF RPT standard tahun yang sama

Aktif hanya apabila rekod mempunyai `sourceFormat: PDF_STANDARD_RPT` dan `sourceYear === targetYear === calendar.year`.

- Kandungan cuti dalam PDF yang dimuat naik ialah sumber utama untuk badan jadual RPT.
- Label cuti sintetik daripada `holidayRaw` takwim tidak ditambah atau digunakan untuk menggantikan teks dalam PDF.
- Baris cuti tanpa nombor M dikekalkan sebagai baris berasingan tanpa nombor minggu.
- Tarikh baris cuti dipaparkan lengkap dengan tahun, contohnya `08/02/2027 – 12/02/2027`.
- Minggu pengajaran dipadankan dengan takwim melalui julat tarikh sebenar, tetapi label M asal daripada PDF dikekalkan.
- Catatan cuti separa minggu dalam kolum CATATAN kekal bersama teks asal.
- Cuti penggal dan cuti akhir persekolahan yang dicetak sebagai baris tarikh berasingan dikekalkan sebagai baris PERKARA.

## Contoh yang diambil terus daripada PDF sumber

- Baris tanpa nombor M: `08/02/2027 – 12/02/2027` — `Cuti Tambahan KPM (Tahun Baharu Cina)`.
- `M6`: `15/02/2027 – 19/02/2027`.
- `M7`: `22/02/2027 – 26/02/2027`.

Catatan cuti lain dalam PDF yang sama turut dikekalkan, termasuk Cuti Penggal 1, Cuti Tambahan KPM (Hari Raya Korban), Cuti Pertengahan Tahun, Cuti Penggal 2, cuti umum yang tercatat dalam CATATAN, Deepavali dan Cuti Akhir Persekolahan.

## Laluan lain

- Helaian TAKWIM berasingan tetap dijana daripada fail takwim yang diimport.
- PDF standard daripada tahun sebelumnya terus menggunakan peraturan sedia ada: cuti lama dibuang dan cuti tahun sasaran dibina daripada takwim sasaran.
- XLSX, DOCX dan CSV tidak menggunakan laluan khusus PDF ini; proses sedia ada dikekalkan.
- Pemulihan pelan lama dibuat pada salinan pratonton/eksport sahaja dan tidak menulis semula Bank RPT.
