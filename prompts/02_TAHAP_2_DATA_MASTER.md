# PROMPT MASTER TAHAP 2 — DATA MASTER

Anda diminta membangun **Tahap 2** Aplikasi Buku Induk Siswa Digital. Kerjakan hanya lingkup tahap ini sampai kriteria selesai terpenuhi. Jangan mulai Tahap 3.

## 1. Peran Anda

Anda adalah engineer yang melanjutkan implementasi dari fondasi Tahap 1. Baca PRD dan kode yang sudah ada sebelum mengubah apa pun.

## 2. Acuan wajib

Baca seluruh file:

`D:\CODING_2027\APP BUKU INDUK\PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md`

Prioritas tafsir:

1. Keputusan produk bagian 3
2. Kebutuhan fungsional bagian 6
3. Bagian teknis 13 sampai 17

Jangan ubah keputusan produk. Jangan menambah fitur di luar lingkup.

## 3. Prasyarat

Tahap 1 harus sudah selesai:

- project frontend + backend jalan
- seluruh tabel database sudah ada
- Admin awal bisa dibuat, login, logout, dan ganti kata sandi
- guard sesi dan peran sudah ada

Jika fondasi belum jalan, perbaiki dulu seperlunya agar Tahap 2 bisa dikerjakan. Jangan merombak arsitektur yang sudah dikunci.

## 4. Tujuan tahap ini

Admin dapat menyiapkan data master sekolah sebelum data siswa dikelola:

- profil sekolah
- tahun pelajaran
- kelas/rombel
- akun Operator

Setelah tahap ini, sekolah punya identitas cetak, satu tahun Berjalan, rombel, dan akun Operator. Modul siswa belum dikerjakan.

## 5. Lingkup yang dikerjakan

### 5.1 Profil sekolah

Ikuti PRD bagian 6.2, 14.4, 15.2, dan halaman Profil sekolah di bagian 16.

API:

- `GET /api/v1/sekolah` — Sesi
- `PUT /api/v1/sekolah` — Admin
- `POST /api/v1/sekolah/logo` — Admin

Aturan:

- field wajib: nama sekolah, NPSN, alamat, kabupaten/kota, provinsi, nama kepala sekolah
- field opsional: NIP kepala sekolah, telepon, email, logo, jenjang
- logo JPG atau PNG, maksimal 2 MB
- validasi MIME, ekstensi, dan ukuran
- nama berkas unggahan diganti UUID
- Operator boleh membaca profil, tidak boleh mengubah
- perubahan profil dicatat di log aktivitas

Halaman Profil sekolah hanya untuk Admin. Operator yang membuka halaman itu mendapat penolakan akses.

Siapkan validasi cetak untuk tahap berikutnya: cetak akan ditolak jika nama sekolah atau nama kepala sekolah kosong. Endpoint cetak belum dibuat sekarang.

### 5.2 Tahun pelajaran

Ikuti PRD bagian 6.3, 14.6, 15.3, dan halaman Tahun pelajaran.

API:

- `GET /api/v1/tahun-pelajaran`
- `GET /api/v1/tahun-pelajaran/:id`
- `POST /api/v1/tahun-pelajaran` — Admin
- `PATCH /api/v1/tahun-pelajaran/:id` — Admin
- `POST /api/v1/tahun-pelajaran/:id/status` — Admin

Aturan:

- format nama `2026/2027`
- status: Persiapan, Berjalan, Aktif-koreksi, Ditutup
- hanya satu tahun berstatus Berjalan; percobaan membuat dua tahun Berjalan ditolak dengan `409`
- beberapa tahun boleh Aktif-koreksi bersamaan
- tahun Ditutup tidak dapat diubah sampai dibuka sebagai Aktif-koreksi
- menutup tahun ditolak jika ada proses naik kelas yang belum dikonfirmasi
- Operator boleh melihat daftar tahun, tidak boleh mengubah

### 5.3 Kelas/rombel

Ikuti PRD bagian 6.4, 14.7, 15.4, dan halaman Kelas/rombel.

API:

- `GET /api/v1/kelas` — query `tahun_pelajaran_id`
- `POST /api/v1/kelas` — Admin
- `PATCH /api/v1/kelas/:id` — Admin
- `POST /api/v1/kelas/:id/nonaktifkan` — Admin

Aturan:

- kelas dibuat per tahun pelajaran: nama rombel, tingkat, kapasitas opsional
- nama rombel unik di dalam satu tahun pelajaran
- kelas yang sudah punya siswa tidak dapat dihapus
- nonaktifkan hanya jika kelas kosong
- tidak ada hapus permanen kelas yang sudah dipakai
- filter kelas mengikuti tahun pelajaran yang dipilih

