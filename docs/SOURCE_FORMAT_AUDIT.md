# Audit pengepala sumber RPT KP2027 Tingkatan 1

Fail contoh yang dibekalkan telah dibaca semula pada helaian `TINGKATAN 1`, baris 5. Pengepala disimpan dalam bentuk asal; label berikut diringkaskan untuk menerangkan struktur.

| Fail sumber | Pengepala khusus | SK? |
|---|---|---|
| RPT_Sejarah_Tingkatan_1_KP2027.xlsx | BIDANG, SUBBIDANG | Tidak |
| RPT_Pendidikan_Moral_Tingkatan_1_KP2027.xlsx | BIDANG, SUBBIDANG | Tidak |
| RPT_Sains_Tingkatan_1_KP2027.xlsx | BIDANG, SUBBIDANG | Tidak |
| RPT_PSV_Tingkatan_1_KP2027.xlsx | BIDANG, SUBBIDANG | Tidak |
| RPT_Geografi_Tingkatan_1_KP2027.xlsx | BIDANG, TAJUK | Tidak |
| RPT_Bahasa_Melayu_Tingkatan_1_KP2027.xlsx | KEMAHIRAN | Ya |
| RPT_Bahasa_Inggeris_Tingkatan_1_KP2027.xlsx | KEMAHIRAN | Ya |
| RPT_Bahasa_Arab_Komunikasi_Tingkatan_1_KP2027.xlsx | KEMAHIRAN dwibahasa | Ya |
| RPT_Matematik_Tingkatan_1_KP2027.xlsx | TAJUK, SUBTAJUK | Tidak |
| RPT_PJPK_Tingkatan_1-5_2027.xlsx | PERKARA, PJ / PK, TAJUK | Ya |

Medan lain yang wujud pada fail-fail ini termasuk MINGGU, TARIKH, STANDARD PEMBELAJARAN, AKTIVITI, BBM, EMK / KBAT dan CATATAN; PJPK menggabungkan BBM / EMK / KBAT sebagai satu kolum.

Semua workbook individu KP2027 yang diperiksa mempunyai dua helaian: `TINGKATAN 1` dan `RUJUKAN TAKWIM`. Workbook PJPK mempunyai helaian `PERALIHAN`, `TINGKATAN 1` hingga `TINGKATAN 5`, dan `RUJUKAN TAKWIM`. Parser hanya membaca helaian tingkatan yang dipilih dan tidak mengimport helaian rujukan takwim sebagai data RPT.

Nota: audit ini mengesahkan pengepala/struktur fail contoh. Ia bukan pengesahan kandungan pedagogi atau ketepatan mana-mana SK/SP.

## Peraturan v1.2.1 untuk RPT tahun semasa

Parser memilih kandungan utama mengikut struktur sebenar sumber: nilai SP diutamakan apabila tersedia; jika SP tidak disediakan atau kosong, Tajuk digunakan (Subtajuk digabungkan sebagai konteks jika ada). Ketiadaan kolum SK/SP sahaja bukan amaran ralat. Jika kedua-dua SP dan Tajuk tidak dapat memberi kandungan, rekod ditandakan untuk semakan. Semasa eksport, Tajuk kekal pada ruangan TAJUK dan tidak disalin secara palsu ke ruangan SP.


## Peraturan header output dinamik v1.2.5

Hasil RPT sekolah tidak lagi memaksa semua subjek menggunakan header `TAJUK` dan `STANDARD KANDUNGAN`. Enam kolum sistem yang kekal ialah `MINGGU`, `TARIKH`, `PERKARA`, `AKTIVITI`, EMK (atau header EMK gabungan asal jika sumber menggunakannya), dan `CATATAN`. Semua kolum khusus subjek daripada sumber dikekalkan mengikut label dan susunan asal.

Contoh fail yang diperiksa:
- Sejarah, Pendidikan Moral, Sains dan PSV mengekalkan `BIDANG`, `SUBBIDANG` dan `STANDARD PEMBELAJARAN`; tiada `TAJUK` atau `STANDARD KANDUNGAN` ditambah.
- Geografi mengekalkan `BIDANG`, `TAJUK` dan `STANDARD PEMBELAJARAN`; tiada `STANDARD KANDUNGAN` ditambah.
- Matematik mengekalkan `TAJUK`, `SUBTAJUK` dan `STANDARD PEMBELAJARAN`.
- Bahasa Melayu, Bahasa Inggeris dan Bahasa Arab Komunikasi mengekalkan `KEMAHIRAN`, `STANDARD KANDUNGAN` dan `STANDARD PEMBELAJARAN`.
- PJPK mengekalkan `PERKARA`, `PJ / PK`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN` serta `BBM / EMK / KBAT`.

Jika kolum tetap `PERKARA`, `AKTIVITI`, EMK atau `CATATAN` tiada daripada sumber, sistem menambahkannya sebagai ruang kosong untuk semakan guru. Tiada nilai SK/SP/Tajuk direka. Paparan RPT, eksport Excel dan CSV menggunakan skema output yang sama.
