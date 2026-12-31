export interface DapodikFieldDef {
  key: string;
  label: string;
  targetTable: 'siswa' | 'orang_tua_wali' | 'kelas';
  wajib: boolean;
  isTextDigits?: boolean;
  catatan: string;
  aliases: string[];
}

/**
 * Pemetaan default sesuai PRD v1.2 Bagian 6.10.
 * Kolom di luar daftar ini (KIP/PIP, rekening, lintang/bujur, kesehatan, dll.) diabaikan.
 */
export const DAPODIK_FIELDS: DapodikFieldDef[] = [
  {
    key: 'nama_lengkap',
    label: 'Nama Lengkap',
    targetTable: 'siswa',
    wajib: true,
    catatan: 'Wajib',
    aliases: ['nama', 'nama lengkap', 'nama peserta didik', 'nama siswa'],
  },
  {
    key: 'nis',
    label: 'NIPD / NIS',
    targetTable: 'siswa',
    wajib: true,
    isTextDigits: true,
    catatan: 'Wajib; nomor induk sekolah (unik)',
    aliases: ['nipd', 'nis', 'no induk', 'nomor induk'],
  },
  {
    key: 'nisn',
    label: 'NISN',
    targetTable: 'siswa',
    wajib: false,
    isTextDigits: true,
    catatan: 'Teks 10 digit jika terisi; boleh kosong',
    aliases: ['nisn'],
  },
  {
    key: 'nik',
    label: 'NIK Siswa',
    targetTable: 'siswa',
    wajib: false,
    isTextDigits: true,
    catatan: 'Teks 16 digit jika terisi',
    aliases: ['nik', 'nik siswa', 'no nik'],
  },
  {
    key: 'jenis_kelamin',
    label: 'Jenis Kelamin (JK)',
    targetTable: 'siswa',
    wajib: true,
    catatan: 'L/P atau Laki-laki/Perempuan',
    aliases: ['jk', 'jenis kelamin', 'kelamin', 'l/p'],
  },
  {
    key: 'tempat_lahir',
    label: 'Tempat Lahir',
    targetTable: 'siswa',
    wajib: true,
    catatan: 'Wajib',
    aliases: ['tempat lahir', 'tmp lahir'],
  },
  {
    key: 'tanggal_lahir',
    label: 'Tanggal Lahir',
    targetTable: 'siswa',
    wajib: true,
    catatan: 'Wajib (YYYY-MM-DD / DD/MM/YYYY)',
    aliases: ['tanggal lahir', 'tgl lahir', 'tgllahir'],
  },
  {
    key: 'agama',
    label: 'Agama',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Opsional pada impor, dianjurkan',
    aliases: ['agama'],
  },
  {
    key: 'no_kk',
    label: 'No. KK',
    targetTable: 'siswa',
    wajib: false,
    isTextDigits: true,
    catatan: 'Teks',
    aliases: ['no kk', 'nomor kk', 'kk', 'no kartu keluarga', 'nomor kartu keluarga'],
  },
  {
    key: 'anak_ke',
    label: 'Anak ke-berapa',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Angka opsional',
    aliases: ['anak ke-berapa', 'anak ke berapa', 'anak ke'],
  },
  {
    key: 'jumlah_saudara_kandung',
    label: 'Jumlah Saudara Kandung',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Angka opsional',
    aliases: ['jumlah saudara kandung', 'jml saudara kandung', 'jumlah saudara'],
  },
  {
    key: 'alamat',
    label: 'Alamat',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Opsional, dianjurkan',
    aliases: ['alamat', 'alamat jalan', 'alamat tinggal'],
  },
  {
    key: 'rt',
    label: 'RT',
    targetTable: 'siswa',
    wajib: false,
    isTextDigits: true,
    catatan: 'Opsional',
    aliases: ['rt'],
  },
  {
    key: 'rw',
    label: 'RW',
    targetTable: 'siswa',
    wajib: false,
    isTextDigits: true,
    catatan: 'Opsional',
    aliases: ['rw'],
  },
  {
    key: 'rt_rw',
    label: 'RT / RW (Gabungan)',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Opsional; dipisah berdasarkan "/"',
    aliases: ['rt / rw', 'rt/rw', 'rt rw'],
  },
  {
    key: 'desa_kelurahan',
    label: 'Kelurahan / Desa',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['kelurahan/desa', 'desa/kelurahan', 'kelurahan', 'desa'],
  },
  {
    key: 'kecamatan',
    label: 'Kecamatan',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['kecamatan'],
  },
  {
    key: 'kode_pos',
    label: 'Kode Pos',
    targetTable: 'siswa',
    wajib: false,
    isTextDigits: true,
    catatan: 'Teks opsional',
    aliases: ['kode pos', 'kodepos'],
  },
  {
    key: 'hp_siswa',
    label: 'HP Siswa',
    targetTable: 'siswa',
    wajib: false,
    isTextDigits: true,
    catatan: 'Teks',
    aliases: ['hp', 'no hp', 'nomor hp', 'hp siswa', 'telepon', 'telp'],
  },
  {
    key: 'ayah_nama',
    label: 'Nama Ayah',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['nama ayah', 'ayah nama', 'ayah'],
  },
  {
    key: 'ayah_pendidikan',
    label: 'Jenjang Pendidikan Ayah',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['jenjang pendidikan ayah', 'pendidikan ayah'],
  },
  {
    key: 'ayah_pekerjaan',
    label: 'Pekerjaan Ayah',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['pekerjaan ayah'],
  },
  {
    key: 'ayah_penghasilan',
    label: 'Penghasilan Ayah',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['penghasilan ayah'],
  },
  {
    key: 'ayah_nik',
    label: 'NIK Ayah',
    targetTable: 'orang_tua_wali',
    wajib: false,
    isTextDigits: true,
    catatan: 'Teks 16 digit jika terisi',
    aliases: ['nik ayah'],
  },
  {
    key: 'ibu_nama',
    label: 'Nama Ibu',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Dianjurkan (peringatan kelengkapan)',
    aliases: ['nama ibu', 'ibu nama', 'nama ibu kandung', 'ibu'],
  },
  {
    key: 'ibu_pendidikan',
    label: 'Jenjang Pendidikan Ibu',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['jenjang pendidikan ibu', 'pendidikan ibu'],
  },
  {
    key: 'ibu_pekerjaan',
    label: 'Pekerjaan Ibu',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['pekerjaan ibu'],
  },
  {
    key: 'ibu_penghasilan',
    label: 'Penghasilan Ibu',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['penghasilan ibu'],
  },
  {
    key: 'ibu_nik',
    label: 'NIK Ibu',
    targetTable: 'orang_tua_wali',
    wajib: false,
    isTextDigits: true,
    catatan: 'Teks 16 digit jika terisi',
    aliases: ['nik ibu'],
  },
  {
    key: 'wali_nama',
    label: 'Nama Wali',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['nama wali', 'wali nama', 'wali'],
  },
  {
    key: 'wali_pekerjaan',
    label: 'Pekerjaan Wali',
    targetTable: 'orang_tua_wali',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['pekerjaan wali'],
  },
  {
    key: 'wali_nik',
    label: 'NIK Wali',
    targetTable: 'orang_tua_wali',
    wajib: false,
    isTextDigits: true,
    catatan: 'Teks 16 digit jika terisi',
    aliases: ['nik wali'],
  },
  {
    key: 'rombel_saat_ini',
    label: 'Rombel Saat Ini',
    targetTable: 'kelas',
    wajib: false,
    catatan: 'Dicocokkan ke kelas pada tahun tujuan',
    aliases: ['rombel saat ini', 'rombel', 'kelas', 'kelas saat ini'],
  },
  {
    key: 'sekolah_asal',
    label: 'Sekolah Asal',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['sekolah asal', 'asal sekolah'],
  },
  {
    key: 'kebutuhan_khusus',
    label: 'Kebutuhan Khusus',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Opsional',
    aliases: ['kebutuhan khusus'],
  },
  {
    key: 'no_akta_lahir',
    label: 'No. Registrasi Akta Lahir',
    targetTable: 'siswa',
    wajib: false,
    catatan: 'Opsional',
    aliases: [
      'no registrasi akta lahir',
      'nomor registrasi akta lahir',
      'no akta lahir',
      'nomor akta lahir',
      'akta lahir',
    ],
  },
];