### 5.4 Manajemen pengguna

Ikuti PRD bagian 6.13, 14.5, 15.11, dan halaman Pengguna.

API:

- `GET /api/v1/pengguna` — Admin
- `POST /api/v1/pengguna` — Admin, menambah Operator
- `PATCH /api/v1/pengguna/:id` — Admin
- `POST /api/v1/pengguna/:id/nonaktifkan` — Admin
- `POST /api/v1/pengguna/:id/aktifkan` — Admin
- `POST /api/v1/pengguna/:id/reset-password` — Admin

Aturan:

- Admin menambah Operator dengan nama, username, dan kata sandi awal
- Admin mengubah nama, menonaktifkan, atau mengaktifkan kembali Operator
- akun nonaktif tidak dapat login
- reset kata sandi menandai `wajib_ganti_password`
- Admin tidak dapat menonaktifkan akun Admin terakhir yang masih aktif
- Operator yang membuka menu atau API pengguna mendapat `403` dan halaman akses ditolak
- perubahan pengguna dicatat di log aktivitas

### 5.5 Frontend tahap 2

Lengkapi layout dan menu sesuai peran.

Halaman yang harus jalan:

- Profil sekolah
- Tahun pelajaran
- Kelas/rombel
- Pengguna
- Akses ditolak untuk Operator pada halaman Admin

Menu Admin menampilkan keempat halaman itu. Menu Operator tidak menampilkan Profil sekolah, Tahun pelajaran, Kelas, atau Pengguna. Operator tetap boleh memakai data tahun dan kelas secara baca jika dibutuhkan dropdown tahap berikutnya; pada tahap ini cukup pastikan API baca tersedia.

Desain visual masih menyusul. Pertahankan antarmuka fungsional Tahap 1: Bahasa Indonesia, form berlabel, tabel sederhana, pesan error jelas.

## 6. Di luar lingkup tahap ini

Jangan kerjakan:

- data siswa, foto, arsip, mutasi, riwayat
- impor Dapodik
- naik kelas massal
- dashboard angka
- cetak PDF
- ekspor cadangan
- halaman log aktivitas
- poles desain visual

Jangan membuat data siswa dummy sebagai fitur. Data uji seperlunya untuk memastikan kelas kosong atau berisi boleh disiapkan lewat seed atau skrip development, lalu dokumentasikan.

## 7. Aturan implementasi

- pakai schema Tahap 1; ubah migrasi hanya jika ada kekurangan yang menghalangi aturan PRD
- otorisasi dicek di server
- validasi DTO di backend dan form di frontend
- pesan Bahasa Indonesia
- tanggal tampilan format Indonesia
- catat log untuk ubah profil sekolah dan ubah pengguna
- Operator tidak boleh lolos hanya karena tombol disembunyikan

## 8. Kriteria selesai

Tahap 2 selesai hanya jika semua butir ini lulus:

1. Admin dapat menyimpan profil sekolah, termasuk unggah logo JPG/PNG maksimal 2 MB.
2. Unggahan logo selain JPG/PNG atau di atas 2 MB ditolak.
3. Operator tidak dapat mengubah profil sekolah.
4. Admin dapat membuat tahun pelajaran format `2026/2027`.
5. Sistem menolak dua tahun berstatus Berjalan.
6. Admin dapat membuat kelas pada satu tahun pelajaran; nama rombel ganda di tahun yang sama ditolak.
7. Filter atau daftar kelas mengikuti tahun pelajaran yang dipilih.
8. Admin dapat membuat akun Operator, menonaktifkannya, mengaktifkannya kembali, dan mereset kata sandinya.
9. Operator yang dinonaktifkan gagal login dengan pesan akun tidak aktif.
10. Setelah reset, Operator masuk dengan kata sandi sementara lalu diminta membuat kata sandi baru.
11. Operator yang membuka halaman atau API pengguna mendapat penolakan akses.
12. Admin tidak dapat menonaktifkan akun Admin terakhir yang masih aktif.

Uji alur Admin dan Operator sebelum menyatakan tahap ini selesai.

## 9. Yang harus dilaporkan di akhir

- cara uji singkat untuk Admin dan Operator
- kriteria selesai yang lulus atau belum
- perubahan schema, jika ada
- daftar pekerjaan yang sengaja ditunda ke Tahap 3

Jangan mulai Tahap 3 dalam giliran yang sama.
