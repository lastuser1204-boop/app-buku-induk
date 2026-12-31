const ZONA_WAKTU_ID = 'Asia/Jakarta';

export function formatTanggalIndonesia(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONA_WAKTU_ID,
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
