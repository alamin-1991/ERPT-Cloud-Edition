# Skema Header KP2027 Mengikut Subjek — v1.2.25

## Prinsip

Fail KP2027 yang dimuat naik ialah sumber data. Header sumber digunakan untuk mencari dan mentafsir nilai. Bagi Tingkatan 1, output mengekalkan medan kurikulum yang benar-benar terdapat dalam sumber untuk subjek itu; sistem tidak memaksa semua subjek mempunyai TAJUK, SK atau SP yang tidak wujud.

## Profil medan Tingkatan 1

| Subjek/profil | Medan kandungan yang dikekalkan | Label output
|---|---|
| Sejarah, Pendidikan Moral, Sains, Pendidikan Seni Visual | `field`, `subField`, `sp` | BIDANG, SUBBIDANG, STANDARD PEMBELAJARAN |
| Geografi | `field`, `title`, `sp` | BIDANG, TAJUK, STANDARD PEMBELAJARAN |
| Matematik | `title`, `subTitle`, `sp` | TAJUK, SUBTAJUK, STANDARD PEMBELAJARAN |
| Bahasa Melayu, Bahasa Inggeris, Bahasa Arab Komunikasi | `skill`, `sk`, `sp` | KEMAHIRAN, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN |
| Teknologi dan Digital | `project`, `sk`, `sp` | PROJEK / TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN |
| PJPK | Profil PJ/PK sedia ada | Kekalkan helaian dan layout PJPK khusus |

Profil di atas ialah padanan berdasarkan struktur sumber yang telah diuji/direkodkan. Parser tetap menggunakan skema sebenar setiap fail. Jika medan tiada atau kosong, ia tidak direka.

## Medan operasi output

- `MINGGU` dan `TARIKH` ialah medan berasingan. Jika sumber meletakkan kedua-duanya dalam satu sel, parser mengasingkannya.
- `PERKARA`, `AKTIVITI`, `BBM / EMK / KBAT` dan `CATATAN` disediakan oleh skema output sekolah.
- BBM, EMK dan KBAT boleh berasal daripada beberapa lajur sumber; nilai digabungkan tanpa mencipta isi baharu.
- Medan pentaksiran seperti Tahap Penguasaan dan Tafsiran tidak dimasukkan jika bukan sebahagian template output.

## Tingkatan 2–5

Tingkatan 2–5 terus menggunakan parser dan pemetaan skema sumber sedia ada. Label khusus KP2027 Tingkatan 1 tidak diterapkan kepada data DSKP Tingkatan 2–5. Jika header sumber belum tersedia atau tidak dapat dikenal pasti, rekod perlu ditandakan untuk semakan dan bukannya dipadankan secara tekaan.

## Pemeliharaan template Excel

Template yang disertakan ialah `templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx`. Apabila bilangan kolum skema sama dengan bilangan kolum worksheet template (9 untuk subjek biasa, 10 untuk PJPK), laluan exporter menukar teks header sahaja dan mengekalkan lebar kolum, border, merge, gaya, tinggi baris dan susun atur sedia ada. Template asal dibaca semula bagi setiap eksport dan tidak ditulis semula.

## Takwim dan cuti

Takwim tahun sasaran ialah sumber autoritatif untuk minggu, tarikh dan cuti output. Cuti daripada sumber tahun sebelumnya tidak dipindahkan ke output tahun sasaran. Cuti penuh dan cuti separa dipaparkan melalui laluan takwim sasaran yang sedia ada.

## Had output Word

ZIP asas v1.2.24 tidak mengandungi fail Word template induk `.docx` dan modul eksport sedia ada berasaskan Excel serta cetakan/PDF pelayar. Oleh itu, penjanaan DOCX yang memasukkan data sambil mengekalkan layout Word asal belum termasuk dalam v1.2.25. Ia memerlukan fail `.docx` induk yang diluluskan dan ujian berasingan.
