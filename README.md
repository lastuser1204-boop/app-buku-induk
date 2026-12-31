# Aplikasi Buku Induk Siswa Digital

Aplikasi web berbasis satu satuan pendidikan untuk mengelola data induk peserta didik sesuai [PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md](./PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md).

Status saat ini: **Tahap 4 — Operasional** (fondasi Tahap 1, Data Master Tahap 2, Data Siswa Tahap 3, serta Dashboard tahun Berjalan, Impor Dapodik `.xlsx`/`.csv` dengan pratinjau wajib & log unduhan, dan Naik Kelas massal khusus Admin).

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

## 8. Ringkasan Modul Tahap 3 (Data Siswa)

- **Daftar, Cari, Filter & Pagination** (`/siswa`, API `GET /api/v1/siswa`): default menampilkan siswa berstatus `Aktif` pada tahun pelajaran `Berjalan` (25 baris/halaman; pilihan `25`, `50`, `100`). Mendukung pencarian nama, NIS, NISN (termasuk normalisasi tanpa nol di depan), dan NIK, serta filter tahun pelajaran, kelas (mengikuti tahun yang dipilih), status, jenis kelamin, kelengkapan data, dan arsip.
- **Tambah & Ubah Siswa** (`/siswa/tambah`, `/siswa/:id/ubah`, API `POST /api/v1/siswa`, `PATCH /api/v1/siswa/:id`): validasi field wajib (`nama_lengkap`, `nis`, `jenis_kelamin`, `tempat_lahir`, `tanggal_lahir`, `tanggal_diterima`, `kelas_saat_diterima`), NIS unik seumur sistem termasuk arsip, NISN (10 digit), NIK (16 digit), No. KK, dan HP disimpan utuh sebagai teks. Siswa berstatus `Pindah`, `Lulus`, `Keluar`, atau `diarsipkan` hanya boleh diubah oleh Admin. Perubahan dicatat ke `log_aktivitas` bersama ringkasan field yang berubah.
- **Unggah Foto Siswa** (`/siswa/:id/foto`, API `POST/GET /api/v1/siswa/:id/foto`): opsional, format JPG/PNG maksimal 2 MB dengan validasi ekstensi, MIME, magic bytes, dan ukuran; berkas disimpan dengan nama UUID di `backend/storage/foto/`.
- **Arsip Siswa (Khusus Admin)** (dialog arsip pada daftar/detail, API `POST /api/v1/siswa/:id/arsip`): wajib alasan, menyembunyikan siswa dari daftar aktif tanpa menghapus rekaman dan tanpa mengizinkan NIS dipakai ulang. Operator tidak melihat tombol Arsipkan dan ditolak server (`403`).
- **Riwayat, Mutasi & Status** (`/siswa/:id`, `/siswa/:id/mutasi`, API `GET /api/v1/siswa/:id/riwayat`, `POST /api/v1/siswa/:id/peristiwa`): peristiwa `masuk` otomatis dibuat saat simpan siswa baru; mendukung pencatatan `mutasi_masuk`, `mutasi_keluar` (wajib tanggal keluar & sekolah tujuan), `keluar` (wajib alasan), dan `lulus` secara kronologis tanpa menghapus rekaman lama.

## 9. Ringkasan Modul Tahap 4 (Operasional)

