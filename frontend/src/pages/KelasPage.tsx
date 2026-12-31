import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import {
  getKelasList,
  patchKelas,
  postKelas,
  postNonaktifkanKelas,
  type KelasData,
} from '../api/kelas.api';
import { getTahunPelajaranList } from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { kelasFormSchema, type KelasFormValues } from '../features/kelas/schemas';

export function KelasPage() {
  const queryClient = useQueryClient();
  const [selectedTahunId, setSelectedTahunId] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [editingKelas, setEditingKelas] = useState<KelasData | null>(null);
  const [confirmDeactivateId, setConfirmDeactivateId] = useState<string | null>(null);

  const tahunQuery = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const tahunItems = tahunQuery.data?.items ?? [];

  useEffect(() => {
    if (!selectedTahunId && tahunItems.length > 0) {
      const berjalan = tahunItems.find((t) => t.status === 'Berjalan');
      setSelectedTahunId(berjalan ? berjalan.id : tahunItems[0].id);
    }
  }, [selectedTahunId, tahunItems]);

  const selectedTahun = tahunItems.find((t) => t.id === selectedTahunId) ?? null;
  const isTahunDitutup = selectedTahun?.status === 'Ditutup';

  const kelasQuery = useQuery({
    queryKey: ['kelas', selectedTahunId],
    queryFn: () => getKelasList(selectedTahunId),
    enabled: Boolean(selectedTahunId),
  });

  const createForm = useForm<KelasFormValues>({
    resolver: zodResolver(kelasFormSchema),
    defaultValues: {
      nama_rombel: '',
      tingkat: '',
      kapasitas: '',
    },
  });

  const editForm = useForm<KelasFormValues>({
    resolver: zodResolver(kelasFormSchema),
    defaultValues: {
      nama_rombel: '',
      tingkat: '',
      kapasitas: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: KelasFormValues) =>
      postKelas({
        tahun_pelajaran_id: selectedTahunId,
        nama_rombel: values.nama_rombel,
        tingkat: Number(values.tingkat),
        kapasitas: values.kapasitas ? Number(values.kapasitas) : null,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['kelas', selectedTahunId] });
      void queryClient.invalidateQueries({ queryKey: ['tahun-pelajaran'] });
      createForm.reset({ nama_rombel: '', tingkat: '', kapasitas: '' });
      setFeedback({
        type: 'success',
        text: `Kelas "${created.nama_rombel}" (tingkat ${created.tingkat}) berhasil ditambahkan.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal menambahkan kelas.'),
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: KelasFormValues }) =>
      patchKelas(id, {
        nama_rombel: values.nama_rombel,
        tingkat: Number(values.tingkat),
        kapasitas: values.kapasitas ? Number(values.kapasitas) : null,
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['kelas', selectedTahunId] });
      setEditingKelas(null);
      setFeedback({
        type: 'success',
        text: `Kelas "${updated.nama_rombel}" berhasil diperbarui.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal memperbarui kelas.'),
      });
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: postNonaktifkanKelas,
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['kelas', selectedTahunId] });
      setConfirmDeactivateId(null);
      setFeedback({
        type: 'success',
        text: `Kelas "${updated.nama_rombel}" berhasil dinonaktifkan.`,
      });
    },
    onError: (err) => {
      setConfirmDeactivateId(null);
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Gagal menonaktifkan kelas.'),
      });
    },
  });

  const startEdit = (kelas: KelasData) => {
    setFeedback(null);
    setConfirmDeactivateId(null);
    setEditingKelas(kelas);
    editForm.reset({
      nama_rombel: kelas.nama_rombel,
      tingkat: String(kelas.tingkat),
      kapasitas: kelas.kapasitas !== null ? String(kelas.kapasitas) : '',
    });
  };

  const kelasItems = kelasQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Kelas / Rombel</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola rombongan belajar per tahun pelajaran. Nama rombel bersifat unik di dalam satu
          tahun pelajaran. Kelas yang sudah memiliki siswa tidak dapat dihapus atau dinonaktifkan.
        </p>
      </div>

      {feedback && <Alert variant={feedback.type}>{feedback.text}</Alert>}

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="w-full max-w-sm space-y-1.5">
            <label htmlFor="filter-tahun" className="block text-sm font-medium text-slate-800">
              Filter Tahun Pelajaran
            </label>
            {tahunQuery.isLoading ? (
              <p className="text-sm text-slate-600">Memuat daftar tahun pelajaran...</p>
            ) : tahunItems.length === 0 ? (
              <p className="text-sm text-slate-600">
                Belum ada tahun pelajaran.{' '}
                <Link to="/tahun-pelajaran" className="font-medium text-slate-900 underline">
                  Buat tahun pelajaran terlebih dahulu
                </Link>
                .
              </p>
            ) : (
              <select
                id="filter-tahun"
                value={selectedTahunId}
                onChange={(e) => {
                  setSelectedTahunId(e.target.value);
                  setEditingKelas(null);
                  setConfirmDeactivateId(null);
                  setFeedback(null);
                }}
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
              >
                {tahunItems.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nama} ({t.status})
                  </option>
                ))}
              </select>
            )}
          </div>

          {selectedTahun && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600">Status tahun dipilih:</span>
              <Badge
                variant={
                  selectedTahun.status === 'Berjalan'
                    ? 'success'
                    : selectedTahun.status === 'Aktif-koreksi'
                      ? 'info'
                      : selectedTahun.status === 'Persiapan'
                        ? 'warning'
                        : 'neutral'
                }
              >
                {selectedTahun.status}
              </Badge>
            </div>
          )}
        </div>

        {isTahunDitutup && (
          <Alert variant="warning" className="mt-4">
            Tahun pelajaran <strong>{selectedTahun?.nama}</strong> berstatus{' '}
            <strong>Ditutup</strong>. Buka kembali sebagai <strong>Aktif-koreksi</strong> di menu{' '}
            <Link to="/tahun-pelajaran" className="font-semibold underline">
              Tahun Pelajaran
            </Link>{' '}
            jika ingin menambah atau mengubah kelas.
          </Alert>
        )}
      </section>

      {selectedTahun && !isTahunDitutup && (
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="border-b border-slate-200 pb-3 text-base font-semibold text-slate-900">
            Tambah Kelas untuk Tahun {selectedTahun.nama}
          </h2>

          <form
            onSubmit={createForm.handleSubmit((values) => {
              setFeedback(null);
              createMutation.mutate(values);
            })}
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3"
            noValidate
          >
            <FormField
              label="Nama rombel"
              required
              placeholder="Contoh: 7A atau X IPA 1"
              error={createForm.formState.errors.nama_rombel?.message}
              {...createForm.register('nama_rombel')}
            />
            <FormField
              label="Tingkat"
              type="number"
              min={1}
              max={12}
              required
              placeholder="Contoh: 1–6, 7–9, 10–12"
              error={createForm.formState.errors.tingkat?.message}
              {...createForm.register('tingkat')}
            />
            <FormField
              label="Kapasitas (opsional)"
              type="number"
              min={1}
              max={500}
              placeholder="Contoh: 32"
              error={createForm.formState.errors.kapasitas?.message}
              {...createForm.register('kapasitas')}
            />
            <div className="sm:col-span-3">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Menyimpan...' : 'Tambah Kelas'}
              </Button>
            </div>
          </form>
        </section>
      )}

      {editingKelas && (
        <section className="rounded-lg border border-slate-300 bg-slate-50 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Ubah Kelas: {editingKelas.nama_rombel} ({editingKelas.tahun_pelajaran_nama})
            </h2>
            <Button variant="secondary" onClick={() => setEditingKelas(null)}>
              Batal
            </Button>
          </div>

          <form
            onSubmit={editForm.handleSubmit((values) => {
              setFeedback(null);
              updateMutation.mutate({ id: editingKelas.id, values });
            })}
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3"
            noValidate
          >
            <FormField
              label="Nama rombel"
              required
              error={editForm.formState.errors.nama_rombel?.message}
              {...editForm.register('nama_rombel')}
            />
            <FormField
              label="Tingkat"
              type="number"
              min={1}
              max={12}
              required
              error={editForm.formState.errors.tingkat?.message}
              {...editForm.register('tingkat')}
            />
            <FormField
              label="Kapasitas (opsional)"
              type="number"
              min={1}
              max={500}
              error={editForm.formState.errors.kapasitas?.message}
              {...editForm.register('kapasitas')}
            />
            <div className="flex gap-2 sm:col-span-3">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
              <Button variant="secondary" onClick={() => setEditingKelas(null)}>
                Tutup
              </Button>
            </div>
          </form>
        </section>
      )}

      {selectedTahun && (
        <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Daftar Kelas — Tahun Pelajaran {selectedTahun.nama}
            </h2>
          </div>

          {kelasQuery.isLoading ? (
            <div className="p-6 text-sm text-slate-600">Memuat daftar kelas...</div>
          ) : kelasQuery.isError ? (
            <div className="p-6">
              <Alert variant="error">
                {extractApiErrorMessage(kelasQuery.error, 'Gagal memuat daftar kelas.')}
              </Alert>
            </div>
          ) : kelasItems.length === 0 ? (
            <div className="p-6 text-sm text-slate-600">
              Belum ada kelas pada tahun pelajaran {selectedTahun.nama}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Rombel</th>
                    <th className="px-4 py-3 font-semibold">Tingkat</th>
                    <th className="px-4 py-3 font-semibold">Kapasitas</th>
                    <th className="px-4 py-3 font-semibold">Jumlah Siswa</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {kelasItems.map((kelas) => {
                    const canDeactivate =
                      kelas.aktif && kelas.jumlah_siswa === 0 && !isTahunDitutup;
                    const confirming = confirmDeactivateId === kelas.id;

                    return (
                      <tr key={kelas.id}>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                          {kelas.nama_rombel}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          Tingkat {kelas.tingkat}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {kelas.kapasitas !== null ? `${kelas.kapasitas} siswa` : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {kelas.jumlah_siswa}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge variant={kelas.aktif ? 'success' : 'neutral'}>
                            {kelas.aktif ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant="secondary"
                              className="px-3 py-1.5 text-xs"
                              disabled={isTahunDitutup}
                              onClick={() => startEdit(kelas)}
                            >
                              Ubah
                            </Button>

                            {confirming ? (
                              <>
                                <Button
                                  variant="danger"
                                  className="px-3 py-1.5 text-xs"
                                  disabled={deactivateMutation.isPending}
                                  onClick={() => {
                                    setFeedback(null);
                                    deactivateMutation.mutate(kelas.id);
                                  }}
                                >
                                  Konfirmasi Nonaktifkan
                                </Button>
                                <Button
                                  variant="secondary"
                                  className="px-3 py-1.5 text-xs"
                                  onClick={() => setConfirmDeactivateId(null)}
                                >
                                  Batal
                                </Button>
                              </>
                            ) : (
                              <Button
                                variant="secondary"
                                className="px-3 py-1.5 text-xs"
                                disabled={!canDeactivate || deactivateMutation.isPending}
                                title={
                                  !kelas.aktif
                                    ? 'Kelas sudah nonaktif.'
                                    : kelas.jumlah_siswa > 0
                                      ? 'Kelas masih memiliki siswa sehingga tidak dapat dinonaktifkan.'
                                      : isTahunDitutup
                                        ? 'Tahun pelajaran sedang ditutup.'
                                        : undefined
                                }
                                onClick={() => setConfirmDeactivateId(kelas.id)}
                              >
                                Nonaktifkan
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
      )}
    </div>
  );
}
