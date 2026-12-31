import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { getSiswaDetail, postFotoSiswa } from '../api/siswa.api';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { MAX_FOTO_BYTES } from '../features/siswa/siswa.constants';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png']);
const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png'];

export function SiswaFotoPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);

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

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const uploadMutation = useMutation({
    mutationFn: (file: File) => postFotoSiswa(id!, file),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['siswa-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['siswa-list'] });
      navigate(`/siswa/${id}`, {
        replace: true,
        state: { notice: 'Foto siswa berhasil diunggah.' },
      });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setClientError(null);
    uploadMutation.reset();

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }

    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lowerName = file.name.toLowerCase();
    const hasValidExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt || !ALLOWED_TYPES.has(file.type)) {
      setSelectedFile(null);
      setClientError('Format berkas tidak valid. Foto siswa harus berformat JPG atau PNG.');
      return;
    }

    if (file.size > MAX_FOTO_BYTES) {
      setSelectedFile(null);
      setClientError('Ukuran berkas melebihi batas maksimal 2 MB.');
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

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
          <strong>Akses ditolak.</strong> Foto siswa yang sudah berstatus{' '}
          <strong>{detail.status}</strong>
          {detail.diarsipkan ? ' atau sudah diarsipkan' : ''} hanya boleh diubah oleh Admin.
        </Alert>
        <Link to={`/siswa/${detail.id}`}>
          <Button variant="secondary">Kembali ke Detail Siswa</Button>
        </Link>
      </div>
    );
  }

  const currentFotoSrc = detail.foto_url
    ? `${detail.foto_url}?v=${encodeURIComponent(detail.updated_at)}`
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Unggah Foto Siswa</h1>
          <p className="mt-1 text-sm text-slate-600">
            {detail.nama_lengkap} · NIS <span className="font-mono">{detail.nis}</span>
          </p>
        </div>
        <Link to={`/siswa/${detail.id}`}>
          <Button variant="secondary">Kembali ke Detail</Button>
        </Link>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Foto Saat Ini</h2>
            <div className="mt-3 flex h-56 w-44 items-center justify-center overflow-hidden rounded-md border border-slate-300 bg-slate-100">
              {currentFotoSrc ? (
                <img
                  src={currentFotoSrc}
                  alt={`Foto saat ini ${detail.nama_lengkap}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="px-3 text-center text-xs text-slate-500">
                  Belum ada foto tersimpan
                </span>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Pilih Berkas Foto Baru</h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Ketentuan: format <strong>JPG</strong> atau <strong>PNG</strong>, ukuran maksimal{' '}
              <strong>2 MB</strong>, rasio pasfoto disarankan <strong>3×4</strong>.
            </p>

            {clientError && <Alert variant="error">{clientError}</Alert>}
            {uploadMutation.isError && (
              <Alert variant="error">
                {extractApiErrorMessage(uploadMutation.error, 'Gagal mengunggah foto siswa.')}
              </Alert>
            )}

            <div className="space-y-1.5">
              <label htmlFor="foto-input" className="block text-sm font-medium text-slate-800">
                Berkas Foto
              </label>
              <input
                id="foto-input"
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handleFileChange}
                className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-900 hover:file:bg-slate-200"
              />
            </div>

            {previewUrl && selectedFile && (
              <div>
                <p className="text-xs font-medium text-slate-700">
                  Pratinjau ({selectedFile.name} · {(selectedFile.size / 1024).toFixed(1)} KB):
                </p>
                <div className="mt-2 flex h-56 w-44 items-center justify-center overflow-hidden rounded-md border border-slate-300 bg-slate-50">
                  <img
                    src={previewUrl}
                    alt="Pratinjau foto baru"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <Button
                disabled={!selectedFile || uploadMutation.isPending}
                onClick={() => {
                  if (selectedFile) uploadMutation.mutate(selectedFile);
                }}
              >
                {uploadMutation.isPending ? 'Mengunggah...' : 'Simpan Foto'}
              </Button>
              <Link to={`/siswa/${detail.id}`}>
                <Button variant="secondary" disabled={uploadMutation.isPending}>
                  Batal
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
