-- Migrasi awal Aplikasi Buku Induk Siswa Digital (PRD v1.2 Bagian 14.3 - 14.17)

-- 14.3 instalasi
CREATE TABLE "instalasi" (
  "id" SMALLINT NOT NULL,
  "admin_awal_dibuat" BOOLEAN NOT NULL DEFAULT false,
  "dibuat_pada" TIMESTAMPTZ(6),
  CONSTRAINT "instalasi_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_instalasi_id" CHECK ("id" = 1)
);

-- 14.5 pengguna (dibuat lebih dulu karena dirujuk oleh tabel lain)
CREATE TABLE "pengguna" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "nama" VARCHAR(150) NOT NULL,
  "username" VARCHAR(50) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "peran" VARCHAR(20) NOT NULL,
  "aktif" BOOLEAN NOT NULL DEFAULT true,
  "wajib_ganti_password" BOOLEAN NOT NULL DEFAULT false,
  "gagal_login_count" INTEGER NOT NULL DEFAULT 0,
  "terkunci_sampai" TIMESTAMPTZ(6),
  "last_activity_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_pengguna_peran" CHECK ("peran" IN ('Admin', 'Operator'))
);
CREATE UNIQUE INDEX "pengguna_username_key" ON "pengguna"("username");

-- 14.4 sekolah
CREATE TABLE "sekolah" (
  "id" SMALLINT NOT NULL,
  "nama" VARCHAR(200),
  "npsn" VARCHAR(20),
  "alamat" TEXT,
  "kabupaten_kota" VARCHAR(100),
  "provinsi" VARCHAR(100),
  "nama_kepala_sekolah" VARCHAR(150),
  "nip_kepala_sekolah" VARCHAR(30),
  "telepon" VARCHAR(30),
  "email" VARCHAR(150),
  "logo_path" VARCHAR(255),
  "jenjang" VARCHAR(20),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_by" UUID,
  CONSTRAINT "sekolah_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_sekolah_id" CHECK ("id" = 1),
  CONSTRAINT "chk_sekolah_jenjang" CHECK ("jenjang" IS NULL OR "jenjang" IN ('SD', 'SMP', 'SMA', 'SMK', 'lainnya')),
  CONSTRAINT "sekolah_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "sekolah_npsn_key" ON "sekolah"("npsn");

-- 14.6 tahun_pelajaran
CREATE TABLE "tahun_pelajaran" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "nama" VARCHAR(9) NOT NULL,
  "status" VARCHAR(20) NOT NULL,
  "tanggal_mulai" DATE,
  "tanggal_selesai" DATE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tahun_pelajaran_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_tahun_pelajaran_status" CHECK ("status" IN ('Persiapan', 'Berjalan', 'Aktif-koreksi', 'Ditutup'))
);
CREATE UNIQUE INDEX "tahun_pelajaran_nama_key" ON "tahun_pelajaran"("nama");
CREATE UNIQUE INDEX "uq_tahun_berjalan" ON "tahun_pelajaran"("status") WHERE "status" = 'Berjalan';

-- 14.7 kelas
CREATE TABLE "kelas" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tahun_pelajaran_id" UUID NOT NULL,
  "nama_rombel" VARCHAR(50) NOT NULL,
  "tingkat" SMALLINT NOT NULL,
  "kapasitas" INTEGER,
  "aktif" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kelas_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "kelas_tahun_pelajaran_id_fkey" FOREIGN KEY ("tahun_pelajaran_id") REFERENCES "tahun_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "kelas_tahun_pelajaran_id_nama_rombel_key" ON "kelas"("tahun_pelajaran_id", "nama_rombel");

