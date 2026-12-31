const ZONA_WAKTU_ID = 'Asia/Jakarta';

/**
 * Format tanggal YYYY-MM-DD atau ISO string ke format Indonesia: "31 Desember 2026".
 */
export function formatTanggalIndonesia(value: string | Date | null | undefined): string {
  if (!value) return '-';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: ZONA_WAKTU_ID,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONA_WAKTU_ID,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Format timestamp ke waktu Indonesia (WIB): "31 Desember 2026 pukul 19.45 WIB".
 */
export function formatWaktuIndonesia(value: string | Date | null | undefined): string {
  if (!value) return '-';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return `${new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONA_WAKTU_ID,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)} WIB`;
}
