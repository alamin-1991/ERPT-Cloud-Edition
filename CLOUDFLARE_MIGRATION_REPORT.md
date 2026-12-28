# Laporan Migrasi ERPT v1.2.63 → Cloudflare

## Ringkasan

Cloud Edition mengekalkan struktur aplikasi ERPT v1.2.63 dan menggantikan backend storage untuk deployment Cloudflare. Express dijalankan melalui `httpServerHandler` Workers; React/Vite disajikan sebagai static assets. D1 menyimpan metadata dan rekod, R2 menyimpan fail asal, eksport dan template.

## Perkara yang dikekalkan

- Parser PDF, DOC, DOCX, XLS, XLSX, CSV dan ZIP PJPK.
- Proses import tunggal dan batch, pratonton, semakan/edit rekod, scheduler/Takwim, Bank RPT dan ketersediaan RPT.
- Susunan template subjek, aturan KP2027/DSKP dan pengendalian khusus subjek yang telah berada dalam v1.2.63.
- Eksport Excel, DOCX dan CSV termasuk format CSV untuk import ePBD.
- Dua Admin + satu akaun Guru kongsi, pengesahan sesi, kawalan Settings/Backup, audit dan backup API.
- Mod Node.js tempatan kekal menggunakan `LocalStore`; Cloudflare sahaja menggunakan D1/R2.

## Pemetaan data yang disahkan

| Data lama | Jumlah | Destinasi |
|---|---:|---|
| Takwim | 1 | D1 `calendars` |
| Sumber RPT | 1 | D1 `sources` |
| Rekod sumber | 80 | D1 `records` |
| Pelan RPT | 38 | D1 `plans` |
| Baris dalam pelan | 3,741 | D1 `plan_records` |
| Audit | 331 | D1 `audit` |
| Fail upload/eksport/template | 28 objek | R2 |

Semua 38 pelan dan 3,741 baris pelan kekal lengkap. Sebanyak 19 ID baris berulang antara pelan yang berlainan dikendalikan dengan primary key komposit `(plan_id, id)`. Satu fail sumber aktif dipetakan ke kunci R2 `legacy/uploads/...`. Fail backup asal disediakan berasingan dan tidak diubah.

## Akaun login

ZIP v1.2.63 yang diperiksa tidak mengandungi `server/data/auth-accounts.json` atau `.env`. Oleh itu, fail ini tidak memberikan hash kata laluan lama atau session secret. Skrip migrasi menyokong import akaun jika fail itu tersedia dalam folder pemasangan aktif, tetapi untuk ZIP yang disediakan, Admin cloud pertama perlu diwujudkan menggunakan `BOOTSTRAP_ADMIN_PASSWORD` yang disimpan sebagai Worker Secret. Tiada kata laluan lalai `admin123` digunakan pada cloud.

## Keselamatan

- Tiada fail pangkalan data, fail pengguna, eksport, `.env`, hash akaun atau secret diletakkan dalam repo awam.
- Cookie sesi cloud `HttpOnly`, `Secure`, `SameSite=Strict`, dengan tempoh sesi terkawal.
- Middleware cloud menolak Origin HTTP/host silang dan permintaan fetch cross-site.
- Kegagalan login cloud dihadkan pada 5 percubaan bagi setiap IP dalam tetingkap 15 minit; rekod limiter disimpan di D1 menggunakan HMAC-SHA256 IP, bukan alamat IP mentah.
- R2 object keys dijana sistem dan laluan sumber divalidasi sebelum muat turun/padam.
- Password hashes menggunakan scrypt dan session signing key disimpan sebagai Worker Secret.
- Rate limit aplikasi dikongsi merentas isolate melalui D1; WAF/rate limiting Cloudflare boleh ditambah sebagai lapisan rangkaian tambahan apabila domain/zone tersedia.

## Batasan / status

Pakej migrasi kod dan data import telah disediakan. Ia belum deploy ke akaun Cloudflare/GitHub pengguna. Free plan mempunyai had CPU 10 ms per request; parsing PDF/Office/ZIP, eksport dan pengesahan scrypt boleh melebihi had tersebut walaupun semua laluan/fungsi aplikasi telah dikekalkan dalam codebase. Jangan melemahkan hash kata laluan untuk mengejar kuota percuma. Ujian runtime dan end-to-end di Workers masih wajib dilakukan sebelum penggunaan sekolah; Workers Paid (minimum USD 5/bulan) mungkin diperlukan untuk mengekalkan parsing serta login scrypt dengan stabil. Lihat `cloudflare/README.md` untuk langkah import, deploy, verifikasi dan had plan.
