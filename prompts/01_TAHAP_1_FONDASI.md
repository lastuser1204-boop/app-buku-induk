# PROMPT MASTER TAHAP 1 — FONDASI

Anda diminta membangun **Tahap 1** Aplikasi Buku Induk Siswa Digital. Kerjakan hanya lingkup tahap ini sampai kriteria selesai terpenuhi. Jangan mulai Tahap 2.

## 1. Peran Anda

Anda adalah engineer yang mengimplementasikan fondasi aplikasi sesuai PRD. Baca dokumen acuan secara lengkap sebelum menulis kode.

## 2. Acuan wajib

Baca seluruh file:

`D:\CODING_2027\APP BUKU INDUK\PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md`

Prioritas tafsir:

1. Keputusan produk bagian 3
2. Kebutuhan fungsional bagian 6
3. Bagian teknis 13 sampai 17

Jangan ubah keputusan produk. Jangan menambah fitur di luar lingkup.

## 3. Tujuan tahap ini

Menyiapkan kerangka aplikasi yang bisa dijalankan:

- struktur project frontend + backend
- PostgreSQL + Prisma dengan seluruh tabel PRD bagian 14
- autentikasi, instalasi Admin awal, sesi, dan guard peran
- kerangka antarmuka dan routing

Setelah tahap ini, Admin awal dapat dibuat, login, dan masuk ke kerangka aplikasi. Modul bisnis belum dikerjakan.

## 4. Prasyarat

Folder proyek saat ini hanya berisi dokumen PRD. Belum ada kode aplikasi.

Siapkan lingkungan development:

- Node.js 20 LTS
- PostgreSQL 16
- npm

Jika PostgreSQL belum tersedia di mesin, sediakan cara menjalankan database untuk development, misalnya Docker Compose, lalu dokumentasikan di README. Jangan mengganti PostgreSQL dengan SQLite atau database lain.

## 5. Lingkup yang dikerjakan

### 5.1 Struktur project

Buat struktur sesuai PRD bagian 17, dengan penyesuaian nama folder seperlunya selama pemisahan modul tetap jelas.

Minimal harus ada:

- `frontend/` — React 18 + Vite + Tailwind CSS + TypeScript
- `backend/` — Node.js 20 + NestJS + TypeScript
- `backend/prisma/` — schema dan migrasi
- `backend/storage/` — folder berkas, diabaikan git kecuali penanda folder
- `README.md` — cara instalasi dan menjalankan development
- `.gitignore` — abaikan `node_modules`, `.env`, dan isi `storage/`

Salin PRD v1.2 ke `docs/` jika struktur bagian 17 diikuti.

### 5.2 Tech stack yang dikunci

Ikuti PRD bagian 13. Jangan mengganti kerangka utama.

Frontend:

- React 18, Vite, Tailwind CSS, TypeScript
- React Router
- TanStack Query + Axios dengan `withCredentials`
- React Hook Form + Zod

Backend:

- NestJS, prefix API `/api/v1`
- Prisma + PostgreSQL 16
- JWT pada cookie HttpOnly + bcrypt
- `class-validator`, `class-transformer`
- `helmet`, `cookie-parser`, `@nestjs/throttler`
- `@nestjs/config`

Library Excel, CSV, dan PDF **boleh dipasang belakangan**. Pada tahap ini cukup fondasi auth, database, dan kerangka aplikasi.

### 5.3 Database

Buat schema Prisma dan migrasi untuk **seluruh tabel** PRD bagian 14.3 sampai 14.17:

- `instalasi`
- `sekolah`
- `pengguna`
- `tahun_pelajaran`
- `kelas`
- `siswa`
- `orang_tua_wali`
- `keanggotaan_kelas`
- `peristiwa_siswa`
- `proses_naik_kelas`
- `proses_naik_kelas_item`
- `impor_sesi`
- `log_impor`
- `log_impor_baris`
- `log_aktivitas`

Wajib dipenuhi:

- UUID sebagai primary key, kecuali tabel yang PRD tetapkan `SMALLINT`
- NISN, NIK, No. KK, dan nomor telepon sebagai teks/`VARCHAR`
- unique NIS
- unique index parsial untuk NISN dan NIK yang terisi
- unique index parsial agar hanya satu tahun pelajaran berstatus `Berjalan`
- `UNIQUE (tahun_pelajaran_id, nama_rombel)`
- `UNIQUE (siswa_id, tahun_pelajaran_id)` pada keanggotaan kelas
- relasi `ON DELETE RESTRICT` untuk data arsip
- tidak ada endpoint hapus siswa, riwayat, atau log

Tabel boleh dibuat sekarang meskipun modulnya baru dikerjakan di tahap berikutnya. Jangan membuat API atau halaman modul bisnis pada tahap ini.

Seed development:

- baris `instalasi` awal dengan `admin_awal_dibuat = false`
- baris `sekolah` kosong atau placeholder yang masih membuat cetak ditolak nanti, sesuai PRD: profil boleh kosong sebelum pengisian pertama

Jangan membuat kata sandi Admin bawaan.

