import * as ExcelJS from 'exceljs';
import * as fs from 'fs/promises';
import * as path from 'path';

const FIXTURE_DIR = path.resolve(__dirname, '../test-fixtures');

// Daftar nama & data 100% DUMMY fiktif untuk pengujian Tahap 4 (tidak menggunakan data pribadi asli).
const NAMA_DEPAN_L = [
  'Aditya',
  'Bagus',
  'Candra',
  'Dimas',
  'Eko',
  'Fajar',
  'Galih',
  'Hendra',
  'Ilham',
  'Joko',
  'Kevin',
  'Lukman',
  'Maulana',
  'Naufal',
  'Oky',
  'Prasetyo',
  'Qori',
  'Rama',
  'Satria',
  'Tegar',
  'Umar',
  'Vino',
  'Wahyu',
  'Yoga',
  'Zaki',
];

const NAMA_DEPAN_P = [
  'Alya',
  'Bunga',
  'Citra',
  'Dinda',
  'Eka',
  'Fitri',
  'Gita',
  'Hana',
  'Indah',
  'Jasmine',
  'Kirana',
  'Laras',
  'Maya',
  'Nabila',
  'Olivia',
  'Putri',
  'Qiana',
  'Rani',
  'Salsa',
  'Tiara',
  'Ulfa',
  'Vania',
  'Wulan',
  'Yulia',
  'Zahra',
];

const NAMA_BELAKANG = [
  'Saputra',
  'Pratama',
  'Wijaya',
  'Kusuma',
  'Hidayat',
  'Nugroho',
  'Santoso',
  'Permana',
  'Ramadhan',
  'Setiawan',
  'Utami',
  'Lestari',
  'Maharani',
  'Safitri',
  'Handayani',
  'Puspita',
  'Wulandari',
  'Anggraini',
  'Kurniawan',
  'Fauzan',
];

const KOTA_DUMMY = ['Yogyakarta', 'Sleman', 'Bantul', 'Kulon Progo', 'Gunungkidul', 'Klaten', 'Magelang'];
const AGAMA_LIST = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha'];
const ROMBEL_LIST = ['7A', '7B', '8A', '8B', '9A'];
const PEKERJAAN_LIST = ['Karyawan Swasta', 'Wiraswasta', 'PNS', 'Petani', 'Pedagang', 'Guru'];
const PENDIDIKAN_LIST = ['SMA/SMK', 'D3', 'S1', 'SMP'];
const PENGHASILAN_LIST = ['Rp 1.000.000 - Rp 2.000.000', 'Rp 2.000.000 - Rp 5.000.000', 'Rp 5.000.000 - Rp 20.000.000'];

const COLUMNS = [
  'Nama',
  'NIPD',
  'NISN',
  'NIK',
  'JK',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Agama',
  'No. KK',
  'Anak ke-berapa',
  'Jumlah Saudara Kandung',
  'Alamat',
  'RT',
  'RW',
  'Kelurahan/Desa',
  'Kecamatan',
  'Kode Pos',
  'HP',
  'Nama Ayah',
  'Jenjang Pendidikan Ayah',
  'Pekerjaan Ayah',
  'Penghasilan Ayah',
  'NIK Ayah',
  'Nama Ibu',
  'Jenjang Pendidikan Ibu',
  'Pekerjaan Ibu',
  'Penghasilan Ibu',
  'NIK Ibu',
  'Nama Wali',
  'Pekerjaan Wali',
  'NIK Wali',
  'Rombel Saat Ini',
  'Sekolah Asal',
  'Kebutuhan Khusus',
  'No. Registrasi Akta Lahir',
  // Kolom di luar cakupan PRD 6.10 untuk memverifikasi kolom ini diabaikan
  'Penerima KIP',
  'No. Rekening Bank',
  'Lintang',
  'Bujur',
  'Berat Badan',
];

