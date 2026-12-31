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
import { formatTanggalIndonesia } from '../../common/utils/date.util';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import {
  buildFieldKurangWhere,
  resolveRentangTahunPelajaran,
} from '../dashboard/dashboard.service';
import { ArsipSiswaDto } from './dto/arsip-siswa.dto';
import { CreatePeristiwaDto } from './dto/create-peristiwa.dto';
import { CreateSiswaDto, OrangTuaWaliDto } from './dto/create-siswa.dto';
import { ListSiswaQueryDto } from './dto/list-siswa-query.dto';
import { UpdateSiswaDto } from './dto/update-siswa.dto';
import {
  ALLOWED_FOTO_EXTENSIONS,
  ALLOWED_FOTO_MIMES,
  MAX_FOTO_SIZE_BYTES,
  STATUS_SISWA_KELUAR_SET,
  formatDateOnlyIso,
  getTodayJakartaDateString,
  hitungKelengkapanSiswa,
  parseDateOnlyUtc,
} from './siswa.constants';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DETAIL_INCLUDE = {
  orangTuaWali: true,
  createdBy: { select: { id: true, nama: true, username: true } },
  updatedBy: { select: { id: true, nama: true, username: true } },
  diarsipkanOleh: { select: { id: true, nama: true, username: true } },
  keanggotaanKelas: {
    include: {
      tahunPelajaran: { select: { id: true, nama: true, status: true } },
      kelas: { select: { id: true, namaRombel: true, tingkat: true, aktif: true } },
      createdBy: { select: { id: true, nama: true } },
    },
    orderBy: [{ tahunPelajaran: { nama: 'asc' } }, { createdAt: 'asc' }],
  },
  peristiwa: {
    include: {
      tahunAsal: { select: { id: true, nama: true } },
      kelasAsal: { select: { id: true, namaRombel: true, tingkat: true } },
      tahunTujuan: { select: { id: true, nama: true } },
      kelasTujuan: { select: { id: true, namaRombel: true, tingkat: true } },
      createdBy: { select: { id: true, nama: true } },
    },
    orderBy: [{ tanggal: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.SiswaInclude;

type SiswaDetailRecord = Prisma.SiswaGetPayload<{ include: typeof DETAIL_INCLUDE }>;

const LIST_INCLUDE = {
  orangTuaWali: {
    select: {
      ibuNama: true,
      hpOrangTua: true,
    },
  },
  keanggotaanKelas: {
    include: {
      tahunPelajaran: { select: { id: true, nama: true, status: true } },
      kelas: { select: { id: true, namaRombel: true, tingkat: true } },
    },
    orderBy: [{ tahunPelajaran: { nama: 'desc' } }, { createdAt: 'desc' }],
  },
} satisfies Prisma.SiswaInclude;

type SiswaListRecord = Prisma.SiswaGetPayload<{ include: typeof LIST_INCLUDE }>;

export interface SiswaFilterInput {
  q?: string;
  tahun_pelajaran_id?: string;
  kelas_id?: string;
  status?: ListSiswaQueryDto['status'];
  jenis_kelamin?: ListSiswaQueryDto['jenis_kelamin'];
  kelengkapan?: ListSiswaQueryDto['kelengkapan'];
  arsip?: ListSiswaQueryDto['arsip'];
  siswa_baru?: ListSiswaQueryDto['siswa_baru'];
  field_kurang?: ListSiswaQueryDto['field_kurang'];
}

export interface ResolvedSiswaFilter {
  where: Prisma.SiswaWhereInput;
  effectiveTahunId: string | null;
  effectiveTahunNama: string | null;
  effectiveStatus: string | null;
  arsipMode: 'false' | 'true' | 'semua';
  emptyBecauseNoTahunBerjalan: boolean;
}

@Injectable()
export class SiswaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  private getFotoStorageDir(): string {
    const baseStorage = this.config.get<string>('STORAGE_PATH', './storage');
    return path.resolve(baseStorage, 'foto');
  }

  private assertUuid(value: string, label: string): void {
    if (!UUID_REGEX.test(value)) {
      throw new BadRequestException(`Format ${label} tidak valid.`);
    }
  }

  private dapatDiubahOleh(
    user: AuthUser,
    siswa: { status: string; diarsipkan: boolean },
  ): boolean {
    if (user.peran === 'Admin') return true;
    return !siswa.diarsipkan && !STATUS_SISWA_KELUAR_SET.has(siswa.status);
  }

  private formatKeanggotaan(
    item: SiswaDetailRecord['keanggotaanKelas'][number],
  ) {
    return {
      id: item.id,
      tahun_pelajaran_id: item.tahunPelajaranId,
      tahun_pelajaran_nama: item.tahunPelajaran.nama,
      tahun_pelajaran_status: item.tahunPelajaran.status,
      kelas_id: item.kelasId,
      nama_rombel: item.kelas?.namaRombel ?? null,
      tingkat: item.kelas?.tingkat ?? null,
      status_keanggotaan: item.statusKeanggotaan,
      created_at: item.createdAt.toISOString(),
      created_by: item.createdBy,
    };
  }

  private formatPeristiwa(item: SiswaDetailRecord['peristiwa'][number]) {
    return {
      id: item.id,
      jenis: item.jenis,
      tanggal: formatDateOnlyIso(item.tanggal),
      keterangan: item.keterangan,
      nomor_surat: item.nomorSurat,
      sekolah_terkait: item.sekolahTerkait,
      tahun_asal: item.tahunAsal,
      kelas_asal: item.kelasAsal
        ? {
            id: item.kelasAsal.id,
            nama_rombel: item.kelasAsal.namaRombel,
            tingkat: item.kelasAsal.tingkat,
          }
        : null,
      tahun_tujuan: item.tahunTujuan,
      kelas_tujuan: item.kelasTujuan
        ? {
            id: item.kelasTujuan.id,
            nama_rombel: item.kelasTujuan.namaRombel,
            tingkat: item.kelasTujuan.tingkat,
          }
        : null,
      created_at: item.createdAt.toISOString(),
      created_by: item.createdBy,
    };
  }

  private formatDetail(record: SiswaDetailRecord, user: AuthUser) {
    const kelengkapan = hitungKelengkapanSiswa(record);
    const keanggotaanFormatted = record.keanggotaanKelas.map((k) =>
      this.formatKeanggotaan(k),
    );
    const keanggotaanBerjalan =
      keanggotaanFormatted.find((k) => k.tahun_pelajaran_status === 'Berjalan') ??
      keanggotaanFormatted[keanggotaanFormatted.length - 1] ??
      null;

    return {
      id: record.id,
      nis: record.nis,
      nisn: record.nisn,
      nik: record.nik,
      nama_lengkap: record.namaLengkap,
      nama_panggilan: record.namaPanggilan,
      jenis_kelamin: record.jenisKelamin,
      tempat_lahir: record.tempatLahir,
      tanggal_lahir: formatDateOnlyIso(record.tanggalLahir),
      agama: record.agama,
      kewarganegaraan: record.kewarganegaraan,
      no_kk: record.noKk,
      no_akta_lahir: record.noAktaLahir,
      anak_ke: record.anakKe,
      jumlah_saudara_kandung: record.jumlahSaudaraKandung,
      kebutuhan_khusus: record.kebutuhanKhusus,
      alamat: record.alamat,
      rt: record.rt,
      rw: record.rw,
      desa_kelurahan: record.desaKelurahan,
      kecamatan: record.kecamatan,
      kabupaten_kota: record.kabupatenKota,
      provinsi: record.provinsi,
      kode_pos: record.kodePos,
      hp_siswa: record.hpSiswa,
      tanggal_diterima: formatDateOnlyIso(record.tanggalDiterima),
      kelas_saat_diterima: record.kelasSaatDiterima,
      sekolah_asal: record.sekolahAsal,
      no_dokumen_asal: record.noDokumenAsal,
      status: record.status,
      foto_path: record.fotoPath,
      foto_url: record.fotoPath ? `/api/v1/siswa/${record.id}/foto` : null,
      diarsipkan: record.diarsipkan,
      alasan_arsip: record.alasanArsip,
      diarsipkan_pada: record.diarsipkanPada
        ? record.diarsipkanPada.toISOString()
        : null,
      diarsipkan_oleh: record.diarsipkanOleh,
      created_at: record.createdAt.toISOString(),
      updated_at: record.updatedAt.toISOString(),
      created_by: record.createdBy,
      updated_by: record.updatedBy,
      dapat_diubah: this.dapatDiubahOleh(user, record),
      kelengkapan,
      orang_tua_wali: {
        ayah_nama: record.orangTuaWali?.ayahNama ?? null,
        ayah_pendidikan: record.orangTuaWali?.ayahPendidikan ?? null,
        ayah_pekerjaan: record.orangTuaWali?.ayahPekerjaan ?? null,
        ayah_penghasilan: record.orangTuaWali?.ayahPenghasilan ?? null,
        ayah_nik: record.orangTuaWali?.ayahNik ?? null,
        ibu_nama: record.orangTuaWali?.ibuNama ?? null,
        ibu_pendidikan: record.orangTuaWali?.ibuPendidikan ?? null,
        ibu_pekerjaan: record.orangTuaWali?.ibuPekerjaan ?? null,
        ibu_penghasilan: record.orangTuaWali?.ibuPenghasilan ?? null,
        ibu_nik: record.orangTuaWali?.ibuNik ?? null,
        wali_nama: record.orangTuaWali?.waliNama ?? null,
        wali_pendidikan: record.orangTuaWali?.waliPendidikan ?? null,
        wali_pekerjaan: record.orangTuaWali?.waliPekerjaan ?? null,
        wali_penghasilan: record.orangTuaWali?.waliPenghasilan ?? null,
        wali_nik: record.orangTuaWali?.waliNik ?? null,
        hp_orang_tua: record.orangTuaWali?.hpOrangTua ?? null,
        alamat_orang_tua: record.orangTuaWali?.alamatOrangTua ?? null,
      },
      kelas_saat_ini: keanggotaanBerjalan,
      riwayat_kelas: keanggotaanFormatted,
      riwayat_peristiwa: record.peristiwa.map((p) => this.formatPeristiwa(p)),
    };
  }

  private formatListItem(
    record: SiswaListRecord,
    user: AuthUser,
    effectiveTahunId: string | null,
  ) {
    const kelengkapan = hitungKelengkapanSiswa(record);
    const chosenMembership =
      (effectiveTahunId
        ? record.keanggotaanKelas.find(
            (k) => k.tahunPelajaranId === effectiveTahunId,
          )
        : null) ??
      record.keanggotaanKelas.find(
        (k) => k.tahunPelajaran.status === 'Berjalan',
      ) ??
      record.keanggotaanKelas[0] ??
      null;

    return {
      id: record.id,
      nis: record.nis,
      nisn: record.nisn,
      nik: record.nik,
      nama_lengkap: record.namaLengkap,
      jenis_kelamin: record.jenisKelamin,
      tempat_lahir: record.tempatLahir,
      tanggal_lahir: formatDateOnlyIso(record.tanggalLahir),
      status: record.status,
      diarsipkan: record.diarsipkan,
      alasan_arsip: record.alasanArsip,
      foto_url: record.fotoPath ? `/api/v1/siswa/${record.id}/foto` : null,
      dapat_diubah: this.dapatDiubahOleh(user, record),
      kelengkapan,
      kelas: chosenMembership
        ? {
            tahun_pelajaran_id: chosenMembership.tahunPelajaranId,
            tahun_pelajaran_nama: chosenMembership.tahunPelajaran.nama,
            kelas_id: chosenMembership.kelasId,
            nama_rombel: chosenMembership.kelas?.namaRombel ?? null,
            tingkat: chosenMembership.kelas?.tingkat ?? null,
            status_keanggotaan: chosenMembership.statusKeanggotaan,
          }
        : null,
    };
  }

  private buildSearchCondition(q: string): Prisma.SiswaWhereInput {
    const trimmed = q.trim();
    const orClauses: Prisma.SiswaWhereInput[] = [
      { namaLengkap: { contains: trimmed, mode: 'insensitive' } },
      { nis: { contains: trimmed, mode: 'insensitive' } },
      { nisn: { contains: trimmed } },
      { nik: { contains: trimmed } },
    ];

    // Normalisasi pencarian NISN tanpa nol di depan (PRD 6.5 & 15.5)
    const digitsOnly = trimmed.replace(/\s+/g, '');
    if (/^\d+$/.test(digitsOnly)) {
      const strippedLeadingZeros = digitsOnly.replace(/^0+/, '');
      if (strippedLeadingZeros.length > 0 && strippedLeadingZeros.length <= 10) {
        const padded10 = strippedLeadingZeros.padStart(10, '0');
        orClauses.push({ nisn: { equals: padded10 } });
      }
      if (digitsOnly !== trimmed) {
        orClauses.push({ nisn: { contains: digitsOnly } });
        orClauses.push({ nik: { contains: digitsOnly } });
      }
    }

    return { OR: orClauses };
  }

  async resolveFilterWhere(query: SiswaFilterInput): Promise<ResolvedSiswaFilter> {
    const arsipMode = query.arsip ?? 'false';

    if (query.tahun_pelajaran_id && query.tahun_pelajaran_id !== 'semua') {
      this.assertUuid(query.tahun_pelajaran_id, 'tahun_pelajaran_id');
    }
    if (query.kelas_id) {
      this.assertUuid(query.kelas_id, 'kelas_id');
    }

    const tahunBerjalan = await this.prisma.tahunPelajaran.findFirst({
      where: { status: 'Berjalan' },
      select: { id: true, nama: true },
    });

    // Tentukan status efektif
    let effectiveStatus: string | null;
    if (query.status === 'semua') {
      effectiveStatus = null;
    } else if (query.status) {
      effectiveStatus = query.status;
    } else if (arsipMode === 'true') {
      effectiveStatus = null;
    } else {
      effectiveStatus = 'Aktif';
    }

    // Tentukan tahun pelajaran efektif
    let effectiveTahunId: string | null = null;
    let effectiveTahunNama: string | null = null;
    let useDefaultTahunBerjalan = false;

    if (query.tahun_pelajaran_id === 'semua') {
      effectiveTahunId = null;
    } else if (query.tahun_pelajaran_id) {
      const tp = await this.prisma.tahunPelajaran.findUnique({
        where: { id: query.tahun_pelajaran_id },
        select: { id: true, nama: true },
      });
      if (!tp) {
        throw new NotFoundException('Tahun pelajaran yang dipilih tidak ditemukan.');
      }
      effectiveTahunId = tp.id;
      effectiveTahunNama = tp.nama;
    } else if (
      arsipMode === 'false' &&
      effectiveStatus === 'Aktif' &&
      !query.kelas_id
    ) {
      useDefaultTahunBerjalan = true;
      effectiveTahunId = tahunBerjalan?.id ?? null;
      effectiveTahunNama = tahunBerjalan?.nama ?? null;
    }

    // Jika mode default daftar aktif tahun Berjalan namun belum ada tahun Berjalan, kembalikan kosong rapi.
    if (useDefaultTahunBerjalan && !effectiveTahunId) {
      return {
        where: {},
        effectiveTahunId: null,
        effectiveTahunNama: null,
        effectiveStatus,
        arsipMode,
        emptyBecauseNoTahunBerjalan: true,
      };
    }

    const andConditions: Prisma.SiswaWhereInput[] = [];

    if (arsipMode === 'false') {
      andConditions.push({ diarsipkan: false });
    } else if (arsipMode === 'true') {
      andConditions.push({ diarsipkan: true });
    }

    if (effectiveStatus) {
      andConditions.push({ status: effectiveStatus });
    }

    if (query.jenis_kelamin) {
      andConditions.push({ jenisKelamin: query.jenis_kelamin });
    }

    if (effectiveTahunId || query.kelas_id) {
      const keanggotaanSome: Prisma.KeanggotaanKelasWhereInput = {};
      if (effectiveTahunId) {
        keanggotaanSome.tahunPelajaranId = effectiveTahunId;
      }
      if (query.kelas_id) {
        keanggotaanSome.kelasId = query.kelas_id;
      } else if (effectiveStatus === 'Aktif' && arsipMode === 'false') {
        keanggotaanSome.kelasId = { not: null };
      }
      andConditions.push({
        keanggotaanKelas: {
          some: keanggotaanSome,
        },
      });
    }

    if (query.kelengkapan === 'tidak_lengkap') {
      andConditions.push(buildFieldKurangWhere());
    } else if (query.kelengkapan === 'lengkap') {
      andConditions.push({
        AND: [
          { nisn: { not: null } },
          { NOT: { nisn: '' } },
          { agama: { not: null } },
          { NOT: { agama: '' } },
          { alamat: { not: null } },
          { NOT: { alamat: '' } },
          { fotoPath: { not: null } },
          { NOT: { fotoPath: '' } },
          {
            orangTuaWali: {
              is: {
                AND: [
                  { ibuNama: { not: null } },
                  { NOT: { ibuNama: '' } },
                  { hpOrangTua: { not: null } },
                  { NOT: { hpOrangTua: '' } },
                ],
              },
            },
          },
        ],
      });
    }

    if (query.field_kurang) {
      andConditions.push(buildFieldKurangWhere(query.field_kurang));
    }

    if (query.siswa_baru === 'true') {
      const targetTahunId = effectiveTahunId ?? tahunBerjalan?.id ?? null;
      if (targetTahunId) {
        const tpRentang = await this.prisma.tahunPelajaran.findUnique({
          where: { id: targetTahunId },
          select: { nama: true, tanggalMulai: true, tanggalSelesai: true },
        });
        if (tpRentang) {
          const rentang = resolveRentangTahunPelajaran(tpRentang);
          andConditions.push({
            OR: [
              {
                tanggalDiterima: {
                  gte: rentang.mulai,
                  lte: rentang.selesai,
                },
              },
              {
                peristiwa: {
                  some: {
                    jenis: { in: ['masuk', 'mutasi_masuk'] },
                    tanggal: {
                      gte: rentang.mulai,
                      lte: rentang.selesai,
                    },
                  },
                },
              },
            ],
          });
        }
      }
    }

    if (query.q) {
      andConditions.push(this.buildSearchCondition(query.q));
    }

    const where: Prisma.SiswaWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    return {
      where,
      effectiveTahunId,
      effectiveTahunNama,
      effectiveStatus,
      arsipMode,
      emptyBecauseNoTahunBerjalan: false,
    };
  }

  async list(user: AuthUser, query: ListSiswaQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.page_size ?? 25;

    const {
      where,
      effectiveTahunId,
      effectiveTahunNama,
      effectiveStatus,
      arsipMode,
      emptyBecauseNoTahunBerjalan,
    } = await this.resolveFilterWhere(query);

    if (emptyBecauseNoTahunBerjalan) {
      return {
        items: [],
        meta: {
          page,
          page_size: pageSize,
          total: 0,
          total_pages: 0,
        },
        filter_aktif: {
          tahun_pelajaran_id: null,
          tahun_pelajaran_nama: null,
          status: effectiveStatus ?? 'semua',
          arsip: arsipMode,
        },
      };
    }

    const [total, records] = await this.prisma.$transaction([
      this.prisma.siswa.count({ where }),
      this.prisma.siswa.findMany({
        where,
        include: LIST_INCLUDE,
        orderBy: [{ namaLengkap: 'asc' }, { nis: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: records.map((r) => this.formatListItem(r, user, effectiveTahunId)),
      meta: {
        page,
        page_size: pageSize,
        total,
        total_pages: total === 0 ? 0 : Math.ceil(total / pageSize),
      },
      filter_aktif: {
        tahun_pelajaran_id: effectiveTahunId,
        tahun_pelajaran_nama: effectiveTahunNama,
        status: effectiveStatus ?? 'semua',
        arsip: arsipMode,
      },
    };
  }

  async findById(user: AuthUser, id: string) {
    const record = await this.prisma.siswa.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });
    if (!record) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }
    return this.formatDetail(record, user);
  }

  private validateDatesOrThrow(
    tanggalLahirStr: string,
    tanggalDiterimaStr: string,
  ): { tanggalLahir: Date; tanggalDiterima: Date } {
    const tanggalLahir = parseDateOnlyUtc(tanggalLahirStr);
    if (!tanggalLahir) {
      throw new BadRequestException('Tanggal lahir bukan tanggal kalender yang valid.');
    }
    const todayStr = getTodayJakartaDateString();
    if (tanggalLahirStr > todayStr) {
      throw new BadRequestException('Tanggal lahir tidak boleh di masa depan.');
    }

    const tanggalDiterima = parseDateOnlyUtc(tanggalDiterimaStr);
    if (!tanggalDiterima) {
      throw new BadRequestException('Tanggal diterima bukan tanggal kalender yang valid.');
    }
    if (tanggalDiterimaStr < tanggalLahirStr) {
      throw new BadRequestException(
        'Tanggal diterima tidak boleh lebih awal dari tanggal lahir.',
      );
    }

    return { tanggalLahir, tanggalDiterima };
  }

  private async ensureUniqueIdentifiers(
    input: { nis?: string; nisn?: string | null; nik?: string | null },
    excludeId?: string,
  ): Promise<void> {
    if (input.nis) {
      const existingNis = await this.prisma.siswa.findFirst({
        where: {
          nis: input.nis,
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true, namaLengkap: true, diarsipkan: true },
      });
      if (existingNis) {
        const keteranganArsip = existingNis.diarsipkan ? ' (berstatus arsip)' : '';
        throw new ConflictException(
          `NIS "${input.nis}" sudah dipakai oleh siswa "${existingNis.namaLengkap}"${keteranganArsip}. NIS tidak boleh dipakai ulang.`,
        );
      }
    }

    if (input.nisn) {
      const existingNisn = await this.prisma.siswa.findFirst({
        where: {
          nisn: input.nisn,
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true, namaLengkap: true },
      });
      if (existingNisn) {
        throw new ConflictException(
          `NISN "${input.nisn}" sudah dipakai oleh siswa "${existingNisn.namaLengkap}".`,
        );
      }
    }

    if (input.nik) {
      const existingNik = await this.prisma.siswa.findFirst({
        where: {
          nik: input.nik,
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true, namaLengkap: true },
      });
      if (existingNik) {
        throw new ConflictException(
          `NIK "${input.nik}" sudah dipakai oleh siswa "${existingNik.namaLengkap}".`,
        );
      }
    }
  }

  private mapOrangTuaCreateData(ortu?: OrangTuaWaliDto) {
    return {
      ayahNama: ortu?.ayah_nama ?? null,
      ayahPendidikan: ortu?.ayah_pendidikan ?? null,
      ayahPekerjaan: ortu?.ayah_pekerjaan ?? null,
      ayahPenghasilan: ortu?.ayah_penghasilan ?? null,
      ayahNik: ortu?.ayah_nik ?? null,
      ibuNama: ortu?.ibu_nama ?? null,
      ibuPendidikan: ortu?.ibu_pendidikan ?? null,
      ibuPekerjaan: ortu?.ibu_pekerjaan ?? null,
      ibuPenghasilan: ortu?.ibu_penghasilan ?? null,
      ibuNik: ortu?.ibu_nik ?? null,
      waliNama: ortu?.wali_nama ?? null,
      waliPendidikan: ortu?.wali_pendidikan ?? null,
      waliPekerjaan: ortu?.wali_pekerjaan ?? null,
      waliPenghasilan: ortu?.wali_penghasilan ?? null,
      waliNik: ortu?.wali_nik ?? null,
      hpOrangTua: ortu?.hp_orang_tua ?? null,
      alamatOrangTua: ortu?.alamat_orang_tua ?? null,
    };
  }

  async create(user: AuthUser, dto: CreateSiswaDto) {
    const { tanggalLahir, tanggalDiterima } = this.validateDatesOrThrow(
      dto.tanggal_lahir,
      dto.tanggal_diterima,
    );

    await this.ensureUniqueIdentifiers({
      nis: dto.nis,
      nisn: dto.nisn ?? null,
      nik: dto.nik ?? null,
    });

    const status = dto.status ?? 'Aktif';
    const jenisMasuk = dto.jenis_masuk ?? 'masuk';

    // Validasi tahun pelajaran dan kelas penempatan
    let targetKelas: {
      id: string;
      namaRombel: string;
      aktif: boolean;
      tahunPelajaranId: string;
      tahunPelajaran: { id: string; nama: string; status: string };
    } | null = null;

    let targetTahun: { id: string; nama: string; status: string } | null = null;

    if (dto.kelas_id) {
      targetKelas = await this.prisma.kelas.findUnique({
        where: { id: dto.kelas_id },
        include: {
          tahunPelajaran: { select: { id: true, nama: true, status: true } },
        },
      });
      if (!targetKelas) {
        throw new NotFoundException('Kelas/rombel yang dipilih tidak ditemukan.');
      }
      if (!targetKelas.aktif) {
        throw new BadRequestException(
          `Kelas "${targetKelas.namaRombel}" sudah dinonaktifkan dan tidak dapat menerima siswa baru.`,
        );
      }
    }

    if (dto.tahun_pelajaran_id) {
      targetTahun = await this.prisma.tahunPelajaran.findUnique({
        where: { id: dto.tahun_pelajaran_id },
        select: { id: true, nama: true, status: true },
      });
      if (!targetTahun) {
        throw new NotFoundException('Tahun pelajaran yang dipilih tidak ditemukan.');
      }
      if (targetKelas && targetKelas.tahunPelajaranId !== targetTahun.id) {
        throw new BadRequestException(
          'Kelas/rombel yang dipilih tidak termasuk dalam tahun pelajaran yang dipilih.',
        );
      }
    } else if (targetKelas) {
      targetTahun = targetKelas.tahunPelajaran;
    } else {
      targetTahun = await this.prisma.tahunPelajaran.findFirst({
        where: { status: 'Berjalan' },
        select: { id: true, nama: true, status: true },
      });
    }

    if (targetTahun && targetTahun.status === 'Ditutup') {
      throw new ConflictException(
        `Tahun pelajaran ${targetTahun.nama} berstatus Ditutup. Admin perlu membukanya sebagai Aktif-koreksi sebelum mengubah penempatan siswa.`,
      );
    }

    if (status === 'Aktif') {
      if (!targetTahun) {
        throw new BadRequestException(
          'Belum ada tahun pelajaran berstatus Berjalan. Minta Admin menyiapkan tahun pelajaran Berjalan dan kelas terlebih dahulu.',
        );
      }
      if (!targetKelas) {
        throw new BadRequestException(
          'Siswa berstatus Aktif wajib ditempatkan pada kelas/rombel. Pilih kelas atau gunakan status Terdaftar jika belum ditempatkan.',
        );
      }
    }

    const createdId = await this.prisma.$transaction(async (tx) => {
      const siswa = await tx.siswa.create({
        data: {
          nis: dto.nis,
          nisn: dto.nisn ?? null,
          nik: dto.nik ?? null,
          namaLengkap: dto.nama_lengkap,
          namaPanggilan: dto.nama_panggilan ?? null,
          jenisKelamin: dto.jenis_kelamin,
          tempatLahir: dto.tempat_lahir,
          tanggalLahir,
          agama: dto.agama ?? null,
          kewarganegaraan: dto.kewarganegaraan ?? 'WNI',
          noKk: dto.no_kk ?? null,
          noAktaLahir: dto.no_akta_lahir ?? null,
          anakKe: dto.anak_ke ?? null,
          jumlahSaudaraKandung: dto.jumlah_saudara_kandung ?? null,
          kebutuhanKhusus: dto.kebutuhan_khusus ?? null,
          alamat: dto.alamat ?? null,
          rt: dto.rt ?? null,
          rw: dto.rw ?? null,
          desaKelurahan: dto.desa_kelurahan ?? null,
          kecamatan: dto.kecamatan ?? null,
          kabupatenKota: dto.kabupaten_kota ?? null,
          provinsi: dto.provinsi ?? null,
          kodePos: dto.kode_pos ?? null,
          hpSiswa: dto.hp_siswa ?? null,
          tanggalDiterima,
          kelasSaatDiterima: dto.kelas_saat_diterima,
          sekolahAsal: dto.sekolah_asal ?? null,
          noDokumenAsal: dto.no_dokumen_asal ?? null,
          status,
          createdById: user.id,
          updatedById: user.id,
          orangTuaWali: {
            create: this.mapOrangTuaCreateData(dto.orang_tua_wali),
          },
        },
        select: { id: true, nis: true, namaLengkap: true },
      });

      if (targetTahun) {
        await tx.keanggotaanKelas.create({
          data: {
            siswaId: siswa.id,
            tahunPelajaranId: targetTahun.id,
            kelasId: targetKelas?.id ?? null,
            statusKeanggotaan: 'aktif',
            createdById: user.id,
          },
        });
      }

      await tx.peristiwaSiswa.create({
        data: {
          siswaId: siswa.id,
          jenis: jenisMasuk,
          tanggal: tanggalDiterima,
          keterangan:
            jenisMasuk === 'mutasi_masuk'
              ? `Siswa diterima melalui mutasi masuk pada kelas ${dto.kelas_saat_diterima}.`
              : `Siswa diterima di sekolah pada kelas ${dto.kelas_saat_diterima}.`,
          nomorSurat: dto.no_dokumen_asal ?? null,
          sekolahTerkait: dto.sekolah_asal ?? null,
          tahunTujuanId: targetTahun?.id ?? null,
          kelasTujuanId: targetKelas?.id ?? null,
          createdById: user.id,
        },
      });

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'tambah_siswa',
          objek: 'siswa',
          objekId: siswa.id,
          ringkasan: `${user.peran} "${user.username}" menambahkan siswa "${siswa.namaLengkap}" (NIS: ${siswa.nis}, status: ${status}${targetKelas ? `, kelas: ${targetKelas.namaRombel}` : ''}).`,
        },
        tx,
      );

      return siswa.id;
    });

    return this.findById(user, createdId);
  }

  async update(user: AuthUser, id: string, dto: UpdateSiswaDto) {
    const existing = await this.prisma.siswa.findUnique({
      where: { id },
      include: {
        orangTuaWali: true,
        keanggotaanKelas: {
          include: {
            tahunPelajaran: { select: { id: true, nama: true, status: true } },
            kelas: { select: { id: true, namaRombel: true } },
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }

    if (!this.dapatDiubahOleh(user, existing)) {
      throw new ForbiddenException(
        'Data siswa yang sudah pindah, lulus, keluar, atau diarsipkan hanya boleh diubah oleh Admin.',
      );
    }

    // Perubahan status keluar/pindah/lulus harus melalui endpoint peristiwa
    const nextStatus = dto.status ?? existing.status;
    if (dto.status !== undefined && dto.status !== existing.status) {
      if (
        STATUS_SISWA_KELUAR_SET.has(dto.status) ||
        STATUS_SISWA_KELUAR_SET.has(existing.status)
      ) {
        throw new BadRequestException(
          'Perubahan status terkait Pindah, Keluar, Lulus, atau Mutasi Masuk harus dicatat melalui fitur Catat Mutasi / Status agar riwayat peristiwa tercatat.',
        );
      }
    }

    const nextTanggalLahirStr =
      dto.tanggal_lahir ?? formatDateOnlyIso(existing.tanggalLahir)!;
    const nextTanggalDiterimaStr =
      dto.tanggal_diterima ?? formatDateOnlyIso(existing.tanggalDiterima)!;

    const { tanggalLahir, tanggalDiterima } = this.validateDatesOrThrow(
      nextTanggalLahirStr,
      nextTanggalDiterimaStr,
    );

    const nextNis = dto.nis ?? existing.nis;
    const nextNisn = dto.nisn !== undefined ? dto.nisn : existing.nisn;
    const nextNik = dto.nik !== undefined ? dto.nik : existing.nik;

    await this.ensureUniqueIdentifiers(
      {
        nis: nextNis !== existing.nis ? nextNis : undefined,
        nisn: nextNisn !== existing.nisn ? nextNisn : undefined,
        nik: nextNik !== existing.nik ? nextNik : undefined,
      },
      existing.id,
    );

    // Tangani pembaruan kelas/rombel jika dikirim atau status berubah ke Aktif
    let kelasUpdatePlan: {
      tahunPelajaranId: string;
      tahunNama: string;
      kelasId: string | null;
      kelasNama: string | null;
    } | null = null;

    const wantsKelasChange =
      dto.kelas_id !== undefined || dto.tahun_pelajaran_id !== undefined;

    if (wantsKelasChange) {
      let targetKelas: {
        id: string;
        namaRombel: string;
        aktif: boolean;
        tahunPelajaranId: string;
        tahunPelajaran: { id: string; nama: string; status: string };
      } | null = null;

      if (dto.kelas_id) {
        targetKelas = await this.prisma.kelas.findUnique({
          where: { id: dto.kelas_id },
          include: {
            tahunPelajaran: { select: { id: true, nama: true, status: true } },
          },
        });
        if (!targetKelas) {
          throw new NotFoundException('Kelas/rombel yang dipilih tidak ditemukan.');
        }
        if (!targetKelas.aktif) {
          throw new BadRequestException(
            `Kelas "${targetKelas.namaRombel}" sudah dinonaktifkan.`,
          );
        }
      }

      let targetTahun: { id: string; nama: string; status: string } | null = null;
      if (dto.tahun_pelajaran_id) {
        targetTahun = await this.prisma.tahunPelajaran.findUnique({
          where: { id: dto.tahun_pelajaran_id },
          select: { id: true, nama: true, status: true },
        });
        if (!targetTahun) {
          throw new NotFoundException('Tahun pelajaran yang dipilih tidak ditemukan.');
        }
        if (targetKelas && targetKelas.tahunPelajaranId !== targetTahun.id) {
          throw new BadRequestException(
            'Kelas/rombel yang dipilih tidak termasuk dalam tahun pelajaran yang dipilih.',
          );
        }
      } else if (targetKelas) {
        targetTahun = targetKelas.tahunPelajaran;
      } else {
        targetTahun = await this.prisma.tahunPelajaran.findFirst({
          where: { status: 'Berjalan' },
          select: { id: true, nama: true, status: true },
        });
      }

      if (!targetTahun) {
        throw new BadRequestException(
          'Tahun pelajaran tujuan penempatan kelas tidak ditemukan.',
        );
      }

      if (targetTahun.status === 'Ditutup') {
        throw new ConflictException(
          `Tahun pelajaran ${targetTahun.nama} berstatus Ditutup. Admin harus membukanya sebagai Aktif-koreksi sebelum mengubah penempatan kelas.`,
        );
      }

      if (nextStatus === 'Aktif' && !targetKelas) {
        throw new BadRequestException(
          'Siswa berstatus Aktif wajib memiliki kelas/rombel pada tahun pelajaran tersebut.',
        );
      }

      kelasUpdatePlan = {
        tahunPelajaranId: targetTahun.id,
        tahunNama: targetTahun.nama,
        kelasId: targetKelas?.id ?? null,
        kelasNama: targetKelas?.namaRombel ?? null,
      };
    } else if (nextStatus === 'Aktif' && existing.status === 'Terdaftar') {
      // Pastikan sudah punya kelas jika diaktifkan dari Terdaftar tanpa mengirim kelas_id baru
      const hasPlacedClass = existing.keanggotaanKelas.some(
        (k) => k.kelasId !== null && k.tahunPelajaran.status === 'Berjalan',
      );
      if (!hasPlacedClass) {
        throw new BadRequestException(
          'Pilih kelas/rombel terlebih dahulu sebelum mengubah status siswa dari Terdaftar menjadi Aktif.',
        );
      }
    }

    const siswaUpdateData: Prisma.SiswaUpdateInput = {
      nis: nextNis,
      nisn: nextNisn,
      nik: nextNik,
      namaLengkap: dto.nama_lengkap ?? existing.namaLengkap,
      namaPanggilan:
        dto.nama_panggilan !== undefined
          ? dto.nama_panggilan
          : existing.namaPanggilan,
      jenisKelamin: dto.jenis_kelamin ?? existing.jenisKelamin,
      tempatLahir: dto.tempat_lahir ?? existing.tempatLahir,
      tanggalLahir,
      agama: dto.agama !== undefined ? dto.agama : existing.agama,
      kewarganegaraan:
        dto.kewarganegaraan !== undefined
          ? dto.kewarganegaraan ?? 'WNI'
          : existing.kewarganegaraan,
      noKk: dto.no_kk !== undefined ? dto.no_kk : existing.noKk,
      noAktaLahir:
        dto.no_akta_lahir !== undefined
          ? dto.no_akta_lahir
          : existing.noAktaLahir,
      anakKe: dto.anak_ke !== undefined ? dto.anak_ke : existing.anakKe,
      jumlahSaudaraKandung:
        dto.jumlah_saudara_kandung !== undefined
          ? dto.jumlah_saudara_kandung
          : existing.jumlahSaudaraKandung,
      kebutuhanKhusus:
        dto.kebutuhan_khusus !== undefined
          ? dto.kebutuhan_khusus
          : existing.kebutuhanKhusus,
      alamat: dto.alamat !== undefined ? dto.alamat : existing.alamat,
      rt: dto.rt !== undefined ? dto.rt : existing.rt,
      rw: dto.rw !== undefined ? dto.rw : existing.rw,
      desaKelurahan:
        dto.desa_kelurahan !== undefined
          ? dto.desa_kelurahan
          : existing.desaKelurahan,
      kecamatan: dto.kecamatan !== undefined ? dto.kecamatan : existing.kecamatan,
      kabupatenKota:
        dto.kabupaten_kota !== undefined
          ? dto.kabupaten_kota
          : existing.kabupatenKota,
      provinsi: dto.provinsi !== undefined ? dto.provinsi : existing.provinsi,
      kodePos: dto.kode_pos !== undefined ? dto.kode_pos : existing.kodePos,
      hpSiswa: dto.hp_siswa !== undefined ? dto.hp_siswa : existing.hpSiswa,
      tanggalDiterima,
      kelasSaatDiterima: dto.kelas_saat_diterima ?? existing.kelasSaatDiterima,
      sekolahAsal:
        dto.sekolah_asal !== undefined ? dto.sekolah_asal : existing.sekolahAsal,
      noDokumenAsal:
        dto.no_dokumen_asal !== undefined
          ? dto.no_dokumen_asal
          : existing.noDokumenAsal,
      status: nextStatus,
      updatedBy: { connect: { id: user.id } },
    };

    // Hitung daftar field yang berubah untuk log aktivitas (PRD 6.5)
    const berubah: string[] = [];
    const checkDiff = (label: string, before: unknown, after: unknown) => {
      if ((before ?? null) !== (after ?? null)) {
        berubah.push(label);
      }
    };

    checkDiff('nis', existing.nis, nextNis);
    checkDiff('nisn', existing.nisn, nextNisn);
    checkDiff('nik', existing.nik, nextNik);
    checkDiff('nama_lengkap', existing.namaLengkap, siswaUpdateData.namaLengkap);
    checkDiff('nama_panggilan', existing.namaPanggilan, siswaUpdateData.namaPanggilan);
    checkDiff('jenis_kelamin', existing.jenisKelamin, siswaUpdateData.jenisKelamin);
    checkDiff('tempat_lahir', existing.tempatLahir, siswaUpdateData.tempatLahir);
    checkDiff(
      'tanggal_lahir',
      formatDateOnlyIso(existing.tanggalLahir),
      nextTanggalLahirStr,
    );
    checkDiff('agama', existing.agama, siswaUpdateData.agama);
    checkDiff('kewarganegaraan', existing.kewarganegaraan, siswaUpdateData.kewarganegaraan);
    checkDiff('no_kk', existing.noKk, siswaUpdateData.noKk);
    checkDiff('no_akta_lahir', existing.noAktaLahir, siswaUpdateData.noAktaLahir);
    checkDiff('anak_ke', existing.anakKe, siswaUpdateData.anakKe);
    checkDiff(
      'jumlah_saudara_kandung',
      existing.jumlahSaudaraKandung,
      siswaUpdateData.jumlahSaudaraKandung,
    );
    checkDiff('kebutuhan_khusus', existing.kebutuhanKhusus, siswaUpdateData.kebutuhanKhusus);
    checkDiff('alamat', existing.alamat, siswaUpdateData.alamat);
    checkDiff('rt', existing.rt, siswaUpdateData.rt);
    checkDiff('rw', existing.rw, siswaUpdateData.rw);
    checkDiff('desa_kelurahan', existing.desaKelurahan, siswaUpdateData.desaKelurahan);
    checkDiff('kecamatan', existing.kecamatan, siswaUpdateData.kecamatan);
    checkDiff('kabupaten_kota', existing.kabupatenKota, siswaUpdateData.kabupatenKota);
    checkDiff('provinsi', existing.provinsi, siswaUpdateData.provinsi);
    checkDiff('kode_pos', existing.kodePos, siswaUpdateData.kodePos);
    checkDiff('hp_siswa', existing.hpSiswa, siswaUpdateData.hpSiswa);
    checkDiff(
      'tanggal_diterima',
      formatDateOnlyIso(existing.tanggalDiterima),
      nextTanggalDiterimaStr,
    );
    checkDiff(
      'kelas_saat_diterima',
      existing.kelasSaatDiterima,
      siswaUpdateData.kelasSaatDiterima,
    );
    checkDiff('sekolah_asal', existing.sekolahAsal, siswaUpdateData.sekolahAsal);
    checkDiff('no_dokumen_asal', existing.noDokumenAsal, siswaUpdateData.noDokumenAsal);
    checkDiff('status', existing.status, nextStatus);

    const ortuExisting = existing.orangTuaWali;
    const ortuInput = dto.orang_tua_wali;
    const ortuNext = ortuInput
      ? {
          ayahNama:
            ortuInput.ayah_nama !== undefined
              ? ortuInput.ayah_nama
              : (ortuExisting?.ayahNama ?? null),
          ayahPendidikan:
            ortuInput.ayah_pendidikan !== undefined
              ? ortuInput.ayah_pendidikan
              : (ortuExisting?.ayahPendidikan ?? null),
          ayahPekerjaan:
            ortuInput.ayah_pekerjaan !== undefined
              ? ortuInput.ayah_pekerjaan
              : (ortuExisting?.ayahPekerjaan ?? null),
          ayahPenghasilan:
            ortuInput.ayah_penghasilan !== undefined
              ? ortuInput.ayah_penghasilan
              : (ortuExisting?.ayahPenghasilan ?? null),
          ayahNik:
            ortuInput.ayah_nik !== undefined
              ? ortuInput.ayah_nik
              : (ortuExisting?.ayahNik ?? null),
          ibuNama:
            ortuInput.ibu_nama !== undefined
              ? ortuInput.ibu_nama
              : (ortuExisting?.ibuNama ?? null),
          ibuPendidikan:
            ortuInput.ibu_pendidikan !== undefined
              ? ortuInput.ibu_pendidikan
              : (ortuExisting?.ibuPendidikan ?? null),
          ibuPekerjaan:
            ortuInput.ibu_pekerjaan !== undefined
              ? ortuInput.ibu_pekerjaan
              : (ortuExisting?.ibuPekerjaan ?? null),
          ibuPenghasilan:
            ortuInput.ibu_penghasilan !== undefined
              ? ortuInput.ibu_penghasilan
              : (ortuExisting?.ibuPenghasilan ?? null),
          ibuNik:
            ortuInput.ibu_nik !== undefined
              ? ortuInput.ibu_nik
              : (ortuExisting?.ibuNik ?? null),
          waliNama:
            ortuInput.wali_nama !== undefined
              ? ortuInput.wali_nama
              : (ortuExisting?.waliNama ?? null),
          waliPendidikan:
            ortuInput.wali_pendidikan !== undefined
              ? ortuInput.wali_pendidikan
              : (ortuExisting?.waliPendidikan ?? null),
          waliPekerjaan:
            ortuInput.wali_pekerjaan !== undefined
              ? ortuInput.wali_pekerjaan
              : (ortuExisting?.waliPekerjaan ?? null),
          waliPenghasilan:
            ortuInput.wali_penghasilan !== undefined
              ? ortuInput.wali_penghasilan
              : (ortuExisting?.waliPenghasilan ?? null),
          waliNik:
            ortuInput.wali_nik !== undefined
              ? ortuInput.wali_nik
              : (ortuExisting?.waliNik ?? null),
          hpOrangTua:
            ortuInput.hp_orang_tua !== undefined
              ? ortuInput.hp_orang_tua
              : (ortuExisting?.hpOrangTua ?? null),
          alamatOrangTua:
            ortuInput.alamat_orang_tua !== undefined
              ? ortuInput.alamat_orang_tua
              : (ortuExisting?.alamatOrangTua ?? null),
        }
      : null;

    if (ortuNext) {
      checkDiff('ayah_nama', ortuExisting?.ayahNama, ortuNext.ayahNama);
      checkDiff('ayah_pendidikan', ortuExisting?.ayahPendidikan, ortuNext.ayahPendidikan);
      checkDiff('ayah_pekerjaan', ortuExisting?.ayahPekerjaan, ortuNext.ayahPekerjaan);
      checkDiff('ayah_penghasilan', ortuExisting?.ayahPenghasilan, ortuNext.ayahPenghasilan);
      checkDiff('ayah_nik', ortuExisting?.ayahNik, ortuNext.ayahNik);
      checkDiff('ibu_nama', ortuExisting?.ibuNama, ortuNext.ibuNama);
      checkDiff('ibu_pendidikan', ortuExisting?.ibuPendidikan, ortuNext.ibuPendidikan);
      checkDiff('ibu_pekerjaan', ortuExisting?.ibuPekerjaan, ortuNext.ibuPekerjaan);
      checkDiff('ibu_penghasilan', ortuExisting?.ibuPenghasilan, ortuNext.ibuPenghasilan);
      checkDiff('ibu_nik', ortuExisting?.ibuNik, ortuNext.ibuNik);
      checkDiff('wali_nama', ortuExisting?.waliNama, ortuNext.waliNama);
      checkDiff('wali_pendidikan', ortuExisting?.waliPendidikan, ortuNext.waliPendidikan);
      checkDiff('wali_pekerjaan', ortuExisting?.waliPekerjaan, ortuNext.waliPekerjaan);
      checkDiff('wali_penghasilan', ortuExisting?.waliPenghasilan, ortuNext.waliPenghasilan);
      checkDiff('wali_nik', ortuExisting?.waliNik, ortuNext.waliNik);
      checkDiff('hp_orang_tua', ortuExisting?.hpOrangTua, ortuNext.hpOrangTua);
      checkDiff('alamat_orang_tua', ortuExisting?.alamatOrangTua, ortuNext.alamatOrangTua);
    }

    if (kelasUpdatePlan) {
      const prevMembership = existing.keanggotaanKelas.find(
        (k) => k.tahunPelajaranId === kelasUpdatePlan.tahunPelajaranId,
      );
      if ((prevMembership?.kelasId ?? null) !== kelasUpdatePlan.kelasId) {
        berubah.push(`kelas(${kelasUpdatePlan.tahunNama})`);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.siswa.update({
        where: { id: existing.id },
        data: siswaUpdateData,
      });

      if (ortuNext) {
        await tx.orangTuaWali.upsert({
          where: { siswaId: existing.id },
          create: {
            siswaId: existing.id,
            ...ortuNext,
          },
          update: ortuNext,
        });
      }

      if (kelasUpdatePlan) {
        await tx.keanggotaanKelas.upsert({
          where: {
            siswaId_tahunPelajaranId: {
              siswaId: existing.id,
              tahunPelajaranId: kelasUpdatePlan.tahunPelajaranId,
            },
          },
          create: {
            siswaId: existing.id,
            tahunPelajaranId: kelasUpdatePlan.tahunPelajaranId,
            kelasId: kelasUpdatePlan.kelasId,
            statusKeanggotaan: 'aktif',
            createdById: user.id,
          },
          update: {
            kelasId: kelasUpdatePlan.kelasId,
          },
        });
      }

      const ringkasan =
        berubah.length > 0
          ? `${user.peran} "${user.username}" mengubah data siswa "${String(siswaUpdateData.namaLengkap)}" (NIS: ${nextNis}). Field berubah: ${berubah.join(', ')}.`
          : `${user.peran} "${user.username}" menyimpan data siswa "${String(siswaUpdateData.namaLengkap)}" (NIS: ${nextNis}) tanpa perubahan field.`;

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'ubah_siswa',
          objek: 'siswa',
          objekId: existing.id,
          ringkasan,
        },
        tx,
      );
    });

    return this.findById(user, existing.id);
  }

  async arsip(user: AuthUser, id: string, dto: ArsipSiswaDto) {
    const existing = await this.prisma.siswa.findUnique({
      where: { id },
      select: { id: true, nis: true, namaLengkap: true, diarsipkan: true },
    });

    if (!existing) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }

    if (existing.diarsipkan) {
      throw new ConflictException('Data siswa ini sudah berstatus arsip.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.siswa.update({
        where: { id: existing.id },
        data: {
          diarsipkan: true,
          alasanArsip: dto.alasan,
          diarsipkanPada: new Date(),
          diarsipkanOlehId: user.id,
          updatedById: user.id,
        },
      });

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'arsip_siswa',
          objek: 'siswa',
          objekId: existing.id,
          ringkasan: `Admin "${user.username}" mengarsipkan siswa "${existing.namaLengkap}" (NIS: ${existing.nis}). Alasan: ${dto.alasan}`,
        },
        tx,
      );
    });

    return this.findById(user, existing.id);
  }

  private detectImageType(buffer: Buffer): 'jpeg' | 'png' | null {
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return 'jpeg';
    }
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return 'png';
    }
    return null;
  }

  async uploadFoto(
    user: AuthUser,
    id: string,
    file?: Express.Multer.File,
  ) {
    const existing = await this.prisma.siswa.findUnique({
      where: { id },
      select: {
        id: true,
        nis: true,
        namaLengkap: true,
        status: true,
        diarsipkan: true,
        fotoPath: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }

    if (!this.dapatDiubahOleh(user, existing)) {
      throw new ForbiddenException(
        'Foto siswa yang sudah pindah, lulus, keluar, atau diarsipkan hanya boleh diubah oleh Admin.',
      );
    }

    if (!file) {
      throw new BadRequestException('Berkas foto siswa wajib diunggah.');
    }

    if (!file.buffer || file.size <= 0) {
      throw new BadRequestException('Berkas foto kosong atau tidak dapat dibaca.');
    }

    if (file.size > MAX_FOTO_SIZE_BYTES) {
      throw new BadRequestException('Ukuran berkas foto maksimal 2 MB.');
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_FOTO_EXTENSIONS.has(ext)) {
      throw new BadRequestException(
        'Ekstensi berkas foto harus .jpg, .jpeg, atau .png.',
      );
    }

    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_FOTO_MIMES.has(mime)) {
      throw new BadRequestException(
        'Format MIME berkas foto tidak didukung. Gunakan berkas JPG atau PNG.',
      );
    }

    const detected = this.detectImageType(file.buffer);
    if (!detected) {
      throw new BadRequestException(
        'Isi berkas bukan gambar JPG atau PNG yang sah.',
      );
    }

    if (
      (detected === 'jpeg' && (mime !== 'image/jpeg' || ext === '.png')) ||
      (detected === 'png' && (mime !== 'image/png' || ext !== '.png'))
    ) {
      throw new BadRequestException(
        'Ekstensi, tipe MIME, dan isi berkas foto tidak cocok. Gunakan berkas JPG atau PNG yang valid.',
      );
    }

    const finalExt = detected === 'png' ? '.png' : '.jpg';
    const uuidFileName = `${randomUUID()}${finalExt}`;
    const fotoDir = this.getFotoStorageDir();
    await fs.mkdir(fotoDir, { recursive: true });

    const targetPath = path.join(fotoDir, uuidFileName);
    await fs.writeFile(targetPath, file.buffer);

    const relativeFotoPath = `foto/${uuidFileName}`;

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.siswa.update({
          where: { id: existing.id },
          data: {
            fotoPath: relativeFotoPath,
            updatedById: user.id,
          },
        });

        await this.logAktivitas.catat(
          {
            penggunaId: user.id,
            aksi: 'ubah_siswa',
            objek: 'siswa',
            objekId: existing.id,
            ringkasan: `${user.peran} "${user.username}" mengunggah foto siswa "${existing.namaLengkap}" (NIS: ${existing.nis}, berkas: ${uuidFileName}).`,
          },
          tx,
        );
      });

      if (existing.fotoPath && existing.fotoPath !== relativeFotoPath) {
        const oldName = path.basename(existing.fotoPath);
        const oldPath = path.join(fotoDir, oldName);
        await fs.unlink(oldPath).catch(() => undefined);
      }

      return this.findById(user, existing.id);
    } catch (err) {
      await fs.unlink(targetPath).catch(() => undefined);
      throw err;
    }
  }

  async getFotoFile(id: string): Promise<{ buffer: Buffer; contentType: string }> {
    const siswa = await this.prisma.siswa.findUnique({
      where: { id },
      select: { id: true, fotoPath: true },
    });

    if (!siswa) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }

    if (!siswa.fotoPath) {
      throw new NotFoundException('Foto siswa belum diunggah.');
    }

    const fotoDir = this.getFotoStorageDir();
    const safeFileName = path.basename(siswa.fotoPath);
    const fullPath = path.resolve(fotoDir, safeFileName);
    if (!fullPath.startsWith(fotoDir)) {
      throw new NotFoundException('Berkas foto tidak ditemukan.');
    }

    try {
      const buffer = await fs.readFile(fullPath);
      const ext = path.extname(safeFileName).toLowerCase();
      const contentType = ext === '.png' ? 'image/png' : 'image/jpeg';
      return { buffer, contentType };
    } catch {
      throw new NotFoundException(
        'Berkas foto siswa tidak ditemukan di penyimpanan server.',
      );
    }
  }

  async getRiwayat(id: string) {
    const record = await this.prisma.siswa.findUnique({
      where: { id },
      select: {
        id: true,
        nis: true,
        namaLengkap: true,
        status: true,
        diarsipkan: true,
        keanggotaanKelas: {
          include: {
            tahunPelajaran: { select: { id: true, nama: true, status: true } },
            kelas: { select: { id: true, namaRombel: true, tingkat: true, aktif: true } },
            createdBy: { select: { id: true, nama: true } },
          },
          orderBy: [{ tahunPelajaran: { nama: 'asc' } }, { createdAt: 'asc' }],
        },
        peristiwa: {
          include: {
            tahunAsal: { select: { id: true, nama: true } },
            kelasAsal: { select: { id: true, namaRombel: true, tingkat: true } },
            tahunTujuan: { select: { id: true, nama: true } },
            kelasTujuan: { select: { id: true, namaRombel: true, tingkat: true } },
            createdBy: { select: { id: true, nama: true } },
          },
          orderBy: [{ tanggal: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }

    return {
      siswa: {
        id: record.id,
        nis: record.nis,
        nama_lengkap: record.namaLengkap,
        status: record.status,
        diarsipkan: record.diarsipkan,
      },
      riwayat_kelas: record.keanggotaanKelas.map((k) => this.formatKeanggotaan(k)),
      riwayat_peristiwa: record.peristiwa.map((p) => this.formatPeristiwa(p)),
    };
  }

  async createPeristiwa(user: AuthUser, id: string, dto: CreatePeristiwaDto) {
    const existing = await this.prisma.siswa.findUnique({
      where: { id },
      include: {
        keanggotaanKelas: {
          include: {
            tahunPelajaran: { select: { id: true, nama: true, status: true } },
            kelas: { select: { id: true, namaRombel: true } },
          },
          orderBy: [{ tahunPelajaran: { nama: 'desc' } }, { createdAt: 'desc' }],
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }

    if (existing.diarsipkan) {
      throw new ConflictException(
        'Tidak dapat mencatat mutasi atau perubahan status pada siswa yang sudah diarsipkan.',
      );
    }

    if (STATUS_SISWA_KELUAR_SET.has(existing.status) && user.peran !== 'Admin') {
      throw new ForbiddenException(
        'Siswa yang sudah berstatus pindah, lulus, atau keluar hanya boleh diubah statusnya oleh Admin.',
      );
    }

    const tanggalDate = parseDateOnlyUtc(dto.tanggal);
    if (!tanggalDate) {
      throw new BadRequestException(
        'Tanggal peristiwa bukan tanggal kalender yang valid.',
      );
    }

    const tanggalLahirStr = formatDateOnlyIso(existing.tanggalLahir)!;
    if (dto.tanggal < tanggalLahirStr) {
      throw new BadRequestException(
        'Tanggal peristiwa tidak boleh lebih awal dari tanggal lahir siswa.',
      );
    }

    // Validasi spesifik sesuai jenis peristiwa (PRD 6.7 & 15.6)
    let kelasTujuan: {
      id: string;
      namaRombel: string;
      aktif: boolean;
      tahunPelajaranId: string;
      tahunPelajaran: { id: string; nama: string; status: string };
    } | null = null;

    if (dto.jenis === 'mutasi_keluar') {
      if (!dto.sekolah_terkait?.trim()) {
        throw new BadRequestException(
          'Sekolah tujuan wajib diisi untuk mutasi keluar / status Pindah.',
        );
      }
    } else if (dto.jenis === 'keluar') {
      if (!dto.keterangan?.trim()) {
        throw new BadRequestException(
          'Alasan atau dasar pencatatan wajib diisi untuk status Keluar.',
        );
      }
    } else if (dto.jenis === 'mutasi_masuk') {
      if (!dto.sekolah_terkait?.trim()) {
        throw new BadRequestException(
          'Sekolah asal wajib diisi untuk peristiwa mutasi masuk.',
        );
      }
      if (!dto.kelas_tujuan_id) {
        throw new BadRequestException(
          'Kelas penempatan wajib dipilih untuk peristiwa mutasi masuk.',
        );
      }
      kelasTujuan = await this.prisma.kelas.findUnique({
        where: { id: dto.kelas_tujuan_id },
        include: {
          tahunPelajaran: { select: { id: true, nama: true, status: true } },
        },
      });
      if (!kelasTujuan) {
        throw new NotFoundException('Kelas penempatan yang dipilih tidak ditemukan.');
      }
      if (!kelasTujuan.aktif) {
        throw new BadRequestException(
          `Kelas "${kelasTujuan.namaRombel}" sudah dinonaktifkan.`,
        );
      }
      if (kelasTujuan.tahunPelajaran.status === 'Ditutup') {
        throw new ConflictException(
          `Tahun pelajaran ${kelasTujuan.tahunPelajaran.nama} berstatus Ditutup. Admin perlu membukanya sebagai Aktif-koreksi terlebih dahulu.`,
        );
      }
    }

    const activeMembership =
      existing.keanggotaanKelas.find(
        (k) => k.tahunPelajaran.status === 'Berjalan' && k.statusKeanggotaan === 'aktif',
      ) ??
      existing.keanggotaanKelas.find((k) => k.statusKeanggotaan === 'aktif') ??
      null;

    const statusSiswaBaru =
      dto.jenis === 'mutasi_keluar'
        ? 'Pindah'
        : dto.jenis === 'keluar'
          ? 'Keluar'
          : dto.jenis === 'lulus'
            ? 'Lulus'
            : 'Aktif';

    const statusKeanggotaanBaru =
      dto.jenis === 'mutasi_keluar'
        ? 'pindah'
        : dto.jenis === 'keluar'
          ? 'keluar'
          : dto.jenis === 'lulus'
            ? 'lulus'
            : 'aktif';

    const createdPeristiwa = await this.prisma.$transaction(async (tx) => {
      await tx.siswa.update({
        where: { id: existing.id },
        data: {
          status: statusSiswaBaru,
          updatedById: user.id,
        },
      });

      if (dto.jenis === 'mutasi_masuk' && kelasTujuan) {
        await tx.keanggotaanKelas.upsert({
          where: {
            siswaId_tahunPelajaranId: {
              siswaId: existing.id,
              tahunPelajaranId: kelasTujuan.tahunPelajaranId,
            },
          },
          create: {
            siswaId: existing.id,
            tahunPelajaranId: kelasTujuan.tahunPelajaranId,
            kelasId: kelasTujuan.id,
            statusKeanggotaan: 'aktif',
            createdById: user.id,
          },
          update: {
            kelasId: kelasTujuan.id,
            statusKeanggotaan: 'aktif',
          },
        });
      } else if (activeMembership) {
        await tx.keanggotaanKelas.update({
          where: { id: activeMembership.id },
          data: {
            statusKeanggotaan: statusKeanggotaanBaru,
          },
        });
      }

      const peristiwa = await tx.peristiwaSiswa.create({
        data: {
          siswaId: existing.id,
          jenis: dto.jenis,
          tanggal: tanggalDate,
          keterangan: dto.keterangan ?? null,
          nomorSurat: dto.nomor_surat ?? null,
          sekolahTerkait: dto.sekolah_terkait ?? null,
          tahunAsalId:
            dto.jenis === 'mutasi_masuk'
              ? null
              : (activeMembership?.tahunPelajaranId ?? null),
          kelasAsalId:
            dto.jenis === 'mutasi_masuk'
              ? null
              : (activeMembership?.kelasId ?? null),
          tahunTujuanId:
            dto.jenis === 'mutasi_masuk'
              ? (kelasTujuan?.tahunPelajaranId ?? null)
              : null,
          kelasTujuanId:
            dto.jenis === 'mutasi_masuk' ? (kelasTujuan?.id ?? null) : null,
          createdById: user.id,
        },
        include: {
          tahunAsal: { select: { id: true, nama: true } },
          kelasAsal: { select: { id: true, namaRombel: true, tingkat: true } },
          tahunTujuan: { select: { id: true, nama: true } },
          kelasTujuan: { select: { id: true, namaRombel: true, tingkat: true } },
          createdBy: { select: { id: true, nama: true } },
        },
      });

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'catat_mutasi',
          objek: 'siswa',
          objekId: existing.id,
          ringkasan: `${user.peran} "${user.username}" mencatat peristiwa "${dto.jenis}" (status -> ${statusSiswaBaru}) untuk siswa "${existing.namaLengkap}" (NIS: ${existing.nis}) tanggal ${formatTanggalIndonesia(tanggalDate)}.`,
        },
        tx,
      );

      return peristiwa;
    });

    const detail = await this.findById(user, existing.id);
    return {
      peristiwa: this.formatPeristiwa(createdPeristiwa),
      siswa: detail,
    };
  }
}
