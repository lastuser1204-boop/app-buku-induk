import { z } from 'zod';

export const STATUS_TAHUN_OPTIONS = [
  'Persiapan',
  'Berjalan',
  'Aktif-koreksi',
  'Ditutup',
] as const;

const namaTahunSchema = z
  .string()
  .trim()
  .regex(/^\d{4}\/\d{4}$/, 'Format tahun pelajaran harus YYYY/YYYY, misalnya 2026/2027.')
  .refine((val) => {
    const [awal, akhir] = val.split('/').map(Number);
    return akhir === awal + 1;
  }, 'Tahun pelajaran harus berurutan satu tahun, misalnya 2026/2027.');

const optionalDateSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || /^\d{4}-\d{2}-\d{2}$/.test(val),
    'Format tanggal harus YYYY-MM-DD.',
  )
  .optional()
  .or(z.literal(''));

export const createTahunPelajaranSchema = z
  .object({
    nama: namaTahunSchema,
    status: z.enum(STATUS_TAHUN_OPTIONS),
    tanggal_mulai: optionalDateSchema,
    tanggal_selesai: optionalDateSchema,
  })
  .refine(
    (data) => {
      if (data.tanggal_mulai && data.tanggal_selesai) {
        return data.tanggal_selesai >= data.tanggal_mulai;
      }
      return true;
    },
    {
      message: 'Tanggal selesai tidak boleh lebih awal daripada tanggal mulai.',
      path: ['tanggal_selesai'],
    },
  );

export type CreateTahunPelajaranFormValues = z.infer<typeof createTahunPelajaranSchema>;

export const editTahunPelajaranSchema = z
  .object({
    nama: namaTahunSchema,
    tanggal_mulai: optionalDateSchema,
    tanggal_selesai: optionalDateSchema,
  })
  .refine(
    (data) => {
      if (data.tanggal_mulai && data.tanggal_selesai) {
        return data.tanggal_selesai >= data.tanggal_mulai;
      }
      return true;
    },
    {
      message: 'Tanggal selesai tidak boleh lebih awal daripada tanggal mulai.',
      path: ['tanggal_selesai'],
    },
  );

export type EditTahunPelajaranFormValues = z.infer<typeof editTahunPelajaranSchema>;