export const DAPODIK_FIELD_KEYS = new Set(DAPODIK_FIELDS.map((f) => f.key));

export const MAX_IMPOR_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_IMPOR_EXTENSIONS = new Set(['.xlsx', '.csv']);
export const ALLOWED_IMPOR_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
  'text/csv',
  'text/plain',
  'application/csv',
  'application/vnd.ms-excel',
]);

export function normalizeHeaderName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[._:()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pemetaan otomatis header kolom file -> key field sistem PRD 6.10.
 * Mengembalikan map `{ [systemFieldKey]: namaHeaderAsli | null }`.
 */
export function autoMapHeaders(headers: string[]): Record<string, string | null> {
  const result: Record<string, string | null> = {};
  const usedHeaders = new Set<string>();

  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: normalizeHeaderName(h),
  }));

  for (const field of DAPODIK_FIELDS) {
    let matched: string | null = null;
    for (const alias of field.aliases) {
      const aliasNorm = normalizeHeaderName(alias);
      const found = normalizedHeaders.find(
        (h) => h.norm === aliasNorm && !usedHeaders.has(h.raw),
      );
      if (found) {
        matched = found.raw;
        usedHeaders.add(found.raw);
        break;
      }
    }
    result[field.key] = matched;
  }

  return result;
}

/**
 * Membersihkan nilai teks angka (NIS, NISN, NIK, No. KK, HP) agar tidak berubah jadi angka / notasi ilmiah.
 */
