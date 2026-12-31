import { apiClient } from './client';

export type KeputusanNaikKelas = 'naik' | 'tinggal' | 'lulus' | 'dikecualikan';
export type StatusProsesNaikKelas = 'pratinjau' | 'dikonfirmasi' | 'dibatalkan';

export interface ProsesNaikKelasSummary {
  id: string;
  tahun_asal: { id: string; nama: string; status: string };
  tahun_tujuan: { id: string; nama: string; status: string };
  status: StatusProsesNaikKelas;
  jumlah_siswa: number;
  created_by: { id: string; nama: string; username: string };
  created_at: string;
  dikonfirmasi_pada: string | null;
  dibatalkan_pada: string | null;
}

export interface ProsesNaikKelasListResponse {
  jenjang_sekolah: string | null;
  tingkat_akhir_default: number | null;
  items: ProsesNaikKelasSummary[];
}

export interface NaikKelasItem {
  id: string;
  siswa_id: string;
  nis: string;
  nisn: string | null;
  nama_lengkap: string;
  jenis_kelamin: 'L' | 'P';
  status_siswa_saat_ini: string;
  kelas_asal: { id: string; nama_rombel: string; tingkat: number };
  keputusan: KeputusanNaikKelas;
  kelas_tujuan: { id: string; nama_rombel: string; tingkat: number } | null;
  kelas_tujuan_id: string | null;
}

export interface RombelGroupRingkas {
  kelas_asal_id: string;
  nama_rombel: string;
  tingkat: number;
  total: number;
  naik: number;
  tinggal: number;
  lulus: number;
  dikecualikan: number;
  belum_dipetakan: number;
}

export interface ProsesNaikKelasDetailResponse {
  id: string;
  status: StatusProsesNaikKelas;
  jenjang_sekolah: string | null;
  tingkat_akhir: number | null;
  tahun_asal: { id: string; nama: string; status: string };
  tahun_tujuan: { id: string; nama: string; status: string };
  created_by: { id: string; nama: string; username: string };
  created_at: string;
  dikonfirmasi_pada: string | null;
  dibatalkan_pada: string | null;
  ringkasan: {
    total: number;
    naik: number;
    tinggal: number;
    lulus: number;
    dikecualikan: number;
    belum_dipetakan: number;
  };
  siap_konfirmasi: boolean;
  kelas_tujuan_tersedia: Array<{
    id: string;
    nama_rombel: string;
    tingkat: number;
    kapasitas: number | null;
  }>;
  pemetaan_rombel_ringkas: RombelGroupRingkas[];
  items: NaikKelasItem[];
  hasil_konfirmasi?: {
    naik: number;
    tinggal: number;
    lulus: number;
    dikecualikan: number;
  };
}

export async function getNaikKelasList(): Promise<ProsesNaikKelasListResponse> {
  const { data } = await apiClient.get<ProsesNaikKelasListResponse>('/naik-kelas');
  return data;
}

export async function postNaikKelasPratinjau(payload: {
  tahun_asal_id: string;
  tahun_tujuan_id: string;
  tingkat_akhir?: number;
}): Promise<ProsesNaikKelasDetailResponse> {
  const { data } = await apiClient.post<ProsesNaikKelasDetailResponse>(
    '/naik-kelas/pratinjau',
    payload,
  );
  return data;
}

export async function getNaikKelasDetail(
  id: string,
): Promise<ProsesNaikKelasDetailResponse> {
  const { data } = await apiClient.get<ProsesNaikKelasDetailResponse>(
    `/naik-kelas/${id}`,
  );
  return data;
}

export async function patchNaikKelasItem(
  prosesId: string,
  itemId: string,
  payload: {
    keputusan?: KeputusanNaikKelas;
    kelas_tujuan_id?: string | null;
  },
): Promise<ProsesNaikKelasDetailResponse> {
  const { data } = await apiClient.patch<ProsesNaikKelasDetailResponse>(
    `/naik-kelas/${prosesId}/item/${itemId}`,
    payload,
  );
  return data;
}

export async function postPetakanRombel(
  prosesId: string,
  payload: {
    kelas_asal_id: string;
    kelas_tujuan_id: string;
    keputusan_filter?: 'naik' | 'tinggal';
  },
): Promise<ProsesNaikKelasDetailResponse> {
  const { data } = await apiClient.post<ProsesNaikKelasDetailResponse>(
    `/naik-kelas/${prosesId}/petakan-rombel`,
    payload,
  );
  return data;
}

export async function postKonfirmasiNaikKelas(
  prosesId: string,
): Promise<ProsesNaikKelasDetailResponse> {
  const { data } = await apiClient.post<ProsesNaikKelasDetailResponse>(
    `/naik-kelas/${prosesId}/konfirmasi`,
  );
  return data;
}

export async function postBatalNaikKelas(
  prosesId: string,
): Promise<ProsesNaikKelasDetailResponse> {
  const { data } = await apiClient.post<ProsesNaikKelasDetailResponse>(
    `/naik-kelas/${prosesId}/batal`,
  );
  return data;
}
