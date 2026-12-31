import { apiClient } from './client';

export type JenjangSekolah = 'SD' | 'SMP' | 'SMA' | 'SMK' | 'lainnya';

export interface SekolahData {
  id: number;
  nama: string | null;
  npsn: string | null;
  alamat: string | null;
  kabupaten_kota: string | null;
  provinsi: string | null;
  nama_kepala_sekolah: string | null;
  nip_kepala_sekolah: string | null;
  telepon: string | null;
  email: string | null;
  logo_path: string | null;
  logo_url: string | null;
  jenjang: JenjangSekolah | null;
  siap_cetak: boolean;
  updated_at: string;
  updated_by: { id: string; nama: string } | null;
}

export interface UpdateSekolahPayload {
  nama: string;
  npsn: string;
  alamat: string;
  kabupaten_kota: string;
  provinsi: string;
  nama_kepala_sekolah: string;
  nip_kepala_sekolah?: string | null;
  telepon?: string | null;
  email?: string | null;
  jenjang?: JenjangSekolah | null;
}

export async function getSekolah(): Promise<SekolahData> {
  const { data } = await apiClient.get<SekolahData>('/sekolah');
  return data;
}

export async function putSekolah(payload: UpdateSekolahPayload): Promise<SekolahData> {
  const { data } = await apiClient.put<SekolahData>('/sekolah', payload);
  return data;
}

export async function postUploadLogoSekolah(file: File): Promise<SekolahData> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post<SekolahData>('/sekolah/logo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
