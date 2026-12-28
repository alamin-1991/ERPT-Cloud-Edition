# RPT Template Mapping — v1.2.9

## Tujuan

Sistem menerima RPT yang mempunyai format, susunan jadual dan nama kolum yang berbeza. Parser mengenal pasti nilai berdasarkan header dan struktur dokumen, kemudian menukarkannya kepada model tetap template sekolah. Kedudukan asal sesuatu kolum tidak digunakan sebagai andaian pemetaan.

## Skema output sekolah

Subjek biasa (9 kolum):

1. MINGGU
2. TARIKH
3. PERKARA
4. TAJUK
5. STANDARD KANDUNGAN
6. STANDARD PEMBELAJARAN
7. AKTIVITI
8. BBM / EMK / KBAT
9. CATATAN

PJPK (10 kolum):

1. MINGGU
2. TARIKH
3. PERKARA
4. PJ / PK
5. TAJUK
6. STANDARD KANDUNGAN
7. STANDARD PEMBELAJARAN
8. AKTIVITI
9. BBM / EMK / KBAT
10. CATATAN

## Pemetaan medan

- `TAJUK`, `TEMA`, `TOPIK`, `UNIT` dipetakan ke TAJUK.
- `SUBTAJUK` dan `SUBTOPIK` digabungkan dengan TAJUK.
- `BIDANG`, `SUBBIDANG` dan `KEMAHIRAN` menjadi konteks TAJUK berlabel jika tiada TAJUK khusus.
- `STANDARD KANDUNGAN` dan `STANDARD PEMBELAJARAN` hanya diisi daripada data sumber yang dikenal pasti.
- `SP PSIKOMOTOR`, `SP KOGNITIF` dan `SP AFEKTIF` digabung ke kolum SP dengan label asal dikekalkan.
- BBM, EMK dan KBAT yang berasingan digabungkan di kolum BBM / EMK / KBAT.
- OBJEKTIF dikekalkan dalam model hanya untuk eksport CSV ePBD. Ia bukan kolum template RPT sekolah.

## Medan yang diabaikan

Tahap Penguasaan, Tafsiran, Standard Prestasi, Kriteria, Proses Kerja, Strategi PdP dan header lain yang tidak dipetakan kepada template tidak dimasukkan ke model rekod RPT aktif.

## Eksport ePBD

CSV ePBD menggunakan header: `TINGKATAN,SUBJEK,TAJUK,STANDARD KANDUNGAN,STANDARD PEMBELAJARAN,OBJEKTIF`. Sistem tidak mencipta objektif yang tiada dalam sumber.

## Ketidakpastian

Jika struktur/header tidak dapat dikenal pasti, sistem tidak meneka padanan. Rekod akan memerlukan semakan guru. Jika sesuatu sumber tiada SK, SP atau objektif, medan tersebut kekal kosong dan tidak direka.
