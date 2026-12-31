# PRODUCT REQUIREMENTS DOCUMENT

**Aplikasi Buku Induk Siswa Digital**  
**Untuk Satu Satuan Pendidikan**

**Versi 1.2** | Tanggal: 31 Desember 2026

Revisi dari PRD Versi 1.1. Menambah acuan implementasi teknis: tech stack, skema basis data, spesifikasi API, daftar halaman, dan struktur project. Keputusan produk Versi 1.1 tetap berlaku.

---

## 0. Riwayat Dokumen

| Versi | Tanggal | Ringkasan perubahan |
| --- | --- | --- |
| 1.0 | 31 Desember 2026 | Draf awal: tujuan, lingkup, peran, enam modul, NFR, dan kriteria sukses kualitatif. |
| 1.1 | 31 Desember 2026 | Keputusan produk dikunci. Ditambah arsitektur, kamus data, profil sekolah, kelas/rombel, foto, login, ekspor, aturan arsip, pemetaan Dapodik, dan acceptance criteria. |
| 1.2 | 31 Desember 2026 | Revisi teknis tanpa mengubah keputusan produk bagian 3 dan tanpa menambah fitur di luar lingkup. Ditambah keputusan tech stack, skema basis data, spesifikasi API, daftar halaman, dan struktur project. |

---

## 1. Ringkasan Eksekutif

Aplikasi Buku Induk Siswa Digital adalah sistem berbasis web untuk satu satuan pendidikan. Sistem ini menjadi sumber operasional harian data induk peserta didik, mulai dari diterima hingga lulus, pindah, atau keluar. Cetakan PDF dari sistem dipakai sebagai salinan arsip yang rapi dan lengkap. Buku fisik dapat dicetak dari sistem bila sekolah masih membutuhkannya.

Versi 1.2 mempertahankan fokus Versi 1.0 dan Versi 1.1: kemudahan operasional, keakuratan data, impor dari file Dapodik, pengelolaan tahun pelajaran, dan kemudahan cetak. Format cetak tidak wajib identik piksel demi piksel dengan blanko resmi, tetapi wajib memuat bagian esensial Buku Induk yang ditetapkan di dokumen ini.

Sistem memakai frontend React + Vite + Tailwind CSS, backend API, basis data relasional, dan penyimpanan berkas untuk foto serta hasil ekspor. Versi 1.2 mengunci implementasi teknis pada Node.js + NestJS, PostgreSQL, dan library pendukung yang tercantum di bagian 13. Pengguna terdiri atas Admin dan Operator. Antarmuka berbahasa Indonesia. Data nilai dan rapor tetap di luar lingkup versi awal.

Bagian 1 sampai 12 mempertahankan kebutuhan produk Versi 1.1. Bagian 13 sampai 17 adalah acuan implementasi. Jika ada perbedaan tafsir, keputusan produk pada bagian 3 dan kebutuhan fungsional pada bagian 6 yang berlaku.

---

## 2. Latar Belakang dan Tujuan

### 2.1 Latar Belakang

Buku Induk Siswa merekam data lengkap peserta didik sejak masuk hingga lulus atau keluar. Pengelolaan manual rentan rusak, hilang, sulit dicari, dan mudah salah catat. Banyak sekolah masih menyalin data Dapodik secara manual. Dapodik berfungsi sebagai pendataan nasional, sedangkan Buku Induk adalah arsip milik sekolah tentang perjalanan setiap murid di sekolah itu. Keduanya saling melengkapi.

### 2.2 Tujuan

- Menyediakan pencatatan data induk siswa yang lengkap, terstruktur, dan dapat ditelusuri.
- Mengurangi input ulang melalui impor file ekspor Dapodik.
- Mengelola tahun pelajaran, kelas/rombel, dan riwayat kenaikan kelas tanpa menimpa arsip lama.
- Menghasilkan cetakan Buku Induk per siswa atau batch yang siap arsip.
- Memisahkan hak akses Admin dan Operator secara tegas.
- Menjaga data anak dan data orang tua dengan autentikasi, otorisasi, dan cadangan.

### 2.3 Ukuran keberhasilan tujuan

| Tujuan | Ukuran |
| --- | --- |
| Input dan impor | Operator dapat menambah siswa baru dan mengimpor file Dapodik contoh tanpa bantuan developer. |
| Kelengkapan data | Dashboard menampilkan daftar siswa aktif yang field kelengkapannya masih kosong, sesuai bagian 6.12. |
| Cetak | PDF per siswa memuat header sekolah, identitas, orang tua/wali, riwayat masuk, riwayat kelas, dan status keluar/lulus. |
| Akses | Operator tidak dapat menghapus/mengarsipkan siswa, mengelola pengguna, atau mengubah tahun pelajaran. |
| Kapasitas | Daftar 1.000 siswa tampil kurang dari 2 detik pada lingkungan uji yang disepakati. |

---

## 3. Keputusan Produk Versi 1.1

Bagian ini mengunci hal yang masih terbuka di Versi 1.0. Jika sekolah memiliki kebijakan berbeda, keputusan di bawah diganti sebelum implementasi dimulai.

Keputusan pada bagian ini tetap berlaku pada Versi 1.2. Revisi 1.2 tidak mengubah isi bagian ini.

| Topik | Keputusan v1.1 |
| --- | --- |
| Sumber data sah operasional | Sistem digital adalah sumber operasional harian. PDF cetak adalah salinan arsip. Buku fisik bersifat opsional dan dicetak dari sistem. |
| Arsitektur | Aplikasi web: frontend React + Vite + Tailwind CSS, backend API, basis data relasional, penyimpanan berkas. Dapat dihosting di server sekolah atau cloud. |
| Hapus data siswa | Tidak ada hapus permanen. Admin hanya dapat mengarsipkan. NIS tidak pernah dipakai ulang. |
| Tahun pelajaran | Tepat satu tahun berstatus Berjalan. Tahun lain dapat berstatus Aktif-koreksi secara bersamaan. Tahun Ditutup hanya dapat dilihat. |
| Kelas/rombel | Admin mengelola kelas per tahun pelajaran. Siswa terhubung ke kelas melalui riwayat keanggotaan, bukan field teks bebas semata. |
| Naik kelas | Admin menjalankan proses dengan pratinjau. Setiap siswa ditandai Naik, Tinggal, atau Lulus. Tingkat akhir tidak dinaikkan. |
| NISN | Boleh kosong untuk siswa baru. Jika terisi, wajib unik dan disimpan sebagai teks. |
| Format cetak | Tidak wajib identik dengan blanko dinas. Wajib memuat bagian esensial pada bagian 6.11. |
| Nilai dan kesehatan | Nilai/rapor tetap di luar lingkup v1. Data kesehatan tidak dikumpulkan pada v1 karena termasuk data pribadi spesifik. |
| Peran Kepala Sekolah | Tidak ada akun Kepala Sekolah pada v1. Nama dan NIP kepala sekolah diambil dari profil sekolah untuk cetakan. |
| Impor Dapodik | Melalui file Excel/CSV hasil unduhan Daftar PD. Tidak ada API real-time. Operator boleh impor, dengan pratinjau wajib dan log hasil. |

---

## 4. Ruang Lingkup

### 4.1 Dalam lingkup

- Login, logout, dan otorisasi berbasis peran.
- Profil sekolah untuk identitas cetak.
- Manajemen tahun pelajaran dan kelas/rombel.
- Manajemen data siswa: tambah, edit, lihat, cari, filter, arsip.
- Unggah foto siswa.
- Pencatatan riwayat kelas, mutasi masuk/keluar, kelulusan, dan perubahan status.
- Proses naik kelas massal dengan pratinjau.
- Impor data dari file ekspor Dapodik (Excel/CSV).
- Pencetakan Buku Induk per siswa atau batch ke PDF.
- Dashboard ringkasan dan peringatan data tidak lengkap.
- Manajemen pengguna oleh Admin.
- Ekspor data penuh Excel/CSV untuk cadangan.
- Log aktivitas inti: login, impor, arsip, naik kelas, ubah data siswa.

### 4.2 Di luar lingkup

- Integrasi real-time dengan API Dapodik.
- Manajemen nilai, rapor, atau kehadiran.
- Multi-sekolah atau multi-tenant.
- Aplikasi mobile native.
- Data kesehatan, rekening bank, KIP/PIP, dan koordinat rumah.
- Tanda tangan elektronik tersertifikasi.
- Portal orang tua atau siswa.

---

## 5. Peran Pengguna dan Hak Akses

Sistem memiliki dua peran. Semua pengguna wajib login. Tidak ada akses anonim ke data siswa.

| Fitur | Admin | Operator |
| --- | --- | --- |
| Login dan melihat dashboard | Ya | Ya |
| Lihat data siswa, termasuk arsip | Ya | Ya |
| Tambah / edit siswa aktif | Ya | Ya |
| Unggah foto siswa | Ya | Ya |
| Arsipkan siswa | Ya | Tidak |
| Catat mutasi / ubah status keluar-lulus | Ya | Ya |
| Impor Dapodik | Ya | Ya |
| Cetak Buku Induk | Ya | Ya |
| Ekspor cadangan penuh | Ya | Tidak |
| Kelola profil sekolah | Ya | Tidak |
| Kelola tahun pelajaran | Ya | Tidak |
| Kelola kelas/rombel | Ya | Tidak |
| Jalankan naik kelas massal | Ya | Tidak |
| Kelola pengguna dan reset password | Ya | Tidak |
| Lihat log aktivitas | Ya | Tidak |

