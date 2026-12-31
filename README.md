# Aplikasi Buku Induk Siswa Digital

Aplikasi web berbasis satu satuan pendidikan untuk mengelola data induk peserta didik sesuai [PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md](./PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md).

Status saat ini: **Tahap 2 — Data Master** (fondasi Tahap 1 ditambah pengelolaan Profil Sekolah + unggah logo, Tahun Pelajaran, Kelas/Rombel, dan Manajemen Pengguna Operator beserta penegakan peran di server & antarmuka).

## Prasyarat

- **Node.js 20 LTS** (catatan: development mesin lokal saat ini memakai Node.js `v26.13.0`; pastikan paket native `bcrypt` terpasang tanpa error atau gunakan Node.js 20 LTS bila diperlukan).
- **PostgreSQL 16** (atau **PostgreSQL 17** lokal yang kompatibel; dapat juga memakai Docker melalui `docker-compose.yml`).
- **npm**.

## Struktur Project

```text
.
├── frontend/          # React 18 + Vite + Tailwind CSS + TypeScript
├── backend/           # NestJS + Prisma + PostgreSQL + TypeScript
│   ├── prisma/        # schema.prisma, migrations/, seed.ts
│   ├── scripts/       # pulihkan-admin.ts (pemulihan Admin dari server)
│   └── storage/       # foto/, logo/, impor/, ekspor/, cetak/ (diabaikan git)
├── docs/              # Salinan PRD v1.2 dan arsip versi lama
├── prompts/           # Prompt master Tahap 1 sampai Tahap 5
└── docker-compose.yml # Opsi PostgreSQL 16 untuk development tanpa PG lokal
```

## 1. Menyiapkan Database PostgreSQL

### Opsi A — PostgreSQL 17 Lokal (Direkomendasikan bila sudah terpasang)

Pastikan layanan PostgreSQL aktif (misal `postgresql-x64-17` pada port `5432`), lalu buat role dan database development menggunakan `psql` (atau pgAdmin):

```sql
CREATE USER buku_induk WITH PASSWORD 'ganti_password_aman_lokal';
CREATE DATABASE buku_induk_dev OWNER buku_induk;
```

Jika menggunakan PowerShell:

```powershell
psql -h localhost -p 5432 -U postgres -c "CREATE USER buku_induk WITH PASSWORD 'ganti_password_aman_lokal';"
psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE buku_induk_dev OWNER buku_induk;"
```

### Opsi B — Docker Compose (PostgreSQL 16)

```bash
docker compose up -d
```

Database akan berjalan di `localhost:5432` dengan nama `buku_induk_dev` dan user `buku_induk` (ganti `POSTGRES_PASSWORD` sesuai kebutuhan).

## 2. Konfigurasi & Menjalankan Backend

1. Masuk ke folder backend dan pasang dependensi:

   ```bash
   cd backend
   npm install
   ```

2. Salin berkas environment dan isi nilainya:

   ```bash
   cp .env.example .env
   ```

   Pastikan Anda mengisi:
   - `DATABASE_URL` — contoh: `postgresql://buku_induk:ganti_password_aman_lokal@localhost:5432/buku_induk_dev?schema=public`
   - `JWT_SECRET` — string acak panjang minimal 32 karakter
   - `STORAGE_PATH` — default `./storage`
   - `FRONTEND_ORIGIN` — default `http://localhost:5173`
   - `COOKIE_SECURE` — `false` untuk HTTP lokal development, wajib `true` pada HTTPS production
   - `PORT` — default `3000`
   - `TZ` — `Asia/Jakarta`

3. Generate Prisma Client, jalankan migrasi, dan isi seed awal:

   ```bash
   npx prisma generate
   npx prisma migrate deploy
   npm run prisma:seed
   ```

   *(Untuk development saat mengubah schema, gunakan `npx prisma migrate dev`.)*

   Seed development hanya membuat:
   - Baris `instalasi` (`id = 1`, `admin_awal_dibuat = false`, `dibuat_pada = NULL`)
   - Baris `sekolah` kosong (`id = 1`) — siap diisi Admin pada Tahap 2 dan akan menolak cetak PDF bila nama sekolah atau kepala sekolah masih kosong pada Tahap 5.

   Tidak ada akun Admin atau kata sandi bawaan yang dibuat oleh seed.

4. Jalankan backend dalam mode development:

   ```bash
   npm run start:dev
   ```

   API berjalan di `http://localhost:3000/api/v1`.

## 3. Menjalankan Frontend

1. Buka terminal baru, masuk ke folder frontend, lalu pasang dependensi:

   ```bash
   cd frontend
   npm install
   ```

2. Jalankan Vite dev server:

   ```bash
   npm run dev
   ```

   Aplikasi berjalan di `http://localhost:5173`. Permintaan `/api/v1` otomatis di-proxy ke `http://localhost:3000`.

## 4. Alur Instalasi Pertama

