# Peraturan Output Baris Cuti Penggal — v1.2.34

## Prinsip

Setiap rekod Cuti Penggal/Cuti Pertengahan Tahun/Cuti Akhir Persekolahan yang datang daripada Takwim tahun sasaran dipaparkan dalam satu sel kandungan lebar. Nama cuti dan julat tarikh dipaparkan bersama. Baris itu tidak mengambil nombor minggu akademik.

## Julat sel mengikut output

| Laluan output | Julat sel cuti | Kolum minggu |
|---|---|---|
| Subjek biasa template sekolah | B:I | A kekal kosong |
| PJPK template sekolah | B:J | A kekal kosong |
| Bahasa Inggeris KP2027/DSKP | B:H | A kekal kosong |
| RPT PDF standard | A:H | Seluruh baris digabungkan |

## Contoh kandungan

`CUTI PERTENGAHAN TAHUN 2027`

`22.05.2027 – 06.06.2027`

## Perlindungan

- Baris PdP biasa tidak digabung atau diubah.
- Baris PJ dan PK kekal mengikut format asal PJPK.
- Minggu sebelum dan selepas cuti tidak dianjak.
- Program, UASA dan acara biasa bukan Cuti Penggal mengekalkan format asal.
- Template asal dibaca semula bagi setiap eksport; fail template sumber tidak ditulis semula.
