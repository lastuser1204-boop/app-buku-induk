import { apiClient } from './client';

export type StatusSiswa = 'Terdaftar' | 'Aktif' | 'Pindah' | 'Lulus' | 'Keluar';
export type JenisKelamin = 'L' | 'P';
export type JenisPeristiwa =
  | 'masuk'
  | 'mutasi_masuk'
  | 'mutasi_keluar'
  | 'keluar'
  | 'lulus'
  | 'naik'
  | 'tinggal';
export type JenisPeristiwaManual = 'mutasi_masuk' | 'mutasi_keluar' | 'keluar' | 'lulus';
export type FilterKelengkapan = 'lengkap' | 'tidak_lengkap';
export type FilterArsip = 'false' | 'true' | 'semua';
export type PageSizeOption = 25 | 50 | 100;

export interface KelengkapanInfo {
  lengkap: boolean;
  field_kurang: string[];
}

export interface OrangTuaWaliData {
  ayah_nama: string | null;
  ayah_pendidikan: string | null;
  ayah_pekerjaan: string | null;
  ayah_penghasilan: string | null;
  ayah_nik: string | null;
  ibu_nama: string | null;
  ibu_pendidikan: string | null;
  ibu_pekerjaan: string | null;
  ibu_penghasilan: string | null;
  ibu_nik: string | null;
  wali_nama: string | null;
  wali_pendidikan: string | null;
  wali_pekerjaan: string | null;
  wali_penghasilan: string | null;
  wali_nik: string | null;
  hp_orang_tua: string | null;
  alamat_orang_tua: string | null;
}

export interface KeanggotaanKelasItem {
  id: string;
  tahun_pelajaran_id: string;
  tahun_pelajaran_nama: string;
  tahun_pelajaran_status: string;
  kelas_id: string | null;
  nama_rombel: string | null;
  tingkat: number | null;
  status_keanggotaan: string;
  created_at: string;
  created_by: { id: string; nama: string } | null;
}

export interface PeristiwaSiswaItem {
  id: string;
  jenis: JenisPeristiwa;
  tanggal: string;
  keterangan: string | null;
  nomor_surat: string | null;
  sekolah_terkait: string | null;
  tahun_asal: { id: string; nama: string } | null;
  kelas_asal: { id: string; nama_rombel: string; tingkat: number } | null;
  tahun_tujuan: { id: string; nama: string } | null;
  kelas_tujuan: { id: string; nama_rombel: string; tingkat: number } | null;
  created_at: string;
  created_by: { id: string; nama: string };
}

export interface SiswaListItem {
  id: string;
  nis: string;
  nisn: string | null;
  nik: string | null;
  nama_lengkap: string;
  jenis_kelamin: JenisKelamin;
  tempat_lahir: string;
  tanggal_lahir: string;
  status: StatusSiswa;
  diarsipkan: boolean;
  alasan_arsip: string | null;
  foto_url: string | null;
  dapat_diubah: boolean;
  kelengkapan: KelengkapanInfo;
  kelas: {
    tahun_pelajaran_id: string;
    tahun_pelajaran_nama: string;
    kelas_id: string | null;
    nama_rombel: string | null;
    tingkat: number | null;
    status_keanggotaan: string;
  } | null;
}

export interface SiswaListResponse {
  items: SiswaListItem[];
  meta: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
  filter_aktif: {
    tahun_pelajaran_id: string | null;
    tahun_pelajaran_nama: string | null;
    status: string;
    arsip: FilterArsip;
  };
}

export interface SiswaDetailData {
  id: string;
  nis: string;
  nisn: string | null;
  nik: string | null;
  nama_lengkap: string;
  nama_panggilan: string | null;
  jenis_kelamin: JenisKelamin;
  tempat_lahir: string;
  tanggal_lahir: string;
  agama: string | null;
  kewarganegaraan: string;
  no_kk: string | null;
  no_akta_lahir: string | null;
  anak_ke: number | null;
  jumlah_saudara_kandung: number | null;
  kebutuhan_khusus: string | null;
  alamat: string | null;
  rt: string | null;
  rw: string | null;
  desa_kelurahan: string | null;
  kecamatan: string | null;
  kabupaten_kota: string | null;
  provinsi: string | null;
  kode_pos: string | null;
  hp_siswa: string | null;
  tanggal_diterima: string;
  kelas_saat_diterima: string;
  sekolah_asal: string | null;
  no_dokumen_asal: string | null;
  status: StatusSiswa;
  foto_path: string | null;
  foto_url: string | null;
  diarsipkan: boolean;
  alasan_arsip: string | null;
  diarsipkan_pada: string | null;
  diarsipkan_oleh: { id: string; nama: string; username: string } | null;
  created_at: string;
  updated_at: string;
  created_by: { id: string; nama: string; username: string };
  updated_by: { id: string; nama: string; username: string };
  dapat_diubah: boolean;
  kelengkapan: KelengkapanInfo;
  orang_tua_wali: OrangTuaWaliData;
  kelas_saat_ini: KeanggotaanKelasItem | null;
  riwayat_kelas: KeanggotaanKelasItem[];
  riwayat_peristiwa: PeristiwaSiswaItem[];
}