-- 14.8 siswa
CREATE TABLE "siswa" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "nis" VARCHAR(30) NOT NULL,
  "nisn" VARCHAR(10),
  "nik" VARCHAR(16),
  "nama_lengkap" VARCHAR(150) NOT NULL,
  "nama_panggilan" VARCHAR(50),
  "jenis_kelamin" CHAR(1) NOT NULL,
  "tempat_lahir" VARCHAR(100) NOT NULL,
  "tanggal_lahir" DATE NOT NULL,
  "agama" VARCHAR(30),
  "kewarganegaraan" VARCHAR(30) NOT NULL DEFAULT 'WNI',
  "no_kk" VARCHAR(16),
  "no_akta_lahir" VARCHAR(50),
  "anak_ke" SMALLINT,
  "jumlah_saudara_kandung" SMALLINT,
  "kebutuhan_khusus" VARCHAR(100),
  "alamat" TEXT,
  "rt" VARCHAR(5),
  "rw" VARCHAR(5),
  "desa_kelurahan" VARCHAR(100),
  "kecamatan" VARCHAR(100),
  "kabupaten_kota" VARCHAR(100),
  "provinsi" VARCHAR(100),
  "kode_pos" VARCHAR(10),
  "hp_siswa" VARCHAR(20),
  "tanggal_diterima" DATE NOT NULL,
  "kelas_saat_diterima" VARCHAR(50) NOT NULL,
  "sekolah_asal" VARCHAR(150),
  "no_dokumen_asal" VARCHAR(50),
  "status" VARCHAR(20) NOT NULL,
  "foto_path" VARCHAR(255),
  "diarsipkan" BOOLEAN NOT NULL DEFAULT false,
  "alasan_arsip" TEXT,
  "diarsipkan_pada" TIMESTAMPTZ(6),
  "diarsipkan_oleh" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  CONSTRAINT "siswa_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_siswa_jenis_kelamin" CHECK ("jenis_kelamin" IN ('L', 'P')),
  CONSTRAINT "chk_siswa_status" CHECK ("status" IN ('Terdaftar', 'Aktif', 'Pindah', 'Lulus', 'Keluar')),
  CONSTRAINT "siswa_diarsipkan_oleh_fkey" FOREIGN KEY ("diarsipkan_oleh") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "siswa_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "siswa_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "siswa_nis_key" ON "siswa"("nis");
CREATE UNIQUE INDEX "uq_siswa_nisn" ON "siswa"("nisn") WHERE "nisn" IS NOT NULL;
CREATE UNIQUE INDEX "uq_siswa_nik" ON "siswa"("nik") WHERE "nik" IS NOT NULL;
CREATE INDEX "idx_siswa_nama_lengkap" ON "siswa"("nama_lengkap");
CREATE INDEX "idx_siswa_status" ON "siswa"("status");
CREATE INDEX "idx_siswa_diarsipkan" ON "siswa"("diarsipkan");

