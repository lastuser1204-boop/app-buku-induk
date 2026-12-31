import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { postLogin } from '../api/auth.api';
import { extractApiErrorMessage } from '../api/client';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { useAuth } from '../features/auth/auth.context';
import { loginSchema, type LoginFormValues } from '../features/auth/schemas';
import { AuthLayout } from '../layouts/AuthLayout';

interface LocationState {
  from?: string;
  infoMessage?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setAuthUser, loginNotice, setLoginNotice } = useAuth();
  const state = (location.state as LocationState | null) ?? null;
  const infoMessage = loginNotice ?? state?.infoMessage ?? null;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const mutation = useMutation({
    mutationFn: postLogin,
    onSuccess: (data) => {
      setLoginNotice(null);
      setAuthUser(data.pengguna);
      if (data.pengguna.wajib_ganti_password) {
        navigate('/ganti-password', { replace: true });
        return;
      }
      navigate(state?.from && state.from !== '/login' ? state.from : '/', { replace: true });
    },
  });

  const onSubmit = (values: LoginFormValues) => {
    mutation.mutate(values);
  };

  return (
    <AuthLayout
      title="Masuk ke Sistem"
      subtitle="Gunakan nama pengguna dan kata sandi Anda untuk mengakses Buku Induk."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {infoMessage && !mutation.isError && <Alert variant="success">{infoMessage}</Alert>}

        {mutation.isError && (
          <Alert variant="error">
            {extractApiErrorMessage(mutation.error, 'Login gagal. Periksa kembali kredensial Anda.')}
          </Alert>
        )}

        <FormField
          label="Nama pengguna"
          autoComplete="username"
          required
          error={errors.username?.message}
          {...register('username')}
        />

        <FormField
          label="Kata sandi"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Memeriksa...' : 'Masuk'}
        </Button>

        <p className="text-center text-xs text-slate-600">
          Akun akan dikunci 15 menit setelah 5 kali gagal masuk berturut-turut.
        </p>
      </form>
    </AuthLayout>
  );
}
