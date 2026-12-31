import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { extractApiErrorMessage } from '../api/client';
import {
  getTahunPelajaranList,
  patchTahunPelajaran,
  postStatusTahunPelajaran,
  postTahunPelajaran,
  type StatusTahunPelajaran,
  type TahunPelajaranData,
} from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import {
  createTahunPelajaranSchema,
  editTahunPelajaranSchema,
  STATUS_TAHUN_OPTIONS,
  type CreateTahunPelajaranFormValues,
  type EditTahunPelajaranFormValues,
} from '../features/tahun-pelajaran/schemas';
import { formatTanggalIndonesia } from '../utils/date';

function badgeVariantForStatus(status: StatusTahunPelajaran) {
  switch (status) {
    case 'Berjalan':
      return 'success';
    case 'Aktif-koreksi':
      return 'info';
    case 'Persiapan':
      return 'warning';
    case 'Ditutup':
      return 'neutral';
  }
}

export function TahunPelajaranPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [editingItem, setEditingItem] = useState<TahunPelajaranData | null>(null);
  const [statusDrafts, setStatusDrafts] = useState<Record<string, StatusTahunPelajaran>>({});

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const createForm = useForm<CreateTahunPelajaranFormValues>({
    resolver: zodResolver(createTahunPelajaranSchema),
    defaultValues: {
      nama: '',
      status: 'Persiapan',
      tanggal_mulai: '',
      tanggal_selesai: '',
    },
  });

  const editForm = useForm<EditTahunPelajaranFormValues>({
    resolver: zodResolver(editTahunPelajaranSchema),
    defaultValues: {
      nama: '',
      tanggal_mulai: '',
      tanggal_selesai: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateTahunPelajaranFormValues) =>
      postTahunPelajaran({
        nama: values.nama,
        status: values.status,
        tanggal_mulai: values.tanggal_mulai || null,
        tanggal_selesai: values.tanggal_selesai || null,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['tahun-pelajaran'] });
      createForm.reset({
        nama: '',
        status: 'Persiapan',
        tanggal_mulai: '',
        tanggal_selesai: '',
      });
      setFeedback({
        type: 'success',
        text: `Tahun pelajaran "${created.nama}" (${created.status}) berhasil ditambahkan.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal menambahkan tahun pelajaran.'),
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: EditTahunPelajaranFormValues }) =>
      patchTahunPelajaran(id, {
        nama: values.nama,
        tanggal_mulai: values.tanggal_mulai || null,
        tanggal_selesai: values.tanggal_selesai || null,
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['tahun-pelajaran'] });
      setEditingItem(null);
      setFeedback({
        type: 'success',
        text: `Tahun pelajaran "${updated.nama}" berhasil diperbarui.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal memperbarui tahun pelajaran.'),
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: StatusTahunPelajaran }) =>
      postStatusTahunPelajaran(id, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['tahun-pelajaran'] });
      void queryClient.invalidateQueries({ queryKey: ['kelas'] });
      setFeedback({
        type: 'success',
        text: `Status tahun pelajaran "${updated.nama}" berhasil diubah menjadi ${updated.status}.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal mengubah status tahun pelajaran.'),
      });
    },
  });

  const startEdit = (item: TahunPelajaranData) => {
    setFeedback(null);
    setEditingItem(item);
    editForm.reset({
      nama: item.nama,
      tanggal_mulai: item.tanggal_mulai ?? '',
      tanggal_selesai: item.tanggal_selesai ?? '',
    });
  };

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Tahun Pelajaran</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola tahun pelajaran dan status operasionalnya. Hanya satu tahun yang boleh berstatus{' '}
          <strong>Berjalan</strong>; beberapa tahun dapat berstatus{' '}
          <strong>Aktif-koreksi</strong> secara bersamaan.
        </p>
      </div>

      {feedback && <Alert variant={feedback.type}>{feedback.text}</Alert>}

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="border-b border-slate-200 pb-3 text-base font-semibold text-slate-900">
          Tambah Tahun Pelajaran
        </h2>

        <form
          onSubmit={createForm.handleSubmit((values) => {
            setFeedback(null);
            createMutation.mutate(values);
          })}
          className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          noValidate
        >
          <FormField
            label="Nama tahun pelajaran"
            required
            placeholder="2026/2027"
            helperText="Format YYYY/YYYY"
            error={createForm.formState.errors.nama?.message}
            {...createForm.register('nama')}
          />

          <div className="space-y-1.5">
            <label htmlFor="create-status" className="block text-sm font-medium text-slate-800">
              Status awal <span className="text-red-700">*</span>
            </label>
            <select
              id="create-status"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
              {...createForm.register('status')}
            >
              {STATUS_TAHUN_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <FormField
            label="Tanggal mulai"
            type="date"
            error={createForm.formState.errors.tanggal_mulai?.message}
            {...createForm.register('tanggal_mulai')}
          />

          <FormField
            label="Tanggal selesai"
            type="date"
            error={createForm.formState.errors.tanggal_selesai?.message}
            {...createForm.register('tanggal_selesai')}
          />

          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Menyimpan...' : 'Tambah Tahun Pelajaran'}
            </Button>
          </div>
        </form>
      </section>

      {editingItem && (
        <section className="rounded-lg border border-slate-300 bg-slate-50 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Ubah Tahun Pelajaran: {editingItem.nama}
            </h2>
            <Button variant="secondary" onClick={() => setEditingItem(null)}>
              Batal
            </Button>
          </div>

          <form
            onSubmit={editForm.handleSubmit((values) => {
              setFeedback(null);
              updateMutation.mutate({ id: editingItem.id, values });
            })}
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3"
            noValidate
          >
            <FormField
              label="Nama tahun pelajaran"
              required
              error={editForm.formState.errors.nama?.message}
              {...editForm.register('nama')}
            />
            <FormField
              label="Tanggal mulai"
              type="date"
              error={editForm.formState.errors.tanggal_mulai?.message}
              {...editForm.register('tanggal_mulai')}
            />
            <FormField
              label="Tanggal selesai"
              type="date"
              error={editForm.formState.errors.tanggal_selesai?.message}
              {...editForm.register('tanggal_selesai')}
            />
            <div className="flex gap-2 sm:col-span-3">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
              <Button variant="secondary" onClick={() => setEditingItem(null)}>
                Tutup
              </Button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Daftar Tahun Pelajaran</h2>
        </div>

        {isLoading ? (
          <div className="p-6 text-sm text-slate-600">Memuat daftar tahun pelajaran...</div>
        ) : isError ? (
          <div className="p-6">
            <Alert variant="error">
              {extractApiErrorMessage(error, 'Gagal memuat daftar tahun pelajaran.')}
            </Alert>
          </div>
        ) : items.length === 0 ? (
          <div className="p-6 text-sm text-slate-600">
            Belum ada tahun pelajaran. Tambahkan tahun pelajaran pertama pada formulir di atas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tahun Pelajaran</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Tanggal Mulai</th>
                  <th className="px-4 py-3 font-semibold">Tanggal Selesai</th>
                  <th className="px-4 py-3 font-semibold">Kelas</th>
                  <th className="px-4 py-3 font-semibold">Ubah Status</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {items.map((item) => {
                  const selectedStatus = statusDrafts[item.id] ?? item.status;
                  const isClosed = item.status === 'Ditutup';

                  return (
                    <tr key={item.id} className="align-top">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                        {item.nama}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={badgeVariantForStatus(item.status)}>{item.status}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {formatTanggalIndonesia(item.tanggal_mulai)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {formatTanggalIndonesia(item.tanggal_selesai)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {item.jumlah_kelas}
                      </td>
                      <td className="px-4 py-3">
                        {isClosed ? (
                          <Button
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                            disabled={statusMutation.isPending}
                            onClick={() => {
                              setFeedback(null);
                              statusMutation.mutate({
                                id: item.id,
                                status: 'Aktif-koreksi',
                              });
                            }}
                          >
                            Buka sebagai Aktif-koreksi
                          </Button>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Pilih status untuk ${item.nama}`}
                              value={selectedStatus}
                              onChange={(e) =>
                                setStatusDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value as StatusTahunPelajaran,
                                }))
                              }
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-700 focus:outline-none"
                            >
                              {STATUS_TAHUN_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                            <Button
                              variant="secondary"
                              className="px-3 py-1.5 text-xs"
                              disabled={
                                selectedStatus === item.status || statusMutation.isPending
                              }
                              onClick={() => {
                                setFeedback(null);
                                statusMutation.mutate({
                                  id: item.id,
                                  status: selectedStatus,
                                });
                              }}
                            >
                              Terapkan
                            </Button>
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Button
                          variant="secondary"
                          className="px-3 py-1.5 text-xs"
                          disabled={isClosed}
                          title={
                            isClosed
                              ? 'Buka kembali sebagai Aktif-koreksi untuk mengubah tahun ini.'
                              : undefined
                          }
                          onClick={() => startEdit(item)}
                        >
                          Ubah
                        </Button>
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
