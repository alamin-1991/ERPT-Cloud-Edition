# Baris Cuti Minggu Penuh — v1.2.21

## Peraturan paparan

Minggu pada takwim sasaran yang mempunyai `schoolDays = 0` ialah penutupan sekolah penuh. Rekod output menggunakan:

- `week: null` dan `originalWeek: null` supaya tidak mengambil nombor minggu pengajaran.
- `targetCalendarWeek` untuk menyimpan minggu kalendar sebagai metadata sahaja.
- `dates` / `targetDates` sebagai julat tarikh penuh tahun sasaran.
- `event` sebagai nama cuti / penutupan.
- `notes: ''` supaya keseluruhan nama cuti boleh digabungkan merentasi kolum kandungan.

Minggu pengajaran yang hadir selepas cuti menggunakan minggu dan tarikh sekolah yang sebenar. Contoh Johor 2027: 08/02–12/02 dipaparkan sebagai baris cuti tanpa M; M6 kekal pada 15/02–19/02.

## PDF RPT standard tahun yang sama

PDF sumber menjadi sumber utama bagi teks dan kedudukan baris cuti. Jika baris cuti-only hilang daripada rekod plan lama, `ensureTargetCalendarEventRecords()` boleh memulihkannya daripada `sourceRecords` yang diambil menggunakan `plan.sourceId`. Hanya rekod cuti-only dipulihkan; nota cuti separa minggu di dalam rekod PdP tidak dijadikan baris baharu.

## RPT daripada tahun sebelumnya

Cuti lama dalam fail sumber tidak digunakan sebagai jadual tahun sasaran. Baris penutupan penuh datang daripada takwim tahun sasaran yang dipilih dan diletakkan sebagai baris tanpa nombor M.

## Paparan dan eksport

- Pratonton web: `<td>` tarikh di kolum A diikuti sel event yang `colSpan=7` (B:H) jika tiada Catatan berasingan.
- Excel: sel event digabungkan B:H. Jika lajur H mengandungi Catatan berasingan, hanya B:G digabung.
- CSV RPT: baris cuti tanpa minggu dikekalkan sebagai rekod bertarikh.
- CSV ePBD: baris cuti sahaja tidak dimasukkan.
- Pemulihan hanya membina salinan untuk preview/export; ia tidak menulis semula rekod Bank RPT.

## Peraturan cuti separa minggu

Cuti yang hanya berlaku pada satu/dua hari dalam minggu pengajaran kekal dalam `CATATAN` minggu berkenaan. Ia tidak menghasilkan baris penuh baharu.
