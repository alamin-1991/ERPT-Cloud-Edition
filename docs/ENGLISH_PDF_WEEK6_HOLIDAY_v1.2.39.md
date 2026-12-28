# English PDF — Cuti Minggu 6 v1.2.39

## Data sumber yang diuji

Pada PDF `RPT 2027 ENGLISH Tingkatan 2 Kump B(1).pdf`:

- Halaman 11: rekod `M5` bertarikh 01/02–05/02; baris berasingan `08/02–12/02` mengandungi `MOE Additional Holiday (Tahun Baharu Cina)` tanpa label M-number.
- Halaman 12: rekod `M6` bertarikh 15/02–19/02 dan mengandungi kemahiran PdP.
- Takwim Johor 2027 memetakan 08/02–12/02 kepada Minggu 6 dengan `schoolDays: 0`; 15/02–19/02 ialah Minggu 7.

## Hasil yang dikehendaki

| Minggu output | Tarikh | Kandungan |
|---|---|---|
| 6 | 08/02/2027–12/02/2027 | Cuti daripada Takwim, digabung dengan label `MOE Additional Holiday (Tahun Baharu Cina)` daripada PDF; tiada PdP |
| 7 | 15/02/2027–19/02/2027 | Kemahiran dan kandungan PdP daripada sumber M6 |

## Logik

- Label MOE Additional Holiday dikesan sebagai baris cuti walaupun tanpa nombor minggu.
- Tarikh sumber dipadankan kepada Takwim sasaran.
- Minggu cuti penuh daripada Takwim tidak digugurkan.
- Minggu PdP selepas cuti dipadankan melalui julat tarikh, bukan nombor minggu lama dalam PDF.
- Penghalaan ini hanya mengubah laluan PDF standard English/Bahasa Inggeris.
