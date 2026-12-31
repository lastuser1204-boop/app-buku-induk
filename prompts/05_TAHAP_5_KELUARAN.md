# PROMPT MASTER TAHAP 5 — KELUARAN DAN PENERIMAAN

Anda diminta membangun **Tahap 5** Aplikasi Buku Induk Siswa Digital. Ini tahap terakhir implementasi versi awal. Selesaikan keluaran sistem, lalu uji kriteria penerimaan A1 sampai A12.

## 1. Peran Anda

Anda adalah engineer yang menyelesaikan aplikasi dari Tahap 1 sampai Tahap 4. Baca PRD dan kode yang sudah ada sebelum mengubah apa pun.

## 2. Acuan wajib

Baca seluruh file:

`D:\CODING_2027\APP BUKU INDUK\PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md`

Prioritas tafsir:

1. Keputusan produk bagian 3
2. Kebutuhan fungsional bagian 6, terutama 6.11, 6.14, dan 6.15
3. Kriteria penerimaan bagian 12
4. Bagian teknis 13 sampai 17

Jangan ubah keputusan produk. Jangan menambah fitur di luar lingkup. Jangan menambah nilai/rapor pada cetakan.

## 3. Prasyarat

Tahap 1 sampai Tahap 4 harus sudah selesai:

- login, data master, dan data siswa jalan
- impor Dapodik, dashboard, dan naik kelas jalan
- profil sekolah dapat diisi, termasuk nama sekolah dan nama kepala sekolah

Jika prasyarat belum lulus, perbaiki dulu kekurangan yang menghalangi cetak, ekspor, atau uji penerimaan.

## 4. Tujuan tahap ini

Sistem menghasilkan keluaran arsip dan cadangan, lalu lulus uji penerimaan versi awal:

- cetak Buku Induk PDF per siswa dan batch
- ekspor penuh Excel/CSV untuk Admin
- halaman log aktivitas
- uji A1 sampai A12
- rapikan README instalasi dan pemakaian

Desain visual masih menyusul. Tahap ini mengutamakan kelengkapan fungsi, kebenaran data, dan kriteria penerimaan.

## 5. Lingkup yang dikerjakan

### 5.1 Cetak Buku Induk

Ikuti PRD bagian 6.2, 6.6, 6.11, 15.9, dan halaman Cetak Buku Induk.

Pasang library yang dikunci: `puppeteer`. Dokumentasikan kebutuhan Chromium di README.

API:

- `POST /api/v1/cetak/siswa/:id`
- `POST /api/v1/cetak/batch`

Aturan:

- Operator dan Admin boleh mencetak
- PDF ditolak dengan pesan jelas jika nama sekolah atau nama kepala sekolah kosong
- query atau opsi `sertakan_foto` default true
- jika foto ada dan opsi aktif, PDF menampilkan foto itu
- jika foto tidak ada, tampilkan kotak pasfoto kosong
- cetak batch mengikuti filter aktif
- pengguna melihat jumlah siswa sebelum mengunduh PDF
- batch digabung menjadi satu PDF
- satu siswa dapat memakai lebih dari satu halaman
- nomor halaman berlanjut pada cetak batch
- urutan batch: NIS atau nama, sesuai pilihan pengguna
- tanggal cetak format Indonesia
- nilai per semester tidak dicetak

Setiap lembar siswa wajib memuat:

- header: logo jika ada, nama sekolah, NPSN, alamat, judul Buku Induk Siswa
- identitas: NIS, NISN, NIK, nama lengkap, jenis kelamin, tempat dan tanggal lahir, agama, kewarganegaraan, anak ke, alamat, pasfoto jika opsi aktif
- orang tua/wali: nama, pendidikan, pekerjaan, penghasilan, NIK jika ada, nomor HP
- riwayat masuk: tanggal diterima, kelas saat diterima, sekolah asal, nomor ijazah/surat jika ada
- riwayat kelas per tahun pelajaran
- mutasi atau kelulusan: tanggal, alasan, sekolah tujuan atau nomor ijazah jika ada
- kaki halaman: nomor halaman, tanggal cetak, nama kepala sekolah

Format visual cetakan boleh sederhana dan rapi. Tidak wajib identik dengan blanko dinas. Bagian esensial di atas wajib ada.

Siswa pindah, lulus, keluar, atau arsip tetap dapat dicetak.

Target performa PRD: cetak batch 40 siswa kurang dari 20 detik pada lingkungan uji. Jalankan uji yang memungkinkan, lalu catat hasilnya.

### 5.2 Ekspor dan cadangan

Ikuti PRD bagian 6.14 dan 15.12.

API:

- `POST /api/v1/ekspor` — Admin

Aturan:

- hanya Admin
- ekspor seluruh data siswa, orang tua, riwayat, kelas, dan tahun pelajaran ke Excel atau CSV
- sertakan siswa arsip
- NISN, NIK, dan nomor HP ditulis sebagai teks
- jumlah baris siswa sama dengan jumlah rekaman di sistem, termasuk arsip
- setiap ekspor dicatat di log aktivitas
- Operator yang mencoba ekspor mendapat `403`

Halaman Ekspor cadangan hanya untuk Admin. Pengguna memilih Excel atau CSV, melihat konfirmasi bahwa arsip ikut diekspor, lalu mengunduh file.

### 5.3 Log aktivitas

Ikuti PRD bagian 6.15 dan 15.12.

API:

- `GET /api/v1/log-aktivitas` — Admin

Yang harus sudah tercatat dari tahap-tahap sebelumnya, dan dilengkapi jika ada yang terlewat:

