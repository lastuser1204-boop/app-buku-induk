import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { postGantiPassword } from '../api/auth.api';
import { extractApiErrorMessage } from '../api/client';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { useAuth } from '../features/auth/auth.context';
import { gantiPasswordSchema, type GantiPasswordFormValues } from '../features/auth/schemas';

export function GantiPasswordPage() {
  const navigate = useNavigate();
  const { user, setAuthUser, logout } = useAuth();
  const wajibGanti = Boolean(user?.wajib_ganti_password);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GantiPasswordFormValues>({
    resolver: zodResolver(gantiPasswordSchema),
    defaultValues: {
      password_lama: '',
      password_baru: '',
      konfirmasi_password: '',
    },
  });

  const mutation = useMutation({
    mutationFn: postGantiPassword,
    onSuccess: () => {
      if (user) {
        setAuthUser({ ...user, wajib_ganti_password: false });
      }
      reset();
      if (wajibGanti) {
        navigate('/', { replace: true });
      }
    },
  });

  const onSubmit = (values: GantiPasswordFormValues) => {
    mutation.mutate(values);
  };

  return (
    <div className={wajibGanti ? 'flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10' : ''}>
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 border-b border-slate-200 pb-3">
          <h1 className="text-lg font-bold text-slate-900">Ganti Kata Sandi</h1>
          <p className="mt-1 text-sm text-slate-600">
            Perbarui kata sandi akun Anda (minimal 8 karakter).
          </p>
        </div>

        {wajibGanti && (
          <Alert variant="warning" className="mb-4">
            Kata sandi Anda baru saja direset oleh Admin. Anda wajib membuat kata sandi baru
            sebelum dapat melanjutkan.
          </Alert>
        )}

        {mutation.isSuccess && (
          <Alert variant="success" className="mb-4">
            {mutation.data.pesan}
          </Alert>
        )}

        {mutation.isError && (
          <Alert variant="error" className="mb-4">
            {extractApiErrorMessage(mutation.error, 'Gagal mengganti kata sandi.')}
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            label="Kata sandi lama"
            type="password"
            autoComplete="current-password"
            required
            error={errors.password_lama?.message}
            {...register('password_lama')}
          />

          <FormField
            label="Kata sandi baru"
            type="password"
            autoComplete="new-password"
            required
            helperText="Minimal 8 karakter dan berbeda dari kata sandi lama."
            error={errors.password_baru?.message}
            {...register('password_baru')}
          />

          <FormField
            label="Konfirmasi kata sandi baru"
            type="password"
            autoComplete="new-password"
            required
            error={errors.konfirmasi_password?.message}
            {...register('konfirmasi_password')}
          />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Menyimpan...' : 'Simpan Kata Sandi'}
            </Button>
            {wajibGanti && (
              <Button
                variant="secondary"
                onClick={async () => {
                  await logout();
                  navigate('/login', { replace: true });
                }}
              >
                Keluar
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