Operator tetap dapat melihat siswa berstatus pindah, lulus, atau keluar agar pelayanan alumni tidak terhenti. Perubahan data siswa yang sudah keluar hanya boleh dilakukan Admin.

---

## 6. Kebutuhan Fungsional

### 6.1 Autentikasi dan sesi

- Pengguna masuk dengan nama pengguna dan kata sandi.
- Pada instalasi pertama, sistem meminta pembuatan akun Admin awal. Tidak ada kata sandi bawaan yang tertulis di dokumen publik.
- Sesi berakhir setelah 8 jam tidak aktif, atau saat pengguna keluar.
- Setelah 5 kali gagal login berturut-turut, akun dikunci 15 menit.
- Admin dapat mereset kata sandi Operator. Pemulihan akun Admin dilakukan melalui prosedur instalasi ulang yang hanya dapat dijalankan di server, dicatat di log.
- Kata sandi minimal 8 karakter, disimpan dalam bentuk hash. Kata sandi tidak pernah ditampilkan ulang.

**Acceptance criteria:**

- Pengguna tanpa sesi yang membuka halaman data siswa diarahkan ke halaman login.
- Operator yang membuka menu pengguna mendapat penolakan akses.
- Instalasi baru tidak dapat dipakai sebelum Admin awal dibuat.

### 6.2 Profil sekolah

Admin wajib mengisi profil sekolah sebelum cetak pertama. Field:

- Wajib: nama sekolah, NPSN, alamat, kabupaten/kota, provinsi, nama kepala sekolah.
- Opsional: NIP kepala sekolah, telepon, email, logo, jenjang (SD/SMP/SMA/SMK/lainnya).

**Acceptance criteria:**

- Cetak PDF ditolak dengan pesan jelas jika nama sekolah atau nama kepala sekolah masih kosong.
- Perubahan profil langsung dipakai pada cetakan berikutnya.

### 6.3 Manajemen tahun pelajaran

- Admin membuat tahun pelajaran dengan format 2026/2027.
- Status: Persiapan, Berjalan, Aktif-koreksi, Ditutup.
- Hanya satu tahun yang boleh berstatus Berjalan.
- Beberapa tahun boleh berstatus Aktif-koreksi bersamaan, sesuai kebutuhan Versi 1.0 untuk multi tahun aktif.
- Default filter daftar siswa, dashboard, dan cetak batch adalah tahun Berjalan.
- Tahun Ditutup tidak dapat diubah Operator. Admin dapat membuka kembali menjadi Aktif-koreksi.
- Menutup tahun hanya diizinkan jika tidak ada proses naik kelas yang belum dikonfirmasi.

**Acceptance criteria:**

- Sistem menolak penyimpanan jika Admin mencoba menetapkan dua tahun Berjalan.
- Daftar siswa default hanya menampilkan siswa yang punya keanggotaan kelas pada tahun Berjalan dan berstatus aktif.

### 6.4 Manajemen kelas/rombel

- Admin membuat kelas per tahun pelajaran: nama rombel, tingkat, dan kapasitas opsional.
- Nama rombel unik di dalam satu tahun pelajaran.
- Kelas yang sudah punya siswa tidak dapat dihapus; hanya dapat dinonaktifkan setelah kosong.
- Impor Dapodik mencocokkan kolom Rombel Saat Ini ke kelas pada tahun tujuan. Jika kelas belum ada, baris ditahan dan dilaporkan, kecuali Admin memilih buat kelas otomatis pada saat impor.

**Acceptance criteria:**

- Filter kelas pada daftar siswa hanya menampilkan kelas milik tahun pelajaran yang dipilih.
- Siswa tidak dapat disimpan sebagai aktif tanpa kelas pada tahun Berjalan, kecuali statusnya terdaftar dan belum ditempatkan.

### 6.5 Manajemen data siswa

Sistem menyimpan data induk sesuai kamus data pada bagian 7. Operator dan Admin dapat menambah serta mengubah data siswa aktif. Field wajib adalah nama lengkap, NIS, jenis kelamin, tempat lahir, tanggal lahir, tanggal diterima, dan kelas saat diterima. NIS dibuat sekolah, unik, dan tidak dipakai ulang. NISN dan NIK disimpan sebagai teks agar nol di depan dan 16 digit NIK tidak rusak.

- Pencarian: nama, NIS, NISN, NIK.
- Filter: tahun pelajaran, kelas, status, jenis kelamin, kelengkapan data.
- Pagination: 25, 50, atau 100 baris per halaman. Default 25.
- Status siswa: Terdaftar, Aktif, Pindah, Lulus, Keluar.
- Admin mengarsipkan siswa melalui aksi Arsipkan, disertai alasan. Data tetap dapat dicari di filter arsip.
- Setiap perubahan data inti mencatat pelaku, waktu, dan ringkasan field yang berubah.

**Acceptance criteria:**

- Penyimpanan ditolak jika nama lengkap, NIS, jenis kelamin, tempat lahir, tanggal lahir, tanggal diterima, atau kelas saat diterima kosong.
- Penyimpanan ditolak jika NIS sudah dipakai siswa lain, termasuk siswa yang diarsipkan.
- Pencarian NISN menemukan data meskipun pengguna mengetik tanpa nol di depan, sistem menormalkan pencocokan teks.
- Operator tidak melihat tombol Arsipkan.

### 6.6 Foto siswa

- Foto bersifat opsional. Format JPG atau PNG, maksimal 2 MB, rasio disarankan 3×4.
- Jika foto tersedia, cetakan menyertakannya secara default. Pengguna dapat menonaktifkan opsi foto saat mencetak.
- Jika foto tidak ada, cetakan menampilkan kotak pasfoto kosong.

**Acceptance criteria:**

- Unggahan selain JPG/PNG atau di atas 2 MB ditolak.
- PDF siswa berfoto menampilkan foto tersebut saat opsi foto aktif.

### 6.7 Riwayat, mutasi, dan status

Setiap peristiwa penting dicatat sebagai riwayat, bukan hanya menimpa field status.

- Masuk: tanggal diterima, kelas saat diterima, sekolah asal, nomor dan tanggal ijazah atau surat pindah jika ada.
- Mutasi masuk: tanggal, sekolah asal, nomor surat, kelas penempatan.
- Mutasi keluar / pindah: tanggal, alasan, sekolah tujuan, nomor surat.
- Keluar selain pindah: tanggal, alasan, dasar pencatatan.
- Lulus: tanggal lulus, nomor ijazah jika sudah ada, sekolah lanjutan jika diketahui.
- Naik atau tinggal kelas: tahun pelajaran asal, kelas asal, tahun tujuan, kelas tujuan, hasil.
- Siswa yang pindah, keluar, atau lulus tetap tersimpan. Halaman atau rekaman tidak dihapus. Status berubah, riwayat bertambah.

**Acceptance criteria:**

- Mengubah status menjadi Pindah mewajibkan tanggal keluar dan sekolah tujuan.
- Setelah mutasi keluar, siswa tidak muncul di daftar aktif tahun berjalan, tetapi muncul di pencarian arsip/alumni.
- Cetakan siswa menampilkan riwayat kelas dan peristiwa keluar/lulus secara kronologis.

### 6.8 Naik kelas massal

- Hanya Admin. Dijalankan dari tahun asal yang akan ditutup menuju tahun tujuan yang sudah dibuat.
- Sistem menampilkan pratinjau seluruh siswa aktif: usulan Naik ke tingkat berikutnya, atau Lulus jika berada di tingkat akhir jenjang.
- Admin dapat mengubah per siswa menjadi Tinggal, Lulus, atau mengecualikan dari proses.
- Admin memetakan rombel tujuan. Proses tidak berjalan sebelum pemetaan kelas tujuan lengkap untuk siswa yang naik atau tinggal.
- Setelah dikonfirmasi, sistem menulis riwayat kelas baru. Riwayat lama tidak diubah.
- Proses yang sama tidak dapat dijalankan dua kali untuk pasangan tahun yang sama tanpa pembatalan Admin.

**Acceptance criteria:**

- Pratinjau tidak mengubah data. Perubahan baru terjadi setelah konfirmasi.
- Siswa tingkat akhir yang ditandai Lulus berstatus Lulus dan tidak mendapat kelas di tahun tujuan.
- Siswa tinggal kelas tetap di tingkat yang sama pada tahun tujuan.

### 6.9 Impor data Dapodik

Fitur wajib. Sumber utama adalah file Excel Daftar PD yang diunduh operator dari aplikasi Dapodik, atau CSV dengan kolom yang setara. Nama kolom mengikuti keluaran Daftar PD yang lazim. Jika nama kolom bergeser antarversi, pengguna memetakan ulang secara manual.

- Unggah file .xlsx atau .csv. Baris judul laporan di atas header diabaikan jika pengguna menandai baris header.
- Pemetaan kolom otomatis berdasarkan nama header, dapat dikoreksi manual.
- NISN, NIK, No. KK, dan nomor HP diperlakukan sebagai teks.
- Validasi sebelum impor: nama kosong, NIS/NIPD kosong, duplikat NIS atau NISN di dalam file, NISN/NIK tidak valid panjangnya jika terisi, tanggal lahir tidak terbaca.
- Pratinjau menampilkan baris siap impor, baris peringatan, dan baris ditolak.
- Mode Insert: lewati duplikat NIS/NISN yang sudah ada di sistem.
- Mode Update: perbarui data siswa yang cocok berdasarkan NIS, atau NISN jika NIS kosong di sistem. Field kosong pada file tidak menimpa data yang sudah terisi, kecuali pengguna mencentang izinkan timpa kosong.
- Impor tidak menghapus siswa yang tidak ada di file.
- Log hasil: jumlah berhasil, dilewati, gagal, dan alasan per baris. Log dapat diunduh.
- Kelas pada file dicocokkan ke rombel tahun tujuan impor.

