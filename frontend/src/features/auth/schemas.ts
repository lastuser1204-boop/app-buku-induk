import { z } from 'zod';

export const adminAwalSchema = z
  .object({
    nama: z.string().trim().min(1, 'Nama lengkap wajib diisi.').max(150, 'Maksimal 150 karakter.'),
    username: z
      .string()
      .trim()
      .min(3, 'Nama pengguna minimal 3 karakter.')
      .max(50, 'Nama pengguna maksimal 50 karakter.')
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        'Nama pengguna hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.',
      ),
    password: z
      .string()
      .min(8, 'Kata sandi minimal 8 karakter.')
      .max(128, 'Kata sandi maksimal 128 karakter.'),
    konfirmasi_password: z.string().min(1, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .refine((data) => data.password === data.konfirmasi_password, {
    message: 'Konfirmasi kata sandi tidak cocok.',
    path: ['konfirmasi_password'],
  });

export type AdminAwalFormValues = z.infer<typeof adminAwalSchema>;

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Nama pengguna wajib diisi.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const gantiPasswordSchema = z
  .object({
    password_lama: z.string().min(1, 'Kata sandi lama wajib diisi.'),
    password_baru: z
      .string()
      .min(8, 'Kata sandi baru minimal 8 karakter.')
      .max(128, 'Kata sandi baru maksimal 128 karakter.'),
    konfirmasi_password: z.string().min(1, 'Konfirmasi kata sandi baru wajib diisi.'),
  })
  .refine((data) => data.password_baru === data.konfirmasi_password, {
    message: 'Konfirmasi kata sandi baru tidak cocok.',
    path: ['konfirmasi_password'],
  })
  .refine((data) => data.password_lama !== data.password_baru, {
    message: 'Kata sandi baru tidak boleh sama dengan kata sandi lama.',
    path: ['password_baru'],
  });

export type GantiPasswordFormValues = z.infer<typeof gantiPasswordSchema>;