export interface SiswaListParams {
  q?: string;
  tahun_pelajaran_id?: string;
  kelas_id?: string;
  status?: StatusSiswa | 'semua';
  jenis_kelamin?: JenisKelamin;
  kelengkapan?: FilterKelengkapan;
  arsip?: FilterArsip;
  siswa_baru?: 'true' | 'false';
  field_kurang?: string;
  page?: number;
  page_size?: PageSizeOption;
}

export interface SaveSiswaPayload {
  nis: string;
  nisn?: string | null;
  nik?: string | null;
  nama_lengkap: string;
  nama_panggilan?: string | null;
  jenis_kelamin: JenisKelamin;
  tempat_lahir: string;
  tanggal_lahir: string;
  agama?: string | null;
  kewarganegaraan?: string | null;
  no_kk?: string | null;
  no_akta_lahir?: string | null;
  anak_ke?: number | null;
  jumlah_saudara_kandung?: number | null;
  kebutuhan_khusus?: string | null;
  alamat?: string | null;
  rt?: string | null;
  rw?: string | null;
  desa_kelurahan?: string | null;
  kecamatan?: string | null;
  kabupaten_kota?: string | null;
  provinsi?: string | null;
  kode_pos?: string | null;
  hp_siswa?: string | null;
  tanggal_diterima: string;
  kelas_saat_diterima: string;
  sekolah_asal?: string | null;
  no_dokumen_asal?: string | null;
  status?: StatusSiswa;
  jenis_masuk?: 'masuk' | 'mutasi_masuk';
  tahun_pelajaran_id?: string | null;
  kelas_id?: string | null;
  orang_tua_wali?: Partial<OrangTuaWaliData>;
}

export interface CreatePeristiwaPayload {
  jenis: JenisPeristiwaManual;
  tanggal: string;
  keterangan?: string | null;
  nomor_surat?: string | null;
  sekolah_terkait?: string | null;
  kelas_tujuan_id?: string | null;
}

export interface RiwayatSiswaResponse {
  siswa: {
    id: string;
    nis: string;
    nama_lengkap: string;
    status: StatusSiswa;
    diarsipkan: boolean;
  };
  riwayat_kelas: KeanggotaanKelasItem[];
  riwayat_peristiwa: PeristiwaSiswaItem[];
}

export async function getSiswaList(params: SiswaListParams): Promise<SiswaListResponse> {
  const cleanParams: Record<string, string | number> = {};
  if (params.q?.trim()) cleanParams.q = params.q.trim();
  if (params.tahun_pelajaran_id) cleanParams.tahun_pelajaran_id = params.tahun_pelajaran_id;
  if (params.kelas_id) cleanParams.kelas_id = params.kelas_id;
  if (params.status) cleanParams.status = params.status;
  if (params.jenis_kelamin) cleanParams.jenis_kelamin = params.jenis_kelamin;
  if (params.kelengkapan) cleanParams.kelengkapan = params.kelengkapan;
  if (params.arsip) cleanParams.arsip = params.arsip;
  if (params.siswa_baru) cleanParams.siswa_baru = params.siswa_baru;
  if (params.field_kurang) cleanParams.field_kurang = params.field_kurang;
  if (params.page) cleanParams.page = params.page;
  if (params.page_size) cleanParams.page_size = params.page_size;

  const { data } = await apiClient.get<SiswaListResponse>('/siswa', {
    params: cleanParams,
  });
  return data;
}

export async function getSiswaDetail(id: string): Promise<SiswaDetailData> {
  const { data } = await apiClient.get<SiswaDetailData>(`/siswa/${id}`);
  return data;
}

export async function postSiswa(payload: SaveSiswaPayload): Promise<SiswaDetailData> {
  const { data } = await apiClient.post<SiswaDetailData>('/siswa', payload);
  return data;
}

export async function patchSiswa(
  id: string,
  payload: Partial<SaveSiswaPayload>,
): Promise<SiswaDetailData> {
  const { data } = await apiClient.patch<SiswaDetailData>(`/siswa/${id}`, payload);
  return data;
}

export async function postArsipSiswa(
  id: string,
  alasan: string,
): Promise<SiswaDetailData> {
  const { data } = await apiClient.post<SiswaDetailData>(`/siswa/${id}/arsip`, {
    alasan,
  });
  return data;
}

export async function postFotoSiswa(id: string, file: File): Promise<SiswaDetailData> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post<SiswaDetailData>(`/siswa/${id}/foto`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function getRiwayatSiswa(id: string): Promise<RiwayatSiswaResponse> {
  const { data } = await apiClient.get<RiwayatSiswaResponse>(`/siswa/${id}/riwayat`);
  return data;
}

export async function postPeristiwaSiswa(
  id: string,
  payload: CreatePeristiwaPayload,
): Promise<{ peristiwa: PeristiwaSiswaItem; siswa: SiswaDetailData }> {
  const { data } = await apiClient.post<{
    peristiwa: PeristiwaSiswaItem;
    siswa: SiswaDetailData;
  }>(`/siswa/${id}/peristiwa`, payload);
  return data;
}