**Acceptance criteria:**

- File contoh Daftar PD dengan 50 siswa valid terimpor seluruhnya pada mode Insert ke sekolah kosong.
- Impor ulang file yang sama pada mode Insert tidak membuat siswa ganda.
- Baris tanpa nama muncul di log gagal dan tidak tersimpan.
- Pengguna tidak dapat menjalankan impor sebelum melihat pratinjau.

### 6.10 Pemetaan kolom Dapodik

Tabel berikut adalah pemetaan default. Kolom Dapodik yang tidak tercantum diabaikan pada v1, termasuk data KIP/PIP, rekening, lintang/bujur, dan kesehatan.

| Kolom Daftar PD | Field sistem | Catatan |
| --- | --- | --- |
| Nama | nama_lengkap | Wajib |
| NIPD | nis | Wajib; nomor induk sekolah |
| NISN | nisn | Teks; boleh kosong |
| NIK | nik | Teks 16 digit jika terisi |
| JK | jenis_kelamin | L/P atau Laki-laki/Perempuan |
| Tempat Lahir | tempat_lahir | Wajib |
| Tanggal Lahir | tanggal_lahir | Wajib |
| Agama | agama | Opsional pada impor, dianjurkan |
| No. KK | no_kk | Teks |
| Anak ke-berapa | anak_ke | Opsional |
| Jumlah Saudara Kandung | jumlah_saudara_kandung | Opsional |
| Alamat | alamat | Opsional |
| RT / RW | rt / rw | Opsional |
| Kelurahan/Desa | desa_kelurahan | Opsional |
| Kecamatan | kecamatan | Opsional |
| Kode Pos | kode_pos | Opsional |
| HP | hp_siswa | Teks |
| Nama Ayah | ayah_nama | Opsional |
| Jenjang Pendidikan Ayah | ayah_pendidikan | Opsional |
| Pekerjaan Ayah | ayah_pekerjaan | Opsional |
| Penghasilan Ayah | ayah_penghasilan | Opsional |
| NIK Ayah | ayah_nik | Teks |
| Nama Ibu | ibu_nama | Dianjurkan |
| Jenjang Pendidikan Ibu | ibu_pendidikan | Opsional |
| Pekerjaan Ibu | ibu_pekerjaan | Opsional |
| Penghasilan Ibu | ibu_penghasilan | Opsional |
| NIK Ibu | ibu_nik | Teks |
| Nama Wali | wali_nama | Opsional |
| Pekerjaan Wali | wali_pekerjaan | Opsional |
| NIK Wali | wali_nik | Teks |
| Rombel Saat Ini | kelas pada tahun tujuan | Harus cocok atau dibuat |
| Sekolah Asal | sekolah_asal | Opsional |
| Kebutuhan Khusus | kebutuhan_khusus | Opsional |
| No. Registrasi Akta Lahir | no_akta_lahir | Opsional |

### 6.11 Cetak Buku Induk

Cetakan berupa PDF. Format visual dapat disesuaikan, tetapi setiap lembar siswa wajib memuat bagian berikut.

- Header: logo jika ada, nama sekolah, NPSN, alamat, judul Buku Induk Siswa.
- Identitas: NIS, NISN, NIK, nama lengkap, jenis kelamin, tempat dan tanggal lahir, agama, kewarganegaraan, anak ke, alamat, pasfoto jika opsi aktif.
- Orang tua/wali: nama, pendidikan, pekerjaan, penghasilan, NIK jika ada, nomor HP.
- Riwayat masuk: tanggal diterima, kelas saat diterima, sekolah asal, nomor ijazah/surat jika ada.
- Riwayat kelas per tahun pelajaran.
- Mutasi atau kelulusan: tanggal, alasan, sekolah tujuan atau nomor ijazah jika ada.
- Kaki halaman: nomor halaman, tanggal cetak, nama kepala sekolah.
- Cetak per siswa, atau batch per kelas / hasil filter. Batch digabung menjadi satu PDF, satu siswa dapat memakai lebih dari satu halaman.
- Nilai per semester tidak dicetak pada v1. Bagian itu dapat ditambah pada versi berikutnya.

**Acceptance criteria:**

- PDF satu siswa terbuka dan memuat seluruh bagian wajib di atas.
- Cetak batch satu kelas berisi seluruh siswa aktif kelas itu, urut NIS atau nama sesuai pilihan pengguna.
- Nomor halaman berlanjut pada cetak batch.

### 6.12 Dashboard

- Jumlah siswa aktif pada tahun Berjalan.
- Distribusi per kelas dan per jenis kelamin.
- Jumlah siswa baru: tanggal diterima masuk dalam tahun Berjalan, termasuk mutasi masuk.
- Peringatan data tidak lengkap: siswa aktif yang kosong pada NISN, tanggal lahir, agama, nama ibu, alamat, HP orang tua/wali, atau foto.
- Setiap angka dapat diklik menuju daftar siswa yang sudah terfilter.

**Acceptance criteria:**

- Setelah impor 10 siswa aktif, jumlah siswa aktif di dashboard bertambah 10.
- Siswa tanpa nama ibu muncul di daftar peringatan data tidak lengkap.

### 6.13 Manajemen pengguna

- Admin menambah Operator dengan nama, nama pengguna, dan kata sandi awal.
- Admin mengubah nama, menonaktifkan, atau mengaktifkan kembali akun Operator.
- Akun nonaktif tidak dapat login. Riwayat aktivitas akun tetap tersimpan.
- Admin mereset kata sandi Operator. Pengguna wajib mengganti kata sandi setelah reset pada login berikutnya.
- Admin tidak dapat menonaktifkan akun Admin terakhir yang masih aktif.

**Acceptance criteria:**

- Operator yang dinonaktifkan gagal login dengan pesan akun tidak aktif.
- Setelah reset, Operator masuk dengan kata sandi sementara lalu diminta membuat kata sandi baru.

### 6.14 Ekspor dan cadangan

- Admin mengekspor seluruh data siswa, orang tua, riwayat, kelas, dan tahun pelajaran ke Excel atau CSV.
- Ekspor menyertakan siswa arsip.
- File ekspor memakai teks untuk NISN, NIK, dan nomor HP.
- Setiap ekspor dicatat di log aktivitas.

**Acceptance criteria:**

- File ekspor dapat dibuka dan jumlah baris siswa sama dengan jumlah rekaman di sistem, termasuk arsip.
- Operator tidak dapat menjalankan ekspor penuh.

### 6.15 Log aktivitas

Pada Versi 1.0 log bersifat opsional. Pada Versi 1.1 log inti masuk lingkup karena data Buku Induk bersifat arsip. Yang dicatat: login gagal/berhasil, tambah/ubah siswa, arsip, mutasi, impor, naik kelas, ekspor, ubah pengguna, ubah profil sekolah. Log hanya dilihat Admin. Log tidak dapat diubah dari antarmuka.

---

## 7. Kamus Data

### 7.1 Siswa

| Field | Wajib | Aturan |
| --- | --- | --- |
| nis | Ya | Unik seumur sistem, termasuk arsip. Tidak dipakai ulang. |
| nisn | Tidak | Jika terisi: unik, 10 digit, disimpan teks. |
| nik | Tidak | Jika terisi: 16 digit, unik, disimpan teks. |
| nama_lengkap | Ya | Sesuai dokumen resmi. |
| nama_panggilan | Tidak | |
| jenis_kelamin | Ya | L atau P. |
| tempat_lahir | Ya | |
| tanggal_lahir | Ya | Tidak boleh di masa depan. |
| agama | Tidak | Dianjurkan; masuk peringatan kelengkapan. |
| kewarganegaraan | Tidak | Default WNI. |
| no_kk | Tidak | Teks. |
| anak_ke | Tidak | Angka. |
| jumlah_saudara_kandung | Tidak | Angka. |
| kebutuhan_khusus | Tidak | Teks singkat. |
| alamat | Tidak | Dianjurkan. |
| rt, rw | Tidak | |
| desa_kelurahan, kecamatan | Tidak | |
| kabupaten_kota, provinsi | Tidak | |
| kode_pos | Tidak | |
| hp_siswa | Tidak | Teks. |
| tanggal_diterima | Ya | |
| kelas_saat_diterima | Ya | Teks tingkat/rombel saat masuk. |
| sekolah_asal | Tidak | |
| no_dokumen_asal | Tidak | Nomor ijazah atau surat pindah. |
| status | Ya | Terdaftar, Aktif, Pindah, Lulus, Keluar. |
| foto | Tidak | Berkas JPG/PNG. |
| diarsipkan | Ya | Boolean. Default tidak. |

Field `no_akta_lahir` pada pemetaan Dapodik bagian 6.10 disimpan sebagai data identitas opsional siswa.

### 7.2 Orang tua dan wali

