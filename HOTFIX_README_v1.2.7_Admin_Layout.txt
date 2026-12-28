HOTFIX v1.2.7 — ARKIB ADMIN & SUSUNAN BARIS TEMPLATE

PAKEJ INI DIBINA DI ATAS SISTEM v1.2.7.
Tiada Gemini API, DeepSeek atau fungsi janaan AI dimasukkan.

PERUBAHAN
1. Tab Arkib Fail Sumber dikeluarkan daripada Bank RPT.
2. Arkib dipindahkan ke Tetapan > Backup & Data dan hanya dibuka selepas log masuk pentadbir.
3. Backend melindungi senarai arkib, muat turun fail asal, padam arkib, backup JSON dan log audit.
4. Subjek selain PJPK: satu baris kelihatan bagi setiap minggu. Baris sambungan template disembunyikan dan ketinggian baris utama ditambah supaya teks panjang tidak terpotong.
5. PJPK: kekal dua baris kandungan (PJ dan PK); minggu/tarikh kekal merged.

CARA PASANG
1. Hentikan aplikasi dengan Ctrl+C.
2. Buat salinan sandaran folder server/data, uploads, templates dan fail .env.
3. Ekstrak ZIP hotfix ke akar folder projek v1.2.7. Kekalkan struktur folder di dalam ZIP dan benarkan fail kod digantikan.
4. JANGAN gantikan atau padam fail .env sedia ada dan jangan padam server/data.
5. Buka .env sedia ada. Tambahkan tetapan ini jika belum wujud:

   ADMIN_PASSWORD=KATA_LALUAN_PENTADBIR_ANDA
   ADMIN_SESSION_SECRET=RAHSIA_RAWAK_PANJANG
   ADMIN_SESSION_HOURS=8
   ADMIN_COOKIE_SECURE=false

6. Jana rahsia sesi menggunakan PowerShell/Terminal:

   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

   Salin hasilnya ke ADMIN_SESSION_SECRET. Jangan kongsi kata laluan atau rahsia ini.
7. ADMIN_COOKIE_SECURE=false hanya untuk localhost HTTP. Jika aplikasi dihoskan melalui HTTPS, tetapkan true.
8. Jalankan:

   npm test
   npm run check
   npm run dev

9. Buka Tetapan > Backup & Data. Log masuk menggunakan ADMIN_PASSWORD.

PENTING
- Jika ADMIN_PASSWORD atau ADMIN_SESSION_SECRET belum ditetapkan, akses Backup & Data akan kekal terkunci.
- Pengguna biasa tidak dapat melihat senarai arkib, memuat turun fail sumber atau memadam arkib melalui API backend.
- Memadam arkib sumber akan memadam salinan fail asal dan rekod ekstrak sumber. RPT tersusun yang telah disimpan dalam Bank RPT tidak dipadam.
- Fail backup JSON ialah backup pangkalan data. Fail asal DOC/DOCX/XLS/XLSX masih boleh dimuat turun secara berasingan melalui senarai arkib pentadbir.
- Jangan padam projek lama sehingga anda mengesahkan RPT dalam Bank RPT masih boleh dibuka.
