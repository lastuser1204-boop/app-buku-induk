import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import * as path from 'path';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import {
  STATUS_SISWA_KELUAR_SET,
  formatDateOnlyIso,
  parseDateOnlyUtc,
} from '../siswa/siswa.constants';
import { StorageService } from '../storage/storage.service';
import {
  BatchPratinjauRaporDto,
  KonfirmasiUploadRaporDto,
  ListRaporQueryDto,
  RequestUploadUrlDto,
  UploadRaporFieldsDto,
} from './dto/rapor.dto';
import {
  ALLOWED_RAPOR_EXTENSIONS,
  ALLOWED_RAPOR_MIMES,
  MAX_RAPOR_DIRECT_SIZE_BYTES,
  MAX_RAPOR_SIZE_BYTES,
  RAPOR_STORAGE_KEY_REGEX,
  RAPOR_UPLOAD_TOKEN_TTL_MS,
  SemesterRapor,
  buildSafeDownloadFilename,
  extractIdentifierTokens,
  isValidPdfBuffer,
  normalizeNisnDigits,
  sanitizeOriginalPdfFilename,
} from './rapor.constants';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const RAPOR_INCLUDE = {
  siswa: {
    select: {
      id: true,
      nis: true,
      nisn: true,
      namaLengkap: true,
      status: true,
      diarsipkan: true,
    },
  },
  tahunPelajaran: {
    select: {
      id: true,
      nama: true,
      status: true,
    },
  },
  kelas: {
    select: {
      id: true,
      namaRombel: true,
      tingkat: true,
    },
  },
  diunggahOleh: {
    select: { id: true, nama: true, username: true },
  },
  diperbaruiOleh: {
    select: { id: true, nama: true, username: true },
  },
} satisfies Prisma.RaporDokumenInclude;

type RaporRecord = Prisma.RaporDokumenGetPayload<{ include: typeof RAPOR_INCLUDE }>;

interface SignedUploadTokenPayload {
  storageKey: string;
  siswaId: string;
  tahunPelajaranId: string;
  semester: SemesterRapor;
  namaFileAsli: string;
  penggunaId: string;
  exp: number;
}

export type MatchStatus =
  | 'cocok'
  | 'sudah_ada'
  | 'duplikat_di_batch'
  | 'tidak_ditemukan'
  | 'ganda_kandidat'
  | 'ditolak_format'
  | 'ditolak_ukuran'
  | 'ditolak_akses';

