# Power Gym & Fitness
### Sistem Manajemen Membership Digital — Proyek Capstone ASAH 2026

<p align="center">
  <strong> Tim A26-CS202</strong><br>
  <em> Asah By Dicoding · GoTo</em>
</p>

<p align="center">
  Aplikasi web untuk membantu pengelolaan membership Power Gym & Fitness.
</p>

---

## Tentang Proyek

**Power Gym & Fitness** adalah aplikasi manajemen membership berbasis web yang dikembangkan sebagai proyek capstone dalam program **ASAH 2026**, oleh Dicoding dan didukung oleh GoTo, oleh **Tim A26-CS202**.

Proyek ini berangkat dari permasalahan operasional yang ditemukan di Power Gym & Fitness: data profil member dan masa berlaku membership masih dicatat menggunakan buku fisik. Proses manual tersebut menyulitkan admin ketika mencari data member, memeriksa status membership, memperbarui informasi, dan menjaga konsistensi pencatatan. Selain itu, terdapat risiko kesalahan pencatatan serta kehilangan atau kerusakan arsip.

Aplikasi ini mendigitalisasi alur administrasi membership melalui panel admin. Admin dapat mendaftarkan member, melihat dan mengelola data membership, mencari data berdasarkan nama atau ID member, serta memantau informasi keanggotaan secara lebih terstruktur.

Aplikasi yang dikembangkan juga dilengkapi website publik untuk memperkenalkan gym serta dua fitur pelengkap—dashboard analitik membership dan chatbot informasi gym—agar informasi gym lebih mudah diakses dan proses administrasi menjadi lebih informatif.

> **Jenis proyek:** Purwarupa / Minimum Viable Product (MVP) untuk capstone.  
> Proyek ini ditujukan untuk demonstrasi dan validasi alur utama, bukan diklaim sebagai platform manajemen gym komersial atau berskala enterprise.

## Informasi Proyek

| Informasi | Keterangan |
|---|---|
| Program | ASAH 2026 |
| Penyelenggara program | Dicoding |
| Pendukung program | GoTo |
| ID Tim | **A26-CS202** |
| Mitra UMKM | Power Gym and Fitness |
| Bidang UMKM | Jasa — Pusat Kebugaran / Gym |
| Use Case | Implementasi Sistem Manajemen Membership Digital untuk Menggantikan Pencatatan Buku Manual |
| Nama Aplikasi | Power Gym & Fitness |
| Kategori Proyek | Aplikasi Web · MVP Manajemen Membership |

## Demo Aplikasi

Test Live Power Gym & Fitness dapat diakses secara online melalui tautan berikut:

