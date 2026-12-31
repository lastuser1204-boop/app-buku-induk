import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { parseDateOnlyUtc } from '../siswa/siswa.constants';
import { ListLogAktivitasQueryDto } from './dto/list-log-aktivitas-query.dto';

export interface CatatLogInput {
  penggunaId?: string | null;
  aksi: string;
  objek?: string | null;
  objekId?: string | null;
  ringkasan: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const AKSI_INTI_DEFAULT = [
  'login_berhasil',
  'login_gagal',
  'logout',
  'ganti_password',
  'setup_admin_awal',
  'pulihkan_admin',
  'tambah_siswa',
  'ubah_siswa',
  'arsip_siswa',
  'catat_mutasi',
  'impor',
  'naik_kelas',
  'batal_naik_kelas',
  'ekspor',
  'ubah_pengguna',
  'ubah_profil_sekolah',
  'buat_tahun_pelajaran',
  'ubah_tahun_pelajaran',
  'ubah_status_tahun_pelajaran',
  'buat_kelas',
  'ubah_kelas',
  'nonaktifkan_kelas',
  'unggah_rapor',
  'ganti_rapor',
  'hapus_rapor',
];

@Injectable()
export class LogAktivitasService {
  constructor(private readonly prisma: PrismaService) {}

  async catat(input: CatatLogInput, tx?: Prisma.TransactionClient): Promise<void> {
    const db = tx ?? this.prisma;
    await db.logAktivitas.create({
      data: {
        penggunaId: input.penggunaId ?? null,
        aksi: input.aksi,
        objek: input.objek ?? null,
        objekId: input.objekId ? input.objekId.slice(0, 50) : null,
        ringkasan: input.ringkasan,
      },
    });
  }

  async list(query: ListLogAktivitasQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.page_size ?? 25;
    const andConditions: Prisma.LogAktivitasWhereInput[] = [];

    if (query.aksi) {
      andConditions.push({ aksi: query.aksi });
    }

    if (query.pengguna_id === 'tidak_dikenal') {
      andConditions.push({ penggunaId: null });
    } else if (query.pengguna_id) {
      if (!UUID_REGEX.test(query.pengguna_id)) {
        throw new BadRequestException('Format pengguna_id tidak valid.');
      }
      andConditions.push({ penggunaId: query.pengguna_id });
    }

    if (query.tanggal_mulai && !parseDateOnlyUtc(query.tanggal_mulai)) {
      throw new BadRequestException('Tanggal mulai bukan tanggal kalender yang valid.');
    }
    if (query.tanggal_selesai && !parseDateOnlyUtc(query.tanggal_selesai)) {
      throw new BadRequestException('Tanggal selesai bukan tanggal kalender yang valid.');
    }
    if (
      query.tanggal_mulai &&
      query.tanggal_selesai &&
      query.tanggal_mulai > query.tanggal_selesai
    ) {
      throw new BadRequestException(
        'Tanggal mulai tidak boleh lebih besar dari tanggal selesai.',
      );
    }

    if (query.tanggal_mulai || query.tanggal_selesai) {
      const waktuFilter: Prisma.DateTimeFilter = {};
      if (query.tanggal_mulai) {
        waktuFilter.gte = new Date(`${query.tanggal_mulai}T00:00:00.000+07:00`);
      }
      if (query.tanggal_selesai) {
        waktuFilter.lte = new Date(`${query.tanggal_selesai}T23:59:59.999+07:00`);
      }
      andConditions.push({ waktu: waktuFilter });
    }

    if (query.q) {
      andConditions.push({
        OR: [
          { ringkasan: { contains: query.q, mode: 'insensitive' } },
          { aksi: { contains: query.q, mode: 'insensitive' } },
          { objek: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.LogAktivitasWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [total, items, distinctAksiRows, penggunaList] =
      await this.prisma.$transaction([
        this.prisma.logAktivitas.count({ where }),
        this.prisma.logAktivitas.findMany({
          where,
          orderBy: [{ waktu: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: {
            pengguna: {
              select: {
                id: true,
                nama: true,
                username: true,
                peran: true,
                aktif: true,
              },
            },
          },
        }),
        this.prisma.logAktivitas.findMany({
          distinct: ['aksi'],
          select: { aksi: true },
          orderBy: { aksi: 'asc' },
        }),
        this.prisma.pengguna.findMany({
          select: {
            id: true,
            nama: true,
            username: true,
            peran: true,
            aktif: true,
          },
          orderBy: [{ nama: 'asc' }, { username: 'asc' }],
        }),
      ]);

    const aksiSet = new Set<string>(AKSI_INTI_DEFAULT);
    for (const row of distinctAksiRows) {
      aksiSet.add(row.aksi);
    }

    return {
      items: items.map((row) => ({
        id: row.id,
        waktu: row.waktu.toISOString(),
        aksi: row.aksi,
        objek: row.objek,
        objek_id: row.objekId,
        ringkasan: row.ringkasan,
        pengguna: row.pengguna,
      })),
      meta: {
        page,
        page_size: pageSize,
        total,
        total_pages: total === 0 ? 0 : Math.ceil(total / pageSize),
      },
      filter_opsi: {
        aksi: Array.from(aksiSet).sort((a, b) => a.localeCompare(b)),
        pengguna: penggunaList,
      },
    };
  }
}
