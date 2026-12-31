import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Kelas, Prisma } from '@prisma/client';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import { CreateKelasDto } from './dto/create-kelas.dto';
import { ListKelasQueryDto } from './dto/list-kelas-query.dto';
import { UpdateKelasDto } from './dto/update-kelas.dto';

export interface KelasResponse {
  id: string;
  tahun_pelajaran_id: string;
  tahun_pelajaran_nama: string;
  tahun_pelajaran_status: string;
  nama_rombel: string;
  tingkat: number;
  kapasitas: number | null;
  aktif: boolean;
  jumlah_siswa: number;
  created_at: string;
  updated_at: string;
}

type KelasWithRelations = Kelas & {
  tahunPelajaran: { id: string; nama: string; status: string };
  _count: { keanggotaan: number };
};

@Injectable()
export class KelasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  private formatResponse(row: KelasWithRelations): KelasResponse {
    return {
      id: row.id,
      tahun_pelajaran_id: row.tahunPelajaranId,
      tahun_pelajaran_nama: row.tahunPelajaran.nama,
      tahun_pelajaran_status: row.tahunPelajaran.status,
      nama_rombel: row.namaRombel,
      tingkat: row.tingkat,
      kapasitas: row.kapasitas,
      aktif: row.aktif,
      jumlah_siswa: row._count.keanggotaan,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
    };
  }

  async findAll(query: ListKelasQueryDto): Promise<{
    tahun_pelajaran_id: string | null;
    tahun_pelajaran_nama: string | null;
    tahun_pelajaran_status: string | null;
    items: KelasResponse[];
  }> {
    let targetTahun: { id: string; nama: string; status: string } | null = null;

    if (query.tahun_pelajaran_id) {
      targetTahun = await this.prisma.tahunPelajaran.findUnique({
        where: { id: query.tahun_pelajaran_id },
        select: { id: true, nama: true, status: true },
      });
      if (!targetTahun) {
        throw new NotFoundException('Tahun pelajaran yang dipilih tidak ditemukan.');
      }
    } else {
      targetTahun = await this.prisma.tahunPelajaran.findFirst({
        where: { status: 'Berjalan' },
        select: { id: true, nama: true, status: true },
      });
      if (!targetTahun) {
        return {
          tahun_pelajaran_id: null,
          tahun_pelajaran_nama: null,
          tahun_pelajaran_status: null,
          items: [],
        };
      }
    }

    const rows = await this.prisma.kelas.findMany({
      where: {
        tahunPelajaranId: targetTahun.id,
        ...(query.hanya_aktif ? { aktif: true } : {}),
      },
      orderBy: [{ tingkat: 'asc' }, { namaRombel: 'asc' }],
      include: {
        tahunPelajaran: { select: { id: true, nama: true, status: true } },
        _count: { select: { keanggotaan: true } },
      },
    });

    return {
      tahun_pelajaran_id: targetTahun.id,
      tahun_pelajaran_nama: targetTahun.nama,
      tahun_pelajaran_status: targetTahun.status,
      items: rows.map((row) => this.formatResponse(row)),
    };
  }

  async create(user: AuthUser, dto: CreateKelasDto): Promise<KelasResponse> {
    const tahun = await this.prisma.tahunPelajaran.findUnique({
      where: { id: dto.tahun_pelajaran_id },
    });
    if (!tahun) {
      throw new NotFoundException('Tahun pelajaran tidak ditemukan.');
    }

    if (tahun.status === 'Ditutup') {
      throw new ConflictException(
        `Tidak dapat menambahkan kelas pada tahun pelajaran "${tahun.nama}" yang berstatus Ditutup. Buka kembali sebagai Aktif-koreksi terlebih dahulu.`,
      );
    }

    const duplikat = await this.prisma.kelas.findFirst({
      where: {
        tahunPelajaranId: dto.tahun_pelajaran_id,
        namaRombel: { equals: dto.nama_rombel, mode: 'insensitive' },
      },
    });
    if (duplikat) {
      throw new ConflictException(
        `Nama rombel "${dto.nama_rombel}" sudah ada pada tahun pelajaran ${tahun.nama}.`,
      );
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.kelas.create({
          data: {
            tahunPelajaranId: dto.tahun_pelajaran_id,
            namaRombel: dto.nama_rombel,
            tingkat: dto.tingkat,
            kapasitas: dto.kapasitas ?? null,
            aktif: true,
          },
          include: {
            tahunPelajaran: { select: { id: true, nama: true, status: true } },
            _count: { select: { keanggotaan: true } },
          },
        });

        await this.logAktivitas.catat(
          {
            penggunaId: user.id,
            aksi: 'buat_kelas',
            objek: 'kelas',
            objekId: row.id,
            ringkasan: `Admin "${user.username}" menambahkan kelas "${row.namaRombel}" (tingkat ${row.tingkat}) pada tahun pelajaran ${tahun.nama}.`,
          },
          tx,
        );

        return row;
      });

      return this.formatResponse(created);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(
          `Nama rombel "${dto.nama_rombel}" sudah ada pada tahun pelajaran ${tahun.nama}.`,
        );
      }
      throw err;
    }
  }

  async update(
    user: AuthUser,
    id: string,
    dto: UpdateKelasDto,
  ): Promise<KelasResponse> {
    const existing = await this.prisma.kelas.findUnique({
      where: { id },
      include: {
        tahunPelajaran: { select: { id: true, nama: true, status: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException('Kelas tidak ditemukan.');
    }

    if (existing.tahunPelajaran.status === 'Ditutup') {
      throw new ConflictException(
        `Kelas pada tahun pelajaran "${existing.tahunPelajaran.nama}" yang berstatus Ditutup tidak dapat diubah sebelum dibuka sebagai Aktif-koreksi.`,
      );
    }

    const nextNama = dto.nama_rombel ?? existing.namaRombel;
    if (dto.nama_rombel !== undefined) {
      const duplikat = await this.prisma.kelas.findFirst({
        where: {
          tahunPelajaranId: existing.tahunPelajaranId,
          id: { not: id },
          namaRombel: { equals: dto.nama_rombel, mode: 'insensitive' },
        },
      });
      if (duplikat) {
        throw new ConflictException(
          `Nama rombel "${dto.nama_rombel}" sudah ada pada tahun pelajaran ${existing.tahunPelajaran.nama}.`,
        );
      }
    }

    const nextTingkat = dto.tingkat ?? existing.tingkat;
    const nextKapasitas =
      dto.kapasitas !== undefined ? dto.kapasitas : existing.kapasitas;

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.kelas.update({
        where: { id },
        data: {
          namaRombel: nextNama,
          tingkat: nextTingkat,
          kapasitas: nextKapasitas,
        },
        include: {
          tahunPelajaran: { select: { id: true, nama: true, status: true } },
          _count: { select: { keanggotaan: true } },
        },
      });

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'ubah_kelas',
          objek: 'kelas',
          objekId: row.id,
          ringkasan: `Admin "${user.username}" memperbarui kelas "${row.namaRombel}" pada tahun pelajaran ${existing.tahunPelajaran.nama}.`,
        },
        tx,
      );

      return row;
    });

    return this.formatResponse(updated);
  }

  async nonaktifkan(user: AuthUser, id: string): Promise<KelasResponse> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.kelas.findUnique({
        where: { id },
        include: {
          tahunPelajaran: { select: { id: true, nama: true, status: true } },
          _count: { select: { keanggotaan: true } },
        },
      });
      if (!existing) {
        throw new NotFoundException('Kelas tidak ditemukan.');
      }

      if (existing.tahunPelajaran.status === 'Ditutup') {
        throw new ConflictException(
          `Kelas pada tahun pelajaran "${existing.tahunPelajaran.nama}" yang berstatus Ditutup tidak dapat diubah sebelum dibuka sebagai Aktif-koreksi.`,
        );
      }

      if (!existing.aktif) {
        throw new ConflictException(
          `Kelas "${existing.namaRombel}" sudah berstatus nonaktif.`,
        );
      }

      if (existing._count.keanggotaan > 0) {
        throw new ConflictException(
          `Kelas "${existing.namaRombel}" masih memiliki ${existing._count.keanggotaan} siswa sehingga tidak dapat dinonaktifkan. Nonaktifkan hanya diizinkan untuk kelas kosong.`,
        );
      }

      const row = await tx.kelas.update({
        where: { id },
        data: { aktif: false },
        include: {
          tahunPelajaran: { select: { id: true, nama: true, status: true } },
          _count: { select: { keanggotaan: true } },
        },
      });

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'nonaktifkan_kelas',
          objek: 'kelas',
          objekId: row.id,
          ringkasan: `Admin "${user.username}" menonaktifkan kelas kosong "${row.namaRombel}" pada tahun pelajaran ${existing.tahunPelajaran.nama}.`,
        },
        tx,
      );

      return row;
    });

    return this.formatResponse(updated);
  }
}
