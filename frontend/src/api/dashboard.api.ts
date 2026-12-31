import { apiClient } from './client';
import type { PageSizeOption } from './siswa.api';

export type FieldKurangKey =
  | 'nisn'
  | 'tanggal_lahir'
  | 'agama'
  | 'ibu_nama'
  | 'alamat'
  | 'hp_orang_tua'
  | 'foto';

export interface DashboardDistribusiKelas {
  kelas_id: string;
  nama_rombel: string;
  tingkat: number;
  kapasitas: number | null;
  aktif: boolean;
  jumlah_siswa: number;
  laki_laki: number;
  perempuan: number;
}

export interface DashboardSummaryResponse {
  tahun_berjalan: {
    id: string;
    nama: string;
    status: string;
    tanggal_mulai: string | null;
    tanggal_selesai: string | null;
  } | null;
  jumlah_siswa_aktif: number;
  jumlah_siswa_baru: number;
  rentang_siswa_baru: {
    mulai: string | null;
    selesai: string | null;
  } | null;
  distribusi_jenis_kelamin: {
    laki_laki: number;
    perempuan: number;
  };
  distribusi_kelas: DashboardDistribusiKelas[];
  ringkasan_tidak_lengkap: {
    total_tidak_lengkap: number;
    per_field: Array<{
      field: FieldKurangKey;
      label: string;
      jumlah: number;
    }>;
  };
  jumlah_arsip: number;
}

export interface DashboardTidakLengkapItem {
  id: string;
  nis: string;
  nisn: string | null;
  nama_lengkap: string;
  jenis_kelamin: 'L' | 'P';
  kelas: {
    id: string;
    nama_rombel: string;
    tingkat: number;
  } | null;
  field_kurang: string[];
}

export interface DashboardTidakLengkapResponse {
  tahun_berjalan: { id: string; nama: string } | null;
  field_filter: FieldKurangKey | null;
  items: DashboardTidakLengkapItem[];
  meta: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

export async function getDashboardSummary(): Promise<DashboardSummaryResponse> {
  const { data } = await apiClient.get<DashboardSummaryResponse>('/dashboard');
  return data;
}

export async function getDashboardTidakLengkap(params: {
  field?: FieldKurangKey;
  page?: number;
  page_size?: PageSizeOption;
}): Promise<DashboardTidakLengkapResponse> {
  const { data } = await apiClient.get<DashboardTidakLengkapResponse>(
    '/dashboard/tidak-lengkap',
    { params },
  );
  return data;
}
