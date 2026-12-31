const ZONA_WAKTU_ID = 'Asia/Jakarta';

export function formatTanggalIndonesia(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONA_WAKTU_ID,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Format kolom DATE murni (@db.Date) tanpa pergeseran zona waktu.
 */
export function formatTanggalDateOnlyIndonesia(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatWaktuIndonesia(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONA_WAKTU_ID,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}
