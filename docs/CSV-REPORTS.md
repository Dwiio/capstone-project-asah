# Export Laporan Membership (CSV)

Fitur export tersedia pada menu **Admin → Analytics** melalui tombol **Unduh Laporan CSV**.

## Periode yang didukung

- 7 hari
- 30 hari
- 3 bulan (90 hari)
- 6 bulan (180 hari)
- 1 tahun (365 hari)
- Rentang tanggal khusus

File berisi daftar member yang tanggal pendaftarannya (`registeredAt`) berada dalam periode yang dipilih. Kolom laporan: nomor, ID member, nama, jenis membership, tanggal daftar, tanggal berakhir, biaya, status terkini, dan catatan.

File menggunakan UTF-8 dengan BOM agar karakter Bahasa Indonesia terbaca baik di Microsoft Excel. Endpoint export dilindungi sesi admin dan menghasilkan nama file berdasarkan rentang tanggal.

Contoh nama file: `Laporan_Membership_2026-12-01_sampai_2026-12-07.csv`.
