export const SEMESTER_LIST = ['Ganjil', 'Genap'] as const;
export type SemesterRapor = (typeof SEMESTER_LIST)[number];

export const MAX_RAPOR_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (sesuai batas bucket Supabase)
export const MAX_RAPOR_DIRECT_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (batas aman proxy Vercel serverless)
export const ALLOWED_RAPOR_EXTENSIONS = new Set(['.pdf']);
export const ALLOWED_RAPOR_MIMES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/acrobat',
  'application/octet-stream', // beberapa browser/OS lama mengirim octet-stream untuk PDF; tetap divalidasi ekstensi + magic bytes %PDF-
]);

export const RAPOR_UPLOAD_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 menit
export const RAPOR_STORAGE_KEY_REGEX = /^rapor\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i;

/**
 * Validasi magic bytes PDF (`%PDF-`) dalam 1.024 byte pertama sesuai spesifikasi PDF.
 */
export function isValidPdfBuffer(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 5) {
    return false;
  }
  const head = buffer.subarray(0, Math.min(1024, buffer.length)).toString('latin1');
  return head.includes('%PDF-');
}

/**
 * Membersihkan nama file asli untuk ditampilkan/disimpan (tanpa path traversal atau karakter kontrol).
 */
export function sanitizeOriginalPdfFilename(rawName: string | undefined | null): string {
  const base = (rawName ?? 'rapor.pdf').replace(/\\/g, '/').split('/').pop() ?? 'rapor.pdf';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, '_')
    .trim()
    .slice(0, 220);
  if (!cleaned) return 'rapor.pdf';
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

/**
 * Membersihkan nama file untuk header Content-Disposition ASCII yang aman.
 */
export function buildSafeDownloadFilename(parts: {
  nis: string;
  tahunNama: string;
  semester: string;
}): string {
  const sanitize = (v: string) =>
    v
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  const nis = sanitize(parts.nis) || 'siswa';
  const tahun = sanitize(parts.tahunNama) || 'tp';
  const sem = sanitize(parts.semester.toLowerCase()) || 'sem';
  return `rapor-${nis}-${tahun}-${sem}.pdf`;
}

/**
 * Mengekstrak kandidat token NIS/NISN dari nama file PDF.
 * Contoh:
 * - "24001.pdf" -> ["24001"]
 * - "0091234567_Budi_Santoso.pdf" -> ["0091234567"]
 * - "Rapor-7A-2026001-Ani.pdf" -> ["2026001", "7A", ...]
 * - "2026001_0091234567.pdf" -> ["2026001", "0091234567"]
 */
export function extractIdentifierTokens(filename: string): string[] {
  const base = (filename ?? '').replace(/\\/g, '/').split('/').pop() ?? '';
  const withoutExt = base.replace(/\.pdf$/i, '').trim();
  if (!withoutExt) return [];

  const tokens = new Set<string>();
  const rawParts = withoutExt.split(/[^a-zA-Z0-9]+/).filter((p) => p.length > 0);
  for (const part of rawParts) {
    tokens.add(part);
    // Token alfanumerik yang mengandung angka panjang (mis. "NIS24001" -> "24001")
    const digitRuns = part.match(/\d{4,}/g);
    if (digitRuns) {
      for (const run of digitRuns) {
        tokens.add(run);
      }
    }
  }

  // Juga tangani NIS dengan tanda hubung/titik jika seluruh awalan sebelum spasi/underscore cocok
  const segmentsBySpaceOrUnderscore = withoutExt
    .split(/[\s_]+/)
    .filter((p) => p.length > 0);
  for (const seg of segmentsBySpaceOrUnderscore) {
    if (seg.length >= 3) {
      tokens.add(seg);
    }
  }

  return Array.from(tokens);
}

export function normalizeNisnDigits(value: string): string | null {
  if (!/^\d{6,12}$/.test(value)) return null;
  const stripped = value.replace(/^0+/, '');
  return stripped || '0';
}

export function formatUkuranByte(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
