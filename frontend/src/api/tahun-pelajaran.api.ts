import { apiClient } from './client';

export type StatusTahunPelajaran = 'Persiapan' | 'Berjalan' | 'Aktif-koreksi' | 'Ditutup';

export interface TahunPelajaranData {
  id: string;
  nama: string;
  status: StatusTahunPelajaran;
  tanggal_mulai: string | null;
  tanggal_selesai: string | null;
  jumlah_kelas: number;
  created_at: string;
  updated_at: string;
}

export interface CreateTahunPelajaranPayload {
  nama: string;
  status?: StatusTahunPelajaran;
  tanggal_mulai?: string | null;
  tanggal_selesai?: string | null;
}

export interface UpdateTahunPelajaranPayload {
  nama?: string;
  tanggal_mulai?: string | null;
  tanggal_selesai?: string | null;
}

export async function getTahunPelajaranList(): Promise<{ items: TahunPelajaranData[] }> {
  const { data } = await apiClient.get<{ items: TahunPelajaranData[] }>('/tahun-pelajaran');
  return data;
}

export async function postTahunPelajaran(
  payload: CreateTahunPelajaranPayload,
): Promise<TahunPelajaranData> {
  const { data } = await apiClient.post<TahunPelajaranData>('/tahun-pelajaran', payload);
  return data;
}

export async function patchTahunPelajaran(
  id: string,
  payload: UpdateTahunPelajaranPayload,
): Promise<TahunPelajaranData> {
  const { data } = await apiClient.patch<TahunPelajaranData>(`/tahun-pelajaran/${id}`, payload);
  return data;
}

export async function postStatusTahunPelajaran(
  id: string,
  status: StatusTahunPelajaran,
): Promise<TahunPelajaranData> {
  const { data } = await apiClient.post<TahunPelajaranData>(`/tahun-pelajaran/${id}/status`, {
    status,
  });
  return data;
}
