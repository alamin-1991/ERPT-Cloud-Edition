# Pemulihan Baris Cuti Minggu RPT — v1.2.19

## Tujuan

Baris minggu cuti penuh seperti M6 dalam takwim Johor 2027 perlu muncul dalam jadual RPT dengan nama cuti. Pelan lama mungkin telah disimpan sebelum rekod `targetCalendarEvent` dibina atau sebelum pembaikan berkenaan.

## Kaedah

- Baca `calendar.weeks[].holidayRaw`, `calendar.publicHolidays` dan `calendar.termBreaks` daripada takwim tahun sasaran.
- Padankan cuti kepada minggu melalui nombor minggu atau julat tarikh.
- Jika `schoolDays = 0` atau minggu tiada rekod PdP, keluarkan sebagai baris PERKARA.
- Jika minggu mempunyai PdP dan cuti separa, masukkan nama cuti ke CATATAN minggu berkenaan.
- Cuti penggal tanpa nombor minggu dikekalkan sebagai baris PERKARA bertarikh.
- Elakkan rekod pendua jika event takwim telah wujud dalam pelan.

## Contoh M6 Johor 2027

Minggu: M6  
Tarikh: 08/02 – 12/02  
Perkara: nama cuti yang dibaca daripada takwim yang diimport, termasuk `CUTI TBC / AWAL RAMADHAN` dan cuti umum yang bertindih pada minggu tersebut.

## Keselamatan data

Pemulihan dibuat semasa pratonton/eksport pada salinan rekod sahaja. Data sumber, arkib asal dan pelan tersimpan tidak diubah secara senyap.

## Skop eksport

- Excel sekolah: baris cuti dipaparkan.
- PDF/pratonton: baris cuti dipaparkan.
- CSV RPT individu dan pukal: baris cuti sasaran dimasukkan.
- CSV ePBD: baris cuti sahaja tidak dimasukkan.
