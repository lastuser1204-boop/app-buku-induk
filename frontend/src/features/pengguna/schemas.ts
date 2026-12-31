import { z } from 'zod';

export const createOperatorSchema = z
  .object({
    nama: z
      .string()
      .trim()
      .min(1, 'Nama lengkap wajib diisi.')
      .max(150, 'Nama lengkap maksimal 150 karakter.'),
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
      .min(8, 'Kata sandi awal minimal 8 karakter.')
      .max(128, 'Kata sandi awal maksimal 128 karakter.'),
    konfirmasi_password: z.string().min(1, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .refine((data) => data.password === data.konfirmasi_password, {
    message: 'Konfirmasi kata sandi tidak cocok.',
    path: ['konfirmasi_password'],
  });

export type CreateOperatorFormValues = z.infer<typeof createOperatorSchema>;

export const editNamaPenggunaSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(1, 'Nama lengkap wajib diisi.')
    .max(150, 'Nama lengkap maksimal 150 karakter.'),
});

export type EditNamaPenggunaFormValues = z.infer<typeof editNamaPenggunaSchema>;

export const resetPasswordPenggunaSchema = z
  .object({
    password_baru: z
      .string()
      .min(8, 'Kata sandi sementara minimal 8 karakter.')
      .max(128, 'Kata sandi sementara maksimal 128 karakter.'),
    konfirmasi_password: z.string().min(1, 'Konfirmasi kata sandi sementara wajib diisi.'),
  })
  .refine((data) => data.password_baru === data.konfirmasi_password, {
    message: 'Konfirmasi kata sandi sementara tidak cocok.',
    path: ['konfirmasi_password'],
  });

export type ResetPasswordPenggunaFormValues = z.infer<typeof resetPasswordPenggunaSchema>;
