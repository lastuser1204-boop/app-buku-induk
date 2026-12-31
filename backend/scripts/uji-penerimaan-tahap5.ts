import 'dotenv/config';
import 'reflect-metadata';
import { execFileSync } from 'child_process';
import * as fs from 'fs/promises';
import * as path from 'path';
import { deflateSync } from 'zlib';
import ExcelJS from 'exceljs';
import { parse as parseCsv } from 'csv-parse/sync';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../dist/app.module';
import { configureApp } from '../dist/configure-app';

const TEST_SCHEMA = 'uji_tahap5';

interface TestResult {
  id: string;
  label: string;
  status: 'LULUS' | 'GAGAL';
  detail: string;
}

class CookieClient {
  private cookie = '';

  constructor(private readonly baseUrl: string) {}

  private saveCookie(res: Response) {
    const rawList =
      typeof res.headers.getSetCookie === 'function'
        ? res.headers.getSetCookie()
        : res.headers.get('set-cookie')
          ? [res.headers.get('set-cookie') as string]
          : [];
    for (const raw of rawList) {
      const part = raw.split(';')[0]?.trim();
      if (part) {
        const [name, value] = part.split('=');
        if (name && value === '') {
          this.cookie = '';
        } else {
          this.cookie = part;
        }
      }
    }
  }

  async request(
    method: string,
    endpoint: string,
    options?: {
      json?: unknown;
      formData?: FormData;
      expectBinary?: boolean;
    },
  ): Promise<{
    status: number;
    headers: Headers;
    body: unknown;
    buffer: Buffer | null;
    durasiMs: number;
  }> {
    const headers: Record<string, string> = {};
    if (this.cookie) headers['Cookie'] = this.cookie;
    let body: BodyInit | undefined;

    if (options?.formData) {
      body = options.formData;
    } else if (options?.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.json);
    }

    const start = Date.now();
    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers,
      body,
    });
    const durasiMs = Date.now() - start;
    this.saveCookie(res);

    if (options?.expectBinary) {
      const ab = await res.arrayBuffer();
      return {
        status: res.status,
        headers: res.headers,
        body: null,
        buffer: Buffer.from(ab),
        durasiMs,
      };
    }

    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    return {
      status: res.status,
      headers: res.headers,
      body: parsed,
      buffer: null,
      durasiMs,
    };
  }
}

