import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { postAdminAwal } from '../api/auth.api';
import { extractApiErrorMessage } from '../api/client';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { useAuth } from '../features/auth/auth.context';
import { adminAwalSchema, type AdminAwalFormValues } from '../features/auth/schemas';
import { AuthLayout } from '../layouts/AuthLayout';

export function SetupAdminPage() {
  const navigate = useNavigate();
  const { markSetupComplete } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminAwalFormValues>({
    resolver: zodResolver(adminAwalSchema),
    defaultValues: {
      nama: '',
      username: '',
      password: '',
      konfirmasi_password: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: AdminAwalFormValues) =>
      postAdminAwal({
        nama: values.nama,
        username: values.username,
        password: values.password,
      }),
    onSuccess: () => {
      markSetupComplete('Admin awal berhasil dibuat. Silakan masuk dengan akun tersebut.');
      navigate('/login', { replace: true });
    },
  });

  const onSubmit = (values: AdminAwalFormValues) => {
    mutation.mutate(values);
  };

  return (
    <AuthLayout
      title="Instalasi Admin Awal"
      subtitle="Buat akun Admin pertama sebelum aplikasi dapat digunakan."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {mutation.isError && (
          <Alert variant="error">
            {extractApiErrorMessage(mutation.error, 'Gagal membuat akun Admin awal.')}
          </Alert>
        )}

        <FormField
          label="Nama lengkap"
          autoComplete="name"
          required
          error={errors.nama?.message}
          {...register('nama')}
        />

        <FormField
          label="Nama pengguna"
          autoComplete="username"
          required
          helperText="Minimal 3 karakter. Huruf, angka, titik, garis bawah, atau tanda hubung."
          error={errors.username?.message}
          {...register('username')}
        />

        <FormField
          label="Kata sandi"
          type="password"
          autoComplete="new-password"
          required
          helperText="Minimal 8 karakter."
          error={errors.password?.message}
          {...register('password')}
        />

        <FormField
          label="Konfirmasi kata sandi"
          type="password"
          autoComplete="new-password"
          required
          error={errors.konfirmasi_password?.message}
          {...register('konfirmasi_password')}
        />

        <Button type="submit" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Menyimpan...' : 'Buat Akun Admin Awal'}
        </Button>
      </form>
    </AuthLayout>
  );
}