function makeDummyRow(idx: number): Record<string, string> {
  const num = idx + 1;
  const isL = idx % 2 === 0;
  const firstPool = isL ? NAMA_DEPAN_L : NAMA_DEPAN_P;
  const first = firstPool[Math.floor(idx / 2) % firstPool.length];
  const last = NAMA_BELAKANG[(idx * 3 + 5) % NAMA_BELAKANG.length];
  const rombel = ROMBEL_LIST[idx % ROMBEL_LIST.length];

  // Tahun lahir menyesuaikan rombel agar realistis
  const baseYear = rombel.startsWith('9') ? 2011 : rombel.startsWith('8') ? 2012 : 2013;
  const month = ((idx % 12) + 1).toString().padStart(2, '0');
  const day = ((idx % 26) + 1).toString().padStart(2, '0');
  const tglLahir = `${baseYear}-${month}-${day}`;

  const suffix3 = String(num).padStart(3, '0');
  const suffix4 = String(num).padStart(4, '0');
  const nis = `2604${suffix3}`; // NIPD/NIS unik dummy
  const nisn = `013900${suffix4}`; // 10 digit diawali nol (teks!)
  const nik = `340401${day}${month}${String(baseYear).slice(-2)}${suffix4}`; // 16 digit (teks!)
  const noKk = `340401010120${suffix4}`; // 16 digit (teks!)
  const hp = `08123456${suffix4}`; // diawali nol (teks!)
  const ayahNik = `340401100580${suffix4}`;
  const ibuNik = `340401550683${suffix4}`;

  // Sengaja kosongkan Nama Ibu pada 3 siswa (baris 4, 15, 30) agar langsung muncul
  // di peringatan data tidak lengkap dashboard, namun tetap lolos impor (PRD 6.9 & 6.12).
  const ibuNamaKosong = num === 4 || num === 15 || num === 30;
  // Sengaja kosongkan Agama pada 2 siswa (baris 10, 25)
  const agamaKosong = num === 10 || num === 25;

  return {
    Nama: `${first} ${last} (Dummy)`,
    NIPD: nis,
    NISN: nisn,
    NIK: nik,
    JK: isL ? 'L' : 'P',
    'Tempat Lahir': KOTA_DUMMY[idx % KOTA_DUMMY.length],
    'Tanggal Lahir': tglLahir,
    Agama: agamaKosong ? '' : AGAMA_LIST[idx % AGAMA_LIST.length],
    'No. KK': noKk,
    'Anak ke-berapa': String((idx % 3) + 1),
    'Jumlah Saudara Kandung': String((idx % 4)),
    Alamat: `Jl. Contoh Dummy No. ${num}`,
    RT: String((idx % 12) + 1).padStart(3, '0'),
    RW: String((idx % 6) + 1).padStart(3, '0'),
    'Kelurahan/Desa': 'Terban',
    Kecamatan: 'Gondokusuman',
    'Kode Pos': '55223',
    HP: hp,
    'Nama Ayah': `Bapak Dummy ${first}`,
    'Jenjang Pendidikan Ayah': PENDIDIKAN_LIST[idx % PENDIDIKAN_LIST.length],
    'Pekerjaan Ayah': PEKERJAAN_LIST[idx % PEKERJAAN_LIST.length],
    'Penghasilan Ayah': PENGHASILAN_LIST[idx % PENGHASILAN_LIST.length],
    'NIK Ayah': ayahNik,
    'Nama Ibu': ibuNamaKosong ? '' : `Ibu Dummy ${last}`,
    'Jenjang Pendidikan Ibu': PENDIDIKAN_LIST[(idx + 1) % PENDIDIKAN_LIST.length],
    'Pekerjaan Ibu': PEKERJAAN_LIST[(idx + 2) % PEKERJAAN_LIST.length],
    'Penghasilan Ibu': PENGHASILAN_LIST[(idx + 1) % PENGHASILAN_LIST.length],
    'NIK Ibu': ibuNamaKosong ? '' : ibuNik,
    'Nama Wali': '',
    'Pekerjaan Wali': '',
    'NIK Wali': '',
    'Rombel Saat Ini': rombel,
    'Sekolah Asal': `SD Negeri Dummy ${(idx % 5) + 1}`,
    'Kebutuhan Khusus': 'Tidak ada',
    'No. Registrasi Akta Lahir': `3404-LT-DUMMY-${suffix4}`,
    'Penerima KIP': idx % 4 === 0 ? 'Ya' : 'Tidak',
    'No. Rekening Bank': `999000111${suffix4}`,
    Lintang: '-7.7829',
    Bujur: '110.3671',
    'Berat Badan': String(40 + (idx % 20)),
  };
}

function addTextRow(sheet: ExcelJS.Worksheet, values: string[], isHeader = false) {
  const row = sheet.addRow(values);
  for (let i = 1; i <= values.length; i++) {
    const cell = row.getCell(i);
    cell.numFmt = '@'; // Paksa format teks agar nol di depan & 16 digit tidak rusak
    if (isHeader) {
      cell.font = { bold: true };
    }
  }
}

async function generate50ValidXlsx(rows: Record<string, string>[]) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Daftar PD');
  addTextRow(ws, COLUMNS, true);
  for (const r of rows) {
    addTextRow(ws, COLUMNS.map((c) => r[c] ?? ''));
  }
  COLUMNS.forEach((col, i) => {
    ws.getColumn(i + 1).width = Math.max(14, Math.min(28, col.length + 4));
  });
  await wb.xlsx.writeFile(path.join(FIXTURE_DIR, 'daftar-pd-dummy-50-valid.xlsx'));
}