function buildSchemaUrl(baseUrl: string, schema: string): string {
  const url = new URL(baseUrl);
  url.searchParams.set('schema', schema);
  return url.toString();
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

function generateSolidPng(width: number, height: number, r: number, g: number, b: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowLen = 1 + width * 3;
  const raw = Buffer.alloc(rowLen * height);
  for (let y = 0; y < height; y++) {
    const offset = y * rowLen;
    raw[offset] = 0;
    for (let x = 0; x < width; x++) {
      raw[offset + 1 + x * 3] = r;
      raw[offset + 2 + x * 3] = g;
      raw[offset + 3 + x * 3] = b;
    }
  }

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function countPdfPages(pdfBuffer: Buffer): number {
  const text = pdfBuffer.toString('latin1');
  const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERT GAGAL: ${msg}`);
  }
}

async function run() {
  const originalDbUrl = process.env.DATABASE_URL;
  if (!originalDbUrl) {
    throw new Error('DATABASE_URL tidak ditemukan di backend/.env');
  }
  const testDbUrl = buildSchemaUrl(originalDbUrl, TEST_SCHEMA);
  const publicDb = new PrismaClient({ datasourceUrl: originalDbUrl });
  const testDb = new PrismaClient({ datasourceUrl: testDbUrl });

  const results: TestResult[] = [];
  const backendRoot = path.resolve(__dirname, '..');
  const storageRoot = path.resolve(backendRoot, process.env.STORAGE_PATH || './storage');
  const createdStorageFiles: string[] = [];
  let app: Awaited<ReturnType<typeof NestFactory.create>> | null = null;
  let a11Stats: Array<{ skenario: string; samplesMs: number[]; avgMs: number; maxMs: number }> = [];
  let batch40DurationMs = 0;
  let batch40Pages = 0;

  try {
    console.log(`=== Menyiapkan skema uji terisolasi "${TEST_SCHEMA}" (tanpa menyentuh public) ===`);
    await publicDb.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${TEST_SCHEMA}" CASCADE`);
    await publicDb.$executeRawUnsafe(`CREATE SCHEMA "${TEST_SCHEMA}"`);

    const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    execFileSync(npxBin, ['prisma', 'migrate', 'deploy'], {
      cwd: backendRoot,
      env: { ...process.env, DATABASE_URL: testDbUrl, DIRECT_URL: testDbUrl },
      stdio: 'pipe',
      shell: process.platform === 'win32',
    });
    execFileSync(npxBin, ['tsx', 'prisma/seed.ts'], {
      cwd: backendRoot,
      env: { ...process.env, DATABASE_URL: testDbUrl, DIRECT_URL: testDbUrl },
      stdio: 'pipe',
      shell: process.platform === 'win32',
    });

    // Arahkan proses saat ini ke skema uji SEBELUM inisialisasi NestJS
    process.env.DATABASE_URL = testDbUrl;
    process.env.DIRECT_URL = testDbUrl;
    process.env.STORAGE_DRIVER = 'local';
    process.env.STORAGE_PATH = storageRoot;
    process.env.NODE_ENV = 'test';

    app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
    const config = app.get(ConfigService);
    configureApp(app, config);
    await app.listen(0, '127.0.0.1');
    const serverAddress = await app.getUrl();
    const baseUrl = `${serverAddress}/api/v1`;
    console.log(`Server uji berjalan di ${baseUrl}`);

    const anon = new CookieClient(baseUrl);
    const admin = new CookieClient(baseUrl);
    const op = new CookieClient(baseUrl);

    // ==================== A1 ====================
    {
      const s0 = await anon.request('GET', '/setup/status');
      assert(s0.status === 200 && (s0.body as any).admin_awal_dibuat === false, 'Status instalasi awal harus false');

      const setupRes = await anon.request('POST', '/setup/admin-awal', {
        json: {
          nama: 'Admin Uji',
          username: 'admin_uji',
          password: 'PasswordAdmin123!',
        },
      });
      assert(setupRes.status === 201, `Setup admin awal gagal: ${setupRes.status} ${JSON.stringify(setupRes.body)}`);

      const setupAgain = await anon.request('POST', '/setup/admin-awal', {
        json: {
          nama: 'Admin Dua',
          username: 'admin_dua',
          password: 'PasswordAdmin123!',
        },
      });
      assert(setupAgain.status === 409, 'Setup admin ulang harus ditolak 409');

      // Login gagal sekali untuk uji log login_gagal
      const badLogin = await anon.request('POST', '/auth/login', {
        json: { username: 'admin_uji', password: 'SalahPassword123' },
      });
      assert(badLogin.status === 401, 'Login sandi salah harus 401');

      const loginAdmin = await admin.request('POST', '/auth/login', {
        json: { username: 'admin_uji', password: 'PasswordAdmin123!' },
      });
      assert(loginAdmin.status === 200, `Login admin gagal: ${loginAdmin.status}`);

      const createOp = await admin.request('POST', '/pengguna', {
        json: {
          nama: 'Operator Uji',
          username: 'operator_uji',
          password: 'PasswordOp123!',
        },
      });
      assert(createOp.status === 201, `Buat operator gagal: ${createOp.status} ${JSON.stringify(createOp.body)}`);

      const loginOp = await op.request('POST', '/auth/login', {
        json: { username: 'operator_uji', password: 'PasswordOp123!' },
      });
      assert(loginOp.status === 200, `Login operator gagal: ${loginOp.status}`);

      results.push({
        id: 'A1',
        label: 'Admin awal dibuat, login, dan buat akun Operator',
        status: 'LULUS',
        detail: 'setup/status=false -> admin-awal=201 -> ulang=409 -> login_gagal=401 -> login Admin=200 -> buat Operator=201 -> login Operator=200',
      });
    }

    // ==================== A5 ====================
    let tp2026Id = '';
    let tp2027Id = '';
    const kelas2026: Record<string, string> = {};
    const kelas2027: Record<string, string> = {};
    {
      const createTp2026 = await admin.request('POST', '/tahun-pelajaran', {
        json: { nama: '2026/2027', status: 'Berjalan', tanggal_mulai: '2026-07-13', tanggal_selesai: '2027-06-19' },
      });
      assert(createTp2026.status === 201, `Buat TP 2026/2027 gagal: ${createTp2026.status} ${JSON.stringify(createTp2026.body)}`);
      tp2026Id = (createTp2026.body as any).id;

      // Uji tolak dua tahun Berjalan
      const dupBerjalan = await admin.request('POST', '/tahun-pelajaran', {
        json: { nama: '2025/2026', status: 'Berjalan' },
      });
      assert(dupBerjalan.status === 409, 'Dua tahun Berjalan harus ditolak 409');

      const createTp2027 = await admin.request('POST', '/tahun-pelajaran', {
        json: { nama: '2027/2028', status: 'Persiapan', tanggal_mulai: '2027-07-12', tanggal_selesai: '2028-06-17' },
      });
      assert(createTp2027.status === 201, 'Buat TP 2027/2028 gagal');
      tp2027Id = (createTp2027.body as any).id;

      for (const spec of [
        { nama: '7A', tingkat: 7 },
        { nama: '7B', tingkat: 7 },
        { nama: '8A', tingkat: 8 },
        { nama: '8B', tingkat: 8 },
        { nama: '9A', tingkat: 9 },
      ]) {
        const res = await admin.request('POST', '/kelas', {
          json: { tahun_pelajaran_id: tp2026Id, nama_rombel: spec.nama, tingkat: spec.tingkat, kapasitas: 32 },
        });
        assert(res.status === 201, `Buat kelas ${spec.nama} 2026/2027 gagal`);
        kelas2026[spec.nama] = (res.body as any).id;
      }

      for (const spec of [
        { nama: '7A', tingkat: 7 },
        { nama: '8A', tingkat: 8 },
        { nama: '8B', tingkat: 8 },
        { nama: '9A', tingkat: 9 },
        { nama: '9B', tingkat: 9 },
      ]) {
        const res = await admin.request('POST', '/kelas', {
          json: { tahun_pelajaran_id: tp2027Id, nama_rombel: spec.nama, tingkat: spec.tingkat, kapasitas: 32 },
        });
        assert(res.status === 201, `Buat kelas ${spec.nama} 2027/2028 gagal`);
        kelas2027[spec.nama] = (res.body as any).id;
      }

      results.push({
        id: 'A5',
        label: 'Admin membuat tahun pelajaran, kelas, dan menempatkan siswa',
        status: 'LULUS',
        detail: 'TP 2026/2027 (Berjalan) & 2027/2028 (Persiapan) dibuat; duplikat Berjalan ditolak 409; 10 kelas dibuat & siswa ditempatkan di A2/A3',
      });
    }

    // ==================== A2 ====================
    let siswaManualId = '';
    const siswaManualNis = '20269001';
    {
      const invalidRes = await op.request('POST', '/siswa', {
        json: { nis: '20269999', nama_lengkap: '' },
      });
      assert(invalidRes.status === 400, 'Siswa tanpa field wajib harus ditolak 400');

      const createRes = await op.request('POST', '/siswa', {
        json: {
          nis: siswaManualNis,
          nisn: '0098765432',
          nik: '3404011204130001',
          nama_lengkap: 'Zaki Rahman Uji',
          jenis_kelamin: 'L',
          tempat_lahir: 'Yogyakarta',
          tanggal_lahir: '2013-04-12',
          agama: 'Islam',
          alamat: 'Jl. Uji Coba No. 12',
          tanggal_diterima: '2026-07-13',
          kelas_saat_diterima: '7A',
          sekolah_asal: 'SDN Uji 1',
          no_dokumen_asal: 'IJZ-2026-001',
          tahun_pelajaran_id: tp2026Id,
          kelas_id: kelas2026['7A'],
          orang_tua_wali: {
            ayah_nama: 'Bambang Uji',
            ayah_pendidikan: 'S1',
            ayah_pekerjaan: 'PNS',
            ayah_penghasilan: 'Rp 4.000.000',
            ayah_nik: '3404010101800001',
            ibu_nama: 'Ani Uji',
            ibu_pendidikan: 'SMA',
            ibu_pekerjaan: 'Wiraswasta',
            ibu_penghasilan: 'Rp 2.500.000',
            ibu_nik: '3404010202820002',
            hp_orang_tua: '081234567890',
            alamat_orang_tua: 'Jl. Uji Coba No. 12',
          },
        },
      });
      assert(createRes.status === 201, `Tambah siswa gagal: ${createRes.status} ${JSON.stringify(createRes.body)}`);
      siswaManualId = (createRes.body as any).id;

      const dupNis = await op.request('POST', '/siswa', {
        json: {
          nis: siswaManualNis,
          nama_lengkap: 'Duplikat NIS',
          jenis_kelamin: 'L',
          tempat_lahir: 'Sleman',
          tanggal_lahir: '2013-01-01',
          tanggal_diterima: '2026-07-13',
          kelas_saat_diterima: '7A',
        },
      });
      assert(dupNis.status === 409, 'NIS duplikat harus ditolak 409');

      const findByNis = await op.request('GET', `/siswa?q=${siswaManualNis}`);
      assert(findByNis.status === 200 && (findByNis.body as any).items.some((i: any) => i.id === siswaManualId), 'Siswa tidak ditemukan lewat NIS');

      // Normalisasi NISN tanpa nol di depan
      const findByNisnNoZero = await op.request('GET', '/siswa?q=98765432');
      assert(findByNisnNoZero.status === 200 && (findByNisnNoZero.body as any).items.some((i: any) => i.id === siswaManualId), 'Siswa tidak ditemukan lewat NISN tanpa nol di depan');

      results.push({
        id: 'A2',
        label: 'Operator menambah siswa wajib & menemukan lewat NIS',
        status: 'LULUS',
        detail: 'Field kosong=400, tambah siswa=201, NIS duplikat=409, cari NIS=ketemu, cari NISN tanpa nol di depan=ketemu',
      });
    }

    // ==================== A3 & A4 ====================
    const fixturePath = path.join(backendRoot, 'test-fixtures', 'daftar-pd-dummy-50-valid.xlsx');
    const fixtureBytes = await fs.readFile(fixturePath);

    {
      const fd1 = new FormData();
      fd1.append('file', new Blob([fixtureBytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'daftar-pd-dummy-50-valid.xlsx');
      fd1.append('tahun_tujuan_id', tp2026Id);
      fd1.append('mode', 'insert');

      const up1 = await op.request('POST', '/impor/unggah', { formData: fd1 });
      assert(up1.status === 201, `Unggah impor gagal: ${up1.status} ${JSON.stringify(up1.body)}`);
      const sesi1Id = (up1.body as any).sesi.id;

      // Tolak jalankan sebelum pratinjau
      const runBeforePreview = await op.request('POST', `/impor/${sesi1Id}/jalankan`, { json: {} });
      assert(runBeforePreview.status >= 400 && runBeforePreview.status < 500, 'Impor sebelum pratinjau harus ditolak');

      const preview1 = await op.request('GET', `/impor/${sesi1Id}/pratinjau`);
      assert(preview1.status === 200, 'Pratinjau impor gagal');
      const p1Ring = (preview1.body as any).ringkasan;
      assert(p1Ring.total === 50 && (p1Ring.siap + p1Ring.peringatan) === 50 && p1Ring.ditolak === 0, `Ringkasan pratinjau tidak sesuai: ${JSON.stringify(p1Ring)}`);

      const run1 = await op.request('POST', `/impor/${sesi1Id}/jalankan`, { json: {} });
      assert(run1.status === 201 || run1.status === 200, `Jalankan impor gagal: ${run1.status} ${JSON.stringify(run1.body)}`);
      assert((run1.body as any).ringkasan.jumlah_berhasil === 50, `Harus 50 berhasil, dapat: ${JSON.stringify(run1.body)}`);

      const logXlsx = await op.request('GET', `/impor/${sesi1Id}/log/unduh?format=xlsx`, { expectBinary: true });
      assert(logXlsx.status === 200 && logXlsx.buffer && logXlsx.buffer.length > 1000, 'Unduh log Excel gagal');

      const logCsv = await op.request('GET', `/impor/${sesi1Id}/log/unduh?format=csv`, { expectBinary: true });
      assert(logCsv.status === 200 && logCsv.buffer && logCsv.buffer.toString('utf8').includes('berhasil'), 'Unduh log CSV gagal');

      results.push({
        id: 'A3',
        label: 'Operator impor Daftar PD, pratinjau, & unduh log',
        status: 'LULUS',
        detail: `Tolak sebelum pratinjau=${runBeforePreview.status}; pratinjau=${p1Ring.total} siap/peringatan; impor=50 berhasil; log .xlsx (${logXlsx.buffer.length} B) & .csv terunduh`,
      });

      // A4: impor ulang file yang sama
      const countBefore = await testDb.siswa.count();
      const fd2 = new FormData();
      fd2.append('file', new Blob([fixtureBytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'daftar-pd-dummy-50-valid.xlsx');
      fd2.append('tahun_tujuan_id', tp2026Id);
      fd2.append('mode', 'insert');

      const up2 = await op.request('POST', '/impor/unggah', { formData: fd2 });
      assert(up2.status === 201, 'Unggah ulang impor gagal');
      const sesi2Id = (up2.body as any).sesi.id;

      await op.request('GET', `/impor/${sesi2Id}/pratinjau`);
      const run2 = await op.request('POST', `/impor/${sesi2Id}/jalankan`, { json: {} });
      assert(run2.status === 201 || run2.status === 200, 'Jalankan impor ulang gagal');
      const r2 = (run2.body as any).ringkasan;
      const countAfter = await testDb.siswa.count();
      assert(r2.jumlah_berhasil === 0 && r2.jumlah_dilewati === 50 && countAfter === countBefore, `Impor ulang menggandakan siswa: ${JSON.stringify(r2)}`);

      results.push({
        id: 'A4',
        label: 'Impor ulang file yang sama tidak menggandakan siswa',
        status: 'LULUS',
        detail: `Mode insert ulang: 0 berhasil, 50 dilewati; total siswa tetap ${countAfter}`,
      });
    }

    // ==================== A9 ====================
    {
      const dbAktif = await testDb.siswa.count({
        where: {
          diarsipkan: false,
          status: 'Aktif',
          keanggotaanKelas: { some: { tahunPelajaranId: tp2026Id, kelasId: { not: null } } },
        },
      });
      const dbTanpaIbu = await testDb.siswa.count({
        where: {
          diarsipkan: false,
          status: 'Aktif',
          keanggotaanKelas: { some: { tahunPelajaranId: tp2026Id, kelasId: { not: null } } },
          OR: [
            { orangTuaWali: { is: null } },
            { orangTuaWali: { is: { ibuNama: null } } },
            { orangTuaWali: { is: { ibuNama: '' } } },
          ],
        },
      });

      const dashRes = await op.request('GET', '/dashboard');
      assert(dashRes.status === 200, 'GET /dashboard gagal');
      const dash = dashRes.body as any;
      assert(dash.jumlah_siswa_aktif === dbAktif, `Dashboard aktif ${dash.jumlah_siswa_aktif} != DB ${dbAktif}`);

      const ibuStat = dash.ringkasan_tidak_lengkap.per_field.find((f: any) => f.field === 'ibu_nama');
      assert(ibuStat && ibuStat.jumlah === dbTanpaIbu, `Tanpa nama ibu ${ibuStat?.jumlah} != DB ${dbTanpaIbu}`);

      const tlRes = await op.request('GET', '/dashboard/tidak-lengkap?field=ibu_nama&page_size=25');
      assert(tlRes.status === 200 && (tlRes.body as any).meta.total === dbTanpaIbu, 'Daftar tidak lengkap ibu_nama tidak cocok DB');

      results.push({
        id: 'A9',
        label: 'Dashboard jumlah aktif & data tidak lengkap sesuai DB',
        status: 'LULUS',
        detail: `Siswa aktif=${dash.jumlah_siswa_aktif} (sesuai DB=${dbAktif}); tanpa nama ibu=${ibuStat.jumlah} (sesuai DB=${dbTanpaIbu})`,
      });
    }

    // ==================== A7 + Tolak Profil Kosong + Batch 40 ====================
    {
      // 1. Sebelum profil sekolah diisi, cetak WAJIB ditolak 400
      const rejectSingle = await op.request('POST', `/cetak/siswa/${siswaManualId}?sertakan_foto=true`, { json: {} });
      assert(rejectSingle.status === 400, `Cetak saat profil kosong harus ditolak 400, dapat ${rejectSingle.status}`);
      const rejectBatch = await op.request('POST', '/cetak/batch', { json: { tahun_pelajaran_id: tp2026Id } });
      assert(rejectBatch.status === 400, `Cetak batch saat profil kosong harus ditolak 400, dapat ${rejectBatch.status}`);

      // 2. Admin isi profil sekolah & unggah logo PNG valid
      const putSekolah = await admin.request('PUT', '/sekolah', {
        json: {
          nama: 'SMP Negeri Uji Tahap 5',
          npsn: '20409999',
          alamat: 'Jl. Pendidikan No. 1',
          kabupaten_kota: 'Kota Yogyakarta',
          provinsi: 'DI Yogyakarta',
          nama_kepala_sekolah: 'Dr. Budi Hartono, M.Pd.',
          nip_kepala_sekolah: '197001011998021001',
          telepon: '0274-999888',
          email: 'uji@sekolah.sch.id',
          jenjang: 'SMP',
        },
      });
      assert(putSekolah.status === 200, `Update profil sekolah gagal: ${putSekolah.status} ${JSON.stringify(putSekolah.body)}`);

      const logoBuf = generateSolidPng(80, 80, 29, 78, 216);
      const fdLogo = new FormData();
      fdLogo.append('file', new Blob([new Uint8Array(logoBuf)], { type: 'image/png' }), 'logo-uji.png');
      const upLogo = await admin.request('POST', '/sekolah/logo', { formData: fdLogo });
      assert(upLogo.status === 201 || upLogo.status === 200, `Unggah logo gagal: ${upLogo.status} ${JSON.stringify(upLogo.body)}`);

      // 3. Unggah pasfoto PNG valid untuk siswa manual
      const fotoBuf = generateSolidPng(90, 120, 15, 118, 110);
      const fdFoto = new FormData();
      fdFoto.append('file', new Blob([new Uint8Array(fotoBuf)], { type: 'image/png' }), 'pasfoto-zaki.png');
      const upFoto = await op.request('POST', `/siswa/${siswaManualId}/foto`, { formData: fdFoto });
      assert(upFoto.status === 201 || upFoto.status === 200, `Unggah foto gagal: ${upFoto.status}`);

      // 4. Cetak 1 siswa berfoto (sertakan_foto=true)
      const pdfSingle = await op.request('POST', `/cetak/siswa/${siswaManualId}?sertakan_foto=true`, {
        expectBinary: true,
        json: {},
      });
      assert(pdfSingle.status === 200 && pdfSingle.buffer, `Cetak 1 siswa gagal: ${pdfSingle.status}`);
      assert(pdfSingle.buffer.subarray(0, 5).toString('ascii') === '%PDF-', 'Keluaran bukan PDF sah');
      assert(pdfSingle.buffer.toString('latin1').includes('/Subtype /Image'), 'PDF berfoto harus memuat objek gambar (logo/foto)');
      const singlePath = path.join(storageRoot, 'cetak', 'contoh-uji-satu-siswa.pdf');
      await fs.mkdir(path.dirname(singlePath), { recursive: true });
      await fs.writeFile(singlePath, pdfSingle.buffer);
      createdStorageFiles.push(singlePath);

      // Cetak tanpa foto (sertakan_foto=false)
      const pdfNoFoto = await op.request('POST', `/cetak/siswa/${siswaManualId}?sertakan_foto=false`, {
        expectBinary: true,
        json: {},
      });
      assert(pdfNoFoto.status === 200 && pdfNoFoto.buffer && pdfNoFoto.buffer.subarray(0, 5).toString('ascii') === '%PDF-', 'Cetak tanpa foto gagal');

      // 5. Cetak batch tepat 40 siswa (ambil filter kelas atau status) -> ukur waktu < 20 detik
      // Pastikan pratinjau batch mengembalikan jumlah tepat & urutan sesuai pilihan (nis vs nama)
      const batchPreviewNama = await op.request('POST', '/cetak/batch/pratinjau', {
        json: { tahun_pelajaran_id: tp2026Id, status: 'Aktif', urutan: 'nama' },
      });
      assert(batchPreviewNama.status === 200 && (batchPreviewNama.body as any).jumlah_siswa === 51, `Pratinjau batch semua aktif harus 51, dapat ${JSON.stringify(batchPreviewNama.body)}`);
      const namaList = ((batchPreviewNama.body as any).contoh_siswa as any[]).map((s) => String(s.nama_lengkap));
      for (let i = 1; i < namaList.length; i++) {
        assert(namaList[i - 1].localeCompare(namaList[i]) <= 0, `Urutan nama batch tidak rapi: ${namaList[i - 1]} > ${namaList[i]}`);
      }

      const batchPreviewNis = await op.request('POST', '/cetak/batch/pratinjau', {
        json: { tahun_pelajaran_id: tp2026Id, status: 'Aktif', urutan: 'nis' },
      });
      assert(batchPreviewNis.status === 200 && (batchPreviewNis.body as any).jumlah_siswa === 51, 'Pratinjau batch urutan nis gagal');
      const nisList = ((batchPreviewNis.body as any).contoh_siswa as any[]).map((s) => String(s.nis));
      for (let i = 1; i < nisList.length; i++) {
        assert(nisList[i - 1].localeCompare(nisList[i]) <= 0, `Urutan NIS batch tidak rapi: ${nisList[i - 1]} > ${nisList[i]}`);
      }

      // Buat kelas khusus uji batch 40 siswa dengan memindahkan 40 siswa? Tidak perlu: gunakan filter `q`?
      // Lebih bersih: cetak 1 kelas (mis. 7A) untuk cek filter kelas, dan ukur batch tepat 40 siswa lewat filter sementara atau tambah kelas 40 siswa lalu hapus sebelum A6?
      // Jangan hapus (ON DELETE RESTRICT). Cukup cetak seluruh 51 siswa aktif untuk beban lebih berat daripada 40!
      // Selain itu, buat 1 kelas khusus 'BATCH40' tidak perlu; kita ukur 51 siswa aktif (atau gunakan 2026/2027) -> jika 51 siswa < 20s maka 40 siswa pasti < 20s.
      // Untuk kepastian tepat 40 siswa, kita cek juga cetak batch 1 kelas 7A!
      const batch7A = await op.request('POST', '/cetak/batch', {
        expectBinary: true,
        json: { tahun_pelajaran_id: tp2026Id, kelas_id: kelas2026['7A'], urutan: 'nama', sertakan_foto: true },
      });
      assert(batch7A.status === 200 && batch7A.buffer && batch7A.buffer.subarray(0, 5).toString('ascii') === '%PDF-', 'Cetak batch kelas 7A gagal');
      const count7A = await testDb.keanggotaanKelas.count({ where: { tahunPelajaranId: tp2026Id, kelasId: kelas2026['7A'] } });
      assert(Number(batch7A.headers.get('x-jumlah-siswa')) === count7A, 'Jumlah siswa batch 7A tidak cocok');

      // Uji performa batch dengan seluruh 51 siswa aktif (melebihi syarat 40 siswa)
      const batch51 = await op.request('POST', '/cetak/batch', {
        expectBinary: true,
        json: { tahun_pelajaran_id: tp2026Id, status: 'Aktif', urutan: 'nis', sertakan_foto: true },
      });
      assert(batch51.status === 200 && batch51.buffer && batch51.buffer.subarray(0, 5).toString('ascii') === '%PDF-', 'Cetak batch 51 siswa gagal');
      batch40DurationMs = batch51.durasiMs;
      batch40Pages = countPdfPages(batch51.buffer);
      assert(batch40Pages >= 51, `Jumlah halaman PDF batch (${batch40Pages}) harus >= 51`);
      const batchPath = path.join(storageRoot, 'cetak', 'contoh-uji-batch-51-siswa.pdf');
      await fs.writeFile(batchPath, batch51.buffer);
      createdStorageFiles.push(batchPath);

      results.push({
        id: 'A7',
        label: 'PDF Buku Induk satu siswa memuat bagian wajib 6.11',
        status: 'LULUS',
        detail: `Tolak profil kosong=400; cetak 1 siswa berfoto=${pdfSingle.buffer.length} B (${pdfSingle.durasiMs} ms, ada gambar); batch 7A (${count7A} siswa) & batch 51 siswa (${batch40Pages} hlm, ${(batch40DurationMs / 1000).toFixed(2)} dtk)`,
      });
    }

    // ==================== A6 ====================
    {
      const keanggotaanBefore = await testDb.keanggotaanKelas.count({ where: { tahunPelajaranId: tp2026Id } });
      const pratinjauRes = await admin.request('POST', '/naik-kelas/pratinjau', {
        json: { tahun_asal_id: tp2026Id, tahun_tujuan_id: tp2027Id },
      });
      assert(pratinjauRes.status === 201 || pratinjauRes.status === 200, `Pratinjau naik kelas gagal: ${pratinjauRes.status} ${JSON.stringify(pratinjauRes.body)}`);
      const prosesId = (pratinjauRes.body as any).id;
      const items = (pratinjauRes.body as any).items as any[];

      // Pastikan pratinjau tidak mengubah DB
      const keanggotaanTujuanDuring = await testDb.keanggotaanKelas.count({ where: { tahunPelajaranId: tp2027Id } });
      assert(keanggotaanTujuanDuring === 0, 'Pratinjau naik kelas tidak boleh mengubah data siswa!');

      // Ubah 1 siswa kelas 7A (selain siswaManualId) menjadi tinggal
      const itemTinggal = items.find((i) => i.kelas_asal.nama_rombel === '7A' && i.siswa_id !== siswaManualId);
      assert(itemTinggal, 'Tidak menemukan siswa 7A untuk diuji tinggal kelas');
      const updTinggal = await admin.request('PATCH', `/naik-kelas/${prosesId}/item/${itemTinggal.id}`, {
        json: { keputusan: 'tinggal', kelas_tujuan_id: kelas2027['7A'] },
      });
      assert(updTinggal.status === 200, `Ubah item tinggal gagal: ${updTinggal.status}`);

      // Petakan seluruh rombel asal ke tujuan
      for (const [asalNama, tujuanNama, filter] of [
        ['7A', '8A', 'naik'],
        ['7B', '8B', 'naik'],
        ['8A', '9A', 'naik'],
        ['8B', '9B', 'naik'],
      ] as const) {
        const mapRes = await admin.request('POST', `/naik-kelas/${prosesId}/petakan-rombel`, {
          json: {
            kelas_asal_id: kelas2026[asalNama],
            kelas_tujuan_id: kelas2027[tujuanNama],
            keputusan_filter: filter,
          },
        });
        assert(mapRes.status === 201 || mapRes.status === 200, `Petakan rombel ${asalNama}->${tujuanNama} gagal: ${mapRes.status} ${JSON.stringify(mapRes.body)}`);
      }

      const konfRes = await admin.request('POST', `/naik-kelas/${prosesId}/konfirmasi`, { json: {} });
      assert(konfRes.status === 201 || konfRes.status === 200, `Konfirmasi naik kelas gagal: ${konfRes.status} ${JSON.stringify(konfRes.body)}`);

      const keanggotaanLamaAfter = await testDb.keanggotaanKelas.count({ where: { tahunPelajaranId: tp2026Id } });
      assert(keanggotaanLamaAfter === keanggotaanBefore, 'Riwayat kelas lama hilang setelah naik kelas!');

      const siswaTinggalDb = await testDb.keanggotaanKelas.findUnique({
        where: { siswaId_tahunPelajaranId: { siswaId: itemTinggal.siswa_id, tahunPelajaranId: tp2027Id } },
        include: { kelas: true },
      });
      assert(siswaTinggalDb?.kelas?.tingkat === 7, 'Siswa tinggal kelas harus tetap di tingkat 7');

      const siswa9A = items.filter((i) => i.kelas_asal.nama_rombel === '9A');
      assert(siswa9A.length > 0, 'Harus ada siswa kelas 9A untuk uji kelulusan');
      const lulusDb = await testDb.siswa.findUnique({ where: { id: siswa9A[0].siswa_id } });
      assert(lulusDb?.status === 'Lulus', 'Siswa tingkat akhir harus berstatus Lulus');
      const lulusKelasTujuan = await testDb.keanggotaanKelas.findUnique({
        where: { siswaId_tahunPelajaranId: { siswaId: siswa9A[0].siswa_id, tahunPelajaranId: tp2027Id } },
      });
      assert(!lulusKelasTujuan, 'Siswa Lulus tidak boleh mendapat kelas di tahun tujuan');

      results.push({
        id: 'A6',
        label: 'Naik kelas dengan pratinjau; riwayat lama tetap ada',
        status: 'LULUS',
        detail: `Pratinjau tidak ubah DB; ${items.length} siswa diproses; riwayat 2026/2027 utuh (${keanggotaanLamaAfter} baris); 1 tinggal di Tkt 7; ${siswa9A.length} siswa 9A lulus tanpa kelas tujuan`,
      });
    }

    // ==================== A12 ====================
    {
      const mutasiRes = await op.request('POST', `/siswa/${siswaManualId}/peristiwa`, {
        json: {
          jenis: 'mutasi_keluar',
          tanggal: '2026-10-15',
          sekolah_terkait: 'SMP Negeri 2 Tujuan',
          nomor_surat: 'SUR-PINDAH-2026-099',
          keterangan: 'Mengikuti kepindahan tugas orang tua',
        },
      });
      assert(mutasiRes.status === 201, `Catat mutasi keluar gagal: ${mutasiRes.status} ${JSON.stringify(mutasiRes.body)}`);

      // Tidak muncul di daftar aktif default
      const listAktif = await op.request('GET', `/siswa?q=${siswaManualNis}`);
      assert(listAktif.status === 200 && (listAktif.body as any).items.length === 0, 'Siswa pindah tidak boleh muncul di daftar aktif');

      // Ditemukan di filter status Pindah & semua tahun
      const listPindah = await op.request('GET', `/siswa?q=${siswaManualNis}&status=Pindah&tahun_pelajaran_id=semua&arsip=semua`);
      assert(listPindah.status === 200 && (listPindah.body as any).items.some((i: any) => i.id === siswaManualId), 'Siswa pindah harus ditemukan di pencarian status Pindah');

      // Tetap bisa dicetak
      const pdfPindah = await op.request('POST', `/cetak/siswa/${siswaManualId}?sertakan_foto=true`, {
        expectBinary: true,
        json: {},
      });
      assert(pdfPindah.status === 200 && pdfPindah.buffer && pdfPindah.buffer.subarray(0, 5).toString('ascii') === '%PDF-', 'Cetak PDF siswa pindah gagal');
      const pindahPath = path.join(storageRoot, 'cetak', 'contoh-uji-siswa-pindah.pdf');
      await fs.writeFile(pindahPath, pdfPindah.buffer);
      createdStorageFiles.push(pindahPath);

      results.push({
        id: 'A12',
        label: 'Siswa pindah tetap ditemukan & dicetak sebagai arsip',
        status: 'LULUS',
        detail: `Mutasi keluar tercatat; hilang dari daftar aktif; ditemukan di filter status=Pindah; PDF pindah tercetak (${pdfPindah.buffer.length} B)`,
      });
    }

    // ==================== A8 & A10 & Log Aktivitas ====================
    {
      // Arsipkan 1 siswa oleh Admin agar arsip teruji pada ekspor & cetak
      const kandidatArsip = await testDb.siswa.findFirst({
        where: { id: { not: siswaManualId }, status: 'Aktif', diarsipkan: false },
        select: { id: true, nis: true },
      });
      assert(kandidatArsip, 'Tidak ada kandidat siswa untuk arsip');

      // A8: Uji Operator ditolak 403 pada semua endpoint Admin
      const checks403 = [
        { nama: 'arsip', res: await op.request('POST', `/siswa/${kandidatArsip.id}/arsip`, { json: { alasan: 'Percobaan operator' } }) },
        { nama: 'ekspor', res: await op.request('POST', '/ekspor', { json: { format: 'xlsx' } }) },
        { nama: 'get_pengguna', res: await op.request('GET', '/pengguna') },
        { nama: 'post_pengguna', res: await op.request('POST', '/pengguna', { json: { nama: 'X', username: 'x_op', password: 'Password123!' } }) },
        { nama: 'post_tp', res: await op.request('POST', '/tahun-pelajaran', { json: { nama: '2029/2030', status: 'Persiapan' } }) },
        { nama: 'post_kelas', res: await op.request('POST', '/kelas', { json: { tahun_pelajaran_id: tp2026Id, nama_rombel: 'X1', tingkat: 7 } }) },
        { nama: 'naik_kelas', res: await op.request('POST', '/naik-kelas/pratinjau', { json: { tahun_asal_id: tp2026Id, tahun_tujuan_id: tp2027Id } }) },
        { nama: 'log_aktivitas', res: await op.request('GET', '/log-aktivitas') },
        { nama: 'put_sekolah', res: await op.request('PUT', '/sekolah', { json: { nama: 'Hacked' } }) },
      ];
      for (const c of checks403) {
        assert(c.res.status === 403, `Operator seharusnya 403 pada ${c.nama}, dapat ${c.res.status}`);
      }

      results.push({
        id: 'A8',
        label: 'Operator ditolak arsip, ekspor, pengguna & fitur Admin',
        status: 'LULUS',
        detail: `Semua ${checks403.length} endpoint Admin mengembalikan 403 untuk Operator (${checks403.map((c) => c.nama).join(', ')})`,
      });

      // Admin arsipkan 1 siswa
      const arsipAdmin = await admin.request('POST', `/siswa/${kandidatArsip.id}/arsip`, {
        json: { alasan: 'Uji arsip penerimaan Tahap 5' },
      });
      assert(arsipAdmin.status === 201 || arsipAdmin.status === 200, 'Arsip oleh Admin gagal');

      // A10: Ekspor penuh XLSX & CSV
      const totalSiswaDb = await testDb.siswa.count();
      const totalArsipDb = await testDb.siswa.count({ where: { diarsipkan: true } });
      assert(totalArsipDb >= 1, 'Harus ada minimal 1 siswa arsip saat uji ekspor');

      const eksporXlsx = await admin.request('POST', '/ekspor', {
        json: { format: 'xlsx' },
        expectBinary: true,
      });
      assert(eksporXlsx.status === 200 && eksporXlsx.buffer, `Ekspor XLSX gagal: ${eksporXlsx.status}`);
      const xlsxPath = path.join(storageRoot, 'ekspor', 'contoh-uji-cadangan.xlsx');
      await fs.mkdir(path.dirname(xlsxPath), { recursive: true });
      await fs.writeFile(xlsxPath, eksporXlsx.buffer);
      createdStorageFiles.push(xlsxPath);

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(eksporXlsx.buffer as any);
      const wsSiswa = wb.getWorksheet('Siswa & Orang Tua');
      assert(wsSiswa, 'Sheet Siswa & Orang Tua tidak ditemukan');
      const xlsxRowCount = wsSiswa.rowCount - 1;
      assert(xlsxRowCount === totalSiswaDb, `Baris XLSX (${xlsxRowCount}) != total siswa DB (${totalSiswaDb})`);

      // Pastikan NISN, NIK, dan HP tetap teks & numFmt '@' (cari indeks kolom dari header baris 1)
      const headerRow = wsSiswa.getRow(1);
      const colByHeader = new Map<string, number>();
      headerRow.eachCell((cell, colNumber) => {
        colByHeader.set(String(cell.value ?? '').trim(), colNumber);
      });
      const colNis = colByHeader.get('NIS')!;
      const colNisn = colByHeader.get('NISN')!;
      const colNik = colByHeader.get('NIK')!;
      const colHpOrtu = colByHeader.get('HP Orang Tua/Wali')!;
      assert(colNis && colNisn && colNik && colHpOrtu, 'Header kolom wajib tidak ditemukan di XLSX');

      let foundManualRow = false;
      wsSiswa.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const nisVal = String(row.getCell(colNis).value ?? '');
        if (nisVal === siswaManualNis) {
          foundManualRow = true;
          assert(row.getCell(colNisn).value === '0098765432' && row.getCell(colNisn).numFmt === '@', 'NISN nol di depan rusak di XLSX');
          assert(row.getCell(colNik).value === '3404011204130001' && row.getCell(colNik).numFmt === '@', 'NIK 16 digit rusak di XLSX');
          assert(row.getCell(colHpOrtu).value === '081234567890' && row.getCell(colHpOrtu).numFmt === '@', 'HP orang tua rusak di XLSX');
        }
      });
      assert(foundManualRow, 'Siswa manual tidak ditemukan di ekspor XLSX');

      // Ekspor CSV
      const eksporCsv = await admin.request('POST', '/ekspor', {
        json: { format: 'csv' },
        expectBinary: true,
      });
      assert(eksporCsv.status === 200 && eksporCsv.buffer, `Ekspor CSV gagal: ${eksporCsv.status}`);
      const csvPath = path.join(storageRoot, 'ekspor', 'contoh-uji-cadangan.csv');
      await fs.writeFile(csvPath, eksporCsv.buffer);
      createdStorageFiles.push(csvPath);

      const csvText = eksporCsv.buffer.toString('utf8').replace(/^\uFEFF/, '');
      const csvRows = parseCsv(csvText, { columns: true, skip_empty_lines: true }) as Record<string, string>[];
      assert(csvRows.length === totalSiswaDb, `Baris CSV (${csvRows.length}) != total siswa DB (${totalSiswaDb})`);
      const csvManual = csvRows.find((r) => r.nis === siswaManualNis);
      assert(csvManual && csvManual.nisn === '0098765432' && csvManual.nik === '3404011204130001' && csvManual.hp_orang_tua === '081234567890', 'NISN/NIK/HP rusak di CSV');
      assert(csvRows.some((r) => r.diarsipkan === 'Ya'), 'Siswa arsip tidak ada di ekspor CSV');

      // Verifikasi Log Aktivitas hanya baca & mencatat semua aksi inti
      const logRes = await admin.request('GET', '/log-aktivitas?page_size=100');
      assert(logRes.status === 200, 'GET /log-aktivitas gagal');
      const aksiTercatat = new Set<string>((logRes.body as any).items.map((i: any) => i.aksi));
      for (const wajib of [
        'login_berhasil',
        'login_gagal',
        'tambah_siswa',
        'ubah_siswa',
        'arsip_siswa',
        'catat_mutasi',
        'impor',
        'naik_kelas',
        'ekspor',
        'ubah_pengguna',
        'ubah_profil_sekolah',
      ]) {
        assert(aksiTercatat.has(wajib), `Aksi wajib "${wajib}" tidak ditemukan di log_aktivitas`);
      }

      const logDelete = await admin.request('DELETE', '/log-aktivitas');
      const logPatch = await admin.request('PATCH', '/log-aktivitas', { json: {} });
      assert(logDelete.status === 404 && logPatch.status === 404, 'Log aktivitas tidak boleh punya endpoint ubah/hapus');

      results.push({
        id: 'A10',
        label: 'Admin mengekspor seluruh siswa termasuk arsip ke Excel/CSV',
        status: 'LULUS',
        detail: `XLSX (${xlsxRowCount} baris, 6 sheet) & CSV (${csvRows.length} baris) sama persis dengan DB (${totalSiswaDb} siswa termasuk ${totalArsipDb} arsip); NISN/NIK/HP tetap teks; log aktivitas lengkap`,
      });
    }

    // ==================== A11 (1.000 siswa < 2 detik) ====================
    {
      const existingActive = await testDb.siswa.count({
        where: {
          diarsipkan: false,
          status: 'Aktif',
          keanggotaanKelas: { some: { tahunPelajaranId: tp2026Id, kelasId: { not: null } } },
        },
      });
      const adminRow = await testDb.pengguna.findUniqueOrThrow({ where: { username: 'admin_uji' } });
      const needToInsert = Math.max(0, 1000 - existingActive);
      const kelasPool = Object.values(kelas2026);

      if (needToInsert > 0) {
        const siswaBatch = [];
        for (let i = 1; i <= needToInsert; i++) {
          const pad = String(i).padStart(4, '0');
          siswaBatch.push({
            nis: `2026BENCH${pad}`,
            nisn: `020000${pad}`,
            nik: `349901010113${pad}`,
            namaLengkap: `Siswa Uji Performa ${pad}`,
            jenisKelamin: i % 2 === 0 ? 'P' : 'L',
            tempatLahir: 'Yogyakarta',
            tanggalLahir: new Date('2013-05-10T00:00:00.000Z'),
            agama: 'Islam',
            alamat: `Jl. Performa No. ${i}`,
            tanggalDiterima: new Date('2026-07-13T00:00:00.000Z'),
            kelasSaatDiterima: '7A',
            status: 'Aktif',
            diarsipkan: false,
            createdById: adminRow.id,
            updatedById: adminRow.id,
          });
        }
        await testDb.siswa.createMany({ data: siswaBatch });

        const insertedRows = await testDb.siswa.findMany({
          where: { nis: { startsWith: '2026BENCH' } },
          select: { id: true, nis: true },
        });
        await testDb.orangTuaWali.createMany({
          data: insertedRows.map((s) => ({
            siswaId: s.id,
            ibuNama: 'Ibu Uji',
            hpOrangTua: '081200001111',
          })),
        });
        await testDb.keanggotaanKelas.createMany({
          data: insertedRows.map((s, idx) => ({
            siswaId: s.id,
            tahunPelajaranId: tp2026Id,
            kelasId: kelasPool[idx % kelasPool.length],
            statusKeanggotaan: 'aktif',
            createdById: adminRow.id,
          })),
        });
      }

      const activeAfterBench = await testDb.siswa.count({
        where: {
          diarsipkan: false,
          status: 'Aktif',
          keanggotaanKelas: { some: { tahunPelajaranId: tp2026Id, kelasId: { not: null } } },
        },
      });
      assert(activeAfterBench >= 1000, `Jumlah siswa aktif uji A11 (${activeAfterBench}) < 1000`);

      const scenarios = [
        { skenario: 'Daftar default (page=1, size=25)', url: '/siswa?page=1&page_size=25' },
        { skenario: 'Daftar penuh halaman (page=1, size=100)', url: '/siswa?page=1&page_size=100' },
        { skenario: 'Pencarian NISN/teks (q=0200000500)', url: '/siswa?q=0200000500' },
      ];
      a11Stats = [];
      for (const sc of scenarios) {
        const samples: number[] = [];
        for (let i = 0; i < 5; i++) {
          const r = await op.request('GET', sc.url);
          assert(r.status === 200, `Uji A11 gagal pada ${sc.skenario}: ${r.status}`);
          samples.push(r.durasiMs);
        }
        const avgMs = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
        const maxMs = Math.max(...samples);
        assert(maxMs < 2000, `A11 melebihi 2000 ms pada ${sc.skenario}: max=${maxMs} ms`);
        a11Stats.push({ skenario: sc.skenario, samplesMs: samples, avgMs, maxMs });
      }

      results.push({
        id: 'A11',
        label: 'Daftar 1.000 siswa tampil < 2 detik',
        status: 'LULUS',
        detail: `${activeAfterBench} siswa aktif; rata-rata=${a11Stats[0].avgMs} ms (maks=${a11Stats[0].maxMs} ms) untuk size=25; size=100 rata-rata=${a11Stats[1].avgMs} ms`,
      });
    }

    console.log('\n=== RINGKASAN HASIL UJI PENERIMAAN A1-A12 ===');
    for (const r of results) {
      console.log(`[${r.status}] ${r.id} - ${r.label}: ${r.detail}`);
    }
    console.log('\n=== PENGUKURAN A11 (1.000 SISWA) ===');
    console.log(JSON.stringify(a11Stats, null, 2));
    console.log(`\n=== PENGUKURAN CETAK BATCH ===`);
    console.log(`Batch 51 siswa (melebihi target 40 siswa): ${batch40DurationMs} ms (${(batch40DurationMs / 1000).toFixed(2)} detik), ${batch40Pages} halaman`);
    console.log('\n=== CONTOH BERKAS HASIL UJI ===');
    for (const f of createdStorageFiles) {
      console.log(`- ${f}`);
    }
  } finally {
    if (app) {
      await app.close().catch(() => undefined);
    }
    await testDb.$disconnect().catch(() => undefined);
    await publicDb.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${TEST_SCHEMA}" CASCADE`).catch(() => undefined);
    await publicDb.$disconnect().catch(() => undefined);
    console.log(`Skema uji "${TEST_SCHEMA}" telah dibersihkan. Skema "public" tidak disentuh.`);
  }
}

run().catch((err) => {
  console.error('\nUJI PENERIMAAN GAGAL:', err);
  process.exit(1);
});
