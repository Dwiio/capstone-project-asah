# Deployment checklist

1. Push folder project ke Git repository.
2. Buat Web Service Node.js pada Railway/Render.
3. Set start command `npm start`.
4. Set `NODE_ENV=production`, `HOST=0.0.0.0`, `ADMIN_USERNAME`, dan `ADMIN_PASSWORD` yang kuat.
5. Pasang persistent volume/disk dan set `DB_FILE` ke path mount.
6. Deploy dan periksa `/api/health`.
7. Login admin dan uji tambah/edit/hapus member.
8. Jalankan `npm test` sebelum setiap deployment.

Jangan memakai akun demo di deployment publik. JSON storage cocok untuk MVP/demo satu instance. Untuk penggunaan multi-instance atau transaksi operasional, migrasikan adapter ke PostgreSQL/MySQL dan gunakan session store terpusat.