async function generate50ValidCsv(rows: Record<string, string>[]) {
  const esc = (v: string) => {
    if (/[";\r\n,]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
    return v;
  };
  const lines = [COLUMNS.map(esc).join(';')];
  for (const r of rows) {
    lines.push(COLUMNS.map((c) => esc(r[c] ?? '')).join(';'));
  }
  await fs.writeFile(
    path.join(FIXTURE_DIR, 'daftar-pd-dummy-50-valid.csv'),
    '\uFEFF' + lines.join('\r\n'),
    'utf8',
  );
}

async function generateDenganErrorXlsx() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Daftar PD Error');

  // 2 baris judul laporan di atas header (untuk menguji fitur "tandai baris header = 3")
  ws.addRow(['LAPORAN DAFTAR PESERTA DIDIK (DATA DUMMY UJI ERROR)']);
  ws.addRow(['Semester Ganjil TP 2026/2027 - Jangan Diimpor Tanpa Tinjau Pratinjau']);
  addTextRow(ws, COLUMNS, true);

  const validSample = makeDummyRow(60);
  validSample.NIPD = '2699001';
  validSample.NISN = '0139990001';
  validSample.NIK = '3404010101139001';
  validSample['No. KK'] = '3404010101209001';
  validSample.Nama = 'Siswa Valid Uji Header Dummy';
  validSample['Rombel Saat Ini'] = '7A';

  const tanpaNama = { ...validSample, Nama: '', NIPD: '2699002', NISN: '0139990002', NIK: '3404010101139002' };
  const tanpaNis = { ...validSample, Nama: 'Siswa Tanpa NIPD Dummy', NIPD: '', NISN: '0139990003', NIK: '3404010101139003' };
  const duplikatNis = { ...validSample, Nama: 'Siswa Duplikat NIS Dummy', NIPD: '2699001', NISN: '0139990004', NIK: '3404010101139004' };
  const nisnSalah = { ...validSample, Nama: 'Siswa NISN Pendek Dummy', NIPD: '2699005', NISN: '12345', NIK: '3404010101139005' };
  const nikSalah = { ...validSample, Nama: 'Siswa NIK Salah Dummy', NIPD: '2699006', NISN: '0139990006', NIK: '34040101' };
  const tglRusak = { ...validSample, Nama: 'Siswa Tanggal Rusak Dummy', NIPD: '2699007', NISN: '0139990007', NIK: '3404010101139007', 'Tanggal Lahir': 'bukan-tanggal' };
  const kelasBaru = { ...validSample, Nama: 'Siswa Rombel Baru Dummy', NIPD: '2699008', NISN: '0139990008', NIK: '3404010101139008', 'Rombel Saat Ini': '7Z' };

  const errorRows: Array<Record<string, string>> = [
    validSample,
    tanpaNama,
    tanpaNis,
    duplikatNis,
    nisnSalah,
    nikSalah,
    tglRusak,
    kelasBaru,
  ];
  for (const r of errorRows) {
    addTextRow(ws, COLUMNS.map((c) => r[c] ?? ''));
  }

  await wb.xlsx.writeFile(path.join(FIXTURE_DIR, 'daftar-pd-dummy-dengan-error.xlsx'));
}

async function generateUpdateXlsx(firstRow: Record<string, string>) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Update Dummy');
  const cols = ['Nama', 'NIPD', 'NISN', 'JK', 'Tempat Lahir', 'Tanggal Lahir', 'HP', 'Alamat', 'Agama'];
  addTextRow(ws, cols, true);
  // Perbarui HP & Alamat pada siswa dummy pertama; biarkan Agama kosong untuk menguji
  // bahwa field kosong TIDAK menimpa data terisi kecuali opsi "izinkan timpa kosong" aktif.
  addTextRow(ws, [
    firstRow.Nama,
    firstRow.NIPD,
    firstRow.NISN,
    firstRow.JK,
    firstRow['Tempat Lahir'],
    firstRow['Tanggal Lahir'],
    '089988776655',
    'Jl. Pembaruan Dummy No. 99',
    '',
  ]);
  await wb.xlsx.writeFile(path.join(FIXTURE_DIR, 'daftar-pd-dummy-update.xlsx'));
}

async function main() {
  await fs.mkdir(FIXTURE_DIR, { recursive: true });
  const rows50 = Array.from({ length: 50 }, (_, i) => makeDummyRow(i));

  await generate50ValidXlsx(rows50);
  await generate50ValidCsv(rows50);
  await generateDenganErrorXlsx();
  await generateUpdateXlsx(rows50[0]);

  console.log(`✓ File contoh Daftar PD dummy berhasil dibuat di: ${FIXTURE_DIR}`);
  console.log('  - daftar-pd-dummy-50-valid.xlsx (50 siswa valid, 3 tanpa nama ibu, 2 tanpa agama)');
  console.log('  - daftar-pd-dummy-50-valid.csv (versi CSV pemisah titik koma)');
  console.log('  - daftar-pd-dummy-dengan-error.xlsx (header di baris 3, berisi kasus error & kelas belum ada 7Z)');
  console.log('  - daftar-pd-dummy-update.xlsx (uji mode Update tanpa menimpa field kosong)');
}

main().catch((err) => {
  console.error('Gagal membuat fixture Tahap 4:', err);
  process.exit(1);
});
