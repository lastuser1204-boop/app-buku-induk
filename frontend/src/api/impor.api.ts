import { apiClient } from './client';

export type ModeImpor = 'insert' | 'update';
export type StatusBarisPratinjau = 'siap' | 'peringatan' | 'dilewati' | 'ditolak';

export interface FieldSistemDef {
  key: string;
  label: string;
  wajib: boolean;
  catatan: string;
}

export interface ImporSesiSummary {
  id: string;
  nama_file: string;
  mode: ModeImpor;
  baris_header: number;
  pemetaan: Record<string, string | null>;
  buat_kelas_otomatis: boolean;
  izinkan_timpa_kosong: boolean;
  status: string;
  pratinjau_dilihat: boolean;
  tahun_tujuan: { id: string; nama: string; status: string };
  pengguna: { id: string; nama: string; username: string } | null;
  created_at: string;
  log_ringkasan: {
    id: string;
    jumlah_berhasil: number;
    jumlah_dilewati: number;
    jumlah_gagal: number;
    waktu: string;
  } | null;
}

export interface ImporListResponse {
  items: ImporSesiSummary[];
  daftar_field_sistem: FieldSistemDef[];
}

export interface ImporDetailResponse {
  sesi: ImporSesiSummary;
  nama_sheet: string | null;
  total_baris_file: number;
  total_baris_data: number;
  baris_awal: Array<{ nomor_baris: number; cells: string[] }>;
  header_kolom: string[];
  pemetaan?: Record<string, string | null>;
  pemetaan_otomatis?: Record<string, string | null>;
  kolom_diabaikan: string[];
  daftar_field_sistem: FieldSistemDef[];
}

export interface ImporPratinjauBaris {
  nomor_baris: number;
  nis: string | null;
  nisn: string | null;
  nik: string | null;
  nama_lengkap: string | null;
  jenis_kelamin: 'L' | 'P' | null;
  tempat_lahir: string | null;
  tanggal_lahir: string | null;
  rombel_saat_ini: string | null;
  no_kk: string | null;
  hp_siswa: string | null;
  ibu_nama: string | null;
  status: StatusBarisPratinjau;
  alasan: string[];
  peringatan: string[];
}

export interface ImporPratinjauResponse {
  sesi: ImporSesiSummary;
  ringkasan: {
    total: number;
    siap: number;
    peringatan: number;
    dilewati: number;
    ditolak: number;
  };
  kelas_akan_dibuat: string[];
  kolom_diabaikan: string[];
  pemetaan: Record<string, string | null>;
  baris: ImporPratinjauBaris[];
}

export interface ImporJalankanResponse {
  impor_sesi_id: string;
  log_id: string;
  nama_file: string;
  mode: ModeImpor;
  waktu: string;
  durasi_ms: number;
  ringkasan: {
    jumlah_berhasil: number;
    jumlah_dilewati: number;
    jumlah_gagal: number;
    jumlah_peringatan: number;
    kelas_dibuat_otomatis: number;
  };
}

export interface ImporLogResponse {
  impor_sesi_id: string;
  tahun_tujuan: { id: string; nama: string; status: string };
  log: {
    id: string;
    waktu: string;
    pengguna: { id: string; nama: string; username: string };
    nama_file: string;
    mode: ModeImpor;
    jumlah_berhasil: number;
    jumlah_dilewati: number;
    jumlah_gagal: number;
  };
  baris: Array<{
    id: string;
    nomor_baris: number;
    nis: string | null;
    nama: string | null;
    hasil: 'berhasil' | 'dilewati' | 'gagal' | 'peringatan';
    alasan: string | null;
  }>;
}

export async function getImporList(): Promise<ImporListResponse> {
  const { data } = await apiClient.get<ImporListResponse>('/impor');
  return data;
}

export async function getImporDetail(id: string): Promise<ImporDetailResponse> {
  const { data } = await apiClient.get<ImporDetailResponse>(`/impor/${id}`);
  return data;
}

export async function postUnggahImpor(payload: {
  file: File;
  tahun_tujuan_id: string;
  mode: ModeImpor;
  baris_header?: number;
  buat_kelas_otomatis?: boolean;
  izinkan_timpa_kosong?: boolean;
}): Promise<ImporDetailResponse> {
  const formData = new FormData();
  formData.append('file', payload.file);
  formData.append('tahun_tujuan_id', payload.tahun_tujuan_id);
  formData.append('mode', payload.mode);
  if (payload.baris_header) {
    formData.append('baris_header', String(payload.baris_header));
  }
  if (payload.buat_kelas_otomatis !== undefined) {
    formData.append('buat_kelas_otomatis', String(payload.buat_kelas_otomatis));
  }
  if (payload.izinkan_timpa_kosong !== undefined) {
    formData.append('izinkan_timpa_kosong', String(payload.izinkan_timpa_kosong));
  }
  const { data } = await apiClient.post<ImporDetailResponse>('/impor/unggah', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function putPemetaanImpor(
  id: string,
  payload: {
    baris_header: number;
    pemetaan?: Record<string, string | null>;
    auto_petakan?: boolean;
    mode?: ModeImpor;
    tahun_tujuan_id?: string;
    buat_kelas_otomatis?: boolean;
    izinkan_timpa_kosong?: boolean;
  },
): Promise<{
  sesi: ImporSesiSummary;
  total_baris_data: number;
  header_kolom: string[];
  pemetaan: Record<string, string | null>;
  kolom_diabaikan: string[];
}> {
  const { data } = await apiClient.put(`/impor/${id}/pemetaan`, payload);
  return data;
}

export async function getPratinjauImpor(id: string): Promise<ImporPratinjauResponse> {
  const { data } = await apiClient.get<ImporPratinjauResponse>(`/impor/${id}/pratinjau`);
  return data;
}

export async function postJalankanImpor(
  id: string,
  payload?: {
    mode?: ModeImpor;
    buat_kelas_otomatis?: boolean;
    izinkan_timpa_kosong?: boolean;
  },
): Promise<ImporJalankanResponse> {
  const { data } = await apiClient.post<ImporJalankanResponse>(
    `/impor/${id}/jalankan`,
    payload ?? {},
  );
  return data;
}

export async function getLogImpor(id: string): Promise<ImporLogResponse> {
  const { data } = await apiClient.get<ImporLogResponse>(`/impor/${id}/log`);
  return data;
}

export function getLogUnduhUrl(id: string, format: 'xlsx' | 'csv' = 'xlsx'): string {
  return `/api/v1/impor/${id}/log/unduh?format=${format}`;
}
