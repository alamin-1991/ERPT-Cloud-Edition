# Bahasa Melayu DSKP + Pemisahan Minggu/Tarikh — v1.2.41

## Semua PDF standard

Jika sumber meletakkan `M2` dan `11/01 – 15/01` dalam satu sel, parser memecahkannya kepada:

- `week = 2`
- `dates = 11/01/2027 – 15/01/2027`

Output PDF standard menggunakan kolum `MINGGU` dan `TARIKH` yang berasingan. Format paparan cetak juga membaca dua sel ini secara berasingan. Rekod M1, M2 dan seterusnya kekal pada nombor minggu asal; minggu cuti tidak dinomborkan semula.

## Bahasa Melayu DSKP (PDF dan Word)

| Kolum | Header output |
|---:|---|
| 1 | MINGGU |
| 2 | TARIKH |
| 3 | TEMA / TAJUK |
| 4 | STANDARD KANDUNGAN |
| 5 | STANDARD PEMBELAJARAN |
| 6 | OBJEKTIF |
| 7 | CADANGAN AKTIVITI |
| 8 | CATATAN |

Susunan ini sepadan dengan layout lapan kolum English DSKP dari segi struktur, tetapi menggunakan label Bahasa Melayu dan kandungan asal BM. `KOMPETENSI` tidak ditambah kerana bukan sebahagian daripada tujuh kolum sumber BM yang dibekalkan.

Jika satu minggu mempunyai beberapa baris kandungan/aspek (contohnya Mendengar dan Bertutur, Membaca, Menulis, Aspek Seni Bahasa/Tatabahasa dan PKJR), setiap baris bertajuk disimpan sebagai rekod berasingan. Teks sambungan yang tiada tajuk baharu disambung pada rekod terdahulu. Minggu/Tarikh boleh digabung menegak di worksheet output; kandungan setiap baris tidak dicampurkan.

## Pengecualian KP2027 Tingkatan 1

Fail Word Bahasa Melayu Tingkatan 1 yang dibekalkan menggunakan header KP2027 `MINGGU | KEMAHIRAN | STANDARD KANDUNGAN | STANDARD PEMBELAJARAN | CATATAN`. Ia kekal pada profil source-driven KP2027. Jangan paksa fail ini ke header DSKP T2–T5.

## Subjek lain

Subjek PDF bukan English/BM kekal pada template standard sekolah masing-masing. Satu-satunya perubahan global ialah minggu dan tarikh yang bercantum dipaparkan dalam dua kolum; kandungan subjek tidak dipindahkan antara kolum.
