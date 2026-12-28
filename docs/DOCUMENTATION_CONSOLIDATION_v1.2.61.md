# Konsolidasi Dokumentasi v1.2.61

- Semua `README_UPGRADE_v*.md/.txt` dan nota hotfix README berkaitan telah digabung ke `README.md`.
- Semua `QA_REPORT*.md` dari root dan `docs/` telah digabung ke `QA_REPORT.md`; laporan kandungan sama diduplikasi sekali sahaja.
- Semua `CHANGELOG_v*.md` telah digabung ke `CHANGELOG.md`; tambahan yang belum ada dalam changelog induk dikekalkan.
- Fail kod, parser, template, database, arkib sumber, eksport sedia ada dan dependency tidak dipadam dalam proses konsolidasi ini.
- Versi package, lockfile, footer, health endpoint dan ujian versi diselaraskan kepada v1.2.61 menggunakan `shared/app-version.js`.
- `INSTALL_DEPENDENCIES.bat` menggunakan `npm ci` agar pemasangan mengikut `package-lock.json`.
