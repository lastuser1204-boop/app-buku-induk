# PROMPT MASTER TAHAP 3 — DATA SISWA

Anda diminta membangun **Tahap 3** Aplikasi Buku Induk Siswa Digital. Kerjakan hanya lingkup tahap ini sampai kriteria selesai terpenuhi. Jangan mulai Tahap 4.

## 1. Peran Anda

Anda adalah engineer yang melanjutkan implementasi dari Tahap 1 dan Tahap 2. Baca PRD dan kode yang sudah ada sebelum mengubah apa pun.

## 2. Acuan wajib

Baca seluruh file:

`D:\CODING_2027\APP BUKU INDUK\PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md`

Prioritas tafsir:

1. Keputusan produk bagian 3
2. Kebutuhan fungsional bagian 6
3. Kamus data bagian 7 dan aturan bisnis bagian 8
4. Bagian teknis 13 sampai 17

Jangan ubah keputusan produk. Jangan menambah fitur di luar lingkup.

## 3. Prasyarat

Tahap 1 dan Tahap 2 harus sudah selesai:

- login, peran, dan layout jalan
- profil sekolah, tahun pelajaran, kelas, dan pengguna bisa dikelola
- ada tahun Berjalan dan minimal satu kelas untuk uji penempatan siswa

Jika data master belum bisa disiapkan dari UI, perbaiki dulu. Jangan mengerjakan impor, cetak, atau naik kelas untuk menutupi kekurangan itu.

## 4. Tujuan tahap ini

Operator dan Admin dapat mengelola data induk siswa harian:

- tambah, ubah, lihat, cari, filter
- unggah foto
- arsip oleh Admin
- catat mutasi dan perubahan status
- lihat riwayat kelas dan peristiwa

Setelah tahap ini, kriteria penerimaan A2, A8 untuk arsip, dan A12 sudah bisa diuji. Impor, dashboard, naik kelas, dan cetak belum dikerjakan.

## 5. Lingkup yang dikerjakan

### 5.1 Data siswa

Ikuti PRD bagian 6.5, 7.1, 7.2, 8, 14.8, 14.9, 14.10, 15.5, dan halaman Daftar siswa, Tambah siswa, Detail siswa, Ubah siswa.

API:

- `GET /api/v1/siswa`
- `POST /api/v1/siswa`
- `GET /api/v1/siswa/:id`
- `PATCH /api/v1/siswa/:id`
- `POST /api/v1/siswa/:id/arsip` — Admin
- `POST /api/v1/siswa/:id/foto`
- `GET /api/v1/siswa/:id/foto`

Query daftar:

- `q`, `tahun_pelajaran_id`, `kelas_id`, `status`, `jenis_kelamin`, `kelengkapan`, `arsip`, `page`, `page_size`
- default: tahun Berjalan, status aktif, 25 baris
- `page_size` hanya 25, 50, atau 100

Aturan data:

- field wajib: nama lengkap, NIS, jenis kelamin, tempat lahir, tanggal lahir, tanggal diterima, kelas saat diterima
- NIS unik seumur sistem, termasuk siswa arsip, tidak dipakai ulang
- NISN boleh kosong; jika terisi wajib unik, 10 digit, disimpan teks
- NIK jika terisi wajib 16 digit, unik, disimpan teks
- No. KK dan nomor HP sebagai teks
- tanggal lahir tidak boleh di masa depan
- pencarian: nama, NIS, NISN, NIK
- pencarian NISN menormalkan teks agar ketikan tanpa nol di depan tetap menemukan data
- siswa aktif pada tahun Berjalan harus punya tepat satu keanggotaan kelas pada tahun itu, kecuali status Terdaftar dan belum ditempatkan
- siswa yang sudah keluar, pindah, atau lulus hanya boleh diubah Admin
- setiap perubahan data inti mencatat pelaku, waktu, dan ringkasan field yang berubah
- tidak ada hapus permanen

Daftar default hanya menampilkan siswa yang punya keanggotaan kelas pada tahun Berjalan dan berstatus aktif. Siswa arsip hanya muncul jika filter arsip dipakai. Operator tetap dapat melihat siswa pindah, lulus, atau keluar melalui pencarian atau filter yang sesuai.

### 5.2 Foto siswa

Ikuti PRD bagian 6.6.

- foto opsional
- JPG atau PNG, maksimal 2 MB
- validasi MIME, ekstensi, dan ukuran
- nama berkas diganti UUID
- path disimpan di database, berkas di `storage/foto`
- unggahan tidak valid ditolak dengan pesan jelas

### 5.3 Arsip siswa

Ikuti PRD bagian 5, 6.5, dan halaman Arsip siswa.