- login gagal/berhasil
- tambah/ubah siswa
- arsip
- mutasi
- impor
- naik kelas
- ekspor
- ubah pengguna
- ubah profil sekolah

Aturan:

- hanya Admin yang melihat log
- log hanya baca
- tidak ada endpoint ubah atau hapus log
- halaman log memuat tabel, filter waktu/aksi/pengguna

### 5.4 Penyelesaian aplikasi

Lengkapi yang masih bolong jika menghalangi penerimaan:

- menu sesuai peran untuk semua halaman bagian 16
- halaman akses ditolak dan tidak ditemukan
- README: instalasi, environment, migrasi, menjalankan development, Chromium untuk PDF, prosedur pemulihan Admin, lokasi `storage/`
- pastikan folder `storage/` untuk foto, logo, impor, ekspor, dan cetak dipakai sesuai kebutuhan
- periksa otorisasi Operator pada arsip, ekspor, pengguna, tahun pelajaran, kelas, naik kelas, dan log

Jangan menambah fitur baru di luar PRD saat merapikan.

### 5.5 Uji penerimaan A1 sampai A12

Jalankan uji nyata, bukan hanya membaca kode. Catat lulus atau gagal untuk setiap butir:

| ID | Kriteria penerimaan |
| --- | --- |
| A1 | Admin awal dapat dibuat, login, dan membuat akun Operator. |
| A2 | Operator dapat menambah siswa dengan field wajib dan menemukannya lewat pencarian NIS. |
| A3 | Operator dapat mengimpor file Daftar PD contoh, melihat pratinjau, dan mengunduh log hasil. |
| A4 | Impor ulang file yang sama tidak menggandakan siswa. |
| A5 | Admin dapat membuat tahun pelajaran, kelas, dan menempatkan siswa. |
| A6 | Admin dapat menjalankan naik kelas dengan pratinjau; riwayat kelas lama tetap ada. |
| A7 | PDF Buku Induk satu siswa memuat bagian wajib pada 6.11. |
| A8 | Operator tidak dapat mengarsipkan siswa, mengekspor penuh, atau membuka manajemen pengguna. |
| A9 | Dashboard menampilkan jumlah siswa aktif dan daftar data tidak lengkap yang sesuai isi basis data. |
| A10 | Admin dapat mengekspor seluruh siswa, termasuk arsip, ke Excel/CSV. |
| A11 | Daftar 1.000 siswa tampil kurang dari 2 detik pada lingkungan uji. |
| A12 | Siswa yang pindah tetap dapat ditemukan dan dicetak sebagai arsip. |

Untuk A11:

- siapkan data uji 1.000 siswa jika lingkungan memungkinkan
- ukur waktu tampil daftar
- jika 1.000 siswa belum bisa disiapkan, catat jumlah yang diuji dan hasilnya secara jujur; jangan menyatakan A11 lulus tanpa pengukuran

Perbaiki kegagalan yang termasuk lingkup PRD sebelum menyatakan tahap ini selesai.

## 6. Di luar lingkup tahap ini

Jangan kerjakan:

- desain visual final, tema merek, atau mockup; itu menyusul
- nilai, rapor, kehadiran
- API Dapodik real-time
- portal orang tua atau siswa
- akun Kepala Sekolah
- data kesehatan
- multi-sekolah
- aplikasi mobile native
- tanda tangan elektronik tersertifikasi

## 7. Aturan implementasi

- PDF dan ekspor tidak boleh merusak NISN, NIK, dan HP menjadi angka
- cetak menolak profil sekolah yang belum lengkap
- otorisasi di server
- pesan Bahasa Indonesia
- tanggal format Indonesia
- jangan mengubah keputusan produk untuk memudahkan implementasi

## 8. Kriteria selesai

Tahap 5 selesai hanya jika semua butir ini terpenuhi:

1. PDF satu siswa terbuka dan memuat seluruh bagian wajib bagian 6.11.
2. Cetak ditolak jika nama sekolah atau nama kepala sekolah kosong.
3. PDF siswa berfoto menampilkan foto saat opsi foto aktif.
4. Cetak batch satu kelas berisi seluruh siswa aktif kelas itu, sesuai urutan yang dipilih.
5. Nomor halaman berlanjut pada cetak batch.
6. Pengguna melihat jumlah siswa sebelum mengunduh PDF batch.
7. Admin dapat mengekspor seluruh siswa, termasuk arsip, ke Excel/CSV.
8. File ekspor dapat dibuka, NISN/NIK/HP tetap teks, dan jumlah baris siswa sesuai rekaman sistem.
9. Operator tidak dapat menjalankan ekspor penuh.
10. Admin dapat melihat log aktivitas; Operator ditolak.
11. Log tidak dapat diubah dari antarmuka.
12. Siswa yang pindah tetap dapat ditemukan dan dicetak.
13. README cukup untuk menjalankan aplikasi dari nol di lingkungan development.
14. Hasil uji A1 sampai A12 dilaporkan satu per satu, termasuk yang belum lulus.

## 9. Yang harus dilaporkan di akhir

- cara menjalankan aplikasi
- hasil uji A1 sampai A12 dalam tabel lulus/gagal
- hasil ukur A11, atau alasan jika belum diukur pada 1.000 siswa
- contoh PDF dan file ekspor yang dihasilkan saat uji, jika tersimpan
- sisa kekurangan, jika ada
- pengingat bahwa desain UI visual masih menyusul dan belum menjadi syarat tahap ini

Setelah laporan ini, implementasi fungsional versi awal dianggap selesai. Jangan mulai revisi desain UI kecuali diminta terpisah.
