# PROMPT MASTER TAHAP 4 — OPERASIONAL

Anda diminta membangun **Tahap 4** Aplikasi Buku Induk Siswa Digital. Kerjakan hanya lingkup tahap ini sampai kriteria selesai terpenuhi. Jangan mulai Tahap 5.

## 1. Peran Anda

Anda adalah engineer yang melanjutkan implementasi dari Tahap 1 sampai Tahap 3. Baca PRD dan kode yang sudah ada sebelum mengubah apa pun.

## 2. Acuan wajib

Baca seluruh file:

`D:\CODING_2027\APP BUKU INDUK\PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md`

Prioritas tafsir:

1. Keputusan produk bagian 3
2. Kebutuhan fungsional bagian 6, terutama 6.8, 6.9, 6.10, dan 6.12
3. Aturan bisnis bagian 8
4. Bagian teknis 13 sampai 17

Jangan ubah keputusan produk. Jangan menambah fitur di luar lingkup.

## 3. Prasyarat

Tahap 1 sampai Tahap 3 harus sudah selesai:

- login dan peran jalan
- tahun pelajaran dan kelas bisa dikelola
- data siswa bisa ditambah, dicari, diubah, diarsipkan, dan dicatat mutasinya

Impor dan naik kelas bergantung pada tahun tujuan serta rombel. Pastikan Admin dapat membuat tahun tujuan dan kelas sebelum menguji proses massal.

## 4. Tujuan tahap ini

Sekolah dapat menjalankan operasional massal dan pemantauan harian:

- impor file Dapodik dengan pratinjau dan log
- dashboard tahun Berjalan
- naik kelas massal dengan pratinjau

Setelah tahap ini, kriteria A3, A4, A6, dan A9 sudah bisa diuji. Cetak, ekspor, dan halaman log dikerjakan di Tahap 5.

## 5. Lingkup yang dikerjakan

### 5.1 Impor Dapodik

Ikuti PRD bagian 6.9, 6.10, 14.14 sampai 14.16, 15.8, dan halaman Impor Dapodik.

Pasang library yang dikunci: `exceljs` dan `csv-parse`.

API:

- `POST /api/v1/impor/unggah`
- `PUT /api/v1/impor/:id/pemetaan`
- `GET /api/v1/impor/:id/pratinjau`
- `POST /api/v1/impor/:id/jalankan`
- `GET /api/v1/impor/:id/log`
- `GET /api/v1/impor/:id/log/unduh`

Alur wajib:

1. Unggah `.xlsx` atau `.csv`
2. Tandai baris header jika ada judul laporan di atasnya
3. Pemetaan kolom otomatis berdasarkan header, dapat dikoreksi manual
4. Pratinjau baris siap, peringatan, dan ditolak
5. Baru setelah pratinjau dilihat, impor boleh dijalankan
6. Tampilkan log hasil dan sediakan unduhan log

Aturan:

- Operator dan Admin boleh impor
- NISN, NIK, No. KK, dan HP diperlakukan sebagai teks
- validasi: nama kosong, NIS/NIPD kosong, duplikat NIS atau NISN di dalam file, NISN/NIK tidak valid panjangnya jika terisi, tanggal lahir tidak terbaca
- mode Insert: lewati duplikat NIS/NISN yang sudah ada
- mode Update: cocokkan NIS, atau NISN jika NIS kosong di sistem
- field kosong pada file tidak menimpa data terisi, kecuali opsi izinkan timpa kosong
- impor tidak menghapus siswa yang tidak ada di file
- impor tidak membuat siswa ganda saat file yang sama diimpor ulang pada mode Insert
- kelas dicocokkan ke rombel tahun tujuan
- jika kelas belum ada, baris ditahan dan dilaporkan, kecuali Admin memilih buat kelas otomatis
- opsi `buat_kelas_otomatis` hanya diterima jika pelaku Admin
- impor dicatat di log aktivitas
- pemetaan default mengikuti tabel PRD bagian 6.10
- kolom di luar tabel itu diabaikan, termasuk KIP/PIP, rekening, lintang/bujur, dan kesehatan

Buat file contoh Daftar PD untuk uji, minimal skenario:

- 50 siswa valid untuk Insert ke sekolah kosong, atau jumlah lebih kecil jika 50 tidak praktis untuk uji lokal, tetapi acceptance criteria PRD tetap jadi target: file contoh 50 siswa valid terimpor seluruhnya
- file dengan baris tanpa nama
- impor ulang file yang sama pada mode Insert

Simpan file contoh di folder `docs/` atau `backend/test-fixtures/` dan jelaskan cara memakainya di README.

Target performa PRD: impor 1.000 baris selesai kurang dari 30 detik pada lingkungan uji. Jika lingkungan lokal belum memungkinkan uji 1.000 baris, tetap tulis kode yang memproses per batch secara wajar dan catat hasil uji yang benar-benar dijalankan.

### 5.2 Dashboard

Ikuti PRD bagian 6.12, 15.10, dan halaman Dashboard.

API:

- `GET /api/v1/dashboard`
- `GET /api/v1/dashboard/tidak-lengkap`

Isi dashboard:

- jumlah siswa aktif pada tahun Berjalan
- distribusi per kelas dan per jenis kelamin
- jumlah siswa baru: tanggal diterima masuk dalam tahun Berjalan, termasuk mutasi masuk
- peringatan data tidak lengkap: siswa aktif yang kosong pada NISN, tanggal lahir, agama, nama ibu, alamat, HP orang tua/wali, atau foto
- setiap angka dapat diklik menuju daftar siswa yang sudah terfilter