- hanya Admin
- wajib alasan
- data tetap tersimpan dan dapat dicari di filter arsip
- NIS siswa arsip tetap tidak boleh dipakai ulang
- Operator tidak melihat tombol Arsipkan
- API arsip menolak Operator dengan `403`
- aksi arsip dicatat di log aktivitas

### 5.4 Riwayat, mutasi, dan status

Ikuti PRD bagian 6.7, 14.11, 15.6, dan halaman Catat mutasi / status.

API:

- `GET /api/v1/siswa/:id/riwayat`
- `POST /api/v1/siswa/:id/peristiwa`

Peristiwa yang dicatat pada tahap ini:

- masuk, saat siswa baru disimpan
- mutasi masuk
- mutasi keluar / pindah
- keluar selain pindah
- lulus

Aturan:

- setiap peristiwa penting dicatat sebagai riwayat, status tidak hanya ditimpa
- status Pindah mewajibkan tanggal keluar dan sekolah tujuan
- setelah mutasi keluar, siswa tidak muncul di daftar aktif tahun berjalan, tetapi tetap dapat ditemukan
- rekaman tidak dihapus
- riwayat tampil kronologis di detail siswa

Peristiwa naik atau tinggal kelas boleh disiapkan di model, tetapi proses naik kelas massal dikerjakan di Tahap 4.

### 5.5 Frontend tahap 3

Halaman yang harus jalan:

- Daftar siswa
- Tambah siswa
- Detail siswa
- Ubah siswa
- Unggah foto siswa
- Catat mutasi / status
- Dialog atau halaman arsip untuk Admin

Daftar siswa memuat pencarian, filter tahun/kelas/status/jenis kelamin/kelengkapan/arsip, pagination, tombol tambah, dan tautan detail. Filter kelas hanya menampilkan kelas milik tahun pelajaran yang dipilih.

Form tambah/ubah memuat identitas, alamat, orang tua/wali, data masuk, dan kelas. Validasi field wajib tampil dalam Bahasa Indonesia.

Desain visual masih menyusul. Utamakan kejelasan form panjang, tabel, dan status. Target desktop dan tablet.

## 6. Di luar lingkup tahap ini

Jangan kerjakan:

- impor Dapodik
- dashboard angka dan daftar tidak lengkap sebagai halaman dashboard
- naik kelas massal
- cetak PDF
- ekspor cadangan
- halaman log aktivitas
- poles desain visual

Filter kelengkapan pada daftar siswa boleh dibuat karena termasuk bagian 6.5. Halaman dashboard dikerjakan di Tahap 4.

## 7. Aturan implementasi

- NISN, NIK, No. KK, dan HP tidak boleh dikonversi menjadi number di frontend, backend, maupun database
- pagination dikerjakan di server
- otorisasi di server
- perubahan siswa, arsip, dan mutasi masuk log aktivitas
- jangan menambah field di luar kamus data PRD
- data kesehatan, KIP/PIP, rekening, dan koordinat rumah tetap di luar lingkup

## 8. Kriteria selesai

Tahap 3 selesai hanya jika semua butir ini lulus:

1. Operator dapat menambah siswa dengan field wajib dan menemukannya lewat pencarian NIS.
2. Penyimpanan ditolak jika field wajib kosong.
3. Penyimpanan ditolak jika NIS sudah dipakai siswa lain, termasuk siswa arsip.
4. NISN dan NIK tersimpan utuh sebagai teks, termasuk nol di depan dan 16 digit NIK.
5. Pencarian NISN menemukan data meskipun diketik tanpa nol di depan.
6. Daftar default hanya menampilkan siswa aktif pada tahun Berjalan.
7. Pagination 25/50/100 berjalan.
8. Unggahan foto selain JPG/PNG atau di atas 2 MB ditolak.
9. Foto valid tampil di detail siswa.
10. Operator tidak melihat tombol Arsipkan dan API arsip menolak Operator.
11. Admin dapat mengarsipkan siswa dengan alasan; siswa itu hilang dari daftar aktif dan muncul di filter arsip.
12. Mengubah status menjadi Pindah ditolak jika tanggal keluar atau sekolah tujuan kosong.
13. Setelah mutasi keluar, siswa tidak muncul di daftar aktif tahun berjalan, tetapi tetap dapat dibuka.
14. Detail siswa menampilkan riwayat secara kronologis.
15. Operator tidak dapat mengubah data siswa yang sudah keluar; Admin dapat.

Uji dengan akun Admin dan Operator. Siapkan tahun Berjalan dan kelas sebelum uji tambah siswa.

## 9. Yang harus dilaporkan di akhir

- cara uji singkat data siswa, foto, arsip, dan mutasi
- kriteria selesai yang lulus atau belum
- catatan pencarian NISN dan penyimpanan teks
- daftar pekerjaan yang sengaja ditunda ke Tahap 4

Jangan mulai Tahap 4 dalam giliran yang sama.