### 5.4 Autentikasi dan instalasi

Implementasikan API PRD bagian 15.1:

- `GET /api/v1/setup/status`
- `POST /api/v1/setup/admin-awal`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/ganti-password`

Aturan PRD bagian 6.1 wajib jalan:

- instalasi baru tidak bisa dipakai sebelum Admin awal dibuat
- `POST /setup/admin-awal` ditolak jika Admin sudah ada
- kata sandi minimal 8 karakter, disimpan hash bcrypt
- sesi berakhir setelah 8 jam tidak aktif, atau saat logout
- 5 kali gagal login berturut-turut mengunci akun 15 menit
- akun nonaktif tidak dapat login
- setelah reset, pengguna wajib ganti kata sandi; field `wajib_ganti_password` harus dihormati
- login berhasil dan gagal dicatat di `log_aktivitas`
- cookie sesi HttpOnly
- endpoint data selain setup dan login menolak permintaan tanpa sesi dengan `401`

Siapkan juga `backend/scripts/pulihkan-admin.ts` sesuai PRD: prosedur server untuk pemulihan Admin, dicatat di log. Jangan membuat halaman publik untuk pemulihan Admin.

### 5.5 Guard peran dan kerangka backend

Siapkan fondasi bersama:

- Guard JWT/sesi
- Guard peran Admin dan Operator
- decorator peran
- filter error dengan pesan Bahasa Indonesia
- format error PRD bagian 15.13: `400`, `401`, `403`, `404`, `409`

Modul NestJS boleh dibuat sebagai kerangka kosong untuk tahap berikutnya, tetapi **jangan** mengimplementasikan CRUD sekolah, tahun, kelas, siswa, impor, cetak, dashboard, ekspor, atau kelola pengguna pada tahap ini.

### 5.6 Frontend tahap 1

Halaman yang harus jalan:

- Instalasi Admin awal
- Login
- Ganti kata sandi
- Kerangka setelah login: layout, menu sesuai peran, halaman sambutan sementara
- Akses ditolak
- Tidak ditemukan

Aturan UI tahap ini:

- Desain visual menyusul. Jangan menunggu mockup.
- Pakai antarmuka fungsional: Bahasa Indonesia, layout jelas, form berlabel, kontras cukup, bisa dipakai di desktop dan tablet.
- Pengguna tanpa sesi yang membuka halaman dalam diarahkan ke login.
- Jika Admin awal belum ada, arahkan ke instalasi.
- Jika `wajib_ganti_password = true`, paksa ke halaman ganti kata sandi.
- Menu Operator tidak menampilkan menu Admin. Ini pelengkap; pemeriksaan tetap di server.
- Halaman modul yang belum dikerjakan tidak perlu dibuat. Menu boleh menampilkan item nonaktif atau disembunyikan sampai tahap berikutnya, asalkan tidak membuat fitur palsu.

Vite mem-proxy `/api/v1` ke NestJS pada development.

## 6. Di luar lingkup tahap ini

Jangan kerjakan:

- profil sekolah, unggah logo
- tahun pelajaran dan kelas
- data siswa, foto, arsip, mutasi
- impor Dapodik
- naik kelas
- dashboard angka
- cetak PDF
- ekspor cadangan
- kelola pengguna oleh Admin
- halaman log aktivitas
- poles desain visual, tema merek, atau mockup

## 7. Aturan implementasi

- TypeScript di frontend dan backend
- zona waktu tampilan Asia/Jakarta
- rahasia, URL database, dan path unggahan dari environment
- jangan commit `.env`
- otorisasi di server
- pesan validasi dan error dalam Bahasa Indonesia
- ikuti acceptance criteria bagian 6.1 sejauh lingkup tahap ini

## 8. Kriteria selesai

Tahap 1 selesai hanya jika semua butir ini lulus:

1. `frontend` dan `backend` bisa dijalankan mengikuti README.
2. Migrasi Prisma membuat seluruh tabel PRD bagian 14.
3. Instalasi baru menampilkan halaman pembuatan Admin awal, bukan login.
4. Setelah Admin awal dibuat, instalasi tidak bisa diulang dari API.
5. Admin awal bisa login dan logout.
6. Pengguna tanpa sesi yang membuka halaman dalam diarahkan ke login.
7. Login gagal 5 kali mengunci akun 15 menit.
8. Kata sandi tersimpan sebagai hash, tidak pernah dikembalikan API.
9. `GET /auth/me` mengembalikan profil pengguna yang sedang login.
10. README menjelaskan cara menyalakan database, migrasi, backend, dan frontend.

Uji sendiri alur instalasi dan login sebelum menyatakan tahap ini selesai. Perbaiki error yang muncul.

## 9. Yang harus dilaporkan di akhir

- cara menjalankan aplikasi
- akun uji yang dibuat saat pengujian, jika ada
- kriteria selesai yang lulus atau belum
- catatan lingkungan, misalnya Docker atau PostgreSQL lokal
- daftar pekerjaan yang sengaja ditunda ke Tahap 2

Jangan mulai Tahap 2 dalam giliran yang sama.
