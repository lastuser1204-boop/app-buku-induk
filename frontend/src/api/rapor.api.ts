import { apiClient, downloadBlobFile, parseContentDispositionFilename } from './client';
import type { FilterArsip, PageSizeOption, StatusSiswa } from './siswa.api';

export type SemesterRapor = 'Ganjil' | 'Genap';

export type MatchStatusRapor =
  | 'cocok'
  | 'sudah_ada'
  | 'duplikat_di_batch'
  | 'tidak_ditemukan'
  | 'ganda_kandidat'
  | 'ditolak_format'
  | 'ditolak_ukuran'
  | 'ditolak_akses';

export interface RaporDokumenItem {
  id: string;
  siswa_id: string;
  tahun_pelajaran_id: string;
  kelas_id: string | null;
  semester: SemesterRapor;
  nama_file_asli: string;
  ukuran_byte: number;
  tanggal_rapor: string | null;
  catatan: string | null;
  file_url: string;
  created_at: string;
  updated_at: string;
  dapat_diganti: boolean;
  dapat_dihapus: boolean;
  siswa: {
    id: string;
    nis: string;
    nisn: string | null;
    nama_lengkap: string;
    status: StatusSiswa;
    diarsipkan: boolean;
  };
  tahun_pelajaran: {
    id: string;
    nama: string;
    status: string;
  };
  kelas: {
    id: string;
    nama_rombel: string;
    tingkat: number;
  } | null;
  diunggah_oleh: { id: string; nama: string; username: string };
  diperbarui_oleh: { id: string; nama: string; username: string };
}

