import {
  apiClient,
  downloadBlobFile,
  parseContentDispositionFilename,
} from './client';
import type {
  FilterArsip,
  FilterKelengkapan,
  JenisKelamin,
  StatusSiswa,
} from './siswa.api';

export type UrutanCetakBatch = 'nis' | 'nama';

export interface CetakBatchFilterPayload {
  q?: string;
  tahun_pelajaran_id?: string;
  kelas_id?: string;
  status?: StatusSiswa | 'semua';
  jenis_kelamin?: JenisKelamin;
  kelengkapan?: FilterKelengkapan;
  arsip?: FilterArsip;
  siswa_baru?: 'true' | 'false';
  field_kurang?: string;
  urutan?: UrutanCetakBatch;
  sertakan_foto?: boolean;
}

export interface CetakBatchPratinjauResponse {
  jumlah_siswa: number;
  urutan: UrutanCetakBatch;
  sertakan_foto: boolean;
  siap_cetak: boolean;
  pesan_profil: string | null;
  filter_aktif: {
    tahun_pelajaran_id: string | null;
    tahun_pelajaran_nama: string | null;
    status: string;
    arsip: FilterArsip;
  };
  contoh_siswa: Array<{
    id: string;
    nis: string;
    nisn: string | null;
    nama_lengkap: string;
    status: StatusSiswa;
    diarsipkan: boolean;
    ada_foto: boolean;
    nama_rombel: string | null;
  }>;
}

export interface CetakDownloadResult {
  filename: string;
  jumlahSiswa: number;
  durasiMs: number | null;
}

function cleanBatchPayload(payload: CetakBatchFilterPayload): CetakBatchFilterPayload {
  const clean: CetakBatchFilterPayload = {};
  if (payload.q?.trim()) clean.q = payload.q.trim();
  if (payload.tahun_pelajaran_id) clean.tahun_pelajaran_id = payload.tahun_pelajaran_id;
  if (payload.kelas_id) clean.kelas_id = payload.kelas_id;
  if (payload.status) clean.status = payload.status;
  if (payload.jenis_kelamin) clean.jenis_kelamin = payload.jenis_kelamin;
  if (payload.kelengkapan) clean.kelengkapan = payload.kelengkapan;
  if (payload.arsip) clean.arsip = payload.arsip;
  if (payload.siswa_baru) clean.siswa_baru = payload.siswa_baru;
  if (payload.field_kurang) clean.field_kurang = payload.field_kurang;
  if (payload.urutan) clean.urutan = payload.urutan;
  if (payload.sertakan_foto !== undefined) clean.sertakan_foto = payload.sertakan_foto;
  return clean;
}

export async function postCetakSiswaPdf(
  siswaId: string,
  sertakanFoto = true,
  fallbackNis = 'siswa',
): Promise<CetakDownloadResult> {
  const response = await apiClient.post<Blob>(
    `/cetak/siswa/${siswaId}`,
    { sertakan_foto: sertakanFoto },
    {
      params: { sertakan_foto: String(sertakanFoto) },
      responseType: 'blob',
    },
  );

  const disposition = response.headers['content-disposition'] as string | undefined;
  const filename = parseContentDispositionFilename(
    disposition,
    `buku-induk-${fallbackNis.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
  );
  const jumlahHeader = Number(response.headers['x-jumlah-siswa'] ?? '1');
  const durasiHeader = Number(response.headers['x-durasi-ms'] ?? '');

  downloadBlobFile(response.data, filename);

  return {
    filename,
    jumlahSiswa: Number.isFinite(jumlahHeader) && jumlahHeader > 0 ? jumlahHeader : 1,
    durasiMs: Number.isFinite(durasiHeader) && durasiHeader >= 0 ? durasiHeader : null,
  };
}

export async function postPratinjauCetakBatch(
  payload: CetakBatchFilterPayload,
): Promise<CetakBatchPratinjauResponse> {
  const { data } = await apiClient.post<CetakBatchPratinjauResponse>(
    '/cetak/batch/pratinjau',
    cleanBatchPayload(payload),
  );
  return data;
}

export async function postCetakBatchPdf(
  payload: CetakBatchFilterPayload,
): Promise<CetakDownloadResult> {
  const response = await apiClient.post<Blob>(
    '/cetak/batch',
    cleanBatchPayload(payload),
    {
      responseType: 'blob',
    },
  );

  const disposition = response.headers['content-disposition'] as string | undefined;
  const filename = parseContentDispositionFilename(disposition, 'buku-induk-batch.pdf');
  const jumlahHeader = Number(response.headers['x-jumlah-siswa'] ?? '0');
  const durasiHeader = Number(response.headers['x-durasi-ms'] ?? '');

  downloadBlobFile(response.data, filename);

  return {
    filename,
    jumlahSiswa: Number.isFinite(jumlahHeader) ? jumlahHeader : 0,
    durasiMs: Number.isFinite(durasiHeader) && durasiHeader >= 0 ? durasiHeader : null,
  };
}
