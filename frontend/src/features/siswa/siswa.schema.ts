import { z } from 'zod';
import { getTodayJakartaIso } from './siswa.constants';

const optionalDigitExact = (len: number, label: string) =>
  z
    .string()
    .trim()
    .refine((val) => val === '' || new RegExp(`^\\d{${len}}$`).test(val), {
      message: `${label} harus terdiri dari tepat ${len} digit angka.`,
    });

const optionalIntString = (minVal: number, maxVal: number, label: string) =>
  z
    .string()
    .trim()
    .refine(
      (val) => {
        if (val === '') return true;
        if (!/^\d+$/.test(val)) return false;
        const n = Number(val);
        return n >= minVal && n <= maxVal;
      },
      { message: `${label} harus berupa angka bulat antara ${minVal} sampai ${maxVal}.` },
    );

export const siswaFormSchema = z
  .object({
    nis: z.string().trim().min(1, 'NIS wajib diisi.').max(30, 'NIS maksimal 30 karakter.'),
    nisn: optionalDigitExact(10, 'NISN'),
    nik: optionalDigitExact(16, 'NIK'),
    nama_lengkap: z
      .string()
      .trim()
      .min(1, 'Nama lengkap wajib diisi.')
      .max(150, 'Nama lengkap maksimal 150 karakter.'),
    nama_panggilan: z.string().trim().max(50, 'Nama panggilan maksimal 50 karakter.'),
    jenis_kelamin: z.enum(['L', 'P'], {
      message: 'Jenis kelamin wajib dipilih (L atau P).',
    }),
    tempat_lahir: z
      .string()
      .trim()
      .min(1, 'Tempat lahir wajib diisi.')
      .max(100, 'Tempat lahir maksimal 100 karakter.'),
    tanggal_lahir: z
      .string()
      .trim()
      .min(1, 'Tanggal lahir wajib diisi.')
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir tidak valid.')
      .refine((val) => val <= getTodayJakartaIso(), {
        message: 'Tanggal lahir tidak boleh di masa depan.',
      }),
    agama: z.string().trim().max(30, 'Agama maksimal 30 karakter.'),
    kewarganegaraan: z.string().trim().max(30, 'Kewarganegaraan maksimal 30 karakter.'),
    no_kk: z.string().trim().max(16, 'Nomor KK maksimal 16 karakter.'),
    no_akta_lahir: z.string().trim().max(50, 'Nomor akta lahir maksimal 50 karakter.'),
    anak_ke: optionalIntString(1, 99, 'Anak ke'),
    jumlah_saudara_kandung: optionalIntString(0, 99, 'Jumlah saudara kandung'),
    kebutuhan_khusus: z.string().trim().max(100, 'Kebutuhan khusus maksimal 100 karakter.'),
    alamat: z.string().trim(),
    rt: z.string().trim().max(5, 'RT maksimal 5 karakter.'),
    rw: z.string().trim().max(5, 'RW maksimal 5 karakter.'),
    desa_kelurahan: z.string().trim().max(100, 'Desa/Kelurahan maksimal 100 karakter.'),
    kecamatan: z.string().trim().max(100, 'Kecamatan maksimal 100 karakter.'),
    kabupaten_kota: z.string().trim().max(100, 'Kabupaten/Kota maksimal 100 karakter.'),
    provinsi: z.string().trim().max(100, 'Provinsi maksimal 100 karakter.'),
    kode_pos: z.string().trim().max(10, 'Kode pos maksimal 10 karakter.'),
    hp_siswa: z.string().trim().max(20, 'Nomor HP siswa maksimal 20 karakter.'),
    tanggal_diterima: z
      .string()
      .trim()
      .min(1, 'Tanggal diterima wajib diisi.')
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal diterima tidak valid.'),
    kelas_saat_diterima: z
      .string()
      .trim()
      .min(1, 'Kelas saat diterima wajib diisi.')
      .max(50, 'Kelas saat diterima maksimal 50 karakter.'),
    sekolah_asal: z.string().trim().max(150, 'Sekolah asal maksimal 150 karakter.'),
    no_dokumen_asal: z.string().trim().max(50, 'Nomor dokumen asal maksimal 50 karakter.'),
    status: z.enum(['Aktif', 'Terdaftar', 'Pindah', 'Lulus', 'Keluar']),
    jenis_masuk: z.enum(['masuk', 'mutasi_masuk']),
    tahun_pelajaran_id: z.string().trim(),
    kelas_id: z.string().trim(),
    // Orang tua / wali
    ayah_nama: z.string().trim().max(150),
    ayah_pendidikan: z.string().trim().max(50),
    ayah_pekerjaan: z.string().trim().max(80),
    ayah_penghasilan: z.string().trim().max(50),
    ayah_nik: optionalDigitExact(16, 'NIK ayah'),
    ibu_nama: z.string().trim().max(150),
    ibu_pendidikan: z.string().trim().max(50),
    ibu_pekerjaan: z.string().trim().max(80),
    ibu_penghasilan: z.string().trim().max(50),
    ibu_nik: optionalDigitExact(16, 'NIK ibu'),
    wali_nama: z.string().trim().max(150),
    wali_pendidikan: z.string().trim().max(50),
    wali_pekerjaan: z.string().trim().max(80),
    wali_penghasilan: z.string().trim().max(50),
    wali_nik: optionalDigitExact(16, 'NIK wali'),
    hp_orang_tua: z.string().trim().max(20, 'Nomor HP orang tua/wali maksimal 20 karakter.'),
    alamat_orang_tua: z.string().trim(),
  })
  .superRefine((data, ctx) => {
    if (data.tanggal_diterima && data.tanggal_lahir && data.tanggal_diterima < data.tanggal_lahir) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tanggal_diterima'],
        message: 'Tanggal diterima tidak boleh lebih awal dari tanggal lahir.',
      });
    }
    if (data.status === 'Aktif' && !data.kelas_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['kelas_id'],
        message:
          'Siswa berstatus Aktif wajib ditempatkan pada kelas/rombel. Pilih kelas atau gunakan status Terdaftar.',
      });
    }
  });

