import { z } from 'zod';

export const kelasFormSchema = z.object({
  nama_rombel: z
    .string()
    .trim()
    .min(1, 'Nama rombel wajib diisi.')
    .max(50, 'Nama rombel maksimal 50 karakter.'),
  tingkat: z
    .string()
    .trim()
    .min(1, 'Tingkat kelas wajib diisi.')
    .refine((val) => {
      const n = Number(val);
      return Number.isInteger(n) && n >= 1 && n <= 12;
    }, 'Tingkat kelas harus bilangan bulat antara 1 sampai 12.'),
  kapasitas: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((val) => {
      if (!val) return true;
      const n = Number(val);
      return Number.isInteger(n) && n >= 1 && n <= 500;
    }, 'Kapasitas harus bilangan bulat antara 1 sampai 500.'),
});

export type KelasFormValues = z.infer<typeof kelasFormSchema>;
