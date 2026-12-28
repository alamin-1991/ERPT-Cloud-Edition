# Pembetulan baris minggu bertarikh tunggal — v1.1.2

## Peraturan
Minggu RPT bernombor perlu mempunyai julat tarikh mula dan tarikh akhir. Rekod yang memegang satu tarikh sahaja dalam medan `dates` atau `targetDates` dibuang jika minggu bernombor wujud.

Contoh dibuang: `week=2`, `dates=11.01.2027`.

Contoh dikekalkan: `week=2`, `dates=11.01.2027 – 15.01.2027`.

Catatan cuti/aktiviti yang tiada nombor minggu dan mempunyai kandungan kekal.

## Pemasangan patch
1. Hentikan `RUN_WEBAPP.bat` dengan Ctrl+C.
2. Buat salinan folder projek dahulu.
3. Ekstrak ZIP patch ke folder utama projek (folder yang mengandungi `package.json`).
4. Pilih Replace files jika Windows meminta.
5. Jalankan `RUN_WEBAPP.bat` semula.
6. Pada Local mode, server akan membersihkan rekod lama yang mempunyai minggu bernombor + satu tarikh sahaja semasa startup pertama.
7. Buka semula RPT Editor. Baris tidak lengkap yang lama tidak lagi dipaparkan.

Tidak perlu padam `server/data/local-db.json`, tidak perlu reset sistem dan tidak perlu import semula RPT hanya untuk pembetulan ini.

## Jika menggunakan Google Sheets Bridge
Gantikan kandungan Apps Script dengan `server/gas-bridge/Code.gs` yang baharu dan deploy New version. Jika bridge belum dikemas kini, Node server tidak akan berhenti; rekod lama dibersihkan secara automatik apabila sumber/pelan itu dibuka.

## Data yang dikekalkan
- Julat tarikh penuh mula–akhir.
- Catatan cuti/aktiviti tanpa nombor minggu yang mempunyai kandungan.
- Tajuk, SK, SP, aktiviti, BBM, EMK/KBAT dan medan lain bagi baris sah.
- Fail sumber asal dalam folder uploads/Drive.
