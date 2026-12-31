import type { JenisPeristiwa, StatusSiswa } from '../../api/siswa.api';

export const STATUS_SISWA_OPTIONS: StatusSiswa[] = [
  'Aktif',
  'Terdaftar',
  'Pindah',
  'Lulus',
  'Keluar',
];

export const STATUS_SISWA_BADGE: Record<
  StatusSiswa,
  { label: string; variant: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }
> = {
  Aktif: { label: 'Aktif', variant: 'success' },
  Terdaftar: { label: 'Terdaftar', variant: 'info' },
  Pindah: { label: 'Pindah', variant: 'warning' },
  Lulus: { label: 'Lulus', variant: 'neutral' },
  Keluar: { label: 'Keluar', variant: 'danger' },
};

export const JENIS_PERISTIWA_LABEL: Record<
  JenisPeristiwa,
  { label: string; variant: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }
> = {
  masuk: { label: 'Masuk Baru', variant: 'success' },
  mutasi_masuk: { label: 'Mutasi Masuk', variant: 'info' },
  mutasi_keluar: { label: 'Mutasi Keluar / Pindah', variant: 'warning' },
  keluar: { label: 'Keluar', variant: 'danger' },
  lulus: { label: 'Lulus', variant: 'neutral' },
  naik: { label: 'Naik Kelas', variant: 'success' },
  tinggal: { label: 'Tinggal Kelas', variant: 'warning' },
};

export const AGAMA_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Buddha',
  'Khonghucu',
  'Kepercayaan kepada Tuhan YME',
] as const;

export const MAX_FOTO_BYTES = 2 * 1024 * 1024; // 2 MB

export function getTodayJakartaIso(): string {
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

export function formatJenisKelamin(jk: string | null | undefined): string {
  if (jk === 'L') return 'Laki-laki';
  if (jk === 'P') return 'Perempuan';
  return '-';
}
