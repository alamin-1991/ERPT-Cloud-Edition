# Import dan Jana Berbilang RPT — v1.2.16

## Tujuan

Membolehkan guru memuat naik beberapa fail RPT dalam satu sesi, menetapkan subjek dan tingkatan bagi setiap fail, kemudian menjana semua RPT yang diimport dengan satu tindakan.

## Aliran pengguna

1. Pilih beberapa fail PDF, DOC/DOCX, XLS/XLSX atau CSV.
2. Tetapkan subjek, tingkatan dan tahun sumber pada setiap fail.
3. Pilih `Auto / semua helaian` apabila fail Excel mempunyai helaian bagi beberapa tingkatan. Jika fail hanya untuk satu tingkatan, pilih tingkatan tersebut.
4. Tetapkan satu tahun sasaran/takwim untuk kumpulan import.
5. Jalankan pratonton semua fail. Parser memproses fail satu demi satu untuk mengawal penggunaan memori.
6. Jika ada fail gagal dibaca, buang atau betulkan fail tersebut dan buat pratonton semula. Batch upload tidak menyimpan sebahagian fail secara senyap.
7. Sahkan dan simpan semua fail sumber ke arkib.
8. Tekan `Jana semua ... RPT serentak`. Backend membina semua pelan dahulu dan mengesahkan semua takwim/rekod sebelum mula menyimpan pelan.
9. Jika semua berjaya, sistem membuka Bank RPT. Jika sebahagian simpanan gagal, keputusan separa dipaparkan dan guru boleh cuba semula.

## Endpoint baharu

- `POST /api/sources/batch-preview` — multipart `files[]` dan `items` JSON sejajar mengikut susunan fail.
- `POST /api/sources/batch-upload` — mengesahkan semula semua fail dan menyimpan kumpulan sumber.
- `POST /api/plans/generate-batch` — menerima `sourceIds[]` dan menjana pelan bagi semua sumber yang dipilih.

## Had keselamatan dan operasi

- Maksimum 30 fail bagi satu batch dan 200 kumpulan sumber untuk satu tindakan janaan.
- Jumlah muat naik batch dihadkan kepada `min(250 MB, max(80 MB, MAX_UPLOAD_MB × 4))`.
- Untuk Google Drive melalui Apps Script Bridge, setiap fail asal masih tertakluk pada had 10 MB sedia ada.
- Fail diparse secara berurutan, bukan serentak, untuk mengurangkan tekanan memori.
- Setiap sumber dikekalkan berasingan mengikut subjek dan tingkatan.
- Jika workbook Excel mengandungi beberapa helaian tingkatan, parser sedia ada menghasilkan kumpulan sumber berasingan mengikut tingkatan.
- Aliran import satu fail dan parser khusus PJPK/KP2027/PDF tidak diubah.

## Penjanaan

`buildBatchPlanDrafts` membina semua dokumen sebelum simpanan. Ia menolak seluruh batch sebelum simpanan jika sumber tiada, tiada rekod, tahun sasaran tidak sah, atau takwim tahun sasaran tiada. ID pelan sedia ada digunakan semula apabila sumber yang sama dijana semula.