@Injectable()
export class RaporService {
  private readonly jwtSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly logAktivitas: LogAktivitasService,
    private readonly config: ConfigService,
  ) {
    this.jwtSecret = this.config.get<string>('JWT_SECRET', '');
  }

  private dapatMengunggahUntukSiswa(
    user: AuthUser,
    siswa: { status: string; diarsipkan: boolean },
  ): boolean {
    if (user.peran === 'Admin') return true;
    if (siswa.diarsipkan) return false;
    return !STATUS_SISWA_KELUAR_SET.has(siswa.status);
  }

  private serializeRapor(row: RaporRecord, user: AuthUser) {
    return {
      id: row.id,
      siswa_id: row.siswaId,
      tahun_pelajaran_id: row.tahunPelajaranId,
      kelas_id: row.kelasId,
      semester: row.semester as SemesterRapor,
      nama_file_asli: row.namaFileAsli,
      ukuran_byte: row.ukuranByte,
      tanggal_rapor: formatDateOnlyIso(row.tanggalRapor),
      catatan: row.catatan,
      file_url: `/api/v1/rapor/${row.id}/file`,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
      dapat_diganti: this.dapatMengunggahUntukSiswa(user, row.siswa),
      dapat_dihapus: user.peran === 'Admin',
      siswa: {
        id: row.siswa.id,
        nis: row.siswa.nis,
        nisn: row.siswa.nisn,
        nama_lengkap: row.siswa.namaLengkap,
        status: row.siswa.status,
        diarsipkan: row.siswa.diarsipkan,
      },
      tahun_pelajaran: {
        id: row.tahunPelajaran.id,
        nama: row.tahunPelajaran.nama,
        status: row.tahunPelajaran.status,
      },
      kelas: row.kelas
        ? {
            id: row.kelas.id,
            nama_rombel: row.kelas.namaRombel,
            tingkat: row.kelas.tingkat,
          }
        : null,
      diunggah_oleh: row.diunggahOleh,
      diperbarui_oleh: row.diperbaruiOleh,
    };
  }

  private signUploadToken(payload: SignedUploadTokenPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = createHmac('sha256', `${this.jwtSecret}:rapor-upload`)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  private verifyUploadToken(token: string): SignedUploadTokenPayload {
    const parts = (token ?? '').split('.');
    if (parts.length !== 2) {
      throw new BadRequestException('Token konfirmasi unggah rapor tidak valid.');
    }
    const [encoded, sig] = parts;
    const expectedSig = createHmac('sha256', `${this.jwtSecret}:rapor-upload`)
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      throw new BadRequestException('Tanda tangan token konfirmasi unggah rapor tidak sah.');
    }

    let parsed: SignedUploadTokenPayload;
    try {
      parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedUploadTokenPayload;
    } catch {
      throw new BadRequestException('Isi token konfirmasi unggah rapor tidak dapat dibaca.');
    }

    if (!parsed || typeof parsed !== 'object' || Date.now() > parsed.exp) {
      throw new BadRequestException(
        'Token konfirmasi unggah rapor sudah kedaluwarsa. Silakan ulangi unggah berkas.',
      );
    }

    if (!RAPOR_STORAGE_KEY_REGEX.test(parsed.storageKey)) {
      throw new BadRequestException('Lokasi berkas rapor tidak valid.');
    }

    return parsed;
  }

  private parseOptionalTanggalRapor(value?: string): Date | null {
    if (!value) return null;
    const parsed = parseDateOnlyUtc(value);
    if (!parsed) {
      throw new BadRequestException(
        'Tanggal rapor harus berformat YYYY-MM-DD dan merupakan tanggal kalender yang sah.',
      );
    }
    return parsed;
  }

  getUploadMode() {
    const isSigned = this.storage.supportsSignedUpload();
    return {
      mode: isSigned ? ('signed' as const) : ('direct' as const),
      max_bytes: MAX_RAPOR_SIZE_BYTES,
      max_direct_bytes: MAX_RAPOR_DIRECT_SIZE_BYTES,
    };
  }

  async list(user: AuthUser, query: ListRaporQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.page_size ?? 25;
    const andConditions: Prisma.RaporDokumenWhereInput[] = [];

    if (query.tahun_pelajaran_id && query.tahun_pelajaran_id !== 'semua') {
      if (!UUID_REGEX.test(query.tahun_pelajaran_id)) {
        throw new BadRequestException('Format tahun_pelajaran_id tidak valid.');
      }
      andConditions.push({ tahunPelajaranId: query.tahun_pelajaran_id });
    }

    if (query.kelas_id) {
      if (!UUID_REGEX.test(query.kelas_id)) {
        throw new BadRequestException('Format kelas_id tidak valid.');
      }
      andConditions.push({ kelasId: query.kelas_id });
    }

    if (query.semester) {
      andConditions.push({ semester: query.semester });
    }

    const arsipMode = query.arsip ?? 'false';
    if (arsipMode === 'false') {
      andConditions.push({ siswa: { diarsipkan: false } });
    } else if (arsipMode === 'true') {
      andConditions.push({ siswa: { diarsipkan: true } });
    }

    if (query.q) {
      const term = query.q.trim();
      const orClauses: Prisma.RaporDokumenWhereInput[] = [
        { namaFileAsli: { contains: term, mode: 'insensitive' } },
        { catatan: { contains: term, mode: 'insensitive' } },
        { siswa: { namaLengkap: { contains: term, mode: 'insensitive' } } },
        { siswa: { nis: { contains: term, mode: 'insensitive' } } },
        { siswa: { nisn: { contains: term, mode: 'insensitive' } } },
      ];
      const normalized = normalizeNisnDigits(term);
      if (normalized && normalized !== term) {
        orClauses.push({ siswa: { nisn: { endsWith: normalized } } });
      }
      andConditions.push({ OR: orClauses });
    }

    const where: Prisma.RaporDokumenWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [total, items] = await this.prisma.$transaction([
      this.prisma.raporDokumen.count({ where }),
      this.prisma.raporDokumen.findMany({
        where,
        include: RAPOR_INCLUDE,
        orderBy: [
          { tahunPelajaran: { nama: 'desc' } },
          { semester: 'desc' },
          { siswa: { nis: 'asc' } },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: items.map((row) => this.serializeRapor(row, user)),
      meta: {
        page,
        page_size: pageSize,
        total,
        total_pages: total === 0 ? 0 : Math.ceil(total / pageSize),
      },
    };
  }

  async listBySiswa(user: AuthUser, siswaId: string) {
    const siswa = await this.prisma.siswa.findUnique({
      where: { id: siswaId },
      select: {
        id: true,
        nis: true,
        nisn: true,
        namaLengkap: true,
        status: true,
        diarsipkan: true,
      },
    });
    if (!siswa) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }

    const rows = await this.prisma.raporDokumen.findMany({
      where: { siswaId },
      include: RAPOR_INCLUDE,
      orderBy: [{ tahunPelajaran: { nama: 'desc' } }, { semester: 'desc' }],
    });

    return {
      siswa_id: siswa.id,
      dapat_unggah: this.dapatMengunggahUntukSiswa(user, siswa),
      items: rows.map((row) => this.serializeRapor(row, user)),
    };
  }

  async pratinjauBatch(user: AuthUser, dto: BatchPratinjauRaporDto) {
    const tahun = await this.prisma.tahunPelajaran.findUnique({
      where: { id: dto.tahun_pelajaran_id },
      select: { id: true, nama: true, status: true },
    });
    if (!tahun) {
      throw new NotFoundException('Tahun pelajaran tidak ditemukan.');
    }

    // Muat indeks siswa untuk pencocokan cepat NIS/NISN tanpa query N+1
    const [allSiswa, existingRaporRows] = await Promise.all([
      this.prisma.siswa.findMany({
        select: {
          id: true,
          nis: true,
          nisn: true,
          namaLengkap: true,
          status: true,
          diarsipkan: true,
          keanggotaanKelas: {
            where: { tahunPelajaranId: tahun.id },
            include: { kelas: { select: { id: true, namaRombel: true, tingkat: true } } },
            take: 1,
          },
        },
      }),
      this.prisma.raporDokumen.findMany({
        where: {
          tahunPelajaranId: tahun.id,
          semester: dto.semester,
        },
        select: {
          id: true,
          siswaId: true,
          namaFileAsli: true,
          ukuranByte: true,
          updatedAt: true,
        },
      }),
    ]);

    const byNis = new Map<string, (typeof allSiswa)[number]>();
    const byNisnExact = new Map<string, (typeof allSiswa)[number]>();
    const byNisnNorm = new Map<string, Array<(typeof allSiswa)[number]>>();

    for (const s of allSiswa) {
      byNis.set(s.nis.trim().toLowerCase(), s);
      if (s.nisn?.trim()) {
        const cleanNisn = s.nisn.trim();
        byNisnExact.set(cleanNisn, s);
        const norm = normalizeNisnDigits(cleanNisn);
        if (norm) {
          const list = byNisnNorm.get(norm) ?? [];
          list.push(s);
          byNisnNorm.set(norm, list);
        }
      }
    }

    const existingBySiswaId = new Map(existingRaporRows.map((r) => [r.siswaId, r]));
    const isSignedMode = this.storage.supportsSignedUpload();
    const effectiveMaxBytes = isSignedMode ? MAX_RAPOR_SIZE_BYTES : MAX_RAPOR_DIRECT_SIZE_BYTES;

    const serializeSiswaCandidate = (s: (typeof allSiswa)[number]) => ({
      id: s.id,
      nis: s.nis,
      nisn: s.nisn,
      nama_lengkap: s.namaLengkap,
      status: s.status,
      diarsipkan: s.diarsipkan,
      nama_rombel: s.keanggotaanKelas[0]?.kelas?.namaRombel ?? null,
      boleh_unggah: this.dapatMengunggahUntukSiswa(user, s),
    });

    // Tahap 1: cocokkan setiap file secara independen
    const preliminary = dto.files.map((item) => {
      const safeName = sanitizeOriginalPdfFilename(item.nama_file);
      const ext = path.extname(item.nama_file || '').toLowerCase();

      if (!ALLOWED_RAPOR_EXTENSIONS.has(ext)) {
        return {
          client_id: item.client_id,
          nama_file: item.nama_file,
          nama_file_bersih: safeName,
          ukuran_byte: item.ukuran_byte,
          status_cocok: 'ditolak_format' as MatchStatus,
          pesan: 'Hanya berkas berekstensi .pdf yang diperbolehkan.',
          siswa: null,
          kandidat_ganda: [] as ReturnType<typeof serializeSiswaCandidate>[],
          rapor_lama: null,
          boleh_unggah: false,
        };
      }

      if (item.ukuran_byte <= 0) {
        return {
          client_id: item.client_id,
          nama_file: item.nama_file,
          nama_file_bersih: safeName,
          ukuran_byte: item.ukuran_byte,
          status_cocok: 'ditolak_ukuran' as MatchStatus,
          pesan: 'Berkas PDF kosong (0 byte).',
          siswa: null,
          kandidat_ganda: [],
          rapor_lama: null,
          boleh_unggah: false,
        };
      }

      if (item.ukuran_byte > effectiveMaxBytes) {
        const limitLabel = isSignedMode ? '10 MB' : '4 MB (mode upload langsung lokal)';
        return {
          client_id: item.client_id,
          nama_file: item.nama_file,
          nama_file_bersih: safeName,
          ukuran_byte: item.ukuran_byte,
          status_cocok: 'ditolak_ukuran' as MatchStatus,
          pesan: `Ukuran berkas melebihi batas maksimal ${limitLabel}.`,
          siswa: null,
          kandidat_ganda: [],
          rapor_lama: null,
          boleh_unggah: false,
        };
      }

      const tokens = extractIdentifierTokens(item.nama_file);
      const matchedMap = new Map<string, (typeof allSiswa)[number]>();

      // Prioritas 1: cocok tepat NIS
      for (const tok of tokens) {
        const found = byNis.get(tok.toLowerCase());
        if (found) matchedMap.set(found.id, found);
      }
      // Prioritas 2: cocok tepat NISN
      if (matchedMap.size === 0) {
        for (const tok of tokens) {
          const found = byNisnExact.get(tok);
          if (found) matchedMap.set(found.id, found);
        }
      }
      // Prioritas 3: cocok NISN tanpa nol di depan (minimal 8 digit untuk hindari tabrakan angka pendek)
      if (matchedMap.size === 0) {
        for (const tok of tokens) {
          if (!/^\d{8,12}$/.test(tok)) continue;
          const norm = normalizeNisnDigits(tok);
          if (!norm) continue;
          const list = byNisnNorm.get(norm) ?? [];
          for (const found of list) {
            matchedMap.set(found.id, found);
          }
        }
      }

      const candidates = Array.from(matchedMap.values());
      if (candidates.length === 0) {
        return {
          client_id: item.client_id,
          nama_file: item.nama_file,
          nama_file_bersih: safeName,
          ukuran_byte: item.ukuran_byte,
          status_cocok: 'tidak_ditemukan' as MatchStatus,
          pesan: 'NIS/NISN pada nama file tidak ditemukan. Pilih siswa secara manual.',
          siswa: null,
          kandidat_ganda: [],
          rapor_lama: null,
          boleh_unggah: false,
        };
      }

      if (candidates.length > 1) {
        return {
          client_id: item.client_id,
          nama_file: item.nama_file,
          nama_file_bersih: safeName,
          ukuran_byte: item.ukuran_byte,
          status_cocok: 'ganda_kandidat' as MatchStatus,
          pesan: `Nama file cocok dengan ${candidates.length} siswa berbeda. Pilih siswa yang benar.`,
          siswa: null,
          kandidat_ganda: candidates.map(serializeSiswaCandidate),
          rapor_lama: null,
          boleh_unggah: false,
        };
      }

      const matched = candidates[0];
      const boleh = this.dapatMengunggahUntukSiswa(user, matched);
      const existing = existingBySiswaId.get(matched.id) ?? null;

      if (!boleh) {
        return {
          client_id: item.client_id,
          nama_file: item.nama_file,
          nama_file_bersih: safeName,
          ukuran_byte: item.ukuran_byte,
          status_cocok: 'ditolak_akses' as MatchStatus,
          pesan:
            'Rapor siswa berstatus Pindah, Lulus, Keluar, atau diarsipkan hanya boleh diunggah oleh Admin.',
          siswa: serializeSiswaCandidate(matched),
          kandidat_ganda: [],
          rapor_lama: existing
            ? {
                id: existing.id,
                nama_file_asli: existing.namaFileAsli,
                ukuran_byte: existing.ukuranByte,
                updated_at: existing.updatedAt.toISOString(),
              }
            : null,
          boleh_unggah: false,
        };
      }

      return {
        client_id: item.client_id,
        nama_file: item.nama_file,
        nama_file_bersih: safeName,
        ukuran_byte: item.ukuran_byte,
        status_cocok: (existing ? 'sudah_ada' : 'cocok') as MatchStatus,
        pesan: existing
          ? `Rapor ${tahun.nama} ${dto.semester} sudah ada (${existing.namaFileAsli}). Centang opsi ganti jika ingin menimpa.`
          : 'Cocok dan siap diunggah.',
        siswa: serializeSiswaCandidate(matched),
        kandidat_ganda: [],
        rapor_lama: existing
          ? {
              id: existing.id,
              nama_file_asli: existing.namaFileAsli,
              ukuran_byte: existing.ukuranByte,
              updated_at: existing.updatedAt.toISOString(),
            }
          : null,
        boleh_unggah: true,
      };
    });

    // Tahap 2: deteksi duplikat siswa dalam satu sesi batch
    const seenSiswaCounts = new Map<string, number>();
    for (const row of preliminary) {
      if (row.siswa && (row.status_cocok === 'cocok' || row.status_cocok === 'sudah_ada')) {
        seenSiswaCounts.set(row.siswa.id, (seenSiswaCounts.get(row.siswa.id) ?? 0) + 1);
      }
    }

    const items = preliminary.map((row) => {
      if (
        row.siswa &&
        (row.status_cocok === 'cocok' || row.status_cocok === 'sudah_ada') &&
        (seenSiswaCounts.get(row.siswa.id) ?? 0) > 1
      ) {
        return {
          ...row,
          status_cocok: 'duplikat_di_batch' as MatchStatus,
          pesan: `Lebih dari satu berkas dalam pilihan ini mengarah ke siswa ${row.siswa.nama_lengkap} (${row.siswa.nis}). Hapus salah satu duplikat.`,
        };
      }
      return row;
    });

    const ringkasan = {
      total: items.length,
      cocok: items.filter((i) => i.status_cocok === 'cocok').length,
      sudah_ada: items.filter((i) => i.status_cocok === 'sudah_ada').length,
      duplikat_di_batch: items.filter((i) => i.status_cocok === 'duplikat_di_batch').length,
      tidak_ditemukan: items.filter((i) => i.status_cocok === 'tidak_ditemukan').length,
      ganda_kandidat: items.filter((i) => i.status_cocok === 'ganda_kandidat').length,
      ditolak: items.filter(
        (i) =>
          i.status_cocok === 'ditolak_format' ||
          i.status_cocok === 'ditolak_ukuran' ||
          i.status_cocok === 'ditolak_akses',
      ).length,
    };

    return {
      tahun_pelajaran: tahun,
      semester: dto.semester,
      upload_mode: isSignedMode ? ('signed' as const) : ('direct' as const),
      max_bytes: effectiveMaxBytes,
      ringkasan,
      items,
    };
  }

  private async resolveSiswaDanTahun(
    user: AuthUser,
    siswaId: string,
    tahunPelajaranId: string,
  ) {
    const [siswa, tahun] = await Promise.all([
      this.prisma.siswa.findUnique({
        where: { id: siswaId },
        select: {
          id: true,
          nis: true,
          namaLengkap: true,
          status: true,
          diarsipkan: true,
        },
      }),
      this.prisma.tahunPelajaran.findUnique({
        where: { id: tahunPelajaranId },
        select: { id: true, nama: true, status: true },
      }),
    ]);

    if (!siswa) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }
    if (!tahun) {
      throw new NotFoundException('Tahun pelajaran tidak ditemukan.');
    }
    if (!this.dapatMengunggahUntukSiswa(user, siswa)) {
      throw new ForbiddenException(
        'Rapor siswa yang sudah pindah, lulus, keluar, atau diarsipkan hanya boleh diunggah oleh Admin.',
      );
    }

    return { siswa, tahun };
  }

  private async simpanMetadataRapor(params: {
    user: AuthUser;
    siswa: { id: string; nis: string; namaLengkap: string; status: string; diarsipkan: boolean };
    tahun: { id: string; nama: string; status: string };
    semester: SemesterRapor;
    storageKey: string;
    namaFileAsli: string;
    ukuranByte: number;
    tanggalRapor: Date | null;
    catatan: string | null;
    timpa: boolean;
  }) {
    const {
      user,
      siswa,
      tahun,
      semester,
      storageKey,
      namaFileAsli,
      ukuranByte,
      tanggalRapor,
      catatan,
      timpa,
    } = params;

    const existing = await this.prisma.raporDokumen.findUnique({
      where: {
        siswaId_tahunPelajaranId_semester: {
          siswaId: siswa.id,
          tahunPelajaranId: tahun.id,
          semester,
        },
      },
      select: { id: true, pathFile: true, namaFileAsli: true },
    });

    if (existing && !timpa) {
      throw new ConflictException(
        `Rapor PDF untuk ${siswa.namaLengkap} pada TP ${tahun.nama} Semester ${semester} sudah ada (${existing.namaFileAsli}). Aktifkan opsi ganti file jika ingin menimpa.`,
      );
    }

    const keanggotaan = await this.prisma.keanggotaanKelas.findUnique({
      where: {
        siswaId_tahunPelajaranId: {
          siswaId: siswa.id,
          tahunPelajaranId: tahun.id,
        },
      },
      select: { kelasId: true },
    });

    const isReplace = Boolean(existing);
    const saved = await this.prisma.$transaction(async (tx) => {
      const record = existing
        ? await tx.raporDokumen.update({
            where: { id: existing.id },
            data: {
              kelasId: keanggotaan?.kelasId ?? null,
              namaFileAsli,
              pathFile: storageKey,
              ukuranByte,
              tanggalRapor,
              catatan,
              diperbaruiOlehId: user.id,
            },
            include: RAPOR_INCLUDE,
          })
        : await tx.raporDokumen.create({
            data: {
              siswaId: siswa.id,
              tahunPelajaranId: tahun.id,
              kelasId: keanggotaan?.kelasId ?? null,
              semester,
              namaFileAsli,
              pathFile: storageKey,
              ukuranByte,
              tanggalRapor,
              catatan,
              diunggahOlehId: user.id,
              diperbaruiOlehId: user.id,
            },
            include: RAPOR_INCLUDE,
          });

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: isReplace ? 'ganti_rapor' : 'unggah_rapor',
          objek: 'rapor_dokumen',
          objekId: record.id,
          ringkasan: `${isReplace ? 'Mengganti' : 'Mengunggah'} PDF rapor ${siswa.namaLengkap} (NIS ${siswa.nis}) TP ${tahun.nama} Semester ${semester} (${namaFileAsli}).`,
        },
        tx,
      );

      return record;
    });

    if (existing?.pathFile && existing.pathFile !== storageKey) {
      await this.storage.remove(existing.pathFile);
    }

    return {
      diganti: isReplace,
      item: this.serializeRapor(saved, user),
    };
  }

  async requestUploadUrl(user: AuthUser, dto: RequestUploadUrlDto) {
    const ext = path.extname(dto.nama_file || '').toLowerCase();
    if (!ALLOWED_RAPOR_EXTENSIONS.has(ext)) {
      throw new BadRequestException('Ekstensi berkas rapor harus .pdf.');
    }

    const { siswa, tahun } = await this.resolveSiswaDanTahun(
      user,
      dto.siswa_id,
      dto.tahun_pelajaran_id,
    );

    const timpa = dto.timpa ?? false;
    if (!timpa) {
      const existing = await this.prisma.raporDokumen.findUnique({
        where: {
          siswaId_tahunPelajaranId_semester: {
            siswaId: siswa.id,
            tahunPelajaranId: tahun.id,
            semester: dto.semester,
          },
        },
        select: { id: true, namaFileAsli: true },
      });
      if (existing) {
        throw new ConflictException(
          `Rapor PDF untuk ${siswa.namaLengkap} pada TP ${tahun.nama} Semester ${dto.semester} sudah ada (${existing.namaFileAsli}). Aktifkan opsi ganti file jika ingin menimpa.`,
        );
      }
    }

    if (!this.storage.supportsSignedUpload()) {
      return {
        mode: 'direct' as const,
      };
    }

    const key = `rapor/${randomUUID()}.pdf`;
    const signed = await this.storage.createSignedUploadUrl(key, { upsert: false });
    if (signed.mode !== 'signed') {
      return {
        mode: 'direct' as const,
      };
    }

    const namaFileAsli = sanitizeOriginalPdfFilename(dto.nama_file);
    const uploadToken = this.signUploadToken({
      storageKey: signed.key,
      siswaId: siswa.id,
      tahunPelajaranId: tahun.id,
      semester: dto.semester,
      namaFileAsli,
      penggunaId: user.id,
      exp: Date.now() + RAPOR_UPLOAD_TOKEN_TTL_MS,
    });

    return {
      mode: 'signed' as const,
      signed_url: signed.signedUrl,
      storage_token: signed.token,
      storage_key: signed.key,
      upload_token: uploadToken,
    };
  }

  async konfirmasiUpload(user: AuthUser, dto: KonfirmasiUploadRaporDto) {
    const tokenPayload = this.verifyUploadToken(dto.upload_token);
    if (tokenPayload.penggunaId !== user.id) {
      throw new ForbiddenException(
        'Token konfirmasi unggah ini dibuat oleh pengguna lain.',
      );
    }

    const tanggalRapor = this.parseOptionalTanggalRapor(dto.tanggal_rapor);
    const catatan = dto.catatan?.trim() || null;
    const timpa = dto.timpa ?? false;

    const { siswa, tahun } = await this.resolveSiswaDanTahun(
      user,
      tokenPayload.siswaId,
      tokenPayload.tahunPelajaranId,
    );

    let buffer: Buffer;
    try {
      buffer = await this.storage.get(tokenPayload.storageKey);
    } catch {
      throw new BadRequestException(
        'Berkas PDF belum ditemukan di penyimpanan setelah unggah. Silakan ulangi proses unggah.',
      );
    }

    if (buffer.length <= 0 || buffer.length > MAX_RAPOR_SIZE_BYTES) {
      await this.storage.remove(tokenPayload.storageKey);
      throw new BadRequestException(
        'Ukuran berkas PDF rapor harus antara 1 byte sampai 10 MB.',
      );
    }

    if (!isValidPdfBuffer(buffer)) {
      await this.storage.remove(tokenPayload.storageKey);
      throw new BadRequestException(
        'Isi berkas bukan dokumen PDF yang sah (header %PDF- tidak ditemukan).',
      );
    }

    try {
      return await this.simpanMetadataRapor({
        user,
        siswa,
        tahun,
        semester: tokenPayload.semester,
        storageKey: tokenPayload.storageKey,
        namaFileAsli: tokenPayload.namaFileAsli,
        ukuranByte: buffer.length,
        tanggalRapor,
        catatan,
        timpa,
      });
    } catch (err) {
      await this.storage.remove(tokenPayload.storageKey);
      throw err;
    }
  }

  async uploadLangsung(
    user: AuthUser,
    siswaId: string,
    dto: UploadRaporFieldsDto,
    file?: Express.Multer.File,
  ) {
    const tanggalRapor = this.parseOptionalTanggalRapor(dto.tanggal_rapor);
    const catatan = dto.catatan?.trim() || null;
    const timpa = dto.timpa ?? false;

    const { siswa, tahun } = await this.resolveSiswaDanTahun(
      user,
      siswaId,
      dto.tahun_pelajaran_id,
    );

    if (!file) {
      throw new BadRequestException('Berkas PDF rapor wajib diunggah.');
    }
    if (!file.buffer || file.size <= 0) {
      throw new BadRequestException('Berkas PDF kosong atau tidak dapat dibaca.');
    }
    if (file.size > MAX_RAPOR_SIZE_BYTES) {
      throw new BadRequestException('Ukuran berkas PDF rapor maksimal 10 MB.');
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_RAPOR_EXTENSIONS.has(ext)) {
      throw new BadRequestException('Ekstensi berkas rapor harus .pdf.');
    }

    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_RAPOR_MIMES.has(mime)) {
      throw new BadRequestException(
        'Format MIME berkas tidak didukung. Gunakan berkas dokumen PDF.',
      );
    }

    if (!isValidPdfBuffer(file.buffer)) {
      throw new BadRequestException(
        'Isi berkas bukan dokumen PDF yang sah (header %PDF- tidak ditemukan).',
      );
    }

    const namaFileAsli = sanitizeOriginalPdfFilename(file.originalname);
    const storageKey = `rapor/${randomUUID()}.pdf`;

    await this.storage.put(storageKey, file.buffer, {
      contentType: 'application/pdf',
    });

    try {
      return await this.simpanMetadataRapor({
        user,
        siswa,
        tahun,
        semester: dto.semester,
        storageKey,
        namaFileAsli,
        ukuranByte: file.size,
        tanggalRapor,
        catatan,
        timpa,
      });
    } catch (err) {
      await this.storage.remove(storageKey);
      throw err;
    }
  }

  async getFile(id: string) {
    const record = await this.prisma.raporDokumen.findUnique({
      where: { id },
      include: {
        siswa: { select: { nis: true } },
        tahunPelajaran: { select: { nama: true } },
      },
    });
    if (!record) {
      throw new NotFoundException('Arsip PDF rapor tidak ditemukan.');
    }

    const buffer = await this.storage.get(record.pathFile);
    const downloadFilename = buildSafeDownloadFilename({
      nis: record.siswa.nis,
      tahunNama: record.tahunPelajaran.nama,
      semester: record.semester,
    });

    return {
      buffer,
      filename: downloadFilename,
    };
  }

  async remove(user: AuthUser, id: string) {
    const existing = await this.prisma.raporDokumen.findUnique({
      where: { id },
      include: {
        siswa: { select: { id: true, nis: true, namaLengkap: true } },
        tahunPelajaran: { select: { nama: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException('Arsip PDF rapor tidak ditemukan.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.raporDokumen.delete({ where: { id } });
      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'hapus_rapor',
          objek: 'rapor_dokumen',
          objekId: existing.id,
          ringkasan: `Menghapus arsip PDF rapor ${existing.siswa.namaLengkap} (NIS ${existing.siswa.nis}) TP ${existing.tahunPelajaran.nama} Semester ${existing.semester} (${existing.namaFileAsli}).`,
        },
        tx,
      );
    });

    await this.storage.remove(existing.pathFile);

    return {
      berhasil: true,
      id: existing.id,
    };
  }
}