-- 14.9 orang_tua_wali
CREATE TABLE "orang_tua_wali" (
  "siswa_id" UUID NOT NULL,
  "ayah_nama" VARCHAR(150),
  "ayah_pendidikan" VARCHAR(50),
  "ayah_pekerjaan" VARCHAR(80),
  "ayah_penghasilan" VARCHAR(50),
  "ayah_nik" VARCHAR(16),
  "ibu_nama" VARCHAR(150),
  "ibu_pendidikan" VARCHAR(50),
  "ibu_pekerjaan" VARCHAR(80),
  "ibu_penghasilan" VARCHAR(50),
  "ibu_nik" VARCHAR(16),
  "wali_nama" VARCHAR(150),
  "wali_pendidikan" VARCHAR(50),
  "wali_pekerjaan" VARCHAR(80),
  "wali_penghasilan" VARCHAR(50),
  "wali_nik" VARCHAR(16),
  "hp_orang_tua" VARCHAR(20),
  "alamat_orang_tua" TEXT,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "orang_tua_wali_pkey" PRIMARY KEY ("siswa_id"),
  CONSTRAINT "orang_tua_wali_siswa_id_fkey" FOREIGN KEY ("siswa_id") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 14.10 keanggotaan_kelas
CREATE TABLE "keanggotaan_kelas" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "siswa_id" UUID NOT NULL,
  "tahun_pelajaran_id" UUID NOT NULL,
  "kelas_id" UUID,
  "status_keanggotaan" VARCHAR(20) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID,
  CONSTRAINT "keanggotaan_kelas_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_keanggotaan_status" CHECK ("status_keanggotaan" IN ('aktif', 'naik', 'tinggal', 'lulus', 'keluar', 'pindah')),
  CONSTRAINT "keanggotaan_kelas_siswa_id_fkey" FOREIGN KEY ("siswa_id") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "keanggotaan_kelas_tahun_pelajaran_id_fkey" FOREIGN KEY ("tahun_pelajaran_id") REFERENCES "tahun_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "keanggotaan_kelas_kelas_id_fkey" FOREIGN KEY ("kelas_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "keanggotaan_kelas_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "keanggotaan_kelas_siswa_id_tahun_pelajaran_id_key" ON "keanggotaan_kelas"("siswa_id", "tahun_pelajaran_id");

-- 14.11 peristiwa_siswa
CREATE TABLE "peristiwa_siswa" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "siswa_id" UUID NOT NULL,
  "jenis" VARCHAR(20) NOT NULL,
  "tanggal" DATE NOT NULL,
  "keterangan" TEXT,
  "nomor_surat" VARCHAR(50),
  "sekolah_terkait" VARCHAR(150),
  "tahun_asal_id" UUID,
  "kelas_asal_id" UUID,
  "tahun_tujuan_id" UUID,
  "kelas_tujuan_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID NOT NULL,
  CONSTRAINT "peristiwa_siswa_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_peristiwa_jenis" CHECK ("jenis" IN ('masuk', 'mutasi_masuk', 'mutasi_keluar', 'keluar', 'lulus', 'naik', 'tinggal')),
  CONSTRAINT "peristiwa_siswa_siswa_id_fkey" FOREIGN KEY ("siswa_id") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "peristiwa_siswa_tahun_asal_id_fkey" FOREIGN KEY ("tahun_asal_id") REFERENCES "tahun_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "peristiwa_siswa_kelas_asal_id_fkey" FOREIGN KEY ("kelas_asal_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "peristiwa_siswa_tahun_tujuan_id_fkey" FOREIGN KEY ("tahun_tujuan_id") REFERENCES "tahun_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "peristiwa_siswa_kelas_tujuan_id_fkey" FOREIGN KEY ("kelas_tujuan_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "peristiwa_siswa_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 14.12 proses_naik_kelas
CREATE TABLE "proses_naik_kelas" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tahun_asal_id" UUID NOT NULL,
  "tahun_tujuan_id" UUID NOT NULL,
  "status" VARCHAR(20) NOT NULL,
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dikonfirmasi_pada" TIMESTAMPTZ(6),
  "dibatalkan_pada" TIMESTAMPTZ(6),
  CONSTRAINT "proses_naik_kelas_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_proses_naik_kelas_status" CHECK ("status" IN ('pratinjau', 'dikonfirmasi', 'dibatalkan')),
  CONSTRAINT "proses_naik_kelas_tahun_asal_id_fkey" FOREIGN KEY ("tahun_asal_id") REFERENCES "tahun_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "proses_naik_kelas_tahun_tujuan_id_fkey" FOREIGN KEY ("tahun_tujuan_id") REFERENCES "tahun_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "proses_naik_kelas_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "uq_proses_naik_kelas_dikonfirmasi" ON "proses_naik_kelas"("tahun_asal_id", "tahun_tujuan_id") WHERE "status" = 'dikonfirmasi';

-- 14.13 proses_naik_kelas_item
CREATE TABLE "proses_naik_kelas_item" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "proses_id" UUID NOT NULL,
  "siswa_id" UUID NOT NULL,
  "kelas_asal_id" UUID NOT NULL,
  "keputusan" VARCHAR(20) NOT NULL,
  "kelas_tujuan_id" UUID,
  CONSTRAINT "proses_naik_kelas_item_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_proses_naik_kelas_item_keputusan" CHECK ("keputusan" IN ('naik', 'tinggal', 'lulus', 'dikecualikan')),
  CONSTRAINT "proses_naik_kelas_item_proses_id_fkey" FOREIGN KEY ("proses_id") REFERENCES "proses_naik_kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "proses_naik_kelas_item_siswa_id_fkey" FOREIGN KEY ("siswa_id") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "proses_naik_kelas_item_kelas_asal_id_fkey" FOREIGN KEY ("kelas_asal_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "proses_naik_kelas_item_kelas_tujuan_id_fkey" FOREIGN KEY ("kelas_tujuan_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "proses_naik_kelas_item_proses_id_siswa_id_key" ON "proses_naik_kelas_item"("proses_id", "siswa_id");

-- 14.14 impor_sesi
CREATE TABLE "impor_sesi" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "pengguna_id" UUID NOT NULL,
  "nama_file" VARCHAR(255) NOT NULL,
  "path_file" VARCHAR(255) NOT NULL,
  "mode" VARCHAR(10) NOT NULL,
  "baris_header" INTEGER NOT NULL DEFAULT 1,
  "pemetaan_json" JSONB,
  "buat_kelas_otomatis" BOOLEAN NOT NULL DEFAULT false,
  "izinkan_timpa_kosong" BOOLEAN NOT NULL DEFAULT false,
  "tahun_tujuan_id" UUID NOT NULL,
  "status" VARCHAR(20) NOT NULL,
  "pratinjau_dilihat" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "impor_sesi_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_impor_sesi_mode" CHECK ("mode" IN ('insert', 'update')),
  CONSTRAINT "chk_impor_sesi_status" CHECK ("status" IN ('unggah', 'pemetaan', 'pratinjau', 'selesai', 'batal')),
  CONSTRAINT "impor_sesi_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "impor_sesi_tahun_tujuan_id_fkey" FOREIGN KEY ("tahun_tujuan_id") REFERENCES "tahun_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 14.15 log_impor
CREATE TABLE "log_impor" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "impor_sesi_id" UUID NOT NULL,
  "waktu" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "pengguna_id" UUID NOT NULL,
  "nama_file" VARCHAR(255) NOT NULL,
  "mode" VARCHAR(10) NOT NULL,
  "jumlah_berhasil" INTEGER NOT NULL,
  "jumlah_dilewati" INTEGER NOT NULL,
  "jumlah_gagal" INTEGER NOT NULL,
  "path_log" VARCHAR(255),
  CONSTRAINT "log_impor_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_log_impor_mode" CHECK ("mode" IN ('insert', 'update')),
  CONSTRAINT "log_impor_impor_sesi_id_fkey" FOREIGN KEY ("impor_sesi_id") REFERENCES "impor_sesi"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "log_impor_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "log_impor_impor_sesi_id_key" ON "log_impor"("impor_sesi_id");

-- 14.16 log_impor_baris
CREATE TABLE "log_impor_baris" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "log_impor_id" UUID NOT NULL,
  "nomor_baris" INTEGER NOT NULL,
  "nis" VARCHAR(30),
  "nama" VARCHAR(150),
  "hasil" VARCHAR(20) NOT NULL,
  "alasan" TEXT,
  CONSTRAINT "log_impor_baris_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_log_impor_baris_hasil" CHECK ("hasil" IN ('berhasil', 'dilewati', 'gagal', 'peringatan')),
  CONSTRAINT "log_impor_baris_log_impor_id_fkey" FOREIGN KEY ("log_impor_id") REFERENCES "log_impor"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 14.17 log_aktivitas
CREATE TABLE "log_aktivitas" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "waktu" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "pengguna_id" UUID,
  "aksi" VARCHAR(50) NOT NULL,
  "objek" VARCHAR(50),
  "objek_id" VARCHAR(50),
  "ringkasan" TEXT NOT NULL,
  CONSTRAINT "log_aktivitas_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "log_aktivitas_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "idx_log_aktivitas_waktu" ON "log_aktivitas"("waktu");
CREATE INDEX "idx_log_aktivitas_aksi" ON "log_aktivitas"("aksi");