| Field | Wajib | Aturan |
| --- | --- | --- |
| ayah_nama, ibu_nama | Tidak | Nama ibu dianjurkan dan masuk peringatan kelengkapan. |
| ayah/ibu/wali pendidikan, pekerjaan, penghasilan | Tidak | Mengikuti isian Dapodik jika tersedia. |
| ayah/ibu/wali NIK | Tidak | Teks 16 digit jika terisi. |
| wali_nama | Tidak | Diisi jika siswa tinggal dengan wali. |
| hp_orang_tua | Tidak | Satu nomor utama untuk dihubungi. Dianjurkan. |
| alamat_orang_tua | Tidak | |

### 7.3 Entitas pendukung

| Entitas | Field inti | Aturan |
| --- | --- | --- |
| sekolah | nama, npsn, alamat, kepala_sekolah, logo | Satu rekaman untuk satu sekolah. |
| tahun_pelajaran | nama, status, tanggal_mulai, tanggal_selesai | Tepat satu status Berjalan. |
| kelas | tahun_pelajaran, nama_rombel, tingkat, aktif | Nama rombel unik per tahun. |
| keanggotaan_kelas | siswa, tahun, kelas, status_keanggotaan | Riwayat tidak ditimpa saat naik kelas. |
| peristiwa_siswa | siswa, jenis, tanggal, keterangan, nomor_surat, sekolah_terkait | Jenis: masuk, mutasi_masuk, mutasi_keluar, keluar, lulus, naik, tinggal. |
| pengguna | nama, username, peran, aktif, password_hash | Peran: Admin atau Operator. |
| log_aktivitas | waktu, pengguna, aksi, objek, ringkasan | Hanya tambah, tidak diubah. |
| log_impor | waktu, pengguna, file, mode, hasil_per_baris | Dapat diunduh. |

---

## 8. Aturan Bisnis

- Satu siswa memiliki satu NIS selama menjadi bagian dari arsip sekolah.
- Siswa aktif pada tahun Berjalan harus punya tepat satu keanggotaan kelas pada tahun itu.
- Naik kelas menambah keanggotaan baru. Keanggotaan tahun sebelumnya tetap ada.
- Mengubah status keluar tidak menghapus identitas, orang tua, atau riwayat.
- Impor tidak boleh menghapus data. Impor hanya menambah atau memperbarui.
- NISN, NIK, No. KK, dan nomor telepon selalu diperlakukan sebagai teks.
- Tanggal ditampilkan dalam format Indonesia: 31 Desember 2026.
- Cetak batch mengikuti filter yang sedang aktif, dan pengguna melihat jumlah siswa sebelum mengunduh PDF.
- Data siswa yang diarsipkan tidak muncul di dashboard aktif.
- Perubahan pada tahun Ditutup hanya dapat dilakukan Admin setelah tahun dibuka sebagai Aktif-koreksi.

---

## 9. Kebutuhan Non-Fungsional

- Bahasa antarmuka: Bahasa Indonesia.
- Frontend: React + Vite + Tailwind CSS.
- Backend: API terautentikasi. Basis data relasional. Berkas foto disimpan di penyimpanan server, bukan di dalam basis data sebagai satu-satunya salinan.
- Responsif: nyaman dipakai di desktop dan tablet. Telepon bukan target utama.
- Keamanan: HTTPS pada deployment cloud; login; otorisasi peran di server, bukan hanya disembunyikan di tampilan; hash kata sandi; proteksi unggahan file.
- Data anak dan orang tua hanya dapat diakses pengguna yang login. Ekspor penuh hanya Admin.
- Performa: daftar siswa kurang dari 2 detik untuk 1.000 siswa; impor 1.000 baris selesai kurang dari 30 detik pada lingkungan uji; cetak batch 40 siswa kurang dari 20 detik.
- Kapasitas rancangan: hingga 3.000 rekaman siswa termasuk alumni, sesuai kebutuhan sekolah dengan data ratusan hingga ribuan.
- Cadangan: ekspor penuh Excel/CSV, ditambah prosedur salinan basis data di server yang dijalankan pengelola hosting.
- Ketersediaan: sistem dipakai pada jam kerja sekolah. Pemeliharaan diumumkan Admin.
- Deployment: server sekolah atau cloud. Instalasi pertama membuat Admin awal dan profil sekolah kosong.
- Aksesibilitas dasar: label form, kontras cukup, dan navigasi papan ketik pada alur login serta simpan data.
- Rincian teknologi implementasi dikunci pada bagian 13. Skema, API, halaman, dan struktur project mengikuti bagian 14 sampai 17.

---

## 10. Asumsi dan Keterbatasan

- Hanya untuk satu sekolah.
- Impor Dapodik melalui file, bukan API.
- Nama kolom Daftar PD dapat sedikit berbeda antarversi; pemetaan manual menutup selisih itu.
- Format cetak siap arsip, tidak wajib identik dengan blanko dinas tertentu.
- Nilai, rapor, dan kehadiran tidak termasuk versi awal.
- Sekolah menyediakan file Dapodik dan dokumen sumber saat pengisian awal.
- Keputusan pada bagian 3 berlaku sampai ada perubahan tertulis dari pemangku kepentingan sekolah.
- Kebijakan retensi jangka panjang mengikuti kebijakan arsip sekolah. Sistem tidak menghapus otomatis data alumni.
- Pilihan tech stack pada bagian 13 berlaku untuk implementasi Versi 1.2, selama tidak mengubah keputusan produk bagian 3.

---

## 11. Prioritas Rilis Versi 1.1

Prioritas rilis berikut tetap berlaku untuk implementasi Versi 1.2. Revisi teknis tidak menambah butir rilis baru.

| Prioritas | Isi |
| --- | --- |
| Wajib rilis | Login, profil sekolah, tahun pelajaran, kelas, data siswa, impor Dapodik, cetak per siswa, dashboard, kelola pengguna, ekspor Admin, arsip tanpa hapus permanen. |
| Penting | Foto, cetak batch, naik kelas massal, log aktivitas, peringatan data tidak lengkap. |
| Ditunda | Nilai/rapor, API Dapodik, portal orang tua, akun Kepala Sekolah, data kesehatan. |

---

## 12. Kriteria Sukses dan Penerimaan

Versi 1.1 diterima jika seluruh butir wajib berikut lulus uji. Kriteria yang sama tetap menjadi syarat penerimaan implementasi Versi 1.2. Versi 1.2 tidak menambah kriteria penerimaan produk baru.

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

---

## 13. Keputusan Tech Stack

Bagian ini mengunci teknologi implementasi. Keputusan ini menjabarkan arsitektur pada bagian 3, tanpa mengubah lingkup produk.

### 13.1 Ringkasan stack yang dikunci

| Lapisan | Keputusan | Alasan singkat |
| --- | --- | --- |
| Frontend | React 18 + Vite + Tailwind CSS + TypeScript | Sudah dikunci di Versi 1.1. TypeScript dipakai agar kontrak API lebih aman. |
| Backend | Node.js 20 LTS + NestJS + TypeScript | Modul NestJS selaras dengan modul PRD. Guard peran dijalankan di server. |
| Basis data | PostgreSQL 16 | Relasional, mendukung constraint unik parsial, transaksi, dan cadangan yang lazim di server sekolah maupun cloud. |
| ORM | Prisma | Skema deklaratif, migrasi, dan query bertipe. |
| Penyimpanan berkas | Disk server, di luar basis data | Foto, logo, file impor, hasil ekspor, dan PDF disimpan sebagai berkas. Path disimpan di basis data. |
| Autentikasi | JWT pada cookie HttpOnly + bcrypt | Sesi 8 jam tidak aktif, logout, dan hash kata sandi sesuai bagian 6.1. |

Express tidak dipakai sebagai kerangka utama. NestJS dipilih karena otorisasi peran, validasi DTO, dan pemisahan modul lebih mudah dijaga pada sistem arsip sekolah.

### 13.2 Frontend

| Kebutuhan | Library yang dikunci |
| --- | --- |
| UI | React 18, Vite, Tailwind CSS |
| Routing | React Router |
| Pemanggilan API | TanStack Query + Axios, cookie dikirim otomatis (`withCredentials`) |
| Form dan validasi klien | React Hook Form + Zod |
| Tabel daftar | Komponen tabel internal; pagination 25/50/100 sesuai bagian 6.5 |

### 13.3 Backend dan library penting

