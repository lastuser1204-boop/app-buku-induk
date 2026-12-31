import type { PeranPengguna } from '../features/auth/auth.types';
import { apiClient } from './client';

export interface PenggunaData {
  id: string;
  nama: string;
  username: string;
  peran: PeranPengguna;
  aktif: boolean;
  wajib_ganti_password: boolean;
  terkunci_sampai: string | null;
  last_activity_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PenggunaListResponse {
  items: PenggunaData[];
  jumlah_admin_aktif: number;
}

export interface CreatePenggunaPayload {
  nama: string;
  username: string;
  password: string;
}

export interface ResetPasswordPayload {
  password_baru: string;
  konfirmasi_password: string;
}

export async function getPenggunaList(): Promise<PenggunaListResponse> {
  const { data } = await apiClient.get<PenggunaListResponse>('/pengguna');
  return data;
}

export async function postPengguna(payload: CreatePenggunaPayload): Promise<PenggunaData> {
  const { data } = await apiClient.post<PenggunaData>('/pengguna', payload);
  return data;
}

export async function patchPengguna(id: string, nama: string): Promise<PenggunaData> {
  const { data } = await apiClient.patch<PenggunaData>(`/pengguna/${id}`, { nama });
  return data;
}

export async function postNonaktifkanPengguna(id: string): Promise<PenggunaData> {
  const { data } = await apiClient.post<PenggunaData>(`/pengguna/${id}/nonaktifkan`);
  return data;
}

export async function postAktifkanPengguna(id: string): Promise<PenggunaData> {
  const { data } = await apiClient.post<PenggunaData>(`/pengguna/${id}/aktifkan`);
  return data;
}

export async function postResetPasswordPengguna(
  id: string,
  payload: ResetPasswordPayload,
): Promise<{ pesan: string; pengguna: PenggunaData }> {
  const { data } = await apiClient.post<{ pesan: string; pengguna: PenggunaData }>(
    `/pengguna/${id}/reset-password`,
    payload,
  );
  return data;
}
