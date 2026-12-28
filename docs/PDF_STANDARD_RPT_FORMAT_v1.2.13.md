# Format PDF RPT Standard — v1.2.13

## Tujuan

Pembaca ini menyokong format PDF RPT sekolah yang menggunakan susunan seperti contoh **RPT 2027 Teknologi dan Digital Tingkatan 1**. Ia membaca rekod RPT bermula pada muka surat 9 dan tidak menukar halaman awal dokumen menjadi rekod pengajaran.

## Susunan halaman sumber

| Halaman sumber | Kandungan | Tindakan sistem |
|---|---|---|
| 1 | Kulit hadapan / maklumat subjek dan tingkatan | Digunakan sebagai konteks dokumen jika diperlukan; bukan rekod PdP |
| 2–7 | Isi kandungan, Rukun Negara, FPK, Visi/Misi, Maklumat Guru dan Jadual Waktu | Tidak diimport sebagai rekod RPT |
| 8 | Takwim persekolahan | Tidak diekstrak daripada PDF sumber. Takwim keluaran dibina daripada fail takwim yang guru import ke dalam sistem |
| 9 dan seterusnya | Jadual Rancangan Pengajaran Tahunan | Dibaca sebagai rekod RPT |
| Halaman pengesahan terakhir | Pengesahan guru/panitia/pentadbir | Tidak dianggap sebagai rekod PdP; halaman pengesahan dijana semula dalam eksport |

## Header jadual sumber

Parser memadankan lapan kolum jadual sumber:

1. MINGGU
2. TEMA / TAJUK
3. STANDARD KANDUNGAN
4. STANDARD PEMBELAJARAN
5. OBJEKTIF
6. CADANGAN AKTIVITI
7. KOMPETENSI
8. CATATAN

Pemetaan dibuat berdasarkan kedudukan teks pada halaman landskap dan sempadan kolum format standard ini. Header jadual yang berulang pada halaman berikutnya digunakan untuk mengesahkan halaman tersebut sebagai halaman RPT.

## Pengendalian rekod

- Label minggu dan julat minggu seperti `M11–M12`, `M13–M14` atau `M41–M42` dikekalkan dan dikembangkan kepada minggu individu dalam urutan asal.
- Tarikh yang dicetak pada baris berasingan dipadankan dengan rekod minggu berkenaan.
- Baris program, ulang kaji, ujian dan UASA dikenal pasti sebagai perkara/acara, bukan dipaksa menjadi SK atau SP.
- Baris cuti tanpa nombor minggu disimpan sebagai perkara/cuti sumber untuk diproses mengikut peraturan takwim sasaran.
- Objektif, Kompetensi dan Catatan dikekalkan sebagai medan berasingan apabila terdapat dalam sumber.
- Tiada SK atau SP direka apabila sumber tidak menyediakannya.

## Takwim keluaran

Susun atur takwim dua blok bersebelahan meniru halaman 8 contoh, tetapi kandungan datang daripada data takwim yang diimport untuk tahun sasaran. Minggu akademik, tarikh, cuti penggal, cuti umum dan catatan yang tersedia dalam fail takwim itulah yang digunakan. Takwim pada halaman 8 PDF sumber tidak menjadi sumber tarikh keluaran.

## Struktur eksport

### PDF

1. Kulit hadapan RPT
2. Takwim persekolahan berdasarkan fail takwim import
3. Jadual RPT bermula dengan header lapan kolum
4. Halaman pengesahan

Halaman 2–7 daripada dokumen contoh tidak disalin ke dalam eksport.

### Excel untuk PDF standard

Workbook disusun dengan helaian:

1. `MUKA HADAPAN`
2. `TAKWIM <tahun>` — hanya apabila data takwim tersedia
3. `RPT`
4. `PENGESAHAN`

Helaian RPT menggunakan lapan kolum sumber standard. Helaian takwim dibina daripada objek takwim yang sama seperti eksport PDF.

## Had pembacaan

- PDF perlu mempunyai lapisan teks yang boleh dipilih/disalin. PDF imbasan berbentuk imej sahaja memerlukan OCR dan tidak diliputi parser ini.
- Parser menggunakan geometri jadual untuk format standard contoh. Fail yang mengubah kedudukan atau nisbah kolum dengan ketara perlu disemak melalui preview sebelum disimpan ke Bank RPT.
- Jika header jadual standard tidak ditemui pada muka surat 9 dan seterusnya, sistem menggunakan laluan PDF umum dan memberi amaran supaya guru menyemak pemetaan secara manual.