| Kebutuhan | Library yang dikunci | Catatan implementasi |
| --- | --- | --- |
| Kerangka API | `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` | REST JSON, prefix `/api/v1`. |
| Konfigurasi | `@nestjs/config` | Rahasia, URL basis data, dan path unggahan dari environment. |
| Autentikasi | `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, `bcrypt` | Token di cookie HttpOnly. Kata sandi di-hash bcrypt. |
| Otorisasi | NestJS Guard peran | Admin dan Operator dicek di server pada setiap endpoint. |
| Validasi | `class-validator`, `class-transformer` | DTO menolak field wajib kosong dan format NISN/NIK. |
| Unggah berkas | `multer` melalui `@nestjs/platform-express` | Foto/logo JPG atau PNG, maksimal 2 MB. Impor `.xlsx` atau `.csv`. |
| Excel dan CSV | `exceljs`, `csv-parse` | Baca Daftar PD, tulis log impor, dan ekspor cadangan. NISN/NIK/HP ditulis sebagai teks. |
| PDF | `puppeteer` | Template HTML Buku Induk dicetak ke PDF, termasuk foto, nomor halaman, dan batch. |
| Keamanan HTTP | `helmet`, `cookie-parser`, `@nestjs/throttler` | Header aman, cookie sesi, dan pembatasan percobaan login. |
| ORM | `prisma`, `@prisma/client` | Migrasi skema bagian 14. |
| Basis data | PostgreSQL 16 | Satu database untuk satu sekolah. |

Puppeteer membutuhkan Chromium di server. Dependensi ini dicatat pada prosedur instalasi.

### 13.4 Konvensi teknis

- Bahasa kode: TypeScript di frontend dan backend.
- Zona waktu tampilan: Asia/Jakarta. Tanggal antarmuka memakai format Indonesia.
- NISN, NIK, No. KK, dan nomor telepon disimpan sebagai `VARCHAR`, bukan angka.
- Semua endpoint data siswa mensyaratkan sesi valid, kecuali status instalasi, pembuatan Admin awal, dan login.
- Otorisasi peran ditegakkan di API. Menyembunyikan tombol di UI tidak menggantikan pemeriksaan server.
- Berkas unggahan divalidasi jenis MIME, ekstensi, dan ukuran sebelum disimpan.
- Nama berkas unggahan diganti UUID. Nama asli hanya dicatat bila perlu di log impor.

---

## 14. Database Schema

Bagian ini menerjemahkan kamus data bagian 7 menjadi tabel PostgreSQL. Tabel pendukung ditambahkan hanya untuk menjalankan aturan yang sudah dikunci: sesi, kunci login, pratinjau impor, dan proses naik kelas.

Konvensi umum:

- Primary key memakai `UUID` kecuali dinyatakan lain.
- Waktu memakai `TIMESTAMPTZ`.
- Penghapusan baris siswa, riwayat, dan log tidak diizinkan dari aplikasi.
- `ON DELETE` untuk relasi arsip memakai `RESTRICT`.

### 14.1 Daftar tabel

| Tabel | Sumber kamus / aturan | Fungsi |
| --- | --- | --- |
| `sekolah` | 7.3 sekolah | Profil satu sekolah untuk identitas cetak. |
| `pengguna` | 7.3 pengguna, 6.1, 6.13 | Akun Admin dan Operator. |
| `tahun_pelajaran` | 7.3 tahun_pelajaran | Tahun pelajaran dan statusnya. |
| `kelas` | 7.3 kelas | Rombel per tahun pelajaran. |
| `siswa` | 7.1 Siswa | Identitas dan status induk siswa. |
| `orang_tua_wali` | 7.2 Orang tua dan wali | Data ayah, ibu, dan wali. |
| `keanggotaan_kelas` | 7.3 keanggotaan_kelas | Riwayat penempatan kelas per tahun. |
| `peristiwa_siswa` | 7.3 peristiwa_siswa | Riwayat masuk, mutasi, keluar, lulus, naik, tinggal. |
| `proses_naik_kelas` | 6.8 | Satu proses naik kelas untuk pasangan tahun. |
| `proses_naik_kelas_item` | 6.8 | Keputusan per siswa pada pratinjau naik kelas. |
| `impor_sesi` | 6.9 | Unggahan, pemetaan, dan status pratinjau impor. |
| `log_impor` | 7.3 log_impor | Ringkasan hasil impor yang dapat diunduh. |
| `log_impor_baris` | 6.9, 7.3 log_impor | Hasil per baris file impor. |
| `log_aktivitas` | 7.3 log_aktivitas, 6.15 | Jejak aktivitas inti, hanya tambah. |
| `instalasi` | 6.1 | Penanda Admin awal sudah dibuat. |

### 14.2 Relasi antar tabel

- Satu sekolah memiliki banyak pengguna, tahun pelajaran, siswa, dan log.
- Satu tahun pelajaran memiliki banyak kelas.
- Satu siswa memiliki tepat satu rekaman orang tua/wali.
- Satu siswa memiliki banyak keanggotaan kelas, paling banyak satu keanggotaan per tahun pelajaran.
- Satu kelas memiliki banyak keanggotaan kelas.
- Satu siswa memiliki banyak peristiwa.
- Satu proses naik kelas merujuk tahun asal dan tahun tujuan, serta memiliki banyak item siswa.
- Satu sesi impor menghasilkan satu log impor dan banyak baris log.
- Log aktivitas merujuk pengguna pelaku. Jika akun dinonaktifkan, log tetap tersimpan.

```text
sekolah 1 ─── 1 instalasi
pengguna 1 ─── * log_aktivitas
pengguna 1 ─── * impor_sesi
tahun_pelajaran 1 ─── * kelas
tahun_pelajaran 1 ─── * keanggotaan_kelas
kelas 1 ─── * keanggotaan_kelas
siswa 1 ─── 1 orang_tua_wali
siswa 1 ─── * keanggotaan_kelas
siswa 1 ─── * peristiwa_siswa
siswa 1 ─── * proses_naik_kelas_item
proses_naik_kelas 1 ─── * proses_naik_kelas_item
impor_sesi 1 ─── 1 log_impor
log_impor 1 ─── * log_impor_baris
```

### 14.3 Tabel `instalasi`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | SMALLINT | PK, CHECK id = 1 | Hanya satu baris. |
| admin_awal_dibuat | BOOLEAN | NOT NULL, default false | Instalasi selesai setelah Admin awal dibuat. |
| dibuat_pada | TIMESTAMPTZ | NOT NULL | Waktu pembuatan Admin awal. |

### 14.4 Tabel `sekolah`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | SMALLINT | PK, CHECK id = 1 | Satu rekaman untuk satu sekolah. |
| nama | VARCHAR(200) | NOT NULL | Nama sekolah. |
| npsn | VARCHAR(20) | NOT NULL, UNIQUE | NPSN. |
| alamat | TEXT | NOT NULL | Alamat sekolah. |
| kabupaten_kota | VARCHAR(100) | NOT NULL | |
| provinsi | VARCHAR(100) | NOT NULL | |
| nama_kepala_sekolah | VARCHAR(150) | NOT NULL | Dipakai pada cetakan. |
| nip_kepala_sekolah | VARCHAR(30) | NULL | Opsional. |
| telepon | VARCHAR(30) | NULL | Teks. |
| email | VARCHAR(150) | NULL | |
| logo_path | VARCHAR(255) | NULL | Path berkas logo. |
| jenjang | VARCHAR(20) | NULL, CHECK SD/SMP/SMA/SMK/lainnya | Opsional. |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| updated_by | UUID | FK `pengguna.id`, NULL | |

Profil boleh masih kosong sebelum pengisian pertama. Cetak ditolak jika `nama` atau `nama_kepala_sekolah` kosong, sesuai bagian 6.2.

### 14.5 Tabel `pengguna`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| nama | VARCHAR(150) | NOT NULL | |
| username | VARCHAR(50) | NOT NULL, UNIQUE | |
| password_hash | VARCHAR(255) | NOT NULL | Hash bcrypt. |
| peran | VARCHAR(20) | NOT NULL, CHECK Admin/Operator | |
| aktif | BOOLEAN | NOT NULL, default true | Akun nonaktif tidak dapat login. |
| wajib_ganti_password | BOOLEAN | NOT NULL, default false | True setelah reset. |
| gagal_login_count | INTEGER | NOT NULL, default 0 | Bertambah saat login gagal. |
| terkunci_sampai | TIMESTAMPTZ | NULL | Diisi 15 menit setelah 5 kali gagal. |
| last_activity_at | TIMESTAMPTZ | NULL | Dipakai untuk sesi 8 jam tidak aktif. |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 14.6 Tabel `tahun_pelajaran`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| nama | VARCHAR(9) | NOT NULL, UNIQUE | Format `2026/2027`. |
| status | VARCHAR(20) | NOT NULL, CHECK Persiapan/Berjalan/Aktif-koreksi/Ditutup | |
| tanggal_mulai | DATE | NULL | |
| tanggal_selesai | DATE | NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

Constraint tambahan: unique index parsial agar hanya satu baris berstatus `Berjalan`.

### 14.7 Tabel `kelas`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| tahun_pelajaran_id | UUID | NOT NULL, FK `tahun_pelajaran.id` | |
| nama_rombel | VARCHAR(50) | NOT NULL | Unik bersama tahun pelajaran. |
| tingkat | SMALLINT | NOT NULL | Contoh: 1–6, 7–9, atau 10–12 sesuai jenjang. |
| kapasitas | INTEGER | NULL | Opsional. |
| aktif | BOOLEAN | NOT NULL, default true | Nonaktif hanya jika kelas kosong. |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

Constraint: `UNIQUE (tahun_pelajaran_id, nama_rombel)`.

### 14.8 Tabel `siswa`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| nis | VARCHAR(30) | NOT NULL, UNIQUE | Tidak dipakai ulang, termasuk arsip. |
| nisn | VARCHAR(10) | UNIQUE jika terisi | Teks. Boleh NULL. |
| nik | VARCHAR(16) | UNIQUE jika terisi | Teks 16 digit jika terisi. |
| nama_lengkap | VARCHAR(150) | NOT NULL | |
| nama_panggilan | VARCHAR(50) | NULL | |
| jenis_kelamin | CHAR(1) | NOT NULL, CHECK L/P | |
| tempat_lahir | VARCHAR(100) | NOT NULL | |
| tanggal_lahir | DATE | NOT NULL | Tidak boleh di masa depan. |
| agama | VARCHAR(30) | NULL | |
| kewarganegaraan | VARCHAR(30) | NOT NULL, default `WNI` | |
| no_kk | VARCHAR(16) | NULL | Teks. |
| no_akta_lahir | VARCHAR(50) | NULL | Dari pemetaan Dapodik. |
| anak_ke | SMALLINT | NULL | |
| jumlah_saudara_kandung | SMALLINT | NULL | |
| kebutuhan_khusus | VARCHAR(100) | NULL | |
| alamat | TEXT | NULL | |
| rt | VARCHAR(5) | NULL | |
| rw | VARCHAR(5) | NULL | |
| desa_kelurahan | VARCHAR(100) | NULL | |
| kecamatan | VARCHAR(100) | NULL | |
| kabupaten_kota | VARCHAR(100) | NULL | |
| provinsi | VARCHAR(100) | NULL | |
| kode_pos | VARCHAR(10) | NULL | Teks. |
| hp_siswa | VARCHAR(20) | NULL | Teks. |
| tanggal_diterima | DATE | NOT NULL | |
| kelas_saat_diterima | VARCHAR(50) | NOT NULL | Teks tingkat/rombel saat masuk. |
| sekolah_asal | VARCHAR(150) | NULL | |
| no_dokumen_asal | VARCHAR(50) | NULL | Nomor ijazah atau surat pindah. |
| status | VARCHAR(20) | NOT NULL, CHECK Terdaftar/Aktif/Pindah/Lulus/Keluar | |
| foto_path | VARCHAR(255) | NULL | Path berkas, bukan isi foto. |
| diarsipkan | BOOLEAN | NOT NULL, default false | |
| alasan_arsip | TEXT | NULL | Wajib diisi saat arsip. |
| diarsipkan_pada | TIMESTAMPTZ | NULL | |
| diarsipkan_oleh | UUID | FK `pengguna.id`, NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | FK `pengguna.id` | |
| updated_by | UUID | FK `pengguna.id` | |

Indeks pencarian: `nama_lengkap`, `nis`, `nisn`, `nik`, `status`, `diarsipkan`.

Unique NISN dan NIK memakai unique index parsial `WHERE kolom IS NOT NULL`, agar banyak siswa boleh belum memiliki NISN atau NIK.

### 14.9 Tabel `orang_tua_wali`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| siswa_id | UUID | PK, FK `siswa.id` | Relasi 1:1. |
| ayah_nama | VARCHAR(150) | NULL | |
| ayah_pendidikan | VARCHAR(50) | NULL | |
| ayah_pekerjaan | VARCHAR(80) | NULL | |
| ayah_penghasilan | VARCHAR(50) | NULL | |
| ayah_nik | VARCHAR(16) | NULL | Teks. |
| ibu_nama | VARCHAR(150) | NULL | Dianjurkan; masuk peringatan kelengkapan. |
| ibu_pendidikan | VARCHAR(50) | NULL | |
| ibu_pekerjaan | VARCHAR(80) | NULL | |
| ibu_penghasilan | VARCHAR(50) | NULL | |
| ibu_nik | VARCHAR(16) | NULL | Teks. |
| wali_nama | VARCHAR(150) | NULL | |
| wali_pendidikan | VARCHAR(50) | NULL | |
| wali_pekerjaan | VARCHAR(80) | NULL | |
| wali_penghasilan | VARCHAR(50) | NULL | |
| wali_nik | VARCHAR(16) | NULL | Teks. |
| hp_orang_tua | VARCHAR(20) | NULL | Satu nomor utama. Teks. |
| alamat_orang_tua | TEXT | NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

### 14.10 Tabel `keanggotaan_kelas`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| siswa_id | UUID | NOT NULL, FK `siswa.id` | |
| tahun_pelajaran_id | UUID | NOT NULL, FK `tahun_pelajaran.id` | |
| kelas_id | UUID | FK `kelas.id`, NULL | Boleh kosong hanya jika siswa Terdaftar dan belum ditempatkan. |
| status_keanggotaan | VARCHAR(20) | NOT NULL, CHECK aktif/naik/tinggal/lulus/keluar/pindah | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | FK `pengguna.id` | |

Constraint: `UNIQUE (siswa_id, tahun_pelajaran_id)`. Naik kelas menambah baris baru. Baris tahun sebelumnya tidak diubah.

### 14.11 Tabel `peristiwa_siswa`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| siswa_id | UUID | NOT NULL, FK `siswa.id` | |
| jenis | VARCHAR(20) | NOT NULL, CHECK masuk/mutasi_masuk/mutasi_keluar/keluar/lulus/naik/tinggal | |
| tanggal | DATE | NOT NULL | |
| keterangan | TEXT | NULL | Alasan atau dasar pencatatan. |
| nomor_surat | VARCHAR(50) | NULL | |
| sekolah_terkait | VARCHAR(150) | NULL | Sekolah asal, tujuan, atau lanjutan. |
| tahun_asal_id | UUID | FK `tahun_pelajaran.id`, NULL | Untuk naik/tinggal. |
| kelas_asal_id | UUID | FK `kelas.id`, NULL | |
| tahun_tujuan_id | UUID | FK `tahun_pelajaran.id`, NULL | |
| kelas_tujuan_id | UUID | FK `kelas.id`, NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | NOT NULL, FK `pengguna.id` | |

### 14.12 Tabel `proses_naik_kelas`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| tahun_asal_id | UUID | NOT NULL, FK `tahun_pelajaran.id` | |
| tahun_tujuan_id | UUID | NOT NULL, FK `tahun_pelajaran.id` | |
| status | VARCHAR(20) | NOT NULL, CHECK pratinjau/dikonfirmasi/dibatalkan | |
| created_by | UUID | NOT NULL, FK `pengguna.id` | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| dikonfirmasi_pada | TIMESTAMPTZ | NULL | |
| dibatalkan_pada | TIMESTAMPTZ | NULL | |

Constraint: paling banyak satu proses berstatus `dikonfirmasi` untuk pasangan tahun asal dan tujuan yang sama. Proses `pratinjau` tidak mengubah data siswa.

### 14.13 Tabel `proses_naik_kelas_item`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| proses_id | UUID | NOT NULL, FK `proses_naik_kelas.id` | |
| siswa_id | UUID | NOT NULL, FK `siswa.id` | |
| kelas_asal_id | UUID | NOT NULL, FK `kelas.id` | |
| keputusan | VARCHAR(20) | NOT NULL, CHECK naik/tinggal/lulus/dikecualikan | |
| kelas_tujuan_id | UUID | FK `kelas.id`, NULL | Wajib untuk naik atau tinggal sebelum konfirmasi. |
| UNIQUE | | `(proses_id, siswa_id)` | |

### 14.14 Tabel `impor_sesi`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| pengguna_id | UUID | NOT NULL, FK `pengguna.id` | |
| nama_file | VARCHAR(255) | NOT NULL | |
| path_file | VARCHAR(255) | NOT NULL | |
| mode | VARCHAR(10) | NOT NULL, CHECK insert/update | |
| baris_header | INTEGER | NOT NULL, default 1 | |
| pemetaan_json | JSONB | NULL | Pemetaan kolom setelah koreksi manual. |
| buat_kelas_otomatis | BOOLEAN | NOT NULL, default false | Hanya Admin yang boleh mengaktifkan. |
| izinkan_timpa_kosong | BOOLEAN | NOT NULL, default false | Hanya untuk mode update. |
| tahun_tujuan_id | UUID | NOT NULL, FK `tahun_pelajaran.id` | |
| status | VARCHAR(20) | NOT NULL, CHECK unggah/pemetaan/pratinjau/selesai/batal | |
| pratinjau_dilihat | BOOLEAN | NOT NULL, default false | Impor ditolak jika masih false. |
| created_at | TIMESTAMPTZ | NOT NULL | |

### 14.15 Tabel `log_impor`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| impor_sesi_id | UUID | NOT NULL, UNIQUE, FK `impor_sesi.id` | |
| waktu | TIMESTAMPTZ | NOT NULL | |
| pengguna_id | UUID | NOT NULL, FK `pengguna.id` | |
| nama_file | VARCHAR(255) | NOT NULL | |
| mode | VARCHAR(10) | NOT NULL | |
| jumlah_berhasil | INTEGER | NOT NULL | |
| jumlah_dilewati | INTEGER | NOT NULL | |
| jumlah_gagal | INTEGER | NOT NULL | |
| path_log | VARCHAR(255) | NULL | Berkas unduhan log. |

### 14.16 Tabel `log_impor_baris`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| log_impor_id | UUID | NOT NULL, FK `log_impor.id` | |
| nomor_baris | INTEGER | NOT NULL | |
| nis | VARCHAR(30) | NULL | |
| nama | VARCHAR(150) | NULL | |
| hasil | VARCHAR(20) | NOT NULL, CHECK berhasil/dilewati/gagal/peringatan | |
| alasan | TEXT | NULL | |

### 14.17 Tabel `log_aktivitas`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| id | UUID | PK | |
| waktu | TIMESTAMPTZ | NOT NULL | |
| pengguna_id | UUID | FK `pengguna.id`, NULL | Boleh kosong untuk login gagal username tidak dikenal. |
| aksi | VARCHAR(50) | NOT NULL | Contoh: login_berhasil, ubah_siswa, arsip, impor, naik_kelas, ekspor. |
| objek | VARCHAR(50) | NULL | Jenis objek. |
| objek_id | VARCHAR(50) | NULL | |
| ringkasan | TEXT | NOT NULL | |

Aplikasi hanya menambah baris. Tidak ada endpoint ubah atau hapus log.

### 14.18 Contoh DDL singkat

```sql
CREATE TABLE tahun_pelajaran (
  id UUID PRIMARY KEY,
  nama VARCHAR(9) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL
    CHECK (status IN ('Persiapan', 'Berjalan', 'Aktif-koreksi', 'Ditutup')),
  tanggal_mulai DATE,
  tanggal_selesai DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_tahun_berjalan
  ON tahun_pelajaran (status)
  WHERE status = 'Berjalan';

CREATE TABLE siswa (
  id UUID PRIMARY KEY,
  nis VARCHAR(30) NOT NULL UNIQUE,
  nisn VARCHAR(10),
  nik VARCHAR(16),
  nama_lengkap VARCHAR(150) NOT NULL,
  jenis_kelamin CHAR(1) NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
  tempat_lahir VARCHAR(100) NOT NULL,
  tanggal_lahir DATE NOT NULL,
  tanggal_diterima DATE NOT NULL,
  kelas_saat_diterima VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL
    CHECK (status IN ('Terdaftar', 'Aktif', 'Pindah', 'Lulus', 'Keluar')),
  foto_path VARCHAR(255),
  diarsipkan BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_siswa_nisn ON siswa (nisn) WHERE nisn IS NOT NULL;
CREATE UNIQUE INDEX uq_siswa_nik ON siswa (nik) WHERE nik IS NOT NULL;

CREATE TABLE keanggotaan_kelas (
  id UUID PRIMARY KEY,
  siswa_id UUID NOT NULL REFERENCES siswa(id) ON DELETE RESTRICT,
  tahun_pelajaran_id UUID NOT NULL REFERENCES tahun_pelajaran(id) ON DELETE RESTRICT,
  kelas_id UUID REFERENCES kelas(id) ON DELETE RESTRICT,
  status_keanggotaan VARCHAR(20) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (siswa_id, tahun_pelajaran_id)
);
```

DDL lengkap mengikuti seluruh tabel pada bagian 14.3 sampai 14.17 melalui migrasi Prisma.

---

## 15. Spesifikasi API

Semua endpoint memakai prefix `/api/v1`. Respons memakai JSON, kecuali unduhan berkas Excel, CSV, PDF, atau log.

Peran:

- **Publik**: tanpa sesi, hanya instalasi dan login.
- **Sesi**: Admin atau Operator yang sudah login.
- **Admin**: hanya Admin.
- **Operator+Admin**: kedua peran, dengan batas yang disebut di deskripsi.

Otorisasi dicek di server. Permintaan tanpa sesi mendapat `401`. Peran yang tidak diizinkan mendapat `403`.

### 15.1 Auth dan instalasi

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| GET | `/setup/status` | Publik | Mengembalikan apakah Admin awal sudah dibuat. |
| POST | `/setup/admin-awal` | Publik | Membuat Admin awal jika instalasi belum selesai. Ditolak jika Admin sudah ada. |
| POST | `/auth/login` | Publik | Login dengan username dan kata sandi. Mencatat log berhasil/gagal. Mengunci akun setelah 5 kali gagal. |
| POST | `/auth/logout` | Sesi | Mengakhiri sesi. |
| GET | `/auth/me` | Sesi | Mengembalikan profil pengguna yang sedang login. |
| POST | `/auth/ganti-password` | Sesi | Mengganti kata sandi. Wajib setelah reset. Minimal 8 karakter. |

### 15.2 Profil sekolah

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| GET | `/sekolah` | Sesi | Membaca profil sekolah untuk tampilan dan cetak. |
| PUT | `/sekolah` | Admin | Menyimpan profil sekolah. |
| POST | `/sekolah/logo` | Admin | Mengunggah logo JPG/PNG maksimal 2 MB. |

### 15.3 Tahun pelajaran

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| GET | `/tahun-pelajaran` | Sesi | Daftar tahun pelajaran. |
| GET | `/tahun-pelajaran/:id` | Sesi | Detail satu tahun. |
| POST | `/tahun-pelajaran` | Admin | Membuat tahun pelajaran format `2026/2027`. |
| PATCH | `/tahun-pelajaran/:id` | Admin | Mengubah nama atau tanggal. Tahun Ditutup ditolak sampai dibuka sebagai Aktif-koreksi. |
| POST | `/tahun-pelajaran/:id/status` | Admin | Mengubah status. Menolak dua tahun Berjalan. Menolak tutup tahun jika naik kelas belum dikonfirmasi. |

### 15.4 Kelas/rombel

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| GET | `/kelas` | Sesi | Daftar kelas. Query wajib atau default: `tahun_pelajaran_id`. |
| POST | `/kelas` | Admin | Membuat kelas pada satu tahun pelajaran. |
| PATCH | `/kelas/:id` | Admin | Mengubah nama, tingkat, atau kapasitas. |
| POST | `/kelas/:id/nonaktifkan` | Admin | Menonaktifkan kelas kosong. Ditolak jika masih ada siswa. |

### 15.5 Siswa

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| GET | `/siswa` | Sesi | Daftar, cari, filter, dan pagination. Default tahun Berjalan, status aktif, 25 baris. Query: `q`, `tahun_pelajaran_id`, `kelas_id`, `status`, `jenis_kelamin`, `kelengkapan`, `arsip`, `page`, `page_size`. |
| POST | `/siswa` | Operator+Admin | Menambah siswa beserta data orang tua/wali. Menolak field wajib kosong dan NIS ganda. |
| GET | `/siswa/:id` | Sesi | Detail siswa, termasuk arsip dan alumni. |
| PATCH | `/siswa/:id` | Operator+Admin | Mengubah data siswa aktif. Siswa yang sudah keluar hanya boleh diubah Admin. Mencatat log perubahan. |
| POST | `/siswa/:id/arsip` | Admin | Mengarsipkan siswa dengan alasan. Tidak menghapus rekaman. |
| POST | `/siswa/:id/foto` | Operator+Admin | Mengunggah foto JPG/PNG maksimal 2 MB. |
| GET | `/siswa/:id/foto` | Sesi | Mengambil berkas foto untuk tampilan. |

Pencarian NISN menormalkan teks agar pencarian tanpa nol di depan tetap menemukan data.

### 15.6 Riwayat, mutasi, dan status

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| GET | `/siswa/:id/riwayat` | Sesi | Riwayat kelas dan peristiwa secara kronologis. |
| POST | `/siswa/:id/peristiwa` | Operator+Admin | Mencatat mutasi masuk, mutasi keluar, keluar, atau lulus. Status Pindah mewajibkan tanggal keluar dan sekolah tujuan. Siswa keluar dari daftar aktif tahun berjalan. |

### 15.7 Naik kelas

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| POST | `/naik-kelas/pratinjau` | Admin | Membuat pratinjau dari tahun asal ke tahun tujuan. Tidak mengubah data siswa. |
| GET | `/naik-kelas/:id` | Admin | Membaca pratinjau dan keputusan per siswa. |
| PATCH | `/naik-kelas/:id/item/:itemId` | Admin | Mengubah keputusan menjadi Naik, Tinggal, Lulus, atau dikecualikan, serta memetakan kelas tujuan. |
| POST | `/naik-kelas/:id/konfirmasi` | Admin | Menulis keanggotaan baru dan peristiwa. Ditolak jika pemetaan kelas tujuan belum lengkap. |
| POST | `/naik-kelas/:id/batal` | Admin | Membatalkan proses yang belum dikonfirmasi, atau membatalkan hasil konfirmasi sesuai prosedur Admin agar pasangan tahun dapat diproses ulang. |

### 15.8 Impor Dapodik

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| POST | `/impor/unggah` | Operator+Admin | Mengunggah `.xlsx` atau `.csv` dan membuat sesi impor. |
| PUT | `/impor/:id/pemetaan` | Operator+Admin | Menyimpan baris header dan pemetaan kolom. |
| GET | `/impor/:id/pratinjau` | Operator+Admin | Menampilkan baris siap, peringatan, dan ditolak. Menandai pratinjau sudah dilihat. |
| POST | `/impor/:id/jalankan` | Operator+Admin | Menjalankan impor setelah pratinjau. Mode Insert atau Update. Tidak menghapus siswa di luar file. |
| GET | `/impor/:id/log` | Operator+Admin | Ringkasan hasil impor. |
| GET | `/impor/:id/log/unduh` | Operator+Admin | Mengunduh log hasil per baris. |

Opsi `buat_kelas_otomatis` hanya diterima jika pelaku adalah Admin.

### 15.9 Cetak

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| POST | `/cetak/siswa/:id` | Operator+Admin | Menghasilkan PDF Buku Induk satu siswa. Query `sertakan_foto` default true. Ditolak jika nama sekolah atau nama kepala sekolah kosong. |
| POST | `/cetak/batch` | Operator+Admin | Menghasilkan satu PDF untuk kelas atau hasil filter. Body memuat filter aktif, urutan NIS atau nama, dan opsi foto. Mengembalikan jumlah siswa sebelum atau bersama unduhan. |

### 15.10 Dashboard

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| GET | `/dashboard` | Sesi | Jumlah siswa aktif tahun Berjalan, distribusi kelas, distribusi jenis kelamin, dan jumlah siswa baru. |
| GET | `/dashboard/tidak-lengkap` | Sesi | Daftar siswa aktif yang field kelengkapannya kosong sesuai bagian 6.12. |

### 15.11 Pengguna

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| GET | `/pengguna` | Admin | Daftar akun. |
| POST | `/pengguna` | Admin | Menambah Operator dengan nama, username, dan kata sandi awal. |
| PATCH | `/pengguna/:id` | Admin | Mengubah nama Operator. |
| POST | `/pengguna/:id/nonaktifkan` | Admin | Menonaktifkan akun. Ditolak jika itu Admin aktif terakhir. |
| POST | `/pengguna/:id/aktifkan` | Admin | Mengaktifkan kembali akun. |
| POST | `/pengguna/:id/reset-password` | Admin | Mereset kata sandi Operator dan menandai wajib ganti kata sandi. |

### 15.12 Ekspor dan log aktivitas

| Method | Path | Role | Deskripsi |
| --- | --- | --- | --- |
| POST | `/ekspor` | Admin | Mengekspor seluruh siswa termasuk arsip, orang tua, riwayat, kelas, dan tahun pelajaran ke Excel atau CSV. NISN, NIK, dan HP sebagai teks. Mencatat log. |
| GET | `/log-aktivitas` | Admin | Daftar log aktivitas. Hanya baca. |

### 15.13 Aturan respons umum

- Validasi gagal: `400` dengan pesan Bahasa Indonesia.
- Tidak login: `401`.
- Peran tidak cukup: `403`.
- Data tidak ditemukan: `404`.
- Konflik aturan bisnis, misalnya NIS ganda atau dua tahun Berjalan: `409`.
- Daftar memakai `page` dan `page_size` 25, 50, atau 100.

---

## 16. Daftar Halaman

Semua halaman data mensyaratkan login, kecuali instalasi awal dan login. Menu mengikuti hak akses bagian 5. Halaman Admin yang dibuka Operator menampilkan penolakan akses.

| Nama halaman | Tujuan | Role | Komponen / aksi utama |
| --- | --- | --- | --- |
| Instalasi Admin awal | Membuat akun Admin pertama pada instalasi baru. | Publik, hanya jika Admin belum ada | Form nama, username, kata sandi; tombol buat Admin. |
| Login | Masuk ke sistem. | Publik | Form username dan kata sandi; pesan akun terkunci atau nonaktif. |
| Ganti kata sandi | Mengganti kata sandi, termasuk setelah reset. | Admin, Operator | Form kata sandi lama, baru, dan konfirmasi. |
| Dashboard | Ringkasan operasional tahun Berjalan. | Admin, Operator | Kartu jumlah aktif, distribusi kelas, distribusi jenis kelamin, siswa baru, daftar data tidak lengkap; angka dapat diklik ke daftar terfilter. |
| Daftar siswa | Mencari dan menempatkan kerja harian pada data siswa. | Admin, Operator | Pencarian, filter tahun/kelas/status/jenis kelamin/kelengkapan/arsip, pagination, tombol tambah, tautan detail. Tombol arsip hanya Admin. |
| Tambah siswa | Mencatat siswa baru. | Admin, Operator | Form identitas, alamat, orang tua/wali, data masuk, kelas; validasi field wajib. |
| Detail siswa | Melihat rekaman lengkap satu siswa. | Admin, Operator | Identitas, orang tua, foto, riwayat kelas, peristiwa, status; aksi edit, unggah foto, cetak. Aksi arsip hanya Admin. |
| Ubah siswa | Memperbarui data siswa. | Admin, Operator; siswa keluar hanya Admin | Form yang sama dengan tambah; simpan perubahan. |
| Unggah foto siswa | Menyimpan pasfoto opsional. | Admin, Operator | Pemilih berkas, pratinjau, validasi JPG/PNG dan 2 MB. |
| Catat mutasi / status | Mencatat pindah, keluar, atau lulus. | Admin, Operator | Form jenis peristiwa, tanggal, alasan, sekolah terkait, nomor surat. |
| Arsip siswa | Menyembunyikan siswa dari daftar aktif tanpa menghapus. | Admin | Dialog alasan arsip; konfirmasi. |
| Tahun pelajaran | Mengelola tahun dan statusnya. | Admin | Daftar tahun, form buat, ubah status, buka kembali tahun Ditutup. |
| Kelas/rombel | Mengelola rombel per tahun. | Admin | Pilih tahun, daftar kelas, form nama/tingkat/kapasitas, nonaktifkan kelas kosong. |
| Naik kelas | Memproses kenaikan secara massal. | Admin | Pilih tahun asal dan tujuan, pratinjau, ubah keputusan per siswa, pemetaan rombel tujuan, konfirmasi, batal. |
| Impor Dapodik | Memasukkan data dari file Daftar PD. | Admin, Operator | Unggah file, tandai baris header, pemetaan kolom, pilih mode Insert/Update, pratinjau, jalankan, unduh log. Opsi buat kelas otomatis hanya Admin. |
| Cetak Buku Induk | Menghasilkan PDF arsip. | Admin, Operator | Cetak per siswa atau batch, opsi foto, pilihan urutan, tampilan jumlah siswa sebelum unduh. |
| Profil sekolah | Mengisi identitas cetak. | Admin | Form field wajib dan opsional, unggah logo. |
| Pengguna | Mengelola akun Operator. | Admin | Daftar akun, tambah Operator, ubah nama, nonaktifkan, aktifkan, reset kata sandi. |
| Log aktivitas | Menelusuri jejak aktivitas inti. | Admin | Tabel log hanya baca, filter waktu/aksi/pengguna. |
| Ekspor cadangan | Mengunduh seluruh data untuk cadangan. | Admin | Pilih Excel atau CSV, unduh, konfirmasi bahwa arsip ikut diekspor. |
| Akses ditolak | Menolak halaman di luar peran. | Admin, Operator | Pesan penolakan dan tautan kembali. |
| Tidak ditemukan | Menangani rute yang tidak ada. | Admin, Operator | Pesan dan tautan ke dashboard. |

Alur instalasi: jika Admin awal belum ada, pengguna diarahkan ke halaman Instalasi Admin awal. Setelah itu, halaman Login menjadi pintu masuk.

---

## 17. Struktur Project

Struktur berikut disarankan untuk repositori tunggal berisi frontend dan backend. Nama folder boleh disesuaikan selama pemisahan modul tetap jelas.

```text
buku-induk-siswa/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/                 # klien Axios dan pemanggilan endpoint
│   │   ├── components/          # komponen UI bersama
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── siswa/
│   │   │   ├── tahun-pelajaran/
│   │   │   ├── kelas/
│   │   │   ├── impor/
│   │   │   ├── cetak/
│   │   │   ├── pengguna/
│   │   │   ├── sekolah/
│   │   │   └── log/
│   │   ├── layouts/
│   │   ├── pages/               # satu berkas per halaman bagian 16
│   │   ├── routes/              # rute dan penjaga peran di UI
│   │   ├── styles/
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.ts
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── common/              # guard, decorator peran, filter error
│   │   ├── config/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── setup/
│   │   │   ├── sekolah/
│   │   │   ├── tahun-pelajaran/
│   │   │   ├── kelas/
│   │   │   ├── siswa/
│   │   │   ├── riwayat/
│   │   │   ├── naik-kelas/
│   │   │   ├── impor/
│   │   │   ├── cetak/
│   │   │   ├── dashboard/
│   │   │   ├── pengguna/
│   │   │   ├── ekspor/
│   │   │   └── log-aktivitas/
│   │   └── prisma/
│   ├── storage/                 # tidak masuk git
│   │   ├── foto/
│   │   ├── logo/
│   │   ├── impor/
│   │   ├── ekspor/
│   │   └── cetak/
│   ├── scripts/
│   │   └── pulihkan-admin.ts    # prosedur server untuk pemulihan Admin
│   ├── package.json
│   └── tsconfig.json
├── docs/
│   └── PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md
└── README.md
```

Catatan struktur:

- Setiap modul backend memuat controller, service, dan DTO.
- Guard peran dipasang di controller, bukan hanya di frontend.
- Folder `storage/` berada di server dan masuk prosedur cadangan bersama dump PostgreSQL.
- Frontend memanggil backend melalui `/api/v1`. Pada development, Vite mem-proxy permintaan itu ke NestJS.

---

## 18. Glosarium

| Istilah | Arti dalam dokumen ini |
| --- | --- |
| Buku Induk | Arsip sekolah tentang riwayat setiap peserta didik sejak diterima sampai keluar atau lulus. |
| Dapodik | Aplikasi pendataan nasional. Sumber impor pada produk ini adalah file, bukan koneksi langsung. |
| Daftar PD | Berkas Excel daftar peserta didik yang diunduh dari Dapodik. |
| NIS / NIPD | Nomor induk peserta didik yang dibuat sekolah. |
| NISN | Nomor Induk Siswa Nasional. |
| Rombel | Rombongan belajar atau kelas pada satu tahun pelajaran. |
| Tahun Berjalan | Tahun pelajaran yang menjadi default operasional harian. |
| Aktif-koreksi | Tahun pelajaran yang masih boleh dibuka untuk perbaikan data, di luar tahun berjalan. |
| Arsip siswa | Rekaman yang disembunyikan dari daftar aktif tetapi tetap tersimpan dan dapat dicetak. |
| NestJS | Kerangka backend Node.js yang dikunci pada Versi 1.2. |
| PostgreSQL | Basis data relasional yang dikunci pada Versi 1.2. |
| Prisma | ORM yang dipakai untuk skema dan migrasi PostgreSQL. |

---

— Akhir Dokumen PRD Versi 1.2 —
