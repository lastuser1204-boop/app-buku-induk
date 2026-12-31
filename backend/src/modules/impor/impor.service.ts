import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import {
  STATUS_SISWA_KELUAR_SET,
  formatDateOnlyIso,
  getTodayJakartaDateString,
  parseDateOnlyUtc,
} from '../siswa/siswa.constants';
import { JalankanImporDto } from './dto/jalankan-impor.dto';
import { UnggahImporDto } from './dto/unggah-impor.dto';
import { UpdatePemetaanDto } from './dto/update-pemetaan.dto';
import { ImporParserService } from './impor-parser.service';
import {
  ALLOWED_IMPOR_EXTENSIONS,
  ALLOWED_IMPOR_MIMES,
  DAPODIK_FIELDS,
  DAPODIK_FIELD_KEYS,
  MAX_IMPOR_SIZE_BYTES,
  autoMapHeaders,
  cleanDigitsTextValue,
  cleanTextValue,
  inferTingkatFromRombel,
  parseJenisKelaminImpor,
  parseOptionalSmallInt,
  parseTanggalImpor,
} from './impor.constants';

export type StatusBarisPratinjau = 'siap' | 'peringatan' | 'dilewati' | 'ditolak';

interface EvaluatedRow {
  nomor_baris: number;
  nis: string | null;
  nisn: string | null;
  nik: string | null;
  nama_lengkap: string | null;
  jenis_kelamin: 'L' | 'P' | null;
  tempat_lahir: string | null;
  tanggal_lahir: Date | null;
  tanggal_lahir_str: string | null;
  rombel_saat_ini: string | null;
  kelas_id_cocok: string | null;
  kelas_akan_dibuat: boolean;
  hp_siswa: string | null;
  no_kk: string | null;
  ibu_nama: string | null;
  status_pratinjau: StatusBarisPratinjau;
  alasan: string[];
  peringatan: string[];
  target_siswa_id: string | null;
  values: Record<string, string | null>;
  anak_ke: number | null;
  jumlah_saudara_kandung: number | null;
  rt: string | null;
  rw: string | null;
  ayah_nik_clean: string | null;
  ibu_nik_clean: string | null;
  wali_nik_clean: string | null;
}

interface ExistingSiswaLite {
  id: string;
  nis: string;
  nisn: string | null;
  nik: string | null;
  status: string;
  diarsipkan: boolean;
}

