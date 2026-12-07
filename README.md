# Power Gym & Fitness — Membership Management MVP

Website publik dan Admin Panel untuk pencatatan membership Power Gym & Fitness.

## Fitur
- Landing page responsif dengan logo dan 12 foto asli gym.
- Interactive 3D Coverflow Carousel 12 foto: depth/scale/tilt, klik kartu samping, swipe/drag, keyboard, autoplay pause-on-hover, progress indicator, dan lightbox.
- Paket harga resmi: Daily Pass 15K, Daily Pass Include Treadmill 25K, Monthly Pass 150K.
- Chatbot FAQ rule-based melalui `POST /api/chat`, memakai ilustrasi maskot robot Power Gym yang disediakan.
- Login admin dengan session cookie HttpOnly, CSRF token, dan pembatasan percobaan login.
- Dashboard KPI, tren pendaftaran, distribusi paket, dan member terbaru.
- CRUD member, pencarian nama/ID, filter status/paket, detail, edit, renewal +1/+30 hari, dan delete confirmation. Nomor WhatsApp anggota tidak dikumpulkan; hanya nomor WhatsApp Admin yang disimpan sebagai kontak gym.
- Analytics summary dihitung dari data JSON, mendukung tampilan harian, mingguan (12 minggu), 3/6/12 bulan, dan rentang tanggal khusus.
- JSON storage lokal dan skema SQL MySQL.
- Automated tests menggunakan Node.js built-in test runner.

## Persyaratan
- Node.js 20 atau lebih baru.
- Backend menggunakan Express 4 untuk routing HTTP; terdapat fallback HTTP native Node.js agar automated tests tetap bisa dijalankan pada lingkungan tanpa instalasi paket.

## Menjalankan secara lokal
```bash
cp .env.example .env
npm install
npm start
```
Buka `http://localhost:4177`.

Akun demo lokal:
- Username: `admin`
- Password: `powergym2026`

Jalankan pengujian:
```bash
npm test
```

## Konfigurasi deployment
Atur environment variable berikut pada layanan hosting:
- `NODE_ENV=production`
- `HOST=0.0.0.0`
- `PORT` (umumnya otomatis disediakan platform)
- `ADMIN_USERNAME` (ganti dari nilai demo)
- `ADMIN_PASSWORD` (gunakan password kuat)
- `DB_FILE=/var/data/db.json` (opsional; gunakan lokasi volume persisten)

**Penting:** JSON storage memerlukan persistent disk/volume agar data member tidak hilang saat instance hosting diganti atau redeploy. Pada Railway, pasang Volume dan set `DB_FILE` ke mount path volume, misalnya `/data/db.json`. Pada Render, buat Persistent Disk dan set `DB_FILE=/var/data/db.json`. Jika platform tidak menyediakan persistent disk, gunakan database managed dan migrasikan adapter storage sebelum production.

Build/install command: `npm install`.  
Start command: `npm start`.

## Struktur direktori
```text
power-gym-fitness/
├── public/
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   └── assets/images/
│       ├── branding/logo-power-gym.jpg
│       ├── branding/chatbot-power-gym.png
│       └── gym/gym-01-...jpg sampai gym-12-...jpg
├── src/
│   ├── server.js
│   └── chatbot.js
├── storage/db.json
├── database/power_gym_fitness.sql
├── tests/
│   ├── app.test.js
│   └── chatbot.test.js
├── .env.example
├── .gitignore
└── package.json
```

## REST API
Semua endpoint admin selain login memerlukan session admin. Mutasi data memerlukan header `X-CSRF-Token` yang dikembalikan oleh login atau `GET /api/me`.

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/login` | Login admin |
| POST | `/api/auth/logout` | Logout admin |
| GET | `/api/me` | Sesi aktif dan CSRF token |
| POST | `/api/chat` | FAQ chatbot |
| GET | `/api/public/packages` | Daftar paket publik |
| GET | `/api/members?search=&status=&type=` | Cari/filter member |
| GET | `/api/members/:id` | Detail member |
| POST | `/api/members` | Tambah member |
| PUT | `/api/members/:id` | Ubah member |
| POST | `/api/members/:id/renew` | Perpanjang 1 atau 30 hari |
| DELETE | `/api/members/:id` | Hapus member |
| GET | `/api/analytics/summary?period=30` | KPI, distribusi, tren |
| GET/PUT | `/api/settings` | Pengaturan dasar |

## Foto dan logo
Seluruh aset telah disalin ke `public/assets/images/`. File logo berada pada `branding/logo-power-gym.jpg`, sedangkan 12 foto fasilitas berada di folder `gym/`. Jika ingin mengganti aset, pertahankan nama file agar referensi HTML dan JavaScript tetap valid.

## Catatan data
`storage/db.json` berisi 18 data dummy sintetis untuk demonstrasi dan pengujian, bukan data pelanggan nyata. Hapus atau ganti data dummy sebelum penggunaan operasional. `database/power_gym_fitness.sql` menyediakan skema MySQL dan seed contoh apabila tim memutuskan migrasi dari JSON ke MySQL.

## Batasan implementasi yang perlu diketahui
- Chatbot adalah FAQ rule-based, bukan LLM eksternal. Jawabannya dibatasi pada informasi harga, jam, lokasi, fasilitas, membership, dan kontak yang disediakan.
- Google Maps menggunakan embed pencarian lokasi; pin bisnis belum diverifikasi melalui API Places.
- Backend saat ini menggunakan penyimpanan JSON lokal untuk MVP, bukan koneksi MySQL aktif. SQL disertakan sebagai rancangan migrasi.
- Grafik memakai Chart.js dari CDN. Jika CDN diblokir, tabel dan fungsi inti tetap dapat digunakan, tetapi grafik tidak akan dirender.

## Visual update (December 2026)
- The 12-photo hero coverflow uses persistent cards with smooth 3D transitions and a soft active-card glow.
- Selecting the centered facility card opens the full-size lightbox; selecting a side card first brings it to the center. The About photo and Gallery photos also open in the same lightbox.
- The chatbot mascot uses the supplied transparent Power Gym robot artwork.
- Removed the Watch Video action and the social Follow Us footer block.
- The About photo now uses a raised, angled frame with hover depth and a full-size photo interaction.


## Menjalankan di macOS (Safari)

1. Ekstrak folder proyek `power-gym-fitness` dari ZIP.
2. Buka Terminal, lalu masuk ke folder proyek:
   ```bash
   cd ~/Downloads/power-gym-fitness
   ```
3. Pasang dependensi (cukup sekali atau setelah ZIP diperbarui):
   ```bash
   npm install
   ```
4. Jalankan server:
   ```bash
   npm start
   ```
5. Biarkan Terminal tetap terbuka, lalu buka **http://localhost:4177** di Safari.
   Jangan gunakan `http://0.0.0.0:4177` sebagai alamat browser; `0.0.0.0` adalah alamat bind server.
6. Jika halaman masih menampilkan tampilan lama, lakukan hard refresh Safari dengan `Command + Option + R`.

Pembaruan visual Desember 2026:
- CSS dan JavaScript memakai versi URL untuk menghindari cache lama Safari.
- Navigasi dan header dipaksa tetap horizontal pada desktop dan menjadi menu responsif pada layar kecil.
- 12 kartu fasilitas menggunakan transisi coverflow 3D yang tetap berjalan meskipun pengaturan macOS meminta pengurangan animasi.
- Foto fasilitas utama dan foto pada bagian About dapat dibuka melalui lightbox ukuran besar.
