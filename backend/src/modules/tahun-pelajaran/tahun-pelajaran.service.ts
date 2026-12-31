import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TahunPelajaran } from '@prisma/client';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import {
  CreateTahunPelajaranDto,
  StatusTahunPelajaran,
} from './dto/create-tahun-pelajaran.dto';
import { UpdateStatusTahunPelajaranDto } from './dto/update-status-tahun-pelajaran.dto';
import { UpdateTahunPelajaranDto } from './dto/update-tahun-pelajaran.dto';

export interface TahunPelajaranResponse {
  id: string;
  nama: string;
  status: StatusTahunPelajaran;
  tanggal_mulai: string | null;
  tanggal_selesai: string | null;
  jumlah_kelas: number;
  created_at: string;
  updated_at: string;
}

type TahunWithCount = TahunPelajaran & {
  _count?: { kelas: number };
};

@Injectable()
export class TahunPelajaranService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  private formatDateOnly(date: Date | null): string | null {
    return date ? date.toISOString().slice(0, 10) : null;
  }

  private formatResponse(row: TahunWithCount): TahunPelajaranResponse {
    return {
      id: row.id,
      nama: row.nama,
      status: row.status as StatusTahunPelajaran,
      tanggal_mulai: this.formatDateOnly(row.tanggalMulai),
      tanggal_selesai: this.formatDateOnly(row.tanggalSelesai),
      jumlah_kelas: row._count?.kelas ?? 0,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
    };
  }

  private validateNamaTahun(nama: string): void {
    const match = /^(\d{4})\/(\d{4})$/.exec(nama);
    if (!match) {
      throw new BadRequestException(
        'Format tahun pelajaran harus YYYY/YYYY, misalnya 2026/2027.',
      );
    }
    const tahunAwal = Number(match[1]);
    const tahunAkhir = Number(match[2]);
    if (tahunAkhir !== tahunAwal + 1) {
      throw new BadRequestException(
        'Tahun pelajaran harus berurutan satu tahun, misalnya 2026/2027.',
      );
    }
  }

  private parseDateOnly(value: string | null | undefined, label: string): Date | null {
    if (!value) {
      return null;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      throw new BadRequestException(`Format ${label} harus YYYY-MM-DD.`);
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new BadRequestException(`${label} bukan tanggal kalender yang valid.`);
    }
    return date;
  }

  private validateRentangTanggal(mulai: Date | null, selesai: Date | null): void {
    if (mulai && selesai && selesai.getTime() < mulai.getTime()) {
      throw new BadRequestException(
        'Tanggal selesai tidak boleh lebih awal daripada tanggal mulai.',
      );
    }
  }

  async findAll(): Promise<{ items: TahunPelajaranResponse[] }> {
    const rows = await this.prisma.tahunPelajaran.findMany({
      orderBy: [{ nama: 'desc' }],
      include: {
        _count: {
          select: { kelas: true },
        },
      },
    });
    return {
      items: rows.map((row) => this.formatResponse(row)),
    };
  }

  async findOne(id: string): Promise<TahunPelajaranResponse> {
    const row = await this.prisma.tahunPelajaran.findUnique({
      where: { id },
      include: {
        _count: {
          select: { kelas: true },
        },
      },
    });
    if (!row) {
      throw new NotFoundException('Tahun pelajaran tidak ditemukan.');
    }
    return this.formatResponse(row);
  }

  async create(
    user: AuthUser,
    dto: CreateTahunPelajaranDto,
  ): Promise<TahunPelajaranResponse> {
    this.validateNamaTahun(dto.nama);
    const status: StatusTahunPelajaran = dto.status ?? 'Persiapan';
    const tanggalMulai = this.parseDateOnly(dto.tanggal_mulai, 'tanggal mulai');
    const tanggalSelesai = this.parseDateOnly(dto.tanggal_selesai, 'tanggal selesai');
    this.validateRentangTanggal(tanggalMulai, tanggalSelesai);

    const duplikatNama = await this.prisma.tahunPelajaran.findUnique({
      where: { nama: dto.nama },
    });
    if (duplikatNama) {
      throw new ConflictException(`Tahun pelajaran "${dto.nama}" sudah terdaftar.`);
    }

    if (status === 'Berjalan') {
      const sedangBerjalan = await this.prisma.tahunPelajaran.findFirst({
        where: { status: 'Berjalan' },
      });
      if (sedangBerjalan) {
        throw new ConflictException(
          `Sudah ada tahun pelajaran berstatus Berjalan ("${sedangBerjalan.nama}"). Hanya satu tahun pelajaran yang boleh berstatus Berjalan.`,
        );
      }
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.tahunPelajaran.create({
          data: {
            nama: dto.nama,
            status,
            tanggalMulai,
            tanggalSelesai,
          },
          include: {
            _count: { select: { kelas: true } },
          },
        });

        await this.logAktivitas.catat(
          {
            penggunaId: user.id,
            aksi: 'buat_tahun_pelajaran',
            objek: 'tahun_pelajaran',
            objekId: row.id,
            ringkasan: `Admin "${user.username}" membuat tahun pelajaran "${row.nama}" dengan status ${row.status}.`,
          },
          tx,
        );

        return row;
      });

      return this.formatResponse(created);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(
          'Gagal menyimpan tahun pelajaran karena nama sudah ada atau sudah terdapat tahun pelajaran berstatus Berjalan.',
        );
      }
      throw err;
    }
  }

  async update(
    user: AuthUser,
    id: string,
    dto: UpdateTahunPelajaranDto,
  ): Promise<TahunPelajaranResponse> {
    const existing = await this.prisma.tahunPelajaran.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Tahun pelajaran tidak ditemukan.');
    }

    if (existing.status === 'Ditutup') {
      throw new ConflictException(
        'Tahun pelajaran berstatus Ditutup tidak dapat diubah sampai dibuka kembali sebagai Aktif-koreksi.',
      );
    }

    const nextNama = dto.nama ?? existing.nama;
    if (dto.nama !== undefined) {
      this.validateNamaTahun(dto.nama);
      if (dto.nama !== existing.nama) {
        const duplikat = await this.prisma.tahunPelajaran.findUnique({
          where: { nama: dto.nama },
        });
        if (duplikat) {
          throw new ConflictException(`Tahun pelajaran "${dto.nama}" sudah terdaftar.`);
        }
      }
    }

    const nextMulai =
      dto.tanggal_mulai !== undefined
        ? this.parseDateOnly(dto.tanggal_mulai, 'tanggal mulai')
        : existing.tanggalMulai;
    const nextSelesai =
      dto.tanggal_selesai !== undefined
        ? this.parseDateOnly(dto.tanggal_selesai, 'tanggal selesai')
        : existing.tanggalSelesai;
    this.validateRentangTanggal(nextMulai, nextSelesai);

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.tahunPelajaran.update({
        where: { id },
        data: {
          nama: nextNama,
          tanggalMulai: nextMulai,
          tanggalSelesai: nextSelesai,
        },
        include: {
          _count: { select: { kelas: true } },
        },
      });

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'ubah_tahun_pelajaran',
          objek: 'tahun_pelajaran',
          objekId: row.id,
          ringkasan: `Admin "${user.username}" memperbarui tahun pelajaran "${row.nama}".`,
        },
        tx,
      );

      return row;
    });

    return this.formatResponse(updated);
  }

  async updateStatus(
    user: AuthUser,
    id: string,
    dto: UpdateStatusTahunPelajaranDto,
  ): Promise<TahunPelajaranResponse> {
    const existing = await this.prisma.tahunPelajaran.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Tahun pelajaran tidak ditemukan.');
    }

    if (existing.status === dto.status) {
      const withCount = await this.findOne(id);
      return withCount;
    }

    // PRD 6.3 & 15.3: Tahun Ditutup harus dibuka kembali menjadi Aktif-koreksi terlebih dahulu
    if (existing.status === 'Ditutup' && dto.status !== 'Aktif-koreksi') {
      throw new ConflictException(
        'Tahun pelajaran berstatus Ditutup tidak dapat langsung diubah ke status tersebut. Buka kembali sebagai Aktif-koreksi terlebih dahulu.',
      );
    }

    // PRD 6.3: Hanya satu tahun yang boleh berstatus Berjalan
    if (dto.status === 'Berjalan') {
      const sedangBerjalan = await this.prisma.tahunPelajaran.findFirst({
        where: {
          status: 'Berjalan',
          id: { not: id },
        },
      });
      if (sedangBerjalan) {
        throw new ConflictException(
          `Tidak dapat menetapkan "${existing.nama}" sebagai Berjalan karena tahun pelajaran "${sedangBerjalan.nama}" masih berstatus Berjalan. Ubah status tahun tersebut terlebih dahulu.`,
        );
      }
    }

    // PRD 6.3: Menutup tahun ditolak jika ada proses naik kelas yang belum dikonfirmasi
    if (dto.status === 'Ditutup') {
      const belumKonfirmasi = await this.prisma.prosesNaikKelas.count({
        where: {
          status: 'pratinjau',
          OR: [{ tahunAsalId: id }, { tahunTujuanId: id }],
        },
      });
      if (belumKonfirmasi > 0) {
        throw new ConflictException(
          `Tahun pelajaran "${existing.nama}" tidak dapat ditutup karena masih ada ${belumKonfirmasi} proses naik kelas yang belum dikonfirmasi.`,
        );
      }
    }

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const row = await tx.tahunPelajaran.update({
          where: { id },
          data: { status: dto.status },
          include: {
            _count: { select: { kelas: true } },
          },
        });

        await this.logAktivitas.catat(
          {
            penggunaId: user.id,
            aksi: 'ubah_status_tahun_pelajaran',
            objek: 'tahun_pelajaran',
            objekId: row.id,
            ringkasan: `Admin "${user.username}" mengubah status tahun pelajaran "${row.nama}" dari ${existing.status} menjadi ${row.status}.`,
          },
          tx,
        );

        return row;
      });

      return this.formatResponse(updated);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(
          'Hanya satu tahun pelajaran yang boleh berstatus Berjalan.',
        );
      }
      throw err;
    }
  }
}
