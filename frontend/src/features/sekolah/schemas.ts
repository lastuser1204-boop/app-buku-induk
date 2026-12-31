import { z } from 'zod';

export const JENJANG_OPTIONS = [
  { value: '', label: '— Pilih jenjang (opsional) —' },
  { value: 'SD', label: 'SD' },
  { value: 'SMP', label: 'SMP' },
  { value: 'SMA', label: 'SMA' },
  { value: 'SMK', label: 'SMK' },
  { value: 'lainnya', label: 'Lainnya' },
] as const;

export const profilSekolahSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(1, 'Nama sekolah wajib diisi.')
    .max(200, 'Nama sekolah maksimal 200 karakter.'),
  npsn: z
    .string()
    .trim()
    .min(1, 'NPSN wajib diisi.')
    .max(20, 'NPSN maksimal 20 karakter.'),
  alamat: z.string().trim().min(1, 'Alamat sekolah wajib diisi.'),
  kabupaten_kota: z
    .string()
    .trim()
    .min(1, 'Kabupaten/Kota wajib diisi.')
    .max(100, 'Kabupaten/Kota maksimal 100 karakter.'),
  provinsi: z
    .string()
    .trim()
    .min(1, 'Provinsi wajib diisi.')
    .max(100, 'Provinsi maksimal 100 karakter.'),
  nama_kepala_sekolah: z
    .string()
    .trim()
    .min(1, 'Nama kepala sekolah wajib diisi.')
    .max(150, 'Nama kepala sekolah maksimal 150 karakter.'),
  nip_kepala_sekolah: z
    .string()
    .trim()
    .max(30, 'NIP kepala sekolah maksimal 30 karakter.')
    .optional()
    .or(z.literal('')),
  telepon: z
    .string()
    .trim()
    .max(30, 'Nomor telepon maksimal 30 karakter.')
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .trim()
    .max(150, 'Alamat email maksimal 150 karakter.')
    .refine(
      (val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      'Format alamat email tidak valid.',
    )
    .optional()
    .or(z.literal('')),
  jenjang: z
    .enum(['', 'SD', 'SMP', 'SMA', 'SMK', 'lainnya'])
    .optional()
    .default(''),
});

export type ProfilSekolahFormValues = z.infer<typeof profilSekolahSchema>;
