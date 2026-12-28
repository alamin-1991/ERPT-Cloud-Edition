# Pembacaan dan layout sumber PJPK — v1.2.22

## Struktur fail sumber yang disahkan

Fail `2026 RPT PJPK T1 - T5.xlsx` mempunyai helaian PERALIHAN dan TINGKATAN 1–5. Header PJPK menggunakan dua baris: baris pertama mengandungi `PJ`, baris kedua mengandungi `PK`; gabungan header menjadi `PJ / PK`.

Setiap pelajaran ialah satu baris fizikal. Nilai MINGGU dan TARIKH lazimnya berada pada baris pertama pasangan sahaja; baris pelajaran kedua mempunyai sel MINGGU/TARIKH kosong kerana pasangan tersebut berkongsi minggu yang sama. Pembaca mewarisi minggu dan tarikh kepada baris kedua tanpa menggabungkan kandungan pelajaran.

Contoh Tingkatan 1, Minggu 2:
- Baris pertama: PJ — `KECERGASAN - Kelenturan (2)`.
- Baris kedua: PJ — `KECERGASAN - Komposisi Badan (1)`.

## Peraturan output PJPK

1. Kekalkan turutan fizikal sumber, termasuk PJ+PJ, PJ+PK dan PK+PJ.
2. Satu pelajaran diletakkan pada satu baris kandungan template.
3. MINGGU dan TARIKH menggunakan merge menegak pada pasangan baris yang sama.
4. Jika metadata merge tidak wujud pada template yang telah disimpan semula, tentukan slot kedua melalui jarak antara anchor minggu.
5. Jangan gunakan pengumpulan PJ/PK mengikut domain kerana ia mengubah susunan sumber dan menggabungkan teks dalam satu baris.
6. Abaikan jadual ringkasan hujung helaian (ASPEK/BIDANG/SUB BIDANG/BILANGAN JAM) daripada rekod pengajaran.
7. Bagi PERALIHAN yang mempunyai dua kolum `BBM / EMK / KBAT`, kekalkan nilai kedua-duanya dalam medan gabungan.

## Pengesanan subjek

Exporter mengesan PJPK melalui label subjek atau gabungan skema `domain` dengan nilai `PJ`/`PK`. Ini melindungi sekolah yang menggunakan label katalog panjang atau varian nama subjek supaya exporter tidak tersalah menggunakan laluan satu baris subjek biasa.

## Skop perubahan

Perubahan v1.2.22 terhad pada pengesanan subjek PJPK untuk eksport/pratonton dan ujian regresinya. Logik parser umum serta subjek lain tidak diubah.

## Pengenalan parser

Jika label subjek bukan tepat `PJPK`, pembaca tetap mengaktifkan laluan PJPK apabila header mengandungi kolum domain `PJ / PK` dan baris sumber mengandungi nilai `PJ` atau `PK`. Pengenalan ini hanya mempengaruhi pemprosesan helaian PJPK; helaian subjek lain kekal menggunakan pemetaan biasa.
