# Dasar Cuti Sumber dan Takwim Sasaran — v1.2.17

## Prinsip

Cuti hanya dibuang apabila ia datang daripada RPT tahun yang lebih lama daripada tahun RPT yang hendak dijana. Cuti dalam tahun sasaran tidak boleh dibuang.

## Aliran data

1. Import/pratonton menerima `sourceYear` dan `targetYear`.
2. Jika `sourceYear < targetYear`, penapis membuang baris cuti dan anotasi cuti lama daripada kandungan RPT sumber.
3. Jika tahun sumber sama dengan tahun sasaran, rekod cuti dikekalkan ketika import. Semasa penjadualan, baris cuti sahaja dipisahkan daripada barisan PdP supaya ia tidak mengubah pemetaan minggu.
4. Kandungan PdP dijadualkan mengikut takwim sasaran.
5. Rekod cuti daripada takwim sasaran ditambah semula daripada `weeks[].holidayRaw`, `termBreaks[]` dan `publicHolidays[]`.
6. Eksport RPT/PDF/CSV RPT mengekalkan cuti sasaran. CSV ePBD tidak menerima rekod cuti tanpa kandungan kurikulum.

## Paparan RPT

- Minggu sekolah dengan cuti separa: cuti dimasukkan ke Catatan jika PdP berjalan; jika tiada PdP, ia dipaparkan sebagai Perkara.
- Minggu tanpa hari sekolah: kekalkan nombor minggu dan paparkan sebagai Perkara/cuti. Kandungan PdP tidak dijadualkan pada minggu tersebut.
- Cuti penggal tanpa nombor minggu: paparkan sebagai baris Perkara dengan julat tarikh.
- Cuti umum di luar minggu persekolahan (contohnya hujung minggu): kekal pada helaian Takwim, bukan jadual pengajaran.

## Keselamatan perubahan

Perubahan terhad kepada dasar penapisan cuti mengikut tahun sumber/tahun sasaran, penjadualan rekod cuti, dan pemulihan rekod kalendar pada eksport. Parser subjek dan format fail tidak diubah.
