# RPT template tetap dan pembacaan KP2027 — v1.2.10

## Header hasil

Semua RPT menggunakan header template sekolah yang sama:

- Subjek biasa: MINGGU, TARIKH, PERKARA, TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN, AKTIVITI, BBM / EMK / KBAT, CATATAN.
- PJPK: MINGGU, TARIKH, PERKARA, PJ / PK, TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN, AKTIVITI, BBM / EMK / KBAT, CATATAN.

Header sumber tidak ditambah sebagai kolum baharu pada hasil. Kandungan khusus sumber dipetakan ke medan template yang berkaitan.

## Peraturan pembacaan KP2027 yang dipulihkan daripada v1.2.7

| Struktur sumber KP2027 | Pemetaan hasil |
|---|---|
| Bidang | TAJUK (label Bidang dikekalkan) |
| Bidang + Subbidang | TAJUK (kedua-duanya dikekalkan) |
| Bidang + Tajuk (Geografi) | TAJUK (Bidang dan Tajuk dikekalkan) |
| Kemahiran (Bahasa) | TAJUK (label Kemahiran dikekalkan) |
| Kemahiran + SK + SP | TAJUK, STANDARD KANDUNGAN, STANDARD PEMBELAJARAN |
| Tajuk + Subtajuk (Matematik) | TAJUK (Tajuk dan Subtajuk dikekalkan) |
| PJPK | PJ / PK, TAJUK, SK, SP dan medan template lain |

Ketiadaan SK atau SP dalam sumber tidak menyebabkan sistem mencipta nilai. Struktur kurikulum dikesan mengikut nama fail, kandungan dokumen dan tahun/tingkatan.

## Baris minggu

- Hanya minggu yang mempunyai kandungan pengajaran, aktiviti atau perkara/acara akan dipaparkan.
- Minggu tanpa kandungan tidak menghasilkan baris placeholder kosong.
- Nilai BBM/EMK/KBAT yang sama dan berulang pada baris sambungan minggu yang sama dipaparkan sekali.
- Rekod sumber tidak dipadam semata-mata kerana disembunyikan daripada paparan; data asal kekal untuk audit.