@Injectable()
export class ImporService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly parser: ImporParserService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  private getImporStorageDir(): string {
    const baseStorage = this.config.get<string>('STORAGE_PATH', './storage');
    return path.resolve(baseStorage, 'impor');
  }

  private resolveStoredPath(relativePath: string): string {
    const imporDir = this.getImporStorageDir();
    const safeName = path.basename(relativePath);
    const fullPath = path.resolve(imporDir, safeName);
    if (!fullPath.startsWith(imporDir)) {
      throw new NotFoundException('Berkas impor tidak valid.');
    }
    return fullPath;
  }

  private assertBuatKelasPermission(user: AuthUser, flag?: boolean): void {
    if (flag && user.peran !== 'Admin') {
      throw new ForbiddenException(
        'Opsi buat kelas otomatis hanya diizinkan untuk Admin.',
      );
    }
  }

  private sanitizePemetaan(
    input: Record<string, string | null> | undefined,
    headers: string[],
  ): Record<string, string | null> {
    const headerSet = new Set(headers);
    const cleaned: Record<string, string | null> = {};

    for (const field of DAPODIK_FIELDS) {
      const val = input?.[field.key];
      if (typeof val === 'string' && val.trim() !== '') {
        if (headerSet.has(val)) {
          cleaned[field.key] = val;
        } else {
          cleaned[field.key] = null;
        }
      } else {
        cleaned[field.key] = null;
      }
    }

    return cleaned;
  }

  private getKolomDiabaikan(
    headers: string[],
    pemetaan: Record<string, string | null>,
  ): string[] {
    const mappedHeaders = new Set(
      Object.values(pemetaan).filter((v): v is string => Boolean(v)),
    );
    return headers.filter((h) => !mappedHeaders.has(h));
  }

  private formatSesiSummary(sesi: {
    id: string;
    namaFile: string;
    mode: string;
    barisHeader: number;
    pemetaanJson: Prisma.JsonValue | null;
    buatKelasOtomatis: boolean;
    izinkanTimpaKosong: boolean;
    status: string;
    pratinjauDilihat: boolean;
    createdAt: Date;
    tahunTujuan: { id: string; nama: string; status: string };
    pengguna?: { id: string; nama: string; username: string };
    logImpor?: {
      id: string;
      jumlahBerhasil: number;
      jumlahDilewati: number;
      jumlahGagal: number;
      waktu: Date;
    } | null;
  }) {
    return {
      id: sesi.id,
      nama_file: sesi.namaFile,
      mode: sesi.mode as 'insert' | 'update',
      baris_header: sesi.barisHeader,
      pemetaan: (sesi.pemetaanJson as Record<string, string | null> | null) ?? {},
      buat_kelas_otomatis: sesi.buatKelasOtomatis,
      izinkan_timpa_kosong: sesi.izinkanTimpaKosong,
      status: sesi.status,
      pratinjau_dilihat: sesi.pratinjauDilihat,
      tahun_tujuan: sesi.tahunTujuan,
      pengguna: sesi.pengguna ?? null,
      created_at: sesi.createdAt.toISOString(),
      log_ringkasan: sesi.logImpor
        ? {
            id: sesi.logImpor.id,
            jumlah_berhasil: sesi.logImpor.jumlahBerhasil,
            jumlah_dilewati: sesi.logImpor.jumlahDilewati,
            jumlah_gagal: sesi.logImpor.jumlahGagal,
            waktu: sesi.logImpor.waktu.toISOString(),
          }
        : null,
    };
  }

  private async ensureTahunTujuanValid(tahunTujuanId: string) {
    const tahun = await this.prisma.tahunPelajaran.findUnique({
      where: { id: tahunTujuanId },
      select: {
        id: true,
        nama: true,
        status: true,
        tanggalMulai: true,
        tanggalSelesai: true,
      },
    });
    if (!tahun) {
      throw new NotFoundException('Tahun pelajaran tujuan impor tidak ditemukan.');
    }
    if (tahun.status === 'Ditutup') {
      throw new ConflictException(
        `Tahun pelajaran tujuan "${tahun.nama}" berstatus Ditutup. Buka kembali sebagai Aktif-koreksi atau pilih tahun lain.`,
      );
    }
    return tahun;
  }

  async listSesi() {
    const rows = await this.prisma.imporSesi.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: {
        tahunTujuan: { select: { id: true, nama: true, status: true } },
        pengguna: { select: { id: true, nama: true, username: true } },
        logImpor: {
          select: {
            id: true,
            jumlahBerhasil: true,
            jumlahDilewati: true,
            jumlahGagal: true,
            waktu: true,
          },
        },
      },
    });

    return {
      items: rows.map((r) => this.formatSesiSummary(r)),
      daftar_field_sistem: DAPODIK_FIELDS.map((f) => ({
        key: f.key,
        label: f.label,
        wajib: f.wajib,
        catatan: f.catatan,
      })),
    };
  }

  async getSesiDetail(id: string) {
    const sesi = await this.prisma.imporSesi.findUnique({
      where: { id },
      include: {
        tahunTujuan: { select: { id: true, nama: true, status: true } },
        pengguna: { select: { id: true, nama: true, username: true } },
        logImpor: {
          select: {
            id: true,
            jumlahBerhasil: true,
            jumlahDilewati: true,
            jumlahGagal: true,
            waktu: true,
          },
        },
      },
    });
    if (!sesi) {
      throw new NotFoundException('Sesi impor tidak ditemukan.');
    }

    const fullPath = this.resolveStoredPath(sesi.pathFile);
    const matrix = await this.parser.parseFile(fullPath, path.extname(sesi.namaFile));
    const safeBarisHeader = Math.min(Math.max(1, sesi.barisHeader), Math.max(1, matrix.rows.length));
    const headers = matrix.rows.length > 0 ? this.parser.extractHeaders(matrix.rows, safeBarisHeader) : [];
    const pemetaan =
      (sesi.pemetaanJson as Record<string, string | null> | null) ??
      autoMapHeaders(headers);

    return {
      sesi: this.formatSesiSummary(sesi),
      nama_sheet: matrix.namaSheet,
      total_baris_file: matrix.totalBaris,
      total_baris_data: Math.max(0, matrix.rows.length - safeBarisHeader),
      baris_awal: matrix.rows.slice(0, 12).map((cells, idx) => ({
        nomor_baris: idx + 1,
        cells,
      })),
      header_kolom: headers,
      pemetaan,
      kolom_diabaikan: this.getKolomDiabaikan(headers, pemetaan),
      daftar_field_sistem: DAPODIK_FIELDS.map((f) => ({
        key: f.key,
        label: f.label,
        wajib: f.wajib,
        catatan: f.catatan,
      })),
    };
  }

  async unggah(
    user: AuthUser,
    dto: UnggahImporDto,
    file?: Express.Multer.File,
  ) {
    this.assertBuatKelasPermission(user, dto.buat_kelas_otomatis);

    if (!file) {
      throw new BadRequestException('Berkas impor (.xlsx atau .csv) wajib diunggah.');
    }
    if (!file.buffer || file.size <= 0) {
      throw new BadRequestException('Berkas impor kosong atau tidak dapat dibaca.');
    }
    if (file.size > MAX_IMPOR_SIZE_BYTES) {
      throw new BadRequestException('Ukuran berkas impor maksimal 10 MB.');
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMPOR_EXTENSIONS.has(ext)) {
      throw new BadRequestException(
        'Format berkas tidak didukung. Gunakan file .xlsx atau .csv.',
      );
    }

    const mime = (file.mimetype || '').toLowerCase();
    if (mime && !ALLOWED_IMPOR_MIMES.has(mime)) {
      throw new BadRequestException(
        'Tipe MIME berkas tidak didukung. Gunakan file .xlsx atau .csv.',
      );
    }

    const tahunTujuan = await this.ensureTahunTujuanValid(dto.tahun_tujuan_id);
    const mode = dto.mode ?? 'insert';
    const barisHeader = dto.baris_header ?? 1;
    const buatKelasOtomatis = user.peran === 'Admin' ? Boolean(dto.buat_kelas_otomatis) : false;
    const izinkanTimpaKosong = mode === 'update' ? Boolean(dto.izinkan_timpa_kosong) : false;

    const imporDir = this.getImporStorageDir();
    await fs.mkdir(imporDir, { recursive: true });
    const storedFileName = `${randomUUID()}${ext}`;
    const fullPath = path.join(imporDir, storedFileName);
    await fs.writeFile(fullPath, file.buffer);

    let matrix;
    try {
      matrix = await this.parser.parseFile(fullPath, ext);
    } catch (err) {
      await fs.unlink(fullPath).catch(() => undefined);
      throw err;
    }

    if (matrix.rows.length === 0) {
      await fs.unlink(fullPath).catch(() => undefined);
      throw new BadRequestException('Berkas impor tidak berisi data.');
    }

    const safeBarisHeader = Math.min(barisHeader, matrix.rows.length);
    const headers = this.parser.extractHeaders(matrix.rows, safeBarisHeader);
    const pemetaanOtomatis = autoMapHeaders(headers);
    const originalSafeName = path.basename(file.originalname || `impor${ext}`).slice(0, 255);

    const sesi = await this.prisma.imporSesi.create({
      data: {
        penggunaId: user.id,
        namaFile: originalSafeName,
        pathFile: `impor/${storedFileName}`,
        mode,
        barisHeader: safeBarisHeader,
        pemetaanJson: pemetaanOtomatis,
        buatKelasOtomatis,
        izinkanTimpaKosong,
        tahunTujuanId: tahunTujuan.id,
        status: 'unggah',
        pratinjauDilihat: false,
      },
      include: {
        tahunTujuan: { select: { id: true, nama: true, status: true } },
        pengguna: { select: { id: true, nama: true, username: true } },
      },
    });

    return {
      sesi: this.formatSesiSummary(sesi),
      nama_sheet: matrix.namaSheet,
      total_baris_file: matrix.totalBaris,
      total_baris_data: Math.max(0, matrix.rows.length - safeBarisHeader),
      baris_awal: matrix.rows.slice(0, 12).map((cells, idx) => ({
        nomor_baris: idx + 1,
        cells,
      })),
      header_kolom: headers,
      pemetaan_otomatis: pemetaanOtomatis,
      kolom_diabaikan: this.getKolomDiabaikan(headers, pemetaanOtomatis),
      daftar_field_sistem: DAPODIK_FIELDS.map((f) => ({
        key: f.key,
        label: f.label,
        wajib: f.wajib,
        catatan: f.catatan,
      })),
    };
  }

  async updatePemetaan(user: AuthUser, id: string, dto: UpdatePemetaanDto) {
    const sesi = await this.prisma.imporSesi.findUnique({ where: { id } });
    if (!sesi) {
      throw new NotFoundException('Sesi impor tidak ditemukan.');
    }
    if (sesi.status === 'selesai') {
      throw new ConflictException(
        'Sesi impor ini sudah selesai dijalankan dan tidak dapat diubah lagi.',
      );
    }
    if (sesi.status === 'batal') {
      throw new ConflictException('Sesi impor ini sudah dibatalkan.');
    }

    const nextBuatKelas =
      dto.buat_kelas_otomatis !== undefined
        ? dto.buat_kelas_otomatis
        : sesi.buatKelasOtomatis;
    this.assertBuatKelasPermission(user, dto.buat_kelas_otomatis);

    const nextTahunId = dto.tahun_tujuan_id ?? sesi.tahunTujuanId;
    if (dto.tahun_tujuan_id) {
      await this.ensureTahunTujuanValid(dto.tahun_tujuan_id);
    }

    const fullPath = this.resolveStoredPath(sesi.pathFile);
    const matrix = await this.parser.parseFile(fullPath, path.extname(sesi.namaFile));
    const headers = this.parser.extractHeaders(matrix.rows, dto.baris_header);

    const shouldAutoMap = dto.auto_petakan || !dto.pemetaan;
    const pemetaanFinal = shouldAutoMap
      ? autoMapHeaders(headers)
      : this.sanitizePemetaan(dto.pemetaan, headers);

    const nextMode = dto.mode ?? (sesi.mode as 'insert' | 'update');
    const nextTimpaKosong =
      nextMode === 'update'
        ? (dto.izinkan_timpa_kosong ?? sesi.izinkanTimpaKosong)
        : false;

    const updated = await this.prisma.imporSesi.update({
      where: { id },
      data: {
        barisHeader: dto.baris_header,
        pemetaanJson: pemetaanFinal,
        mode: nextMode,
        tahunTujuanId: nextTahunId,
        buatKelasOtomatis: user.peran === 'Admin' ? Boolean(nextBuatKelas) : false,
        izinkanTimpaKosong: nextTimpaKosong,
        status: 'pemetaan',
        pratinjauDilihat: false,
      },
      include: {
        tahunTujuan: { select: { id: true, nama: true, status: true } },
        pengguna: { select: { id: true, nama: true, username: true } },
      },
    });

    return {
      sesi: this.formatSesiSummary(updated),
      total_baris_data: Math.max(0, matrix.rows.length - dto.baris_header),
      header_kolom: headers,
      pemetaan: pemetaanFinal,
      kolom_diabaikan: this.getKolomDiabaikan(headers, pemetaanFinal),
    };
  }

  private async evaluateAllRows(
    sesi: {
      id: string;
      namaFile: string;
      pathFile: string;
      mode: string;
      barisHeader: number;
      pemetaanJson: Prisma.JsonValue | null;
      buatKelasOtomatis: boolean;
      tahunTujuanId: string;
    },
    user: AuthUser,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<{
    headers: string[];
    pemetaan: Record<string, string | null>;
    kolomDiabaikan: string[];
    rows: EvaluatedRow[];
    kelasAkanDibuat: string[];
    ringkasan: {
      total: number;
      siap: number;
      peringatan: number;
      dilewati: number;
      ditolak: number;
    };
  }> {
    const fullPath = this.resolveStoredPath(sesi.pathFile);
    const matrix = await this.parser.parseFile(fullPath, path.extname(sesi.namaFile));
    const headers = this.parser.extractHeaders(matrix.rows, sesi.barisHeader);
    const pemetaanRaw =
      (sesi.pemetaanJson as Record<string, string | null> | null) ??
      autoMapHeaders(headers);
    const pemetaan = this.sanitizePemetaan(pemetaanRaw, headers);

    const headerIndexMap = new Map<string, number>();
    headers.forEach((h, i) => headerIndexMap.set(h, i));

    const getMappedCell = (rowCells: string[], fieldKey: string): string => {
      const headerName = pemetaan[fieldKey];
      if (!headerName) return '';
      const colIdx = headerIndexMap.get(headerName);
      if (colIdx === undefined) return '';
      return (rowCells[colIdx] ?? '').trim();
    };

    const dataRows = matrix.rows.slice(sesi.barisHeader);

    // Preload data eksisting sekali saja agar performa 1.000 baris cepat
    const [existingSiswaRows, kelasRows] = await Promise.all([
      db.siswa.findMany({
        select: {
          id: true,
          nis: true,
          nisn: true,
          nik: true,
          status: true,
          diarsipkan: true,
        },
      }),
      db.kelas.findMany({
        where: { tahunPelajaranId: sesi.tahunTujuanId },
        select: { id: true, namaRombel: true, tingkat: true, aktif: true },
      }),
    ]);

    const byNis = new Map<string, ExistingSiswaLite>();
    const byNisn = new Map<string, ExistingSiswaLite>();
    const byNik = new Map<string, ExistingSiswaLite>();

    for (const s of existingSiswaRows) {
      byNis.set(s.nis.trim().toLowerCase(), s);
      if (s.nisn) byNisn.set(s.nisn.trim(), s);
      if (s.nik) byNik.set(s.nik.trim(), s);
    }

    const kelasByName = new Map<string, { id: string; namaRombel: string; aktif: boolean }>();
    for (const k of kelasRows) {
      kelasByName.set(k.namaRombel.trim().toLowerCase(), k);
    }

    const todayStr = getTodayJakartaDateString();
    const todayDate = parseDateOnlyUtc(todayStr)!;

    const seenNisInFile = new Map<string, number>();
    const seenNisnInFile = new Map<string, number>();
    const seenNikInFile = new Map<string, number>();
    const missingClassesSet = new Set<string>();

    const evaluated: EvaluatedRow[] = [];

    for (let i = 0; i < dataRows.length; i++) {
      const cells = dataRows[i] ?? [];
      // Lewati baris yang benar-benar kosong seluruh selnya
      const hasAnyValue = cells.some((c) => c && c.trim() !== '');
      if (!hasAnyValue) {
        continue;
      }

      const nomorBaris = sesi.barisHeader + i + 1;
      const values: Record<string, string | null> = {};

      for (const field of DAPODIK_FIELDS) {
        if (!DAPODIK_FIELD_KEYS.has(field.key)) continue;
        const raw = getMappedCell(cells, field.key);
        values[field.key] = field.isTextDigits
          ? cleanDigitsTextValue(raw)
          : cleanTextValue(raw);
      }

      const alasan: string[] = [];
      const peringatan: string[] = [];

      const namaLengkap = values.nama_lengkap;
      const nis = values.nis;
      const nisn = values.nisn;
      const nik = values.nik;
      const noKk = values.no_kk;
      const hpSiswa = values.hp_siswa;
      const tempatLahir = values.tempat_lahir;
      const rawTglLahir = getMappedCell(cells, 'tanggal_lahir');
      const tanggalLahir = parseTanggalImpor(rawTglLahir);
      const jenisKelamin = parseJenisKelaminImpor(getMappedCell(cells, 'jenis_kelamin'));
      const rombelRaw = values.rombel_saat_ini;

      // RT / RW gabungan fallback
      let rt = values.rt;
      let rw = values.rw;
      if (values.rt_rw) {
        const parts = values.rt_rw.split('/').map((p) => p.trim());
        if (!rt && parts[0]) rt = parts[0].slice(0, 5);
        if (!rw && parts[1]) rw = parts[1].slice(0, 5);
      }
      if (rt && rt.length > 5) {
        peringatan.push(`RT "${rt}" dipotong menjadi 5 karakter.`);
        rt = rt.slice(0, 5);
      }
      if (rw && rw.length > 5) {
        peringatan.push(`RW "${rw}" dipotong menjadi 5 karakter.`);
        rw = rw.slice(0, 5);
      }

      // Validasi field wajib inti (PRD 6.9)
      if (!namaLengkap) {
        alasan.push('Nama lengkap kosong.');
      }
      if (!nis) {
        alasan.push('NIS / NIPD kosong.');
      } else if (nis.length > 30) {
        alasan.push('NIS / NIPD melebihi 30 karakter.');
      }

      if (!jenisKelamin) {
        const rawJk = getMappedCell(cells, 'jenis_kelamin');
        alasan.push(
          rawJk
            ? `Jenis kelamin "${rawJk}" tidak valid (gunakan L/P atau Laki-laki/Perempuan).`
            : 'Jenis kelamin kosong.',
        );
      }

      if (!tempatLahir) {
        alasan.push('Tempat lahir kosong.');
      }

      if (!rawTglLahir) {
        alasan.push('Tanggal lahir kosong.');
      } else if (!tanggalLahir) {
        alasan.push(`Tanggal lahir "${rawTglLahir}" tidak dapat dibaca.`);
      } else if (tanggalLahir.getTime() > todayDate.getTime()) {
        alasan.push('Tanggal lahir tidak boleh di masa depan.');
      }

      // Validasi NISN / NIK panjangnya jika terisi
      if (nisn && !/^\d{10}$/.test(nisn)) {
        alasan.push(`NISN "${nisn}" tidak valid (harus 10 digit teks angka).`);
      }
      if (nik && !/^\d{16}$/.test(nik)) {
        alasan.push(`NIK "${nik}" tidak valid (harus 16 digit teks angka).`);
      }
      if (noKk && !/^\d{16}$/.test(noKk)) {
        peringatan.push(`No. KK "${noKk}" bukan 16 digit.`);
      }

      // Validasi NIK orang tua/wali — jika tidak 16 digit beri peringatan & tidak disimpan agar tidak melanggar kolom VARCHAR(16)
      let ayahNikClean = values.ayah_nik;
      if (ayahNikClean && !/^\d{16}$/.test(ayahNikClean)) {
        peringatan.push(`NIK Ayah "${ayahNikClean}" bukan 16 digit (diabaikan).`);
        ayahNikClean = null;
      }
      let ibuNikClean = values.ibu_nik;
      if (ibuNikClean && !/^\d{16}$/.test(ibuNikClean)) {
        peringatan.push(`NIK Ibu "${ibuNikClean}" bukan 16 digit (diabaikan).`);
        ibuNikClean = null;
      }
      let waliNikClean = values.wali_nik;
      if (waliNikClean && !/^\d{16}$/.test(waliNikClean)) {
        peringatan.push(`NIK Wali "${waliNikClean}" bukan 16 digit (diabaikan).`);
        waliNikClean = null;
      }

      // Angka opsional
      const anakKeParsed = parseOptionalSmallInt(values.anak_ke);
      let anakKe: number | null = null;
      if (anakKeParsed === 'INVALID') {
        peringatan.push(`Nilai Anak ke-berapa "${values.anak_ke}" bukan angka valid (diabaikan).`);
      } else {
        anakKe = anakKeParsed;
      }

      const jmlSaudaraParsed = parseOptionalSmallInt(values.jumlah_saudara_kandung);
      let jumlahSaudaraKandung: number | null = null;
      if (jmlSaudaraParsed === 'INVALID') {
        peringatan.push(
          `Jumlah saudara kandung "${values.jumlah_saudara_kandung}" bukan angka valid (diabaikan).`,
        );
      } else {
        jumlahSaudaraKandung = jmlSaudaraParsed;
      }

      // Duplikat di dalam file
      if (nis) {
        const nisKey = nis.toLowerCase();
        const prevRow = seenNisInFile.get(nisKey);
        if (prevRow !== undefined) {
          alasan.push(`Duplikat NIS "${nis}" di dalam file (sama dengan baris ${prevRow}).`);
        } else {
          seenNisInFile.set(nisKey, nomorBaris);
        }
      }
      if (nisn && /^\d{10}$/.test(nisn)) {
        const prevRow = seenNisnInFile.get(nisn);
        if (prevRow !== undefined) {
          alasan.push(`Duplikat NISN "${nisn}" di dalam file (sama dengan baris ${prevRow}).`);
        } else {
          seenNisnInFile.set(nisn, nomorBaris);
        }
      }
      if (nik && /^\d{16}$/.test(nik)) {
        const prevRow = seenNikInFile.get(nik);
        if (prevRow !== undefined) {
          alasan.push(`Duplikat NIK "${nik}" di dalam file (sama dengan baris ${prevRow}).`);
        } else {
          seenNikInFile.set(nik, nomorBaris);
        }
      }

      // Pencocokan kelas pada tahun tujuan
      let kelasIdCocok: string | null = null;
      let kelasAkanDibuat = false;
      if (rombelRaw) {
        const foundKelas = kelasByName.get(rombelRaw.toLowerCase());
        if (foundKelas) {
          kelasIdCocok = foundKelas.id;
          if (!foundKelas.aktif) {
            peringatan.push(`Kelas "${foundKelas.namaRombel}" saat ini berstatus nonaktif.`);
          }
        } else if (sesi.buatKelasOtomatis && user.peran === 'Admin') {
          kelasAkanDibuat = true;
          missingClassesSet.add(rombelRaw);
          peringatan.push(
            `Kelas "${rombelRaw}" belum ada dan akan dibuat otomatis saat impor dijalankan.`,
          );
        } else {
          alasan.push(
            `Kelas "${rombelRaw}" belum ada pada tahun pelajaran tujuan.`,
          );
        }
      } else if (sesi.mode === 'insert') {
        peringatan.push(
          'Kolom Rombel Saat Ini kosong; siswa akan disimpan dengan status Terdaftar (belum ditempatkan).',
        );
      }

      // Peringatan kelengkapan data (tidak menolak baris)
      if (!nisn) peringatan.push('NISN kosong.');
      if (!values.agama) peringatan.push('Agama kosong.');
      if (!values.ibu_nama) peringatan.push('Nama ibu kosong.');
      if (!values.alamat) peringatan.push('Alamat kosong.');
      if (!hpSiswa) peringatan.push('Nomor HP siswa kosong.');

      // Cek eksisting di database sesuai mode Insert / Update
      let statusPratinjau: StatusBarisPratinjau =
        alasan.length > 0 ? 'ditolak' : peringatan.length > 0 ? 'peringatan' : 'siap';
      let targetSiswaId: string | null = null;

      if (alasan.length === 0) {
        if (sesi.mode === 'insert') {
          const matchNis = nis ? byNis.get(nis.toLowerCase()) : undefined;
          const matchNisn = nisn ? byNisn.get(nisn) : undefined;
          const matchNik = nik ? byNik.get(nik) : undefined;

          if (matchNis) {
            statusPratinjau = 'dilewati';
            alasan.push(
              `NIS "${nis}" sudah terdaftar di sistem${matchNis.diarsipkan ? ' (arsip)' : ''}. Dilewati pada mode Insert.`,
            );
          } else if (matchNisn) {
            statusPratinjau = 'dilewati';
            alasan.push(
              `NISN "${nisn}" sudah terdaftar di sistem${matchNisn.diarsipkan ? ' (arsip)' : ''}. Dilewati pada mode Insert.`,
            );
          } else if (matchNik) {
            statusPratinjau = 'dilewati';
            alasan.push(
              `NIK "${nik}" sudah terdaftar di sistem${matchNik.diarsipkan ? ' (arsip)' : ''}. Dilewati pada mode Insert.`,
            );
          }
        } else {
          // Mode Update: cocokkan NIS, atau NISN jika NIS tidak ditemukan / kosong di sistem
          const matchNis = nis ? byNis.get(nis.toLowerCase()) : undefined;
          const matchNisn = nisn ? byNisn.get(nisn) : undefined;
          const target = matchNis ?? matchNisn ?? null;

          if (!target) {
            statusPratinjau = 'dilewati';
            alasan.push('Siswa tidak ditemukan di sistem untuk diperbarui (mode Update).');
          } else {
            targetSiswaId = target.id;
            if (
              user.peran !== 'Admin' &&
              (target.diarsipkan || STATUS_SISWA_KELUAR_SET.has(target.status))
            ) {
              statusPratinjau = 'ditolak';
              alasan.push(
                'Operator tidak diizinkan memperbarui data siswa berstatus keluar atau arsip.',
              );
            } else {
              if (nisn && byNisn.has(nisn) && byNisn.get(nisn)!.id !== target.id) {
                statusPratinjau = 'ditolak';
                alasan.push(`NISN "${nisn}" sudah dipakai oleh siswa lain.`);
              }
              if (nik && byNik.has(nik) && byNik.get(nik)!.id !== target.id) {
                statusPratinjau = 'ditolak';
                alasan.push(`NIK "${nik}" sudah dipakai oleh siswa lain.`);
              }
            }
          }
        }
      }

      evaluated.push({
        nomor_baris: nomorBaris,
        nis,
        nisn,
        nik,
        nama_lengkap: namaLengkap,
        jenis_kelamin: jenisKelamin,
        tempat_lahir: tempatLahir,
        tanggal_lahir: tanggalLahir,
        tanggal_lahir_str: formatDateOnlyIso(tanggalLahir),
        rombel_saat_ini: rombelRaw,
        kelas_id_cocok: kelasIdCocok,
        kelas_akan_dibuat: kelasAkanDibuat,
        hp_siswa: hpSiswa,
        no_kk: noKk,
        ibu_nama: values.ibu_nama,
        status_pratinjau: statusPratinjau,
        alasan,
        peringatan,
        target_siswa_id: targetSiswaId,
        values,
        anak_ke: anakKe,
        jumlah_saudara_kandung: jumlahSaudaraKandung,
        rt,
        rw,
        ayah_nik_clean: ayahNikClean,
        ibu_nik_clean: ibuNikClean,
        wali_nik_clean: waliNikClean,
      });
    }

    const ringkasan = {
      total: evaluated.length,
      siap: evaluated.filter((r) => r.status_pratinjau === 'siap').length,
      peringatan: evaluated.filter((r) => r.status_pratinjau === 'peringatan').length,
      dilewati: evaluated.filter((r) => r.status_pratinjau === 'dilewati').length,
      ditolak: evaluated.filter((r) => r.status_pratinjau === 'ditolak').length,
    };

    return {
      headers,
      pemetaan,
      kolomDiabaikan: this.getKolomDiabaikan(headers, pemetaan),
      rows: evaluated,
      kelasAkanDibuat: Array.from(missingClassesSet),
      ringkasan,
    };
  }

  async pratinjau(user: AuthUser, id: string) {
    const sesi = await this.prisma.imporSesi.findUnique({
      where: { id },
      include: {
        tahunTujuan: { select: { id: true, nama: true, status: true } },
        pengguna: { select: { id: true, nama: true, username: true } },
      },
    });
    if (!sesi) {
      throw new NotFoundException('Sesi impor tidak ditemukan.');
    }
    if (sesi.status === 'batal') {
      throw new ConflictException('Sesi impor ini sudah dibatalkan.');
    }

    const evaluated = await this.evaluateAllRows(sesi, user);

    // Tandai pratinjau sudah dilihat (tanpa mengubah data siswa sama sekali!)
    const updatedSesi =
      sesi.status === 'selesai'
        ? sesi
        : await this.prisma.imporSesi.update({
            where: { id },
            data: {
              pratinjauDilihat: true,
              status: 'pratinjau',
            },
            include: {
              tahunTujuan: { select: { id: true, nama: true, status: true } },
              pengguna: { select: { id: true, nama: true, username: true } },
            },
          });

    return {
      sesi: this.formatSesiSummary(updatedSesi),
      ringkasan: evaluated.ringkasan,
      kelas_akan_dibuat: evaluated.kelasAkanDibuat,
      kolom_diabaikan: evaluated.kolomDiabaikan,
      pemetaan: evaluated.pemetaan,
      baris: evaluated.rows.map((r) => ({
        nomor_baris: r.nomor_baris,
        nis: r.nis,
        nisn: r.nisn,
        nik: r.nik,
        nama_lengkap: r.nama_lengkap,
        jenis_kelamin: r.jenis_kelamin,
        tempat_lahir: r.tempat_lahir,
        tanggal_lahir: r.tanggal_lahir_str,
        rombel_saat_ini: r.rombel_saat_ini,
        no_kk: r.no_kk,
        hp_siswa: r.hp_siswa,
        ibu_nama: r.ibu_nama,
        status: r.status_pratinjau,
        alasan: r.alasan,
        peringatan: r.peringatan,
      })),
    };
  }

  private resolveTanggalDiterimaDefault(tahunTujuan: {
    tanggalMulai: Date | null;
    tanggalSelesai: Date | null;
  }): Date {
    const today = parseDateOnlyUtc(getTodayJakartaDateString())!;
    if (tahunTujuan.tanggalMulai && tahunTujuan.tanggalSelesai) {
      if (
        today.getTime() >= tahunTujuan.tanggalMulai.getTime() &&
        today.getTime() <= tahunTujuan.tanggalSelesai.getTime()
      ) {
        return today;
      }
      return tahunTujuan.tanggalMulai;
    }
    return tahunTujuan.tanggalMulai ?? today;
  }

  async jalankan(user: AuthUser, id: string, dto?: JalankanImporDto) {
    const sesiAwal = await this.prisma.imporSesi.findUnique({
      where: { id },
      include: {
        tahunTujuan: {
          select: {
            id: true,
            nama: true,
            status: true,
            tanggalMulai: true,
            tanggalSelesai: true,
          },
        },
      },
    });
    if (!sesiAwal) {
      throw new NotFoundException('Sesi impor tidak ditemukan.');
    }
    if (sesiAwal.status === 'selesai') {
      throw new ConflictException(
        'Sesi impor ini sudah selesai dijalankan sebelumnya.',
      );
    }
    if (sesiAwal.status === 'batal') {
      throw new ConflictException('Sesi impor ini sudah dibatalkan.');
    }

    // Aturan wajib PRD 6.9: pengguna tidak dapat menjalankan impor sebelum melihat pratinjau
    if (!sesiAwal.pratinjauDilihat) {
      throw new BadRequestException(
        'Impor ditolak karena pratinjau belum dilihat. Buka pratinjau terlebih dahulu sebelum menjalankan impor.',
      );
    }

    if (dto?.buat_kelas_otomatis !== undefined) {
      this.assertBuatKelasPermission(user, dto.buat_kelas_otomatis);
    }
    const buatKelasOtomatis =
      user.peran === 'Admin'
        ? (dto?.buat_kelas_otomatis ?? sesiAwal.buatKelasOtomatis)
        : false;
    this.assertBuatKelasPermission(user, buatKelasOtomatis);

    const mode = dto?.mode ?? (sesiAwal.mode as 'insert' | 'update');
    const izinkanTimpaKosong =
      mode === 'update'
        ? (dto?.izinkan_timpa_kosong ?? sesiAwal.izinkanTimpaKosong)
        : false;

    if (sesiAwal.tahunTujuan.status === 'Ditutup') {
      throw new ConflictException(
        `Tahun pelajaran tujuan "${sesiAwal.tahunTujuan.nama}" berstatus Ditutup.`,
      );
    }

    const sekolah = await this.prisma.sekolah.findUnique({
      where: { id: 1 },
      select: { jenjang: true },
    });

    const tanggalDiterimaDefault = this.resolveTanggalDiterimaDefault(sesiAwal.tahunTujuan);

    const startedAt = Date.now();

    const hasilTx = await this.prisma.$transaction(
      async (tx) => {
        const effectiveSesi = {
          ...sesiAwal,
          mode,
          buatKelasOtomatis,
          izinkanTimpaKosong,
        };

        const evaluated = await this.evaluateAllRows(effectiveSesi, user, tx);

        // Buat kelas otomatis jika Admin mengaktifkan opsi ini
        const createdKelasMap = new Map<string, string>();
        if (buatKelasOtomatis && user.peran === 'Admin' && evaluated.kelasAkanDibuat.length > 0) {
          for (const namaRombel of evaluated.kelasAkanDibuat) {
            const existingKelas = await tx.kelas.findFirst({
              where: {
                tahunPelajaranId: sesiAwal.tahunTujuanId,
                namaRombel: { equals: namaRombel, mode: 'insensitive' },
              },
              select: { id: true },
            });
            if (existingKelas) {
              createdKelasMap.set(namaRombel.toLowerCase(), existingKelas.id);
              continue;
            }
            const tingkat = inferTingkatFromRombel(namaRombel, sekolah?.jenjang);
            const createdKelas = await tx.kelas.create({
              data: {
                tahunPelajaranId: sesiAwal.tahunTujuanId,
                namaRombel: namaRombel.slice(0, 50),
                tingkat,
                aktif: true,
              },
              select: { id: true },
            });
            createdKelasMap.set(namaRombel.toLowerCase(), createdKelas.id);
          }
        }

        let jumlahBerhasil = 0;
        let jumlahDilewati = 0;
        let jumlahGagal = 0;
        let jumlahPeringatan = 0;

        const logBarisData: Array<{
          nomorBaris: number;
          nis: string | null;
          nama: string | null;
          hasil: 'berhasil' | 'dilewati' | 'gagal' | 'peringatan';
          alasan: string | null;
        }> = [];

        // Preload orangTuaWali & keanggotaan untuk mode update agar hemat query
        const targetIds = evaluated.rows
          .map((r) => r.target_siswa_id)
          .filter((x): x is string => Boolean(x));

        const existingKeanggotaanMap = new Map<string, { id: string; kelasId: string | null }>();
        if (mode === 'update' && targetIds.length > 0) {
          const existingMembershipRows = await tx.keanggotaanKelas.findMany({
            where: {
              tahunPelajaranId: sesiAwal.tahunTujuanId,
              siswaId: { in: targetIds },
            },
            select: { id: true, siswaId: true, kelasId: true },
          });
          for (const m of existingMembershipRows) {
            existingKeanggotaanMap.set(m.siswaId, { id: m.id, kelasId: m.kelasId });
          }
        }

        for (const row of evaluated.rows) {
          if (row.status_pratinjau === 'ditolak') {
            jumlahGagal += 1;
            logBarisData.push({
              nomorBaris: row.nomor_baris,
              nis: row.nis,
              nama: row.nama_lengkap,
              hasil: 'gagal',
              alasan: row.alasan.join(' '),
            });
            continue;
          }

          if (row.status_pratinjau === 'dilewati') {
            jumlahDilewati += 1;
            logBarisData.push({
              nomorBaris: row.nomor_baris,
              nis: row.nis,
              nama: row.nama_lengkap,
              hasil: 'dilewati',
              alasan: row.alasan.join(' '),
            });
            continue;
          }

          const kelasIdFinal =
            row.kelas_id_cocok ??
            (row.rombel_saat_ini
              ? (createdKelasMap.get(row.rombel_saat_ini.toLowerCase()) ?? null)
              : null);

          if (mode === 'insert') {
            const statusSiswa = kelasIdFinal ? 'Aktif' : 'Terdaftar';
            const siswaCreated = await tx.siswa.create({
              data: {
                nis: row.nis!,
                nisn: row.nisn,
                nik: row.nik,
                namaLengkap: row.nama_lengkap!,
                jenisKelamin: row.jenis_kelamin!,
                tempatLahir: row.tempat_lahir!,
                tanggalLahir: row.tanggal_lahir!,
                agama: row.values.agama?.slice(0, 30) ?? null,
                kewarganegaraan: 'WNI',
                noKk: row.no_kk?.slice(0, 16) ?? null,
                noAktaLahir: row.values.no_akta_lahir?.slice(0, 50) ?? null,
                anakKe: row.anak_ke,
                jumlahSaudaraKandung: row.jumlah_saudara_kandung,
                kebutuhanKhusus: row.values.kebutuhan_khusus?.slice(0, 100) ?? null,
                alamat: row.values.alamat,
                rt: row.rt,
                rw: row.rw,
                desaKelurahan: row.values.desa_kelurahan?.slice(0, 100) ?? null,
                kecamatan: row.values.kecamatan?.slice(0, 100) ?? null,
                kodePos: row.values.kode_pos?.slice(0, 10) ?? null,
                hpSiswa: row.hp_siswa?.slice(0, 20) ?? null,
                tanggalDiterima: tanggalDiterimaDefault,
                kelasSaatDiterima: (row.rombel_saat_ini ?? 'Belum ditempatkan').slice(0, 50),
                sekolahAsal: row.values.sekolah_asal?.slice(0, 150) ?? null,
                status: statusSiswa,
                createdById: user.id,
                updatedById: user.id,
                orangTuaWali: {
                  create: {
                    ayahNama: row.values.ayah_nama?.slice(0, 150) ?? null,
                    ayahPendidikan: row.values.ayah_pendidikan?.slice(0, 50) ?? null,
                    ayahPekerjaan: row.values.ayah_pekerjaan?.slice(0, 80) ?? null,
                    ayahPenghasilan: row.values.ayah_penghasilan?.slice(0, 50) ?? null,
                    ayahNik: row.ayah_nik_clean,
                    ibuNama: row.values.ibu_nama?.slice(0, 150) ?? null,
                    ibuPendidikan: row.values.ibu_pendidikan?.slice(0, 50) ?? null,
                    ibuPekerjaan: row.values.ibu_pekerjaan?.slice(0, 80) ?? null,
                    ibuPenghasilan: row.values.ibu_penghasilan?.slice(0, 50) ?? null,
                    ibuNik: row.ibu_nik_clean,
                    waliNama: row.values.wali_nama?.slice(0, 150) ?? null,
                    waliPekerjaan: row.values.wali_pekerjaan?.slice(0, 80) ?? null,
                    waliNik: row.wali_nik_clean,
                  },
                },
                keanggotaanKelas: {
                  create: {
                    tahunPelajaranId: sesiAwal.tahunTujuanId,
                    kelasId: kelasIdFinal,
                    statusKeanggotaan: 'aktif',
                    createdById: user.id,
                  },
                },
                peristiwa: {
                  create: {
                    jenis: 'masuk',
                    tanggal: tanggalDiterimaDefault,
                    keterangan: `Diimpor dari file Dapodik "${sesiAwal.namaFile}" (baris ${row.nomor_baris}).`,
                    sekolahTerkait: row.values.sekolah_asal?.slice(0, 150) ?? null,
                    tahunTujuanId: sesiAwal.tahunTujuanId,
                    kelasTujuanId: kelasIdFinal,
                    createdById: user.id,
                  },
                },
              },
              select: { id: true },
            });

            if (siswaCreated.id) {
              jumlahBerhasil += 1;
              const hasWarning = row.peringatan.length > 0;
              if (hasWarning) jumlahPeringatan += 1;
              logBarisData.push({
                nomorBaris: row.nomor_baris,
                nis: row.nis,
                nama: row.nama_lengkap,
                hasil: 'berhasil',
                alasan: hasWarning
                  ? `Berhasil diimpor dengan peringatan: ${row.peringatan.join(' ')}`
                  : 'Berhasil diimpor.',
              });
            }
          } else {
            // Mode Update
            const targetId = row.target_siswa_id!;
            const siswaUpdateData: Prisma.SiswaUpdateInput = {
              updatedBy: { connect: { id: user.id } },
            };

            const assignIfAllowed = (
              mapped: boolean,
              val: string | number | null,
              apply: (v: string | number | null) => void,
            ) => {
              if (!mapped) return;
              if (val !== null && val !== '') {
                apply(val);
              } else if (izinkanTimpaKosong) {
                apply(null);
              }
            };

            // Field wajib hanya diperbarui bila terisi
            if (row.nama_lengkap) siswaUpdateData.namaLengkap = row.nama_lengkap;
            if (row.jenis_kelamin) siswaUpdateData.jenisKelamin = row.jenis_kelamin;
            if (row.tempat_lahir) siswaUpdateData.tempatLahir = row.tempat_lahir;
            if (row.tanggal_lahir) siswaUpdateData.tanggalLahir = row.tanggal_lahir;

            assignIfAllowed(Boolean(evaluated.pemetaan.nisn), row.nisn, (v) => {
              siswaUpdateData.nisn = v as string | null;
            });
            assignIfAllowed(Boolean(evaluated.pemetaan.nik), row.nik, (v) => {
              siswaUpdateData.nik = v as string | null;
            });
            assignIfAllowed(Boolean(evaluated.pemetaan.agama), row.values.agama?.slice(0, 30) ?? null, (v) => {
              siswaUpdateData.agama = v as string | null;
            });
            assignIfAllowed(Boolean(evaluated.pemetaan.no_kk), row.no_kk?.slice(0, 16) ?? null, (v) => {
              siswaUpdateData.noKk = v as string | null;
            });
            assignIfAllowed(Boolean(evaluated.pemetaan.no_akta_lahir), row.values.no_akta_lahir?.slice(0, 50) ?? null, (v) => {
              siswaUpdateData.noAktaLahir = v as string | null;
            });
            assignIfAllowed(Boolean(evaluated.pemetaan.anak_ke), row.anak_ke, (v) => {
              siswaUpdateData.anakKe = v as number | null;
            });
            assignIfAllowed(
              Boolean(evaluated.pemetaan.jumlah_saudara_kandung),
              row.jumlah_saudara_kandung,
              (v) => {
                siswaUpdateData.jumlahSaudaraKandung = v as number | null;
              },
            );
            assignIfAllowed(
              Boolean(evaluated.pemetaan.kebutuhan_khusus),
              row.values.kebutuhan_khusus?.slice(0, 100) ?? null,
              (v) => {
                siswaUpdateData.kebutuhanKhusus = v as string | null;
              },
            );
            assignIfAllowed(Boolean(evaluated.pemetaan.alamat), row.values.alamat, (v) => {
              siswaUpdateData.alamat = v as string | null;
            });
            assignIfAllowed(Boolean(evaluated.pemetaan.rt || evaluated.pemetaan.rt_rw), row.rt, (v) => {
              siswaUpdateData.rt = v as string | null;
            });
            assignIfAllowed(Boolean(evaluated.pemetaan.rw || evaluated.pemetaan.rt_rw), row.rw, (v) => {
              siswaUpdateData.rw = v as string | null;
            });
            assignIfAllowed(
              Boolean(evaluated.pemetaan.desa_kelurahan),
              row.values.desa_kelurahan?.slice(0, 100) ?? null,
              (v) => {
                siswaUpdateData.desaKelurahan = v as string | null;
              },
            );
            assignIfAllowed(
              Boolean(evaluated.pemetaan.kecamatan),
              row.values.kecamatan?.slice(0, 100) ?? null,
              (v) => {
                siswaUpdateData.kecamatan = v as string | null;
              },
            );
            assignIfAllowed(
              Boolean(evaluated.pemetaan.kode_pos),
              row.values.kode_pos?.slice(0, 10) ?? null,
              (v) => {
                siswaUpdateData.kodePos = v as string | null;
              },
            );
            assignIfAllowed(
              Boolean(evaluated.pemetaan.hp_siswa),
              row.hp_siswa?.slice(0, 20) ?? null,
              (v) => {
                siswaUpdateData.hpSiswa = v as string | null;
              },
            );
            assignIfAllowed(
              Boolean(evaluated.pemetaan.sekolah_asal),
              row.values.sekolah_asal?.slice(0, 150) ?? null,
              (v) => {
                siswaUpdateData.sekolahAsal = v as string | null;
              },
            );

            await tx.siswa.update({
              where: { id: targetId },
              data: siswaUpdateData,
            });

            const ortuData: Prisma.OrangTuaWaliUpdateInput = {};
            const ortuCreateData: Prisma.OrangTuaWaliCreateInput = {
              siswa: { connect: { id: targetId } },
            };

            const setOrtu = (
              mapped: boolean,
              field: keyof Prisma.OrangTuaWaliUpdateInput & keyof Prisma.OrangTuaWaliCreateInput,
              val: string | null,
            ) => {
              if (!mapped) return;
              if (val !== null && val !== '') {
                (ortuData as Record<string, unknown>)[field] = val;
                (ortuCreateData as Record<string, unknown>)[field] = val;
              } else if (izinkanTimpaKosong) {
                (ortuData as Record<string, unknown>)[field] = null;
              }
            };

            setOrtu(Boolean(evaluated.pemetaan.ayah_nama), 'ayahNama', row.values.ayah_nama?.slice(0, 150) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.ayah_pendidikan), 'ayahPendidikan', row.values.ayah_pendidikan?.slice(0, 50) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.ayah_pekerjaan), 'ayahPekerjaan', row.values.ayah_pekerjaan?.slice(0, 80) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.ayah_penghasilan), 'ayahPenghasilan', row.values.ayah_penghasilan?.slice(0, 50) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.ayah_nik), 'ayahNik', row.ayah_nik_clean);
            setOrtu(Boolean(evaluated.pemetaan.ibu_nama), 'ibuNama', row.values.ibu_nama?.slice(0, 150) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.ibu_pendidikan), 'ibuPendidikan', row.values.ibu_pendidikan?.slice(0, 50) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.ibu_pekerjaan), 'ibuPekerjaan', row.values.ibu_pekerjaan?.slice(0, 80) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.ibu_penghasilan), 'ibuPenghasilan', row.values.ibu_penghasilan?.slice(0, 50) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.ibu_nik), 'ibuNik', row.ibu_nik_clean);
            setOrtu(Boolean(evaluated.pemetaan.wali_nama), 'waliNama', row.values.wali_nama?.slice(0, 150) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.wali_pekerjaan), 'waliPekerjaan', row.values.wali_pekerjaan?.slice(0, 80) ?? null);
            setOrtu(Boolean(evaluated.pemetaan.wali_nik), 'waliNik', row.wali_nik_clean);

            await tx.orangTuaWali.upsert({
              where: { siswaId: targetId },
              create: ortuCreateData,
              update: ortuData,
            });

            if (kelasIdFinal) {
              const existingM = existingKeanggotaanMap.get(targetId);
              if (existingM) {
                if (existingM.kelasId !== kelasIdFinal) {
                  await tx.keanggotaanKelas.update({
                    where: { id: existingM.id },
                    data: { kelasId: kelasIdFinal },
                  });
                }
              } else {
                await tx.keanggotaanKelas.create({
                  data: {
                    siswaId: targetId,
                    tahunPelajaranId: sesiAwal.tahunTujuanId,
                    kelasId: kelasIdFinal,
                    statusKeanggotaan: 'aktif',
                    createdById: user.id,
                  },
                });
              }
            }

            jumlahBerhasil += 1;
            const hasWarning = row.peringatan.length > 0;
            if (hasWarning) jumlahPeringatan += 1;
            logBarisData.push({
              nomorBaris: row.nomor_baris,
              nis: row.nis,
              nama: row.nama_lengkap,
              hasil: 'berhasil',
              alasan: hasWarning
                ? `Berhasil diperbarui dengan peringatan: ${row.peringatan.join(' ')}`
                : 'Berhasil diperbarui.',
            });
          }
        }

        const logFileName = `log-${randomUUID()}.xlsx`;
        const logImpor = await tx.logImpor.create({
          data: {
            imporSesiId: sesiAwal.id,
            penggunaId: user.id,
            namaFile: sesiAwal.namaFile,
            mode,
            jumlahBerhasil,
            jumlahDilewati,
            jumlahGagal,
            pathLog: `impor/${logFileName}`,
          },
        });

        if (logBarisData.length > 0) {
          await tx.logImporBaris.createMany({
            data: logBarisData.map((b) => ({
              logImporId: logImpor.id,
              nomorBaris: b.nomorBaris,
              nis: b.nis?.slice(0, 30) ?? null,
              nama: b.nama?.slice(0, 150) ?? null,
              hasil: b.hasil,
              alasan: b.alasan,
            })),
          });
        }

        await tx.imporSesi.update({
          where: { id: sesiAwal.id },
          data: {
            mode,
            buatKelasOtomatis,
            izinkanTimpaKosong,
            status: 'selesai',
          },
        });

        await this.logAktivitas.catat(
          {
            penggunaId: user.id,
            aksi: 'impor',
            objek: 'impor_sesi',
            objekId: sesiAwal.id,
            ringkasan: `${user.peran} "${user.username}" menjalankan impor "${sesiAwal.namaFile}" (mode ${mode}, TP ${sesiAwal.tahunTujuan.nama}): ${jumlahBerhasil} berhasil, ${jumlahDilewati} dilewati, ${jumlahGagal} gagal.`,
          },
          tx,
        );

        return {
          logImpor,
          logBarisData,
          jumlahPeringatan,
          kelasDibuat: Array.from(createdKelasMap.keys()),
        };
      },
      {
        maxWait: 10_000,
        timeout: 60_000,
      },
    );

    // Tulis berkas log Excel di luar transaksi DB
    const logFullPath = this.resolveStoredPath(hasilTx.logImpor.pathLog!);
    await this.parser.generateLogXlsx(
      logFullPath,
      {
        namaFile: hasilTx.logImpor.namaFile,
        mode: hasilTx.logImpor.mode,
        waktuIso: hasilTx.logImpor.waktu.toISOString(),
        jumlahBerhasil: hasilTx.logImpor.jumlahBerhasil,
        jumlahDilewati: hasilTx.logImpor.jumlahDilewati,
        jumlahGagal: hasilTx.logImpor.jumlahGagal,
      },
      hasilTx.logBarisData,
    );

    const durasiMs = Date.now() - startedAt;

    return {
      impor_sesi_id: sesiAwal.id,
      log_id: hasilTx.logImpor.id,
      nama_file: hasilTx.logImpor.namaFile,
      mode: hasilTx.logImpor.mode,
      waktu: hasilTx.logImpor.waktu.toISOString(),
      durasi_ms: durasiMs,
      ringkasan: {
        jumlah_berhasil: hasilTx.logImpor.jumlahBerhasil,
        jumlah_dilewati: hasilTx.logImpor.jumlahDilewati,
        jumlah_gagal: hasilTx.logImpor.jumlahGagal,
        jumlah_peringatan: hasilTx.jumlahPeringatan,
        kelas_dibuat_otomatis: hasilTx.kelasDibuat.length,
      },
    };
  }

  async getLog(id: string) {
    const sesi = await this.prisma.imporSesi.findUnique({
      where: { id },
      include: {
        tahunTujuan: { select: { id: true, nama: true, status: true } },
        pengguna: { select: { id: true, nama: true, username: true } },
        logImpor: {
          include: {
            pengguna: { select: { id: true, nama: true, username: true } },
            baris: {
              orderBy: { nomorBaris: 'asc' },
            },
          },
        },
      },
    });
    if (!sesi) {
      throw new NotFoundException('Sesi impor tidak ditemukan.');
    }
    if (!sesi.logImpor) {
      throw new NotFoundException(
        'Log hasil impor belum tersedia karena impor belum dijalankan.',
      );
    }

    return {
      impor_sesi_id: sesi.id,
      tahun_tujuan: sesi.tahunTujuan,
      log: {
        id: sesi.logImpor.id,
        waktu: sesi.logImpor.waktu.toISOString(),
        pengguna: sesi.logImpor.pengguna,
        nama_file: sesi.logImpor.namaFile,
        mode: sesi.logImpor.mode,
        jumlah_berhasil: sesi.logImpor.jumlahBerhasil,
        jumlah_dilewati: sesi.logImpor.jumlahDilewati,
        jumlah_gagal: sesi.logImpor.jumlahGagal,
      },
      baris: sesi.logImpor.baris.map((b) => ({
        id: b.id,
        nomor_baris: b.nomorBaris,
        nis: b.nis,
        nama: b.nama,
        hasil: b.hasil,
        alasan: b.alasan,
      })),
    };
  }

  async getLogDownload(
    id: string,
    format: 'xlsx' | 'csv' = 'xlsx',
  ): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    const sesi = await this.prisma.imporSesi.findUnique({
      where: { id },
      include: {
        logImpor: {
          include: {
            baris: { orderBy: { nomorBaris: 'asc' } },
          },
        },
      },
    });
    if (!sesi?.logImpor) {
      throw new NotFoundException('Log hasil impor tidak ditemukan.');
    }

    const baseSafe = path
      .basename(sesi.logImpor.namaFile, path.extname(sesi.logImpor.namaFile))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);

    if (format === 'csv') {
      const csvText = this.parser.buildLogCsv(sesi.logImpor.baris);
      return {
        buffer: Buffer.from(csvText, 'utf8'),
        contentType: 'text/csv; charset=utf-8',
        filename: `log-impor-${baseSafe}.csv`,
      };
    }

    let buffer: Buffer;
    if (sesi.logImpor.pathLog) {
      const fullPath = this.resolveStoredPath(sesi.logImpor.pathLog);
      try {
        buffer = await fs.readFile(fullPath);
      } catch {
        await this.parser.generateLogXlsx(
          fullPath,
          {
            namaFile: sesi.logImpor.namaFile,
            mode: sesi.logImpor.mode,
            waktuIso: sesi.logImpor.waktu.toISOString(),
            jumlahBerhasil: sesi.logImpor.jumlahBerhasil,
            jumlahDilewati: sesi.logImpor.jumlahDilewati,
            jumlahGagal: sesi.logImpor.jumlahGagal,
          },
          sesi.logImpor.baris,
        );
        buffer = await fs.readFile(fullPath);
      }
    } else {
      const tmpPath = path.join(this.getImporStorageDir(), `log-${randomUUID()}.xlsx`);
      await this.parser.generateLogXlsx(
        tmpPath,
        {
          namaFile: sesi.logImpor.namaFile,
          mode: sesi.logImpor.mode,
          waktuIso: sesi.logImpor.waktu.toISOString(),
          jumlahBerhasil: sesi.logImpor.jumlahBerhasil,
          jumlahDilewati: sesi.logImpor.jumlahDilewati,
          jumlahGagal: sesi.logImpor.jumlahGagal,
        },
        sesi.logImpor.baris,
      );
      buffer = await fs.readFile(tmpPath);
      await fs.unlink(tmpPath).catch(() => undefined);
    }

    return {
      buffer,
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `log-impor-${baseSafe}.xlsx`,
    };
  }
}
