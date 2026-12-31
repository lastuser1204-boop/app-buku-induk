import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { extractApiErrorMessage } from '../api/client';
import {
  getPenggunaList,
  patchPengguna,
  postAktifkanPengguna,
  postNonaktifkanPengguna,
  postPengguna,
  postResetPasswordPengguna,
  type PenggunaData,
} from '../api/pengguna.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { useAuth } from '../features/auth/auth.context';
import {
  createOperatorSchema,
  editNamaPenggunaSchema,
  resetPasswordPenggunaSchema,
  type CreateOperatorFormValues,
  type EditNamaPenggunaFormValues,
  type ResetPasswordPenggunaFormValues,
} from '../features/pengguna/schemas';
import { formatWaktuIndonesia } from '../utils/date';

export function PenggunaPage() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [editingUser, setEditingUser] = useState<PenggunaData | null>(null);
  const [resetUser, setResetUser] = useState<PenggunaData | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['pengguna'],
    queryFn: getPenggunaList,
  });

  const createForm = useForm<CreateOperatorFormValues>({
    resolver: zodResolver(createOperatorSchema),
    defaultValues: {
      nama: '',
      username: '',
      password: '',
      konfirmasi_password: '',
    },
  });

  const editForm = useForm<EditNamaPenggunaFormValues>({
    resolver: zodResolver(editNamaPenggunaSchema),
    defaultValues: { nama: '' },
  });

  const resetForm = useForm<ResetPasswordPenggunaFormValues>({
    resolver: zodResolver(resetPasswordPenggunaSchema),
    defaultValues: { password_baru: '', konfirmasi_password: '' },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateOperatorFormValues) =>
      postPengguna({
        nama: values.nama,
        username: values.username,
        password: values.password,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['pengguna'] });
      createForm.reset();
      setFeedback({
        type: 'success',
        text: `Akun Operator "${created.username}" (${created.nama}) berhasil ditambahkan.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal menambahkan akun Operator.'),
      });
    },
  });

  const editMutation = useMutation({
    mutationFn: ({ id, nama }: { id: string; nama: string }) => patchPengguna(id, nama),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['pengguna'] });
      setEditingUser(null);
      setFeedback({
        type: 'success',
        text: `Nama pengguna "${updated.username}" berhasil diperbarui menjadi "${updated.nama}".`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal memperbarui nama pengguna.'),
      });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, aktifkan }: { id: string; aktifkan: boolean }) =>
      aktifkan ? postAktifkanPengguna(id) : postNonaktifkanPengguna(id),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['pengguna'] });
      setFeedback({
        type: 'success',
        text: updated.aktif
          ? `Akun "${updated.username}" berhasil diaktifkan kembali.`
          : `Akun "${updated.username}" berhasil dinonaktifkan.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal mengubah status akun pengguna.'),
      });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ResetPasswordPenggunaFormValues }) =>
      postResetPasswordPengguna(id, values),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['pengguna'] });
      setResetUser(null);
      resetForm.reset();
      setFeedback({
        type: 'success',
        text: res.pesan,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal mereset kata sandi.'),
      });
    },
  });

  const items = data?.items ?? [];
  const jumlahAdminAktif = data?.jumlah_admin_aktif ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Manajemen Pengguna</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola akun Operator, ubah nama, nonaktifkan/aktifkan akun, dan reset kata sandi.
          Riwayat aktivitas akun yang dinonaktifkan tetap tersimpan.
        </p>
      </div>

      {feedback && <Alert variant={feedback.type}>{feedback.text}</Alert>}

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="border-b border-slate-200 pb-3 text-base font-semibold text-slate-900">
          Tambah Akun Operator
        </h2>

        <form
          onSubmit={createForm.handleSubmit((values) => {
            setFeedback(null);
            createMutation.mutate(values);
          })}
          className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
          noValidate
        >
          <FormField
            label="Nama lengkap"
            required
            placeholder="Contoh: Siti Aminah"
            error={createForm.formState.errors.nama?.message}
            {...createForm.register('nama')}
          />

          <FormField
            label="Nama pengguna (username)"
            required
            placeholder="Contoh: operator1"
            helperText="Huruf, angka, titik, garis bawah, atau tanda hubung (minimal 3 karakter)."
            error={createForm.formState.errors.username?.message}
            {...createForm.register('username')}
          />

          <FormField
            label="Kata sandi awal"
            type="password"
            autoComplete="new-password"
            required
            helperText="Minimal 8 karakter."
            error={createForm.formState.errors.password?.message}
            {...createForm.register('password')}
          />

          <FormField
            label="Konfirmasi kata sandi awal"
            type="password"
            autoComplete="new-password"
            required
            error={createForm.formState.errors.konfirmasi_password?.message}
            {...createForm.register('konfirmasi_password')}
          />

          <div className="sm:col-span-2">
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Menyimpan...' : 'Tambah Operator'}
            </Button>
          </div>
        </form>
      </section>

      {editingUser && (
        <section className="rounded-lg border border-slate-300 bg-slate-50 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Ubah Nama Pengguna: @{editingUser.username}
            </h2>
            <Button variant="secondary" onClick={() => setEditingUser(null)}>
              Batal
            </Button>
          </div>

          <form
            onSubmit={editForm.handleSubmit((values) => {
              setFeedback(null);
              editMutation.mutate({ id: editingUser.id, nama: values.nama });
            })}
            className="mt-4 max-w-md space-y-4"
            noValidate
          >
            <FormField
              label="Nama lengkap"
              required
              error={editForm.formState.errors.nama?.message}
              {...editForm.register('nama')}
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={editMutation.isPending}>
                {editMutation.isPending ? 'Menyimpan...' : 'Simpan Nama'}
              </Button>
              <Button variant="secondary" onClick={() => setEditingUser(null)}>
                Tutup
              </Button>
            </div>
          </form>
        </section>
      )}

      {resetUser && (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-amber-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Reset Kata Sandi Operator: {resetUser.nama} (@{resetUser.username})
            </h2>
            <Button
              variant="secondary"
              onClick={() => {
                setResetUser(null);
                resetForm.reset();
              }}
            >
              Batal
            </Button>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-amber-900">
            Masukkan kata sandi sementara (minimal 8 karakter). Setelah reset, sesi aktif pengguna
            diakhiri dan pengguna wajib membuat kata sandi baru saat login berikutnya.
          </p>

          <form
            onSubmit={resetForm.handleSubmit((values) => {
              setFeedback(null);
              resetPasswordMutation.mutate({ id: resetUser.id, values });
            })}
            className="mt-4 grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-2"
            noValidate
          >
            <FormField
              label="Kata sandi sementara"
              type="password"
              autoComplete="new-password"
              required
              error={resetForm.formState.errors.password_baru?.message}
              {...resetForm.register('password_baru')}
            />
            <FormField
              label="Konfirmasi kata sandi sementara"
              type="password"
              autoComplete="new-password"
              required
              error={resetForm.formState.errors.konfirmasi_password?.message}
              {...resetForm.register('konfirmasi_password')}
            />
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={resetPasswordMutation.isPending}>
                {resetPasswordMutation.isPending ? 'Mereset...' : 'Reset Kata Sandi'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setResetUser(null);
                  resetForm.reset();
                }}
              >
                Tutup
              </Button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Daftar Akun Pengguna</h2>
        </div>

        {isLoading ? (
          <div className="p-6 text-sm text-slate-600">Memuat daftar pengguna...</div>
        ) : isError ? (
          <div className="p-6">
            <Alert variant="error">
              {extractApiErrorMessage(error, 'Gagal memuat daftar pengguna.')}
            </Alert>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama</th>
                  <th className="px-4 py-3 font-semibold">Username</th>
                  <th className="px-4 py-3 font-semibold">Peran</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Aktivitas Terakhir</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {items.map((item) => {
                  const isLastActiveAdmin =
                    item.peran === 'Admin' && item.aktif && jumlahAdminAktif <= 1;
                  const isSelf = currentUser?.id === item.id;

                  return (
                    <tr key={item.id} className="align-top">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                        {item.nama}{' '}
                        {isSelf && (
                          <span className="text-xs font-normal text-slate-500">(Anda)</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        @{item.username}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={item.peran === 'Admin' ? 'info' : 'neutral'}>
                          {item.peran}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant={item.aktif ? 'success' : 'danger'}>
                            {item.aktif ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                          {item.wajib_ganti_password && (
                            <Badge variant="warning">Wajib Ganti Sandi</Badge>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatWaktuIndonesia(item.last_activity_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                            onClick={() => {
                              setFeedback(null);
                              setResetUser(null);
                              setEditingUser(item);
                              editForm.reset({ nama: item.nama });
                            }}
                          >
                            Ubah Nama
                          </Button>

                          {item.aktif ? (
                            <Button
                              variant="secondary"
                              className="px-3 py-1.5 text-xs"
                              disabled={isLastActiveAdmin || toggleStatusMutation.isPending}
                              title={
                                isLastActiveAdmin
                                  ? 'Tidak dapat menonaktifkan akun Admin terakhir yang masih aktif.'
                                  : undefined
                              }
                              onClick={() => {
                                setFeedback(null);
                                toggleStatusMutation.mutate({ id: item.id, aktifkan: false });
                              }}
                            >
                              Nonaktifkan
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              className="px-3 py-1.5 text-xs"
                              disabled={toggleStatusMutation.isPending}
                              onClick={() => {
                                setFeedback(null);
                                toggleStatusMutation.mutate({ id: item.id, aktifkan: true });
                              }}
                            >
                              Aktifkan
                            </Button>
                          )}

                          {item.peran === 'Operator' && (
                            <Button
                              variant="secondary"
                              className="px-3 py-1.5 text-xs"
                              onClick={() => {
                                setFeedback(null);
                                setEditingUser(null);
                                setResetUser(item);
                                resetForm.reset({ password_baru: '', konfirmasi_password: '' });
                              }}
                            >
                              Reset Sandi
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
