import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { getKelasList } from '../api/kelas.api';
import { getSiswaDetail, postPeristiwaSiswa } from '../api/siswa.api';
import { getTahunPelajaranList } from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { useAuth } from '../features/auth/auth.context';
import {
  STATUS_SISWA_BADGE,
  getTodayJakartaIso,
} from '../features/siswa/siswa.constants';
import { peristiwaFormSchema, type PeristiwaFormValues } from '../features/siswa/siswa.schema';

export function SiswaMutasiPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.peran === 'Admin';

  const {
    data: detail,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['siswa-detail', id],
    queryFn: () => getSiswaDetail(id!),
    enabled: Boolean(id),
  });

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const tahunTersedia = useMemo(
    () => (tahunData?.items ?? []).filter((t) => t.status !== 'Ditutup'),
    [tahunData],
  );

  const tahunBerjalan = useMemo(
    () => tahunTersedia.find((t) => t.status === 'Berjalan') ?? tahunTersedia[0] ?? null,
    [tahunTersedia],
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PeristiwaFormValues>({
    resolver: zodResolver(peristiwaFormSchema),
    defaultValues: {
      jenis: 'mutasi_keluar',
      tanggal: getTodayJakartaIso(),
      sekolah_terkait: '',
      nomor_surat: '',
      keterangan: '',
      tahun_pelajaran_id: '',
      kelas_tujuan_id: '',
    },
  });

  const watchedJenis = watch('jenis');
  const watchedTahunId = watch('tahun_pelajaran_id');

  useEffect(() => {
    if (watchedJenis === 'mutasi_masuk' && !watchedTahunId && tahunBerjalan) {
      setValue('tahun_pelajaran_id', tahunBerjalan.id);
    }
  }, [watchedJenis, watchedTahunId, tahunBerjalan, setValue]);

  const { data: kelasData, isLoading: loadingKelas } = useQuery({
    queryKey: ['kelas-list', watchedTahunId],
    queryFn: () => getKelasList(watchedTahunId),
    enabled: watchedJenis === 'mutasi_masuk' && Boolean(watchedTahunId),
  });

  const kelasAktifList = useMemo(
    () => (kelasData?.items ?? []).filter((k) => k.aktif),
    [kelasData],
  );

  const mutation = useMutation({
    mutationFn: (values: PeristiwaFormValues) =>
      postPeristiwaSiswa(id!, {
        jenis: values.jenis,
        tanggal: values.tanggal,
        sekolah_terkait: values.sekolah_terkait.trim() || null,
        nomor_surat: values.nomor_surat.trim() || null,
        keterangan: values.keterangan.trim() || null,
        kelas_tujuan_id:
          values.jenis === 'mutasi_masuk' ? values.kelas_tujuan_id || null : null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['siswa-list'] });
      await queryClient.invalidateQueries({ queryKey: ['siswa-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['siswa-riwayat', id] });
      navigate(`/siswa/${id}`, {
        replace: true,
        state: { notice: 'Peristiwa mutasi / perubahan status berhasil dicatat.' },
      });
    },
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Memuat data siswa...</p>;
  }

  if (isError || !detail) {
    return (
      <div className="space-y-4">
        <Alert variant="error">
          {extractApiErrorMessage(error, 'Data siswa tidak ditemukan.')}
        </Alert>
        <Link to="/siswa">
          <Button variant="secondary">Kembali ke Daftar Siswa</Button>
        </Link>
      </div>
    );
  }

  if (detail.diarsipkan) {
    return (
      <div className="space-y-4">
        <Alert variant="warning">
          Siswa <strong>{detail.nama_lengkap}</strong> sudah berstatus arsip sehingga tidak dapat
          dicatat peristiwa baru.
        </Alert>
        <Link to={`/siswa/${detail.id}`}>
          <Button variant="secondary">Kembali ke Detail Siswa</Button>
        </Link>
      </div>
    );
  }

  const sudahKeluar = ['Pindah', 'Lulus', 'Keluar'].includes(detail.status);
  if (sudahKeluar && !isAdmin) {
    return (
      <div className="space-y-4">
        <Alert variant="error">
          <strong>Akses ditolak.</strong> Siswa yang sudah berstatus{' '}
          <strong>{detail.status}</strong> hanya dapat diubah statusnya oleh Admin.
        </Alert>
        <Link to={`/siswa/${detail.id}`}>
          <Button variant="secondary">Kembali ke Detail Siswa</Button>
        </Link>
      </div>
    );
  }

  const statusBadge = STATUS_SISWA_BADGE[detail.status] ?? {
    label: detail.status,
    variant: 'neutral' as const,
  };

  const selectClass = (hasError?: boolean) =>
    `block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
        : 'border-slate-300 focus:border-slate-700 focus:ring-slate-200'
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Catat Mutasi / Perubahan Status</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>
              <strong>{detail.nama_lengkap}</strong> · NIS{' '}
              <span className="font-mono">{detail.nis}</span>
            </span>
            <Badge variant={statusBadge.variant}>Status saat ini: {statusBadge.label}</Badge>
          </p>
        </div>
        <Link to={`/siswa/${detail.id}`}>
          <Button variant="secondary">Kembali ke Detail</Button>
        </Link>
      </div>

      <Alert variant="info">
        Peristiwa yang dicatat akan <strong>menambah riwayat kronologis</strong> dan memperbarui
        status siswa tanpa menghapus rekaman lama. Setelah dicatat <strong>Pindah</strong>,{' '}
        <strong>Keluar</strong>, atau <strong>Lulus</strong>, siswa tidak lagi tampil pada daftar
        aktif tahun berjalan, tetapi tetap dapat ditemukan melalui pencarian atau filter status.
      </Alert>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        {mutation.isError && (
          <Alert variant="error" className="mb-4">
            {extractApiErrorMessage(mutation.error, 'Gagal mencatat peristiwa siswa.')}
          </Alert>
        )}

        <form
          onSubmit={handleSubmit((values) => mutation.mutate(values))}
          className="space-y-5"
          noValidate
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="jenis-peristiwa" className="block text-sm font-medium text-slate-800">
                Jenis Peristiwa <span className="text-red-700">*</span>
              </label>
              <select
                id="jenis-peristiwa"
                className={selectClass(Boolean(errors.jenis))}
                {...register('jenis')}
              >
                <option value="mutasi_keluar">Mutasi Keluar / Pindah (Status → Pindah)</option>
                <option value="keluar">Keluar Selain Pindah (Status → Keluar)</option>
                <option value="lulus">Lulus (Status → Lulus)</option>
                <option value="mutasi_masuk">Mutasi Masuk (Status → Aktif)</option>
              </select>
              {errors.jenis && (
                <p className="text-xs font-medium text-red-700">{errors.jenis.message}</p>
              )}
            </div>

            <FormField
              label={
                watchedJenis === 'lulus'
                  ? 'Tanggal Lulus'
                  : watchedJenis === 'mutasi_masuk'
                    ? 'Tanggal Mutasi Masuk'
                    : 'Tanggal Keluar'
              }
              required
              type="date"
              error={errors.tanggal?.message}
              {...register('tanggal')}
            />
          </div>

          {watchedJenis === 'mutasi_keluar' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                label="Sekolah Tujuan"
                required
                type="text"
                placeholder="Nama sekolah tujuan pindah"
                error={errors.sekolah_terkait?.message}
                {...register('sekolah_terkait')}
              />
              <FormField
                label="Nomor Surat Pindah"
                type="text"
                placeholder="Opsional"
                error={errors.nomor_surat?.message}
                {...register('nomor_surat')}
              />
            </div>
          )}

          {watchedJenis === 'keluar' && (
            <FormField
              label="Nomor Surat / Dokumen Dasar"
              type="text"
              placeholder="Opsional"
              error={errors.nomor_surat?.message}
              {...register('nomor_surat')}
            />
          )}

          {watchedJenis === 'lulus' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                label="Nomor Ijazah (jika sudah ada)"
                type="text"
                placeholder="Opsional"
                error={errors.nomor_surat?.message}
                {...register('nomor_surat')}
              />
              <FormField
                label="Sekolah Lanjutan (jika diketahui)"
                type="text"
                placeholder="Contoh: SMA Negeri 1 ..."
                error={errors.sekolah_terkait?.message}
                {...register('sekolah_terkait')}
              />
            </div>
          )}

          {watchedJenis === 'mutasi_masuk' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormField
                  label="Sekolah Asal"
                  required
                  type="text"
                  placeholder="Nama sekolah asal siswa"
                  error={errors.sekolah_terkait?.message}
                  {...register('sekolah_terkait')}
                />
                <FormField
                  label="Nomor Surat Mutasi"
                  type="text"
                  placeholder="Opsional"
                  error={errors.nomor_surat?.message}
                  {...register('nomor_surat')}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="tahun-penempatan"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Tahun Pelajaran Penempatan <span className="text-red-700">*</span>
                  </label>
                  <select
                    id="tahun-penempatan"
                    className={selectClass(false)}
                    value={watchedTahunId}
                    onChange={(e) => {
                      setValue('tahun_pelajaran_id', e.target.value);
                      setValue('kelas_tujuan_id', '');
                    }}
                  >
                    <option value="">-- Pilih Tahun Pelajaran --</option>
                    {tahunTersedia.map((tp) => (
                      <option key={tp.id} value={tp.id}>
                        {tp.nama} ({tp.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="kelas-penempatan"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Kelas Penempatan <span className="text-red-700">*</span>
                  </label>
                  <select
                    id="kelas-penempatan"
                    disabled={!watchedTahunId || loadingKelas}
                    className={selectClass(Boolean(errors.kelas_tujuan_id))}
                    value={watch('kelas_tujuan_id')}
                    onChange={(e) =>
                      setValue('kelas_tujuan_id', e.target.value, { shouldValidate: true })
                    }
                  >
                    <option value="">
                      {!watchedTahunId
                        ? '-- Pilih tahun pelajaran dulu --'
                        : loadingKelas
                          ? 'Memuat kelas...'
                          : '-- Pilih Kelas Penempatan --'}
                    </option>
                    {kelasAktifList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama_rombel} (Tingkat {k.tingkat})
                      </option>
                    ))}
                  </select>
                  {errors.kelas_tujuan_id && (
                    <p className="text-xs font-medium text-red-700">
                      {errors.kelas_tujuan_id.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="keterangan-peristiwa" className="block text-sm font-medium text-slate-800">
              {watchedJenis === 'keluar'
                ? 'Alasan / Dasar Pencatatan'
                : watchedJenis === 'mutasi_keluar'
                  ? 'Alasan Pindah / Keterangan'
                  : 'Keterangan'}
              {watchedJenis === 'keluar' && <span className="ml-1 text-red-700">*</span>}
            </label>
            <textarea
              id="keterangan-peristiwa"
              rows={3}
              placeholder={
                watchedJenis === 'mutasi_keluar'
                  ? 'Contoh: Mengikuti kepindahan tugas orang tua.'
                  : watchedJenis === 'keluar'
                    ? 'Contoh: Mengundurkan diri atas permintaan orang tua (surat terlampir).'
                    : 'Keterangan tambahan (opsional).'
              }
              {...register('keterangan')}
              className={`block w-full rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.keterangan
                  ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
                  : 'border-slate-300 focus:border-slate-700 focus:ring-slate-200'
              }`}
            />
            {errors.keterangan && (
              <p className="text-xs font-medium text-red-700">{errors.keterangan.message}</p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Link to={`/siswa/${detail.id}`}>
              <Button variant="secondary" disabled={mutation.isPending}>
                Batal
              </Button>
            </Link>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Menyimpan...' : 'Simpan Peristiwa'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
