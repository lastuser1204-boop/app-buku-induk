import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import {
  getSiswaDetail,
  patchSiswa,
  postSiswa,
  type SaveSiswaPayload,
} from '../api/siswa.api';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { SiswaForm } from '../features/siswa/SiswaForm';

export function SiswaFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    data: detail,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['siswa-detail', id],
    queryFn: () => getSiswaDetail(id!),
    enabled: mode === 'edit' && Boolean(id),
  });

  const createMutation = useMutation({
    mutationFn: (payload: SaveSiswaPayload) => postSiswa(payload),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['siswa-list'] });
      navigate(`/siswa/${created.id}`, {
        replace: true,
        state: { notice: `Data siswa "${created.nama_lengkap}" berhasil disimpan.` },
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: SaveSiswaPayload) => patchSiswa(id!, payload),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ['siswa-list'] });
      await queryClient.invalidateQueries({ queryKey: ['siswa-detail', id] });
      navigate(`/siswa/${updated.id}`, {
        replace: true,
        state: { notice: `Perubahan data siswa "${updated.nama_lengkap}" berhasil disimpan.` },
      });
    },
  });

  if (mode === 'edit') {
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

    if (!detail.dapat_diubah) {
      return (
        <div className="space-y-4">
          <Alert variant="error">
            <strong>Akses ditolak.</strong> Data siswa yang sudah berstatus{' '}
            <strong>{detail.status}</strong>
            {detail.diarsipkan ? ' atau sudah diarsipkan' : ''} hanya boleh diubah oleh Admin.
          </Alert>
          <Link to={`/siswa/${detail.id}`}>
            <Button variant="secondary">Kembali ke Detail Siswa</Button>
          </Link>
        </div>
      );
    }
  }

  const activeMutation = mode === 'create' ? createMutation : updateMutation;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {mode === 'create' ? 'Tambah Siswa Baru' : `Ubah Data Siswa: ${detail?.nama_lengkap}`}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {mode === 'create'
              ? 'Lengkapi identitas, alamat, orang tua/wali, data masuk, dan penempatan kelas.'
              : `NIS ${detail?.nis} — setiap perubahan akan dicatat pada log aktivitas.`}
          </p>
        </div>
        <Link to={mode === 'edit' && id ? `/siswa/${id}` : '/siswa'}>
          <Button variant="secondary">Kembali</Button>
        </Link>
      </div>

      <SiswaForm
        mode={mode}
        initialData={detail}
        isSubmitting={activeMutation.isPending}
        serverError={
          activeMutation.isError
            ? extractApiErrorMessage(activeMutation.error, 'Gagal menyimpan data siswa.')
            : null
        }
        onCancel={() => navigate(mode === 'edit' && id ? `/siswa/${id}` : '/siswa')}
        onSubmitPayload={(payload) => activeMutation.mutate(payload)}
      />
    </div>
  );
}
