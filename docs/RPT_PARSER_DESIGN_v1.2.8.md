# Reka Bentuk Parser RPT v1.2.8

## Prinsip

1. Format sumber boleh berbeza mengikut subjek dan tahun.
2. Satu minggu sasaran menjadi satu rekod minggu dalam RPT akhir.
3. SP daripada sel yang merangkumi beberapa minggu diagihkan secara berurutan dan seimbang.
4. Kandungan asal tidak direka semula. Jika bilangan SP tidak mencukupi untuk diagihkan, rekod ditandakan untuk semakan.
5. Cuti dalam RPT lama bukan rujukan penjadualan.
6. Semua tarikh akhir diambil daripada takwim tahun sasaran.

## Agihan SP

- Beberapa lajur SP (contohnya lajur PJ dan PK) diagihkan secara berasingan mengikut label kolum sumber.
- Jika item SP mempunyai kod seperti `1.1.1`, setiap kod digunakan sebagai sempadan item.
- Jika tiada kod, sempadan perenggan digunakan.
- Item diagihkan dalam blok berurutan; baki item diberikan kepada minggu terawal.
- Jika satu item sahaja wujud untuk beberapa minggu, item diletakkan pada minggu pertama dan status semakan ditetapkan.
- SP asal disimpan dalam `sourceOriginalSp` untuk jejak audit.

## Minggu sumber yang tidak dilabel

Jika label minggu hilang tetapi julat tarikh berubah daripada kumpulan sebelumnya, parser boleh menganggarkan nombor minggu sumber seterusnya. Maklumat tarikh ini hanya membantu membaca urutan dokumen lama. Ia tidak digunakan sebagai tarikh akhir.

## Keserasian sumber v1.2.7

Sumber DOCX lama yang masih mempunyai metadata merged-cell dan row index boleh dipulihkan metadata minggu bergabungnya apabila dibuka. SP diagihkan sekali dan metadata agihan disimpan; fail asal dalam arkib tidak diubah.

## Takwim sasaran

- Rekod cuti lama dibuang daripada rekod pengajaran.
- Anotasi cuti lama dibersihkan daripada catatan/aktiviti.
- Program, ujian, peperiksaan dan kandungan pembelajaran dikekalkan.
- Kumpulan minggu sumber dipetakan mengikut urutan kepada minggu takwim sasaran yang mempunyai sekurang-kurangnya satu hari persekolahan.
- Minggu sasaran tanpa hari persekolahan dilangkau.
- Jika takwim sasaran tiada atau minggu pengajaran tidak mencukupi, sistem memberi amaran; tarikh sumber lama tidak digunakan sebagai pengganti.

## Eksport

- PDF/cetakan: satu RPT bagi setiap dokumen, nama dokumen menggunakan subjek, tingkatan dan tahun.
- Excel: satu workbook dengan satu helaian RPT terpilih.
- CSV individu: satu fail bagi setiap RPT, satu baris bagi setiap minggu.
- CSV satu tingkatan: ZIP dengan fail CSV berasingan mengikut subjek/RPT.

## Perlindungan data

Pembersihan automatik berdasarkan tarikh lama dinyahaktifkan. Rekod tidak dipadam hanya kerana tarikh sumber tidak lengkap.
