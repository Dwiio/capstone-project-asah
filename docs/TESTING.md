# Automated test coverage

Test runner: `node --test` (perintah `npm test`).

Cakupan: health check, auth protection, login/session/CSRF, data dummy 18 member, pencarian nama dan ID, keyword kosong, filter paket, validasi member, create/detail/update/renew/delete, analytics summary (harian, mingguan, dan rentang tanggal khusus), verifikasi data member tanpa nomor WhatsApp, settings, logout, FAQ chatbot untuk 15K/25K/150K, kontak WhatsApp, jam operasional, lokasi, fasilitas, dan fallback chatbot.


## Pembaruan Password Admin dan Chatbot NLP
- Password admin dapat diganti dari Pengaturan; kolom kosong tidak mengubah password.
- Password baru disimpan menggunakan hash scrypt dan digunakan pada login berikutnya.
- Kolom password memiliki kontrol tampil/sembunyi.
- Chatbot melakukan normalisasi teks, pencocokan sinonim/bahasa sehari-hari, dan toleransi typo dengan Levenshtein distance.
- Uji otomatis terakhir: 25/25 pengujian berhasil.
