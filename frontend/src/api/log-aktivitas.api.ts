import { apiClient } from './client';
import type { PageSizeOption } from './siswa.api';

export interface LogAktivitasItem {
  id: string;
  waktu: string;
  aksi: string;
  objek: string | null;
  objek_id: string | null;
  ringkasan: string;
  pengguna: {
    id: string;
    nama: string;
    username: string;
    peran: 'Admin' | 'Operator';
    aktif: boolean;
  } | null;
}

export interface LogAktivitasResponse {
  items: LogAktivitasItem[];
  meta: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
  filter_opsi: {
    aksi: string[];
    pengguna: Array<{
      id: string;
      nama: string;
      username: string;
      peran: 'Admin' | 'Operator';
      aktif: boolean;
    }>;
  };
}

export interface LogAktivitasParams {
  aksi?: string;
  pengguna_id?: string;
  tanggal_mulai?: string;
  tanggal_selesai?: string;
  q?: string;
  page?: number;
  page_size?: PageSizeOption;
}

export const AKSI_LOG_LABELS: Record<string, string> = {
  login_berhasil: 'Login berhasil',
  login_gagal: 'Login gagal',
  logout: 'Logout',
  ganti_password: 'Ganti kata sandi',
  setup_admin_awal: 'Instalasi Admin awal',
  pulihkan_admin: 'Pemulihan Admin',
  tambah_siswa: 'Tambah siswa',
  ubah_siswa: 'Ubah data siswa',
  arsip_siswa: 'Arsip siswa',
  catat_mutasi: 'Catat mutasi / status',
  impor: 'Impor Dapodik',
  naik_kelas: 'Naik kelas massal',
  batal_naik_kelas: 'Batal naik kelas',
  ekspor: 'Ekspor cadangan',
  ubah_pengguna: 'Kelola pengguna',
  ubah_profil_sekolah: 'Ubah profil sekolah',
  buat_tahun_pelajaran: 'Buat tahun pelajaran',
  ubah_tahun_pelajaran: 'Ubah tahun pelajaran',
  ubah_status_tahun_pelajaran: 'Ubah status tahun',
  buat_kelas: 'Buat kelas',
  ubah_kelas: 'Ubah kelas',
  nonaktifkan_kelas: 'Nonaktifkan kelas',
  unggah_rapor: 'Unggah PDF rapor',
  ganti_rapor: 'Ganti PDF rapor',
  hapus_rapor: 'Hapus PDF rapor',
};

export function formatAksiLogLabel(aksi: string): string {
  return AKSI_LOG_LABELS[aksi] ?? aksi.replace(/_/g, ' ');
}

export async function getLogAktivitas(
  params: LogAktivitasParams,
): Promise<LogAktivitasResponse> {
  const clean: Record<string, string | number> = {};
  if (params.aksi) clean.aksi = params.aksi;
  if (params.pengguna_id) clean.pengguna_id = params.pengguna_id;
  if (params.tanggal_mulai) clean.tanggal_mulai = params.tanggal_mulai;
  if (params.tanggal_selesai) clean.tanggal_selesai = params.tanggal_selesai;
  if (params.q?.trim()) clean.q = params.q.trim();
  if (params.page) clean.page = params.page;
  if (params.page_size) clean.page_size = params.page_size;

  const { data } = await apiClient.get<LogAktivitasResponse>('/log-aktivitas', {
    params: clean,
  });
  return data;
}
