import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { extractApiErrorMessage } from '../../api/client';
import { postArsipSiswa } from '../../api/siswa.api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { arsipSiswaSchema, type ArsipSiswaFormValues } from './siswa.schema';

interface ArsipSiswaModalProps {
  siswa: {
    id: string;
    nis: string;
    nama_lengkap: string;
  };
  onClose: () => void;
  onSuccess?: () => void;
}

export function ArsipSiswaModal({ siswa, onClose, onSuccess }: ArsipSiswaModalProps) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ArsipSiswaFormValues>({
    resolver: zodResolver(arsipSiswaSchema),
    defaultValues: { alasan: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: ArsipSiswaFormValues) => postArsipSiswa(siswa.id, values.alasan),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['siswa-list'] });
      await queryClient.invalidateQueries({ queryKey: ['siswa-detail', siswa.id] });
      onSuccess?.();
      onClose();
    },
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arsip-modal-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
        <h2 id="arsip-modal-title" className="text-lg font-bold text-slate-900">
          Arsipkan Data Siswa
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Anda akan mengarsipkan{' '}
          <strong className="text-slate-900">{siswa.nama_lengkap}</strong> (NIS:{' '}
          <span className="font-mono">{siswa.nis}</span>).
        </p>

        <Alert variant="warning" className="mt-4">
          Data siswa <strong>tidak dihapus permanen</strong>. Rekaman akan disembunyikan dari daftar
          aktif, tetap dapat dicari lewat filter Arsip, dan NIS <strong>tidak dapat dipakai ulang</strong>.
        </Alert>

        {mutation.isError && (
          <Alert variant="error" className="mt-4">
            {extractApiErrorMessage(mutation.error, 'Gagal mengarsipkan data siswa.')}
          </Alert>
        )}

        <form
          onSubmit={handleSubmit((values) => mutation.mutate(values))}
          className="mt-4 space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <label htmlFor="alasan-arsip" className="block text-sm font-medium text-slate-800">
              Alasan Pengarsipan <span className="text-red-700">*</span>
            </label>
            <textarea
              id="alasan-arsip"
              rows={3}
              placeholder="Contoh: Kesalahan entri data ganda atau arsip lama tidak aktif."
              {...register('alasan')}
              className={`block w-full rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.alasan
                  ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
                  : 'border-slate-300 focus:border-slate-700 focus:ring-slate-200'
              }`}
            />
            {errors.alasan && (
              <p className="text-xs font-medium text-red-700">{errors.alasan.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
              Batal
            </Button>
            <Button type="submit" variant="danger" disabled={mutation.isPending}>
              {mutation.isPending ? 'Mengarsipkan...' : 'Konfirmasi Arsipkan'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