export interface RaporListResponse {
  items: RaporDokumenItem[];
  meta: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

export interface RaporBySiswaResponse {
  siswa_id: string;
  dapat_unggah: boolean;
  items: RaporDokumenItem[];
}

export interface RaporUploadModeResponse {
  mode: 'signed' | 'direct';
  max_bytes: number;
  max_direct_bytes: number;
}

export interface RaporSiswaCandidate {
  id: string;
  nis: string;
  nisn: string | null;
  nama_lengkap: string;
  status: StatusSiswa;
  diarsipkan: boolean;
  nama_rombel: string | null;
  boleh_unggah: boolean;
}

export interface BatchPratinjauRaporItem {
  client_id: string;
  nama_file: string;
  nama_file_bersih: string;
  ukuran_byte: number;
  status_cocok: MatchStatusRapor;
  pesan: string;
  siswa: RaporSiswaCandidate | null;
  kandidat_ganda: RaporSiswaCandidate[];
  rapor_lama: {
    id: string;
    nama_file_asli: string;
    ukuran_byte: number;
    updated_at: string;
  } | null;
  boleh_unggah: boolean;
}

export interface BatchPratinjauRaporResponse {
  tahun_pelajaran: { id: string; nama: string; status: string };
  semester: SemesterRapor;
  upload_mode: 'signed' | 'direct';
  max_bytes: number;
  ringkasan: {
    total: number;
    cocok: number;
    sudah_ada: number;
    duplikat_di_batch: number;
    tidak_ditemukan: number;
    ganda_kandidat: number;
    ditolak: number;
  };
  items: BatchPratinjauRaporItem[];
}

type UploadUrlResponse =
  | {
      mode: 'signed';
      signed_url: string;
      storage_token: string;
      storage_key: string;
      upload_token: string;
    }
  | {
      mode: 'direct';
    };

export interface UploadRaporResult {
  diganti: boolean;
  item: RaporDokumenItem;
}

export function formatUkuranFile(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function getRaporUploadMode(): Promise<RaporUploadModeResponse> {
  const { data } = await apiClient.get<RaporUploadModeResponse>('/rapor/upload-mode');
  return data;
}

export async function getRaporList(params: {
  q?: string;
  tahun_pelajaran_id?: string;
  kelas_id?: string;
  semester?: SemesterRapor;
  arsip?: FilterArsip;
  page?: number;
  page_size?: PageSizeOption;
}): Promise<RaporListResponse> {
  const clean: Record<string, string | number> = {};
  if (params.q?.trim()) clean.q = params.q.trim();
  if (params.tahun_pelajaran_id) clean.tahun_pelajaran_id = params.tahun_pelajaran_id;
  if (params.kelas_id) clean.kelas_id = params.kelas_id;
  if (params.semester) clean.semester = params.semester;
  if (params.arsip) clean.arsip = params.arsip;
  if (params.page) clean.page = params.page;
  if (params.page_size) clean.page_size = params.page_size;

  const { data } = await apiClient.get<RaporListResponse>('/rapor', { params: clean });
  return data;
}

export async function getRaporBySiswa(siswaId: string): Promise<RaporBySiswaResponse> {
  const { data } = await apiClient.get<RaporBySiswaResponse>(`/rapor/siswa/${siswaId}`);
  return data;
}

export async function postPratinjauBatchRapor(payload: {
  tahun_pelajaran_id: string;
  semester: SemesterRapor;
  files: Array<{ client_id: string; nama_file: string; ukuran_byte: number }>;
}): Promise<BatchPratinjauRaporResponse> {
  const { data } = await apiClient.post<BatchPratinjauRaporResponse>(
    '/rapor/batch/pratinjau',
    payload,
  );
  return data;
}

/**
 * Mengunggah satu berkas PDF rapor:
 * - Otomatis memakai Supabase Signed Upload URL langsung di produksi (menghindari batas 4.5 MB Vercel).
 * - Otomatis memakai multipart upload langsung ke backend saat penyimpanan lokal.
 */
export async function uploadRaporPdf(params: {
  siswaId: string;
  tahunPelajaranId: string;
  semester: SemesterRapor;
  file: File;
  tanggalRapor?: string;
  catatan?: string;
  timpa?: boolean;
}): Promise<UploadRaporResult> {
  const { data: urlInfo } = await apiClient.post<UploadUrlResponse>('/rapor/upload-url', {
    siswa_id: params.siswaId,
    tahun_pelajaran_id: params.tahunPelajaranId,
    semester: params.semester,
    nama_file: params.file.name,
    ukuran_byte: params.file.size,
    timpa: params.timpa ?? false,
  });

  if (urlInfo.mode === 'signed') {
    const putResp = await fetch(urlInfo.signed_url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/pdf',
        'x-upsert': 'false',
      },
      body: params.file,
    });

    if (!putResp.ok) {
      let detail = `HTTP ${putResp.status}`;
      try {
        const errJson = (await putResp.json()) as { message?: string; error?: string };
        detail = errJson.message || errJson.error || detail;
      } catch {
        // Biarkan detail HTTP status default
      }
      throw new Error(`Gagal mengunggah berkas PDF ke penyimpanan: ${detail}.`);
    }

    const { data } = await apiClient.post<UploadRaporResult>('/rapor/konfirmasi', {
      upload_token: urlInfo.upload_token,
      ...(params.tanggalRapor?.trim() ? { tanggal_rapor: params.tanggalRapor.trim() } : {}),
      ...(params.catatan?.trim() ? { catatan: params.catatan.trim() } : {}),
      timpa: params.timpa ?? false,
    });
    return data;
  }

  const formData = new FormData();
  formData.append('tahun_pelajaran_id', params.tahunPelajaranId);
  formData.append('semester', params.semester);
  if (params.tanggalRapor?.trim()) {
    formData.append('tanggal_rapor', params.tanggalRapor.trim());
  }
  if (params.catatan?.trim()) {
    formData.append('catatan', params.catatan.trim());
  }
  formData.append('timpa', String(params.timpa ?? false));
  formData.append('file', params.file);

  const { data } = await apiClient.post<UploadRaporResult>(
    `/rapor/siswa/${params.siswaId}`,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  );
  return data;
}

export async function downloadRaporPdf(rapor: {
  id: string;
  nama_file_asli: string;
}): Promise<void> {
  const response = await apiClient.get<Blob>(`/rapor/${rapor.id}/file`, {
    params: { download: '1' },
    responseType: 'blob',
  });
  const disposition = response.headers['content-disposition'] as string | undefined;
  const filename = parseContentDispositionFilename(disposition, rapor.nama_file_asli);
  downloadBlobFile(response.data, filename);
}

export async function openRaporPdfInTab(raporId: string): Promise<void> {
  window.open(`/api/v1/rapor/${raporId}/file`, '_blank', 'noopener,noreferrer');
}

export async function deleteRaporPdf(raporId: string): Promise<void> {
  await apiClient.delete(`/rapor/${raporId}`);
}
