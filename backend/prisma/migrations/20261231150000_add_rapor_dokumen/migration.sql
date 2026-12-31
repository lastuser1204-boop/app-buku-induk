-- CreateTable rapor_dokumen (arsip file PDF rapor per siswa, tahun pelajaran, dan semester)
CREATE TABLE "rapor_dokumen" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "siswa_id" UUID NOT NULL,
  "tahun_pelajaran_id" UUID NOT NULL,
  "kelas_id" UUID,
  "semester" VARCHAR(10) NOT NULL,
  "nama_file_asli" VARCHAR(255) NOT NULL,
  "path_file" VARCHAR(255) NOT NULL,
  "ukuran_byte" INTEGER NOT NULL,
  "tanggal_rapor" DATE,
  "catatan" TEXT,
  "diunggah_oleh" UUID NOT NULL,
  "diperbarui_oleh" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "rapor_dokumen_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_rapor_dokumen_semester" CHECK ("semester" IN ('Ganjil', 'Genap')),
  CONSTRAINT "chk_rapor_dokumen_ukuran_byte" CHECK ("ukuran_byte" > 0),
  CONSTRAINT "rapor_dokumen_siswa_id_fkey" FOREIGN KEY ("siswa_id") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "rapor_dokumen_tahun_pelajaran_id_fkey" FOREIGN KEY ("tahun_pelajaran_id") REFERENCES "tahun_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "rapor_dokumen_kelas_id_fkey" FOREIGN KEY ("kelas_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "rapor_dokumen_diunggah_oleh_fkey" FOREIGN KEY ("diunggah_oleh") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "rapor_dokumen_diperbarui_oleh_fkey" FOREIGN KEY ("diperbarui_oleh") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "uq_rapor_siswa_tahun_semester" ON "rapor_dokumen"("siswa_id", "tahun_pelajaran_id", "semester");
CREATE INDEX "idx_rapor_dokumen_siswa_id" ON "rapor_dokumen"("siswa_id");
CREATE INDEX "idx_rapor_dokumen_tahun_pelajaran_id" ON "rapor_dokumen"("tahun_pelajaran_id");
CREATE INDEX "idx_rapor_dokumen_kelas_id" ON "rapor_dokumen"("kelas_id");
CREATE INDEX "idx_rapor_dokumen_diunggah_oleh" ON "rapor_dokumen"("diunggah_oleh");
CREATE INDEX "idx_rapor_dokumen_diperbarui_oleh" ON "rapor_dokumen"("diperbarui_oleh");
