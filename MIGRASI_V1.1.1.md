# Naik taraf Sistem Analisis RPT ke v1.1.1

## Jika aplikasi lama sudah mempunyai data tempatan

1. Hentikan server lama (`Ctrl + C`).
2. Buat salinan keselamatan seluruh folder projek lama.
3. Ekstrak `Sistem_Analisis_RPT_Node_v1.1.1.zip` ke folder baharu.
4. Jika fail berikut wujud dalam projek lama, salin ke lokasi sama dalam folder baharu:
   - `server/data/local-db.json` → `server/data/local-db.json`
   - semua fail dalam `uploads/sources/` → `uploads/sources/`
   - `.env` → `.env` (jika menggunakan konfigurasi selain mod tempatan)
5. Jangan gantikan fail kod baharu dengan fail kod lama.
6. Jalankan `INSTALL_DEPENDENCIES.bat`, kemudian `RUN_WEBAPP.bat`.
7. Buka `http://127.0.0.1:5173` dan tekan `Ctrl + F5`.

## Penting untuk format KP2027

Jika fail RPT KP2027 pernah diimport menggunakan parser versi sebelum v1.1.1, metadata format mungkin belum direkodkan dengan betul. Selepas membuat backup, import semula fail KP2027 yang berkaitan sebagai sumber baharu untuk menghasilkan schema kolum dinamik. Semak hasil ekstrak sebelum menjana RPT.

Fail tempatan sedia ada tidak dipadam oleh pakej kemas kini kerana `local-db.json`, `.env` dan fail dalam `uploads/sources/` tidak disertakan dalam ZIP.
