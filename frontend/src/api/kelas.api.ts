import { apiClient } from './client';

export interface KelasData {
  id: string;
  tahun_pelajaran_id: string;
  tahun_pelajaran_nama: string;
  tahun_pelajaran_status: string;
  nama_rombel: string;
  tingkat: number;
  kapasitas: number | null;
  aktif: boolean;
  jumlah_siswa: number;
  created_at: string;
  updated_at: string;
}

export interface KelasListResponse {
  tahun_pelajaran_id: string | null;
  tahun_pelajaran_nama: string | null;
  tahun_pelajaran_status: string | null;
  items: KelasData[];
}

export interface CreateKelasPayload {
  tahun_pelajaran_id: string;
  nama_rombel: string;
  tingkat: number;
  kapasitas?: number | null;
}

export interface UpdateKelasPayload {
  nama_rombel?: string;
  tingkat?: number;
  kapasitas?: number | null;
}

export async function getKelasList(tahunPelajaranId?: string): Promise<KelasListResponse> {
  const { data } = await apiClient.get<KelasListResponse>('/kelas', {
    params: tahunPelajaranId ? { tahun_pelajaran_id: tahunPelajaranId } : undefined,
  });
  return data;
}

export async function postKelas(payload: CreateKelasPayload): Promise<KelasData> {
  const { data } = await apiClient.post<KelasData>('/kelas', payload);
  return data;
}

export async function patchKelas(id: string, payload: UpdateKelasPayload): Promise<KelasData> {
  const { data } = await apiClient.patch<KelasData>(`/kelas/${id}`, payload);
  return data;
}

export async function postNonaktifkanKelas(id: string): Promise<KelasData> {
  const { data } = await apiClient.post<KelasData>(`/kelas/${id}/nonaktifkan`);
  return data;
}