- **Dashboard Operasional** (`/`, API `GET /api/v1/dashboard`, `GET /api/v1/dashboard/tidak-lengkap`): menampilkan jumlah siswa aktif tahun `Berjalan`, siswa baru tahun `Berjalan` (termasuk mutasi masuk), distribusi per kelas & jenis kelamin, serta peringatan data tidak lengkap (NISN, tanggal lahir, agama, nama ibu, alamat, HP orang tua/wali, foto). Siswa arsip tidak masuk hitungan dashboard aktif. Seluruh angka dapat diklik menuju daftar siswa (`/siswa`) yang sudah terfilter.
- **Impor Dapodik** (`/impor`, API `/api/v1/impor/*`, lib `exceljs` & `csv-parse`):
  - Alur wajib: unggah `.xlsx`/`.csv` -> pilih baris header (jika ada judul laporan di atasnya) -> periksa/koreksi pemetaan kolom PRD 6.10 -> lihat pratinjau wajib -> jalankan impor (`Insert` atau `Update`) -> lihat & unduh log hasil (`.xlsx` atau `.csv`).
  - NISN, NIK, No. KK, dan HP diperlakukan sebagai teks; kolom di luar PRD 6.10 (mis. KIP/PIP, rekening, lintang/bujur, kesehatan) diabaikan.
  - Opsi `buat_kelas_otomatis` hanya diizinkan untuk Admin (`403` jika Operator).
  - Impor tidak pernah menghapus siswa yang tidak ada di file dan menolak eksekusi sebelum pratinjau dilihat.
- **Naik Kelas Massal** (`/naik-kelas`, API `/api/v1/naik-kelas/*`, khusus Admin):
  - Pratinjau tidak mengubah data siswa; tingkat akhir mengikuti `jenjang` pada Profil Sekolah atau input eksplisit Admin bila jenjang kosong.
  - Mendukung ubah keputusan per siswa (`Naik`, `Tinggal`, `Lulus`, `Dikecualikan`), pemetaan rombel tujuan (satuan maupun cepat per kelas asal), konfirmasi, serta pembatalan (termasuk pembatalan hasil konfirmasi agar pasangan tahun dapat diproses ulang).
  - Riwayat kelas tahun asal tetap utuh; siswa `Lulus` tidak mendapat kelas di tahun tujuan; siswa `Tinggal` tetap di tingkat yang sama.

### File Contoh Daftar PD (100% Data Dummy)

Seluruh file contoh menggunakan **data dummy fiktif** dan tersimpan di `backend/test-fixtures/`:

- `daftar-pd-dummy-50-valid.xlsx` — 50 siswa dummy valid (termasuk 3 siswa tanpa nama ibu dan 2 tanpa agama untuk menguji peringatan data tidak lengkap, serta kolom di luar PRD 6.10 seperti `Penerima KIP`, `No. Rekening Bank`, `Lintang`, `Bujur`, `Berat Badan`).
- `daftar-pd-dummy-50-valid.csv` — versi CSV (pemisah `;`, UTF-8 BOM) dari 50 siswa dummy valid.
- `daftar-pd-dummy-dengan-error.xlsx` — memiliki 2 baris judul laporan di atas header (header ada di baris **3**), berisi baris valid, tanpa nama, tanpa NIPD, duplikat NIS dalam file, NISN pendek, NIK salah panjang, tanggal lahir rusak, dan kelas `7Z` yang belum ada.
- `daftar-pd-dummy-update.xlsx` — menguji mode `Update` pada siswa dummy pertama (memperbarui HP & alamat sementara kolom Agama kosong agar tidak menimpa data terisi bila opsi timpa kosong tidak dicentang).

Untuk membuat ulang file contoh di atas:

```bash
cd backend
npm run generate:fixtures-tahap4
```

Cara uji singkat:
1. Pastikan tahun pelajaran tujuan (mis. `2026/2027`) dan kelas (`7A`, `7B`, `8A`, `8B`, `9A`) sudah ada.
2. Masuk sebagai Operator atau Admin, buka menu **Impor Dapodik** (`/impor`).
3. Unggah `daftar-pd-dummy-50-valid.xlsx` (mode `Insert`), tinjau pratinjau, jalankan impor, lalu unduh log.
4. Unggah ulang file yang sama pada mode `Insert` -> seluruh baris eksisting dilewati tanpa menggandakan siswa.
5. Unggah `daftar-pd-dummy-dengan-error.xlsx`, klik **Jadikan Header** pada baris `#3`, lihat pratinjau -> verifikasi baris tanpa nama dan seluruh baris invalid ditolak dan muncul di log gagal.