- **Test Live:** [https://powergymfitness.up.railway.app](https://powergymfitness.up.railway.app)

---

## Tujuan Proyek

1. Menggantikan pencatatan membership secara manual dengan pencatatan digital yang lebih terstruktur.
2. Mempermudah admin gym dalam melakukan pendaftaran dan administrasi member.
3. Mendukung operasi Create, Read, Update, dan Delete (CRUD) pada data membership.
4. Mempermudah pencarian data member berdasarkan nama atau ID.
5. Membantu admin memantau status membership dan tren pendaftaran.
6. Menyediakan informasi mengenai paket membership, fasilitas, jam operasional, dan lokasi gym bagi calon maupun member.

## Fitur Aplikasi

### 1. Website Publik

Website publik memperkenalkan Power Gym & Fitness dan menyediakan informasi bagi pengunjung sebelum menghubungi atau datang ke gym.

- Halaman utama dengan informasi pengenalan gym.
- Bagian tentang gym dan program latihan.
- Informasi paket membership dan harga.
- Galeri foto fasilitas dan suasana gym.
- Carousel foto interaktif bergaya 3D coverflow dengan interaksi geser/tarik dan tampilan lightbox.
- Bagian kontak dan lokasi gym.
- Tampilan responsif untuk desktop maupun perangkat seluler.

### 2. Autentikasi Admin

Pintu masuk yang dilindungi untuk administrator gym.

- Login dan logout admin.
- Autentikasi berbasis sesi menggunakan cookie HTTP-only.
- Verifikasi token CSRF untuk perubahan data yang dilindungi.
- Pembatasan percobaan login untuk mengurangi percobaan menebak kata sandi berulang.
- Akses khusus admin untuk endpoint membership dan konfigurasi.

### 3. Manajemen Membership

Fitur inti sekaligus hasil utama yang ditargetkan dalam proyek capstone.

- Mendaftarkan member gym baru.
- Membuat ID member secara otomatis.
- Melihat data membership dalam tabel terstruktur.
- Melihat detail member.
- Mengubah informasi member dan detail membership.
- Menghapus data member yang dipilih dengan konfirmasi.
- Memvalidasi kolom wajib dan tanggal membership.
- Menyimpan data membership secara digital.
- Menghitung status membership berdasarkan tanggal berakhir:
  - **Aktif** — masa berlaku membership masih berjalan.
  - **Segera Berakhir** — masa berlaku membership mendekati tanggal akhir.
  - **Kedaluwarsa** — masa berlaku membership telah berakhir.

### 4. Pencarian dan Penyaringan Member

- Mencari data member berdasarkan nama atau ID member.
- Menyaring data berdasarkan status membership.
- Menyaring data berdasarkan paket membership.
- Menampilkan data yang sesuai agar admin lebih mudah menemukan informasi member.

### 5. Perpanjangan Membership

Alur administrasi tambahan untuk mempermudah perpanjangan masa keanggotaan.

- Menemukan member melalui halaman perpanjangan.
- Memperpanjang membership selama 1 hari atau 30 hari.
- Memperbarui tanggal berlaku membership pada data yang tersimpan.

### 6. Dashboard dan Analitik Membership

Dashboard analitik menyajikan ringkasan data keanggotaan berdasarkan catatan yang tersimpan di aplikasi.

- Jumlah member yang mendaftar hari ini.
- Jumlah member yang mendaftar minggu ini.
- Jumlah member yang mendaftar bulan ini.
- Total member terdaftar.
- Ringkasan membership aktif, segera berakhir, dan kedaluwarsa.
- Distribusi paket membership.
- Tren pendaftaran berdasarkan periode yang dipilih.
- Analisis rentang tanggal khusus.
- Informasi pendaftaran member terbaru.

### 7. Laporan Membership CSV

- Mengekspor data membership ke format CSV.
- Memilih periode laporan yang tersedia atau rentang tanggal khusus.
- Memuat ID member, nama, paket, tanggal pendaftaran, tanggal berakhir, biaya, status terkini, dan catatan.
- Menghasilkan CSV UTF-8 dengan BOM agar lebih kompatibel dengan aplikasi spreadsheet.

### 8. Chatbot Informasi Gym

Chatbot FAQ berbasis aturan yang menjawab pertanyaan umum menggunakan informasi gym yang dikonfigurasi di aplikasi.

Chatbot dapat memberikan informasi mengenai:

- Paket dan harga membership.
- Pendaftaran dan perpanjangan membership.
- Jam operasional gym.
- Fasilitas dan peralatan gym.
- Lokasi gym.
- Kontak admin.

Jika pertanyaan tidak dikenali, chatbot memberikan jawaban alternatif dan mengarahkan pengunjung untuk menghubungi admin gym.

**Catatan implementasi:** Chatbot ini menggunakan pencocokan kata kunci dan aturan respons, bukan asisten AI generatif berbasis LLM. Jawabannya terbatas pada informasi dan aturan respons yang disediakan dalam proyek.

### 9. Pengaturan Informasi Gym

Admin dapat memperbarui informasi gym tertentu yang ditampilkan kepada publik.

- Nomor kontak / WhatsApp gym.
- Jam operasional pagi.
- Jam operasional malam.
- Informasi publik terkait yang digunakan oleh website dan chatbot.

### 10. Pengelolaan Foto dan Konten

- Menampilkan foto gym dan aset identitas visual pada website publik.
- Mengelola foto yang digunakan website melalui antarmuka admin.
- Membuka foto tertentu dalam tampilan lightbox berukuran lebih besar.

---

## Cakupan Proyek: Project Plan dan Implementasi

Project Plan menetapkan manajemen membership sebagai cakupan MVP wajib. Dashboard analitik dan chatbot dikategorikan sebagai fitur tambahan yang tidak boleh menghambat penyelesaian fitur inti.

| Cakupan | Klasifikasi dalam Project Plan | Implementasi Aplikasi |
|---|---|---|
| Akses / login admin | Wajib | Diimplementasikan |
| Pendaftaran member dan CRUD | Wajib | Diimplementasikan |
| Pencarian member berdasarkan nama atau ID | Wajib | Diimplementasikan |
| Validasi input dan pencatatan terstruktur | Wajib | Diimplementasikan |
| Data dummy untuk pengembangan dan pengujian | Pendukung wajib | Disertakan |
| Dashboard analitik membership | Tambahan / Side Quest | Diimplementasikan |
| Chatbot informasi gym | Tambahan / Side Quest | Diimplementasikan |

Aplikasi saat ini juga memiliki alur pendukung seperti perpanjangan membership, laporan CSV, filter paket/status, pengaturan informasi gym, dan website informasi publik.

### Fitur di Luar Cakupan

Sesuai Project Plan, proyek ini tidak menargetkan:

- Integrasi payment gateway pihak ketiga.
- Notifikasi WhatsApp otomatis.
- Integrasi perangkat keras atau IoT, seperti mesin absensi fingerprint.
- Pengelolaan keuangan atau akuntansi secara penuh.
- Pengelolaan gym multi-cabang.
- Sistem kasir, inventaris, atau penggajian.
- Platform komersial berskala penuh.

## Teknologi yang Digunakan

| Teknologi | Kegunaan |
|---|---|
| HTML5 | Struktur website publik dan antarmuka admin |
| CSS3 | Tata letak, tampilan responsif, tema, dan interaksi visual |
| JavaScript | Interaksi sisi klien dan komunikasi API |
| Node.js | Runtime JavaScript sisi server |
| Express.js 4 | Kerangka kerja aplikasi HTTP |
| Penyimpanan berkas JSON | Penyimpanan data aktif pada MVP saat ini |
| Chart.js | Visualisasi dashboard dan analitik |
| Node.js Test Runner | Pengujian otomatis aplikasi dan chatbot |

### Catatan Database

Aplikasi saat ini menggunakan **penyimpanan berkas JSON** (`storage/db.json`) sebagai mekanisme penyimpanan data yang aktif. Repository juga menyertakan `database/power_gym_fitness.sql` sebagai skema MySQL dan referensi migrasi.

**MySQL belum terhubung sebagai database aktif aplikasi.** Migrasi database masih diperlukan sebelum aplikasi dapat disebut menggunakan MySQL sebagai basis data operasional.

## Alur Kerja Aplikasi

```mermaid
flowchart TD
    A[Admin membuka aplikasi web] --> B[Login admin]
    B --> C[Dashboard membership]
    C --> D[Melihat data member]
    C --> E[Mendaftarkan member baru]
    C --> F[Mencari atau menyaring member]
    D --> G[Melihat, mengubah, memperpanjang, atau menghapus data]
    E --> H[Validasi input member]
    F --> I[Menemukan data yang sesuai]
    G --> J[Backend memproses permintaan]
    H --> J
    I --> J
    J --> K[Menyimpan atau mengambil data dari penyimpanan JSON]
    K --> L[Hasil dikirim ke antarmuka admin]
```

Secara umum, frontend mengirim permintaan ke backend melalui endpoint HTTP. Backend memvalidasi permintaan, menjalankan operasi membership yang diperlukan, membaca atau memperbarui data JSON, lalu mengirimkan respons untuk ditampilkan pada antarmuka.

## Struktur Repository

```text
power-gym-fitness/
├── public/
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   └── assets/
│       └── images/
│           ├── branding/
│           └── gym/
├── src/
│   ├── server.js
│   └── chatbot.js
├── database/
│   └── power_gym_fitness.sql
├── docs/
│   ├── CSV-REPORTS.md
│   ├── DEPLOYMENT.md
│   └── TESTING.md
├── storage/
│   └── db.json
├── tests/
│   ├── app.test.js
│   └── chatbot.test.js
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

## Panduan Instalasi dan Menjalankan Aplikasi

### Persyaratan

- Node.js versi 20 atau lebih baru.
- npm.
- Browser web modern.

### 1. Clone Repository

```bash
git clone <repository-url>
cd power-gym-fitness
```

Ganti `<repository-url>` dengan URL repository Git proyek.

### 2. Instal Dependensi

```bash
npm install
```

### 3. Konfigurasi Environment Variable

Buat berkas `.env` berdasarkan berkas contoh:

```bash
cp .env.example .env
```

Periksa variabel yang tersedia dan atur kredensial admin sebelum menggunakan aplikasi. Jangan mengunggah `.env` atau kredensial asli ke repository publik.

Server membaca environment variable dari lingkungan runtime. Jika konfigurasi lokal tidak memuat `.env` secara otomatis, ekspor variabel melalui terminal atau gunakan pemuat environment variable.

Variabel konfigurasi yang umum digunakan:

| Variabel | Kegunaan |
|---|---|
| `NODE_ENV` | Lingkungan runtime |
| `HOST` | Alamat bind server |
| `PORT` | Port server; nilai bawaan `4177` |
| `ADMIN_USERNAME` | Pengaturan username admin |
| `ADMIN_PASSWORD` | Pengaturan password admin |
| `DB_FILE` | Lokasi opsional berkas database JSON |

### 4. Jalankan Aplikasi

```bash
npm start
```

Untuk menjalankan mode pengembangan dengan Node.js watch mode:

```bash
npm run dev
```

Buka alamat berikut pada browser:

```text
http://localhost:4177
```

### 5. Jalankan Pengujian Otomatis

```bash
npm test
```

Pengujian otomatis mencakup perilaku utama server, autentikasi, operasi membership, pencarian, analitik, pengaturan, dan respons chatbot.

## Data Demo dan Keamanan Akun

Repository menyertakan contoh data member sintetis untuk pengembangan dan demonstrasi. Data tersebut tidak dimaksudkan sebagai representasi pelanggan nyata.

Konfigurasi demo lokal awal pada proyek menggunakan:

- Username: `admin`
- Password: `powergym2026`

Gunakan kredensial demo hanya pada lingkungan pengembangan lokal. **Ganti kredensial admin sebelum deployment**, dan jangan pernah mempublikasikan kredensial produksi dalam source code, README, tangkapan layar, atau repository publik.

## Ringkasan API

Endpoint berikut diimplementasikan oleh aplikasi. Endpoint admin yang dilindungi memerlukan sesi autentikasi. Permintaan yang mengubah data memerlukan `X-CSRF-Token` yang valid.

| Metode | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/api/health` | Memeriksa status aplikasi |
| `POST` | `/api/auth/login` | Login admin |
| `POST` | `/api/auth/logout` | Logout admin |
| `GET` | `/api/me` | Mengambil sesi admin saat ini |
| `POST` | `/api/chat` | Mengirim pertanyaan ke chatbot |
| `GET` | `/api/public/packages` | Mengambil paket membership publik |
| `GET` | `/api/members` | Menampilkan, mencari, dan menyaring member |
| `GET` | `/api/members/:id` | Mengambil data member |
| `POST` | `/api/members` | Menambahkan member |
| `PUT` | `/api/members/:id` | Memperbarui data member |
| `POST` | `/api/members/:id/renew` | Memperpanjang membership |
| `DELETE` | `/api/members/:id` | Menghapus data member |
| `GET` | `/api/analytics/summary` | Mengambil ringkasan analitik membership |
| `GET` / `PUT` | `/api/settings` | Membaca atau memperbarui pengaturan gym |

Lihat source code pada `src/server.js` untuk mengetahui parameter permintaan dan detail respons.

## Catatan Deployment

Untuk deployment ke layanan hosting:

1. Unggah proyek ke repository Git.
2. Buat layanan web Node.js pada platform hosting yang kompatibel.
3. Atur perintah start menjadi `npm start`.
4. Konfigurasikan `NODE_ENV=production`, `HOST=0.0.0.0`, dan kredensial admin yang kuat.
5. Siapkan penyimpanan persisten dan atur `DB_FILE` ke lokasi pada volume yang terpasang.
6. Deploy aplikasi dan periksa endpoint `/api/health`.
7. Uji login admin serta alur tambah, ubah, cari, dan hapus membership.
8. Jalankan `npm test` sebelum deployment.

**Peringatan terkait persistensi data:** Karena MVP saat ini menyimpan data dalam berkas JSON, layanan hosting harus menyediakan disk atau volume persisten dan aplikasi harus menulis data ke lokasi tersebut. Tanpa penyimpanan persisten, data member dapat hilang ketika instance diganti atau aplikasi di-deploy ulang.

Penyimpanan JSON sesuai untuk kebutuhan MVP/demonstrasi ini. Untuk penggunaan multi-instance atau beban transaksi yang lebih tinggi, aplikasi perlu dimigrasikan ke database terkelola dan penyimpanan sesi terpusat. Berkas SQL MySQL yang disertakan merupakan referensi migrasi, bukan koneksi database aktif.

Dokumentasi lebih lanjut: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Dokumentasi Pengujian

Cakupan pengujian meliputi:

- Pemeriksaan kesehatan aplikasi dan proteksi autentikasi.
- Login, sesi, validasi CSRF, dan logout.
- Data contoh member.
- Pencarian berdasarkan nama dan ID member.
- Filter membership dan validasi input.
- Alur tambah, lihat, ubah, perpanjang, dan hapus data.
- Analitik harian, mingguan, dan rentang waktu khusus.
- Pengaturan informasi gym.
- Respons chatbot untuk pertanyaan harga membership, kontak, jam operasional, lokasi, fasilitas, dan pertanyaan yang tidak dikenali.

Dokumentasi lebih lanjut: [`docs/TESTING.md`](docs/TESTING.md).

## Tim Pengembang — A26-CS202

| Nama | Learning Path | Fokus / Tanggung Jawab |
|---|---|---|
| Dwirizki Adithya Putra | Full-Stack (FS) | Pengembangan backend dan frontend aplikasi membership |
| Yohanes Evan Baswara | Full-Stack (FS) | Pengembangan backend dan frontend aplikasi membership |
| Chatarina Giftadiyana | Data Science (DS) | Data membership, pencarian, dan analitik |
| Nayla Cahaya Zahira | Data Science (DS) | Data membership, pencarian, dan analitik |
| Nayla Saskia Zallianti | Artificial Intelligence / Engineering (AE) | Antarmuka, dokumentasi, dan fitur chatbot |
| Azzah Fauziya Kamila | Artificial Intelligence / Engineering (AE) | Antarmuka, dokumentasi, dan fitur chatbot |

*Komposisi tim dan learning path mengacu pada Project Plan ASAH 2026 Tim A26-CS202.*

## Apresiasi

Proyek ini dikembangkan sebagai bagian dari **Capstone Project ASAH 2026**, dipimpin oleh **Dicoding** dan didukung oleh **GoTo**, dengan mitra UMKM **Power Gym and Fitness**.

Tim menyampaikan terima kasih kepada mentor program, mitra proyek, serta seluruh pihak yang telah memberikan masukan selama proses perencanaan, pengembangan, pengujian, dan demonstrasi.

---

<p align="center">
  <strong>POWER GYM & FITNESS</strong><br>
  <em>Train Hard. Stay Strong.</em><br><br>
  ASAH 2026 · Capstone Tim A26-CS202
</p>