1. Buka `http://localhost:5173` di browser.
2. Karena belum ada Admin awal (`admin_awal_dibuat = false`), aplikasi otomatis mengarahkan ke halaman **Instalasi Admin awal** (`/setup`).
3. Buat akun Admin awal (kata sandi minimal 8 karakter).
4. Setelah selesai, endpoint `POST /api/v1/setup/admin-awal` otomatis terkunci (`409`) dan pengguna diarahkan ke halaman **Login** (`/login`).
5. Sesi berakhir otomatis setelah **8 jam tidak aktif** atau saat pengguna menekan **Keluar**.
6. Akun dikunci **15 menit** setelah **5 kali gagal login** berturut-turut.

## 5. Pemulihan Akun Admin (Server Only)

Tidak ada halaman publik untuk memulihkan akun Admin. Jika Admin lupa kata sandi atau terkunci, jalankan skrip berikut langsung di server (akses shell backend):

```bash
cd backend
npm run pulihkan-admin -- --username admin
```

Skrip akan meminta kata sandi baru (minimal 8 karakter, tanpa ditampilkan di layar), atau dapat membaca dari environment `ADMIN_RECOVERY_PASSWORD` / argumen `--password` bila dijalankan otomatis. Proses ini:
- memastikan akun target berperan `Admin`,
- mengaktifkan kembali akun dan membuka kunci login,
- memperbarui hash kata sandi (bcrypt),
- mencatat aksi `pulihkan_admin` ke tabel `log_aktivitas`.

Opsional: tambahkan flag `--wajib-ganti` agar Admin diminta mengganti kata sandi lagi pada login berikutnya.

## 6. Catatan Teknis Penyimpangan Kecil dari Teks DDL PRD v1.2

Agar seed awal tidak memakai nilai placeholder palsu (seperti `"-"`), dua penyesuaian kecil diterapkan pada skema database tanpa mengubah keputusan produk Bagian 3 maupun aturan Bagian 6:

- `instalasi.dibuat_pada` bersifat nullable sampai Admin awal dibuat (`admin_awal_dibuat = true`).
- Kolom wajib profil pada tabel `sekolah` (`nama`, `npsn`, `alamat`, `kabupaten_kota`, `provinsi`, `nama_kepala_sekolah`) bersifat nullable pada level database; kewajiban pengisian divalidasi di DTO `PUT /sekolah` (Tahap 2) dan helper `SekolahService.pastikanSiapCetak()` untuk validasi cetak PDF (Tahap 5).
- Constraint `CHECK` dan partial unique index (`uq_tahun_berjalan`, `uq_siswa_nisn`, `uq_siswa_nik`, `uq_proses_naik_kelas_dikonfirmasi`) ditulis melalui raw SQL di berkas migrasi Prisma karena sintaks Prisma schema tidak mengekspresikannya secara native.

## 7. Ringkasan Modul Tahap 2 (Data Master)

- **Profil Sekolah** (`/profil-sekolah`, API `GET/PUT /api/v1/sekolah`, `GET/POST /api/v1/sekolah/logo`): Admin mengisi identitas sekolah & kepala sekolah serta mengunggah logo JPG/PNG maksimal 2 MB (nama berkas diganti UUID, validasi ekstensi, MIME, magic bytes, dan ukuran). Operator hanya dapat membaca.
- **Tahun Pelajaran** (`/tahun-pelajaran`, API `GET/POST /api/v1/tahun-pelajaran`, `GET/PATCH /api/v1/tahun-pelajaran/:id`, `POST /api/v1/tahun-pelajaran/:id/status`): format `YYYY/YYYY`, hanya satu tahun berstatus `Berjalan` (`409` bila ganda), beberapa tahun boleh `Aktif-koreksi`, tahun `Ditutup` terkunci sampai dibuka kembali sebagai `Aktif-koreksi`, dan penutupan ditolak jika ada proses naik kelas berstatus `pratinjau`.
- **Kelas / Rombel** (`/kelas`, API `GET/POST /api/v1/kelas`, `PATCH /api/v1/kelas/:id`, `POST /api/v1/kelas/:id/nonaktifkan`): unik per tahun pelajaran, filter mengikuti tahun yang dipilih (default tahun `Berjalan`), tidak ada hapus permanen, dan nonaktifkan hanya untuk kelas kosong.
- **Manajemen Pengguna** (`/pengguna`, API `/api/v1/pengguna*` khusus Admin): tambah Operator, ubah nama, nonaktifkan/aktifkan, reset kata sandi Operator (menandai `wajib_ganti_password`), serta menolak penonaktifan akun Admin terakhir yang masih aktif. Operator yang mengakses halaman atau API pengguna mendapat penolakan akses (`403` / `/akses-ditolak`).

### Data Dummy Development (Opsional)

Untuk mengisi data contoh Data Master (profil sekolah, 4 tahun pelajaran dengan seluruh status, 14 rombel, 3 akun Operator, serta 5 rekaman siswa uji minimal pada kelas `7A` dan `8A` TP `2026/2027` guna menguji aturan kelas berisi siswa tidak dapat dinonaktifkan), jalankan setelah Admin awal dibuat:

```bash
cd backend
npm run seed:dummy-tahap2
```

Skrip bersifat idempoten dan tidak mengubah akun Admin yang sudah ada. Akun Operator contoh yang dibuat:
- `operator1` / `Operator123!` (aktif)
- `operator2` / `Sementara123!` (aktif, berstatus wajib ganti kata sandi)
- `operator_nonaktif` / `Operator123!` (nonaktif)