Siswa arsip tidak masuk hitungan dashboard aktif.

Ganti halaman sambutan sementara Tahap 1 dengan dashboard ini.

### 5.3 Naik kelas massal

Ikuti PRD bagian 6.8, 14.12, 14.13, 15.7, dan halaman Naik kelas.

API:

- `POST /api/v1/naik-kelas/pratinjau` — Admin
- `GET /api/v1/naik-kelas/:id` — Admin
- `PATCH /api/v1/naik-kelas/:id/item/:itemId` — Admin
- `POST /api/v1/naik-kelas/:id/konfirmasi` — Admin
- `POST /api/v1/naik-kelas/:id/batal` — Admin

Aturan:

- hanya Admin
- dijalankan dari tahun asal menuju tahun tujuan yang sudah dibuat
- pratinjau tidak mengubah data siswa
- usulan awal: Naik ke tingkat berikutnya, atau Lulus jika tingkat akhir jenjang
- Admin dapat mengubah per siswa menjadi Tinggal, Lulus, atau dikecualikan
- Admin memetakan rombel tujuan
- konfirmasi ditolak jika pemetaan kelas tujuan belum lengkap untuk siswa yang naik atau tinggal
- setelah konfirmasi, sistem menambah keanggotaan kelas baru dan peristiwa naik/tinggal/lulus
- riwayat lama tidak diubah
- siswa tingkat akhir yang ditandai Lulus berstatus Lulus dan tidak mendapat kelas di tahun tujuan
- siswa tinggal kelas tetap di tingkat yang sama pada tahun tujuan
- proses yang sama tidak dapat dijalankan dua kali untuk pasangan tahun yang sama tanpa pembatalan Admin
- Operator tidak dapat membuka halaman atau API naik kelas
- proses naik kelas dicatat di log aktivitas

Jenjang untuk menentukan tingkat akhir diambil dari profil sekolah jika terisi. Jika jenjang kosong, tampilkan pesan yang jelas dan minta Admin mengisi jenjang sebelum naik kelas, atau sediakan pemetaan tingkat akhir yang eksplisit di pratinjau. Jangan menebak diam-diam.

### 5.4 Frontend tahap 4

Halaman yang harus jalan:

- Dashboard
- Impor Dapodik
- Naik kelas

Alur impor harus memaksa pengguna melihat pratinjau sebelum tombol jalankan aktif. Alur naik kelas harus menampilkan pratinjau, ubah keputusan per siswa, pemetaan rombel, konfirmasi, dan batal.

Desain visual masih menyusul. Utamakan kejelasan status baris impor, angka dashboard, dan tabel pratinjau naik kelas.

## 6. Di luar lingkup tahap ini

Jangan kerjakan:

- cetak PDF
- ekspor cadangan penuh
- halaman log aktivitas
- poles desain visual
- integrasi API Dapodik real-time
- nilai, rapor, atau kehadiran

## 7. Aturan implementasi

- impor dan naik kelas memakai transaksi database
- pratinjau tidak menulis perubahan siswa
- NISN/NIK/HP tetap teks saat membaca Excel
- otorisasi di server
- pesan Bahasa Indonesia
- jangan menambah mode impor di luar Insert dan Update
- jangan menghapus siswa melalui impor

## 8. Kriteria selesai

Tahap 4 selesai hanya jika semua butir ini lulus:

1. Operator dapat mengunggah file Daftar PD contoh, melihat pratinjau, menjalankan impor, dan mengunduh log hasil.
2. Pengguna tidak dapat menjalankan impor sebelum melihat pratinjau.
3. File contoh siswa valid terimpor pada mode Insert ke sekolah kosong.
4. Impor ulang file yang sama pada mode Insert tidak menggandakan siswa.
5. Baris tanpa nama muncul di log gagal dan tidak tersimpan.
6. NISN, NIK, No. KK, dan HP dari file tidak rusak menjadi angka.
7. Setelah impor siswa aktif, jumlah siswa aktif di dashboard bertambah sesuai data yang masuk.
8. Siswa tanpa nama ibu muncul di daftar peringatan data tidak lengkap.
9. Angka dashboard dapat diklik menuju daftar siswa terfilter.
10. Admin dapat membuat pratinjau naik kelas tanpa mengubah data.
11. Setelah konfirmasi, riwayat kelas lama tetap ada dan keanggotaan baru tertulis.
12. Siswa tingkat akhir yang ditandai Lulus berstatus Lulus dan tidak mendapat kelas di tahun tujuan.
13. Siswa tinggal kelas tetap di tingkat yang sama pada tahun tujuan.
14. Operator tidak dapat menjalankan naik kelas.

Uji impor dengan file contoh. Uji naik kelas dengan minimal satu siswa naik, satu tinggal, dan satu lulus jika jenjang memungkinkan.

## 9. Yang harus dilaporkan di akhir

- lokasi file contoh Dapodik dan cara ujinya
- kriteria selesai yang lulus atau belum
- hasil uji impor ulang dan pratinjau wajib
- hasil uji naik kelas
- daftar pekerjaan yang sengaja ditunda ke Tahap 5

Jangan mulai Tahap 5 dalam giliran yang sama.