export type SiswaFormValues = z.infer<typeof siswaFormSchema>;

export const arsipSiswaSchema = z.object({
  alasan: z
    .string()
    .trim()
    .min(1, 'Alasan pengarsipan wajib diisi.')
    .max(1000, 'Alasan pengarsipan maksimal 1000 karakter.'),
});

export type ArsipSiswaFormValues = z.infer<typeof arsipSiswaSchema>;

export const peristiwaFormSchema = z
  .object({
    jenis: z.enum(['mutasi_keluar', 'keluar', 'lulus', 'mutasi_masuk']),
    tanggal: z
      .string()
      .trim()
      .min(1, 'Tanggal peristiwa wajib diisi.')
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid.'),
    sekolah_terkait: z.string().trim().max(150, 'Nama sekolah maksimal 150 karakter.'),
    nomor_surat: z.string().trim().max(50, 'Nomor surat/ijazah maksimal 50 karakter.'),
    keterangan: z.string().trim().max(1000, 'Keterangan maksimal 1000 karakter.'),
    tahun_pelajaran_id: z.string().trim(),
    kelas_tujuan_id: z.string().trim(),
  })
  .superRefine((data, ctx) => {
    if (data.jenis === 'mutasi_keluar' && !data.sekolah_terkait) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sekolah_terkait'],
        message: 'Sekolah tujuan wajib diisi untuk status Pindah / mutasi keluar.',
      });
    }
    if (data.jenis === 'keluar' && !data.keterangan) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['keterangan'],
        message: 'Alasan atau dasar pencatatan wajib diisi untuk status Keluar.',
      });
    }
    if (data.jenis === 'mutasi_masuk') {
      if (!data.sekolah_terkait) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sekolah_terkait'],
          message: 'Sekolah asal wajib diisi untuk mutasi masuk.',
        });
      }
      if (!data.kelas_tujuan_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['kelas_tujuan_id'],
          message: 'Kelas penempatan wajib dipilih untuk mutasi masuk.',
        });
      }
    }
  });

export type PeristiwaFormValues = z.infer<typeof peristiwaFormSchema>;