export function cleanTextValue(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  let val = String(raw).trim();
  if (val.startsWith("'")) {
    val = val.slice(1).trim();
  }
  if (!val || val === '-') return null;
  return val;
}

export function cleanDigitsTextValue(raw: string | null | undefined): string | null {
  const cleaned = cleanTextValue(raw);
  if (!cleaned) return null;
  // Jika Excel sempat menyimpan angka bulat sebagai "12345.0"
  if (/^\d+\.0+$/.test(cleaned)) {
    return cleaned.split('.')[0];
  }
  return cleaned;
}

export function parseJenisKelaminImpor(raw: string | null): 'L' | 'P' | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (['l', 'lk', 'laki-laki', 'laki laki', 'pria', 'male'].includes(norm)) return 'L';
  if (['p', 'pr', 'perempuan', 'wanita', 'female'].includes(norm)) return 'P';
  return null;
}

export function parseOptionalSmallInt(raw: string | null): number | null | 'INVALID' {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;
  if (!/^\d+$/.test(cleaned)) return 'INVALID';
  const num = Number(cleaned);
  if (!Number.isSafeInteger(num) || num < 0 || num > 32767) return 'INVALID';
  return num;
}

const BULAN_ID_MAP: Record<string, number> = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agu: 8,
  agt: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  desember: 12,
  des: 12,
  dec: 12,
};

function makeValidUtcDate(y: number, m: number, d: number): Date | null {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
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
 * Mengurai tanggal lahir dari format teks (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY,
 * atau "12 April 2013") maupun serial Excel.
 */
export function parseTanggalImpor(raw: string | null): Date | null {
  if (!raw) return null;
  const str = raw.trim().replace(/^'/, '');
  if (!str) return null;

  // Format ISO YYYY-MM-DD (atau dengan jam)
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(str);
  if (iso) {
    return makeValidUtcDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  // Format Indonesia DD/MM/YYYY atau DD-MM-YYYY
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(str);
  if (dmy) {
    return makeValidUtcDate(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
  }

  // Format "12 April 2013"
  const idText = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(str);
  if (idText) {
    const monthNum = BULAN_ID_MAP[idText[2].toLowerCase()];
    if (monthNum) {
      return makeValidUtcDate(Number(idText[3]), monthNum, Number(idText[1]));
    }
  }

  return null;
}

/**
 * Menebak tingkat kelas dari nama rombel saat opsi buat_kelas_otomatis (Admin) diaktifkan.
 */
export function inferTingkatFromRombel(
  namaRombel: string,
  jenjang?: string | null,
): number {
  const trimmed = namaRombel.trim().toUpperCase();

  // Angka di awal (misal "7A", "10 IPA 1", "Kelas 8B")
  const digitMatch = /(?:KELAS\s*)?(\d{1,2})/.exec(trimmed);
  if (digitMatch) {
    const val = Number(digitMatch[1]);
    if (val >= 1 && val <= 13) return val;
  }

  // Angka Romawi umum
  const romanPairs: Array<[RegExp, number]> = [
    [/\bXII\b|^XII/, 12],
    [/\bXI\b|^XI/, 11],
    [/\bX\b|^X(?![IAV])/, 10],
    [/\bIX\b|^IX/, 9],
    [/\bVIII\b|^VIII/, 8],
    [/\bVII\b|^VII/, 7],
    [/\bVI\b|^VI/, 6],
    [/\bV\b|^V(?![I])/, 5],
    [/\bIV\b|^IV/, 4],
    [/\bIII\b|^III/, 3],
    [/\bII\b|^II/, 2],
    [/\bI\b|^I(?![IXV])/, 1],
  ];
  for (const [regex, num] of romanPairs) {
    if (regex.test(trimmed)) return num;
  }

  // Default berdasarkan jenjang sekolah
  if (jenjang === 'SMP') return 7;
  if (jenjang === 'SMA' || jenjang === 'SMK') return 10;
  return 1;
}
