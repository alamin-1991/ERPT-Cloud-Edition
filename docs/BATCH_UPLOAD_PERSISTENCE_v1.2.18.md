# Pembaikan Simpanan Fail Import Pukal — v1.2.18

## Aliran yang betul

1. Multer menerima fail dan menyediakan objek fail sementara dengan `path`, `size`, `originalname` dan `mimetype`.
2. `batchItemsFromRequest()` menyimpan objek tersebut sebagai `item.file`.
3. `parseBatchEntries()` membaca fail melalui `item.file.path`, dan kini mengekalkan rujukan yang sama sebagai `entry.file`.
4. `persistBatchEntries()` memanggil `requireBatchUploadedFile(entry)`.
5. Mod tempatan menyalin fail daripada `uploadedFile.path` ke `uploads/sources/`.
6. Mod Google Drive membaca `uploadedFile.path` dan menghantar kandungan Base64 kepada Apps Script Bridge.
7. Route membersihkan fail sementara dalam `finally` selepas operasi selesai.

Rujukan fail sementara tidak dipadam atau dilepaskan sebelum proses simpanan asal fail selesai.
