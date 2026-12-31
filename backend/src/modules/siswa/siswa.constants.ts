export const STATUS_SISWA_LIST = [
  'Terdaftar',
  'Aktif',
  'Pindah',
  'Lulus',
  'Keluar',
] as const;
export type StatusSiswa = (typeof STATUS_SISWA_LIST)[number];

export const STATUS_SISWA_KELUAR_SET = new Set<string>(['Pindah', 'Lulus', 'Keluar']);

export const JENIS_KELAMIN_LIST = ['L', 'P'] as const;
export type JenisKelamin = (typeof JENIS_KELAMIN_LIST)[number];

export const JENIS_PERISTIWA_LIST = [
  'masuk',
  'mutasi_masuk',
  'mutasi_keluar',
  'keluar',
  'lulus',
  'naik',
  'tinggal',
] as const;
export type JenisPeristiwa = (typeof JENIS_PERISTIWA_LIST)[number];

export const JENIS_PERISTIWA_MANUAL_LIST = [
  'mutasi_masuk',
  'mutasi_keluar',
  'keluar',
  'lulus',
] as const;
export type JenisPeristiwaManual = (typeof JENIS_PERISTIWA_MANUAL_LIST)[number];

export const ALLOWED_PAGE_SIZES = [25, 50, 100] as const;

export const MAX_FOTO_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_FOTO_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);
export const ALLOWED_FOTO_MIMES = new Set(['image/jpeg', 'image/png']);

/**
 * Validasi format YYYY-MM-DD dan pastikan kalender sah (misal menolak 2026-02-31).
 */
export function parseDateOnlyUtc(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

/**
 * Tanggal hari ini dalam zona waktu Asia/Jakarta dalam format YYYY-MM-DD.
 */
export function getTodayJakartaDateString(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function formatDateOnlyIso(date: Date | null | undefined): string | null {
  if (!date) return null;
  return date.toISOString().slice(0, 10);
}

/**
 * Menghitung kelengkapan data sesuai PRD 6.12:
 * NISN, tanggal lahir, agama, nama ibu, alamat, HP orang tua/wali, dan foto.
 */
export function hitungKelengkapanSiswa(siswa: {
  nisn: string | null;
  tanggalLahir: Date | null;
  agama: string | null;
  alamat: string | null;
  fotoPath: string | null;
  orangTuaWali?: {
    ibuNama: string | null;
    hpOrangTua: string | null;
  } | null;
}): { lengkap: boolean; field_kurang: string[] } {
  const kurang: string[] = [];
  if (!siswa.nisn?.trim()) kurang.push('NISN');
  if (!siswa.tanggalLahir) kurang.push('Tanggal lahir');
  if (!siswa.agama?.trim()) kurang.push('Agama');
  if (!siswa.orangTuaWali?.ibuNama?.trim()) kurang.push('Nama ibu');
  if (!siswa.alamat?.trim()) kurang.push('Alamat');
  if (!siswa.orangTuaWali?.hpOrangTua?.trim()) kurang.push('HP orang tua/wali');
  if (!siswa.fotoPath?.trim()) kurang.push('Foto');

  return {
    lengkap: kurang.length === 0,
    field_kurang: kurang,
  };
}
