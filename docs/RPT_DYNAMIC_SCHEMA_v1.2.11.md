# Skema RPT Dinamik dan Migrasi KP2027 — v1.2.11

## Prinsip

Sistem tidak menggunakan satu set header kurikulum yang dipaksa kepada semua subjek. Ia membaca header sumber, menapis medan yang bukan sebahagian RPT sekolah, mengekalkan urutan medan berkaitan dan hanya memaparkan medan kurikulum pilihan apabila medan itu mempunyai nilai.

Lajur asas yang distabilkan ialah:

- `MINGGU`
- `TARIKH`
- `PERKARA`

Lajur pengajaran/bahan seperti `AKTIVITI`, `EMK` atau `CATATAN` disediakan apabila tidak terdapat lajur sumber yang bersesuaian. Lajur pilihan seperti `TAJUK`, `SUBTAJUK`, `BIDANG`, `SUBBIDANG`, `KEMAHIRAN`, `STANDARD KANDUNGAN` dan `STANDARD PEMBELAJARAN` tidak direka. Jika tiada data untuk lajur pilihan, lajur itu tidak dimasukkan ke jadual.

## Struktur KP2027 yang dikekalkan

| Subjek / kumpulan | Struktur yang dikekalkan apabila wujud dalam sumber |
|---|---|
| Sejarah, Pendidikan Moral, Sains, PSV | `BIDANG`, `SUBBIDANG`, `STANDARD PEMBELAJARAN`; tidak memaksa `TAJUK` atau `STANDARD KANDUNGAN` |
| Geografi | `BIDANG`, `TAJUK`, `STANDARD PEMBELAJARAN`; tidak memaksa `STANDARD KANDUNGAN` |
| Matematik | `TAJUK`, `SUBTAJUK`, `STANDARD PEMBELAJARAN`; tidak memaksa `STANDARD KANDUNGAN` |
| Bahasa Melayu, Bahasa Inggeris, Bahasa Arab Komunikasi | `KEMAHIRAN`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN` |
| PJPK | `PERKARA`, `PJ / PK`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, aktiviti dan bahan yang ada dalam sumber |

Jadual di atas ialah panduan struktur berdasarkan audit sumber yang disimpan bersama versi terdahulu. Sistem masih memeriksa header sebenar setiap fail dan tidak mengandaikan sesuatu kolum wujud hanya kerana nama subjek sepadan.

## Penapisan

Kolum penilaian seperti `TAHAP PENGUASAAN`, `TAFSIRAN`, `STANDARD PRESTASI`, `KRITERIA`, `PROSES KERJA` dan strategi/rujukan yang bukan medan RPT sasaran tidak dimasukkan ke rekod aktif. Fail sumber penuh kekal di arkib asal.

## Migrasi rekod v1.2.10

Versi 1.2.10 pernah meratakan `BIDANG`, `SUBBIDANG` dan `KEMAHIRAN` ke dalam nilai `TAJUK` dalam bentuk berlabel. Apabila sumber atau RPT lama dibuka dalam v1.2.11, migrasi berikut berlaku:

1. Kenal pasti baris berlabel `Bidang:`, `Subbidang:` dan `Kemahiran:` dalam nilai `TAJUK` lama.
2. Pulihkan nilai itu kepada medan `field`, `subField` dan `skill`.
3. Buang label kosong seperti `Buku teks:` jika tiada nilai.
4. Jika `TAJUK` lama tidak lagi mempunyai kandungan sebenar, gugurkan kolum `TAJUK` daripada skema.
5. Jika tiada nilai SK, gugurkan kolum `STANDARD KANDUNGAN`.
6. Simpan rekod yang telah dipulihkan dan skema dinamik; fail sumber asal dalam arkib tidak diubah.

Untuk RPT lama yang sudah disimpan dalam Bank RPT tetapi tidak mempunyai sumber aktif, proses eksport/preview menggunakan migrasi yang sama secara sementara supaya output tidak memaparkan kolum kosong.

## Baris minggu

Baris minggu tanpa kandungan pengajaran, aktiviti atau perkara tidak dipaparkan. Rekod yang hanya mengulang bahan minggu yang sama disembunyikan dalam editor/eksport jika ia benar-benar baris sambungan bahan; rekod asas masih disimpan.

## Eksport

- Excel dan preview PDF menggunakan skema dinamik yang sama.
- CSV RPT menggunakan header dinamik dan menggabungkan beberapa rekod dalam minggu yang sama.
- CSV ePBD kekal eksport khusus enam medan (`TINGKATAN`, `SUBJEK`, `TAJUK`, `STANDARD KANDUNGAN`, `STANDARD PEMBELAJARAN`, `OBJEKTIF`). Format tersebut perlu dipadankan dengan fail contoh import ePBD sebenar sekolah sebelum dianggap sah sepenuhnya untuk import produksi.
- Komponen SP tambahan PJPK kekal sebagai data sumber dan disertakan dalam CSV ePBD dengan labelnya.
