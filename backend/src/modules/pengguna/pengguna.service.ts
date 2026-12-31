import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import {
  BCRYPT_SALT_ROUNDS,
  PeranPengguna,
} from '../../common/constants/auth.constants';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import { CreatePenggunaDto } from './dto/create-pengguna.dto';
import { ResetPasswordPenggunaDto } from './dto/reset-password-pengguna.dto';
import { UpdatePenggunaDto } from './dto/update-pengguna.dto';

export interface PenggunaResponse {
  id: string;
  nama: string;
  username: string;
  peran: PeranPengguna;
  aktif: boolean;
  wajib_ganti_password: boolean;
  terkunci_sampai: string | null;
  last_activity_at: string | null;
  created_at: string;
  updated_at: string;
}

const PENGGUNA_SELECT = {
  id: true,
  nama: true,
  username: true,
  peran: true,
  aktif: true,
  wajibGantiPassword: true,
  terkunciSampai: true,
  lastActivityAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

type SelectedPengguna = Prisma.PenggunaGetPayload<{ select: typeof PENGGUNA_SELECT }>;

@Injectable()
export class PenggunaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  private formatResponse(user: SelectedPengguna): PenggunaResponse {
    return {
      id: user.id,
      nama: user.nama,
      username: user.username,
      peran: user.peran as PeranPengguna,
      aktif: user.aktif,
      wajib_ganti_password: user.wajibGantiPassword,
      terkunci_sampai: user.terkunciSampai ? user.terkunciSampai.toISOString() : null,
      last_activity_at: user.lastActivityAt ? user.lastActivityAt.toISOString() : null,
      created_at: user.createdAt.toISOString(),
      updated_at: user.updatedAt.toISOString(),
    };
  }

  async findAll(): Promise<{
    items: PenggunaResponse[];
    jumlah_admin_aktif: number;
  }> {
    const rows = await this.prisma.pengguna.findMany({
      select: PENGGUNA_SELECT,
      orderBy: [{ peran: 'asc' }, { createdAt: 'asc' }],
    });

    const jumlahAdminAktif = rows.filter(
      (row) => row.peran === 'Admin' && row.aktif,
    ).length;

    return {
      items: rows.map((row) => this.formatResponse(row)),
      jumlah_admin_aktif: jumlahAdminAktif,
    };
  }

  async createOperator(
    actor: AuthUser,
    dto: CreatePenggunaDto,
  ): Promise<PenggunaResponse> {
    const duplikat = await this.prisma.pengguna.findFirst({
      where: { username: { equals: dto.username, mode: 'insensitive' } },
      select: { id: true },
    });
    if (duplikat) {
      throw new ConflictException(`Nama pengguna "${dto.username}" sudah digunakan.`);
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const user = await tx.pengguna.create({
          data: {
            nama: dto.nama,
            username: dto.username,
            passwordHash,
            peran: 'Operator',
            aktif: true,
            wajibGantiPassword: false,
          },
          select: PENGGUNA_SELECT,
        });

        await this.logAktivitas.catat(
          {
            penggunaId: actor.id,
            aksi: 'ubah_pengguna',
            objek: 'pengguna',
            objekId: user.id,
            ringkasan: `Admin "${actor.username}" menambahkan akun Operator "${user.username}" (${user.nama}).`,
          },
          tx,
        );

        return user;
      });

      return this.formatResponse(created);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(`Nama pengguna "${dto.username}" sudah digunakan.`);
      }
      throw err;
    }
  }

  async updateNama(
    actor: AuthUser,
    id: string,
    dto: UpdatePenggunaDto,
  ): Promise<PenggunaResponse> {
    const existing = await this.prisma.pengguna.findUnique({
      where: { id },
      select: PENGGUNA_SELECT,
    });
    if (!existing) {
      throw new NotFoundException('Pengguna tidak ditemukan.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.pengguna.update({
        where: { id },
        data: { nama: dto.nama },
        select: PENGGUNA_SELECT,
      });

      await this.logAktivitas.catat(
        {
          penggunaId: actor.id,
          aksi: 'ubah_pengguna',
          objek: 'pengguna',
          objekId: user.id,
          ringkasan: `Admin "${actor.username}" mengubah nama pengguna "${user.username}" dari "${existing.nama}" menjadi "${user.nama}".`,
        },
        tx,
      );

      return user;
    });

    return this.formatResponse(updated);
  }

  async nonaktifkan(actor: AuthUser, id: string): Promise<PenggunaResponse> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const target = await tx.pengguna.findUnique({
        where: { id },
        select: PENGGUNA_SELECT,
      });
      if (!target) {
        throw new NotFoundException('Pengguna tidak ditemukan.');
      }

      if (!target.aktif) {
        throw new ConflictException(
          `Akun "${target.username}" sudah berstatus nonaktif.`,
        );
      }

      // PRD 6.13: Admin tidak dapat menonaktifkan akun Admin terakhir yang masih aktif
      if (target.peran === 'Admin') {
        const adminAktifCount = await tx.pengguna.count({
          where: { peran: 'Admin', aktif: true },
        });
        if (adminAktifCount <= 1) {
          throw new ConflictException(
            'Tidak dapat menonaktifkan akun Admin terakhir yang masih aktif.',
          );
        }
      }

      const user = await tx.pengguna.update({
        where: { id },
        data: {
          aktif: false,
          lastActivityAt: null,
        },
        select: PENGGUNA_SELECT,
      });

      await this.logAktivitas.catat(
        {
          penggunaId: actor.id,
          aksi: 'ubah_pengguna',
          objek: 'pengguna',
          objekId: user.id,
          ringkasan: `Admin "${actor.username}" menonaktifkan akun "${user.username}" (${user.peran}).`,
        },
        tx,
      );

      return user;
    });

    return this.formatResponse(updated);
  }

  async aktifkan(actor: AuthUser, id: string): Promise<PenggunaResponse> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const target = await tx.pengguna.findUnique({
        where: { id },
        select: PENGGUNA_SELECT,
      });
      if (!target) {
        throw new NotFoundException('Pengguna tidak ditemukan.');
      }

      if (target.aktif) {
        throw new ConflictException(`Akun "${target.username}" sudah berstatus aktif.`);
      }

      const user = await tx.pengguna.update({
        where: { id },
        data: {
          aktif: true,
          gagalLoginCount: 0,
          terkunciSampai: null,
        },
        select: PENGGUNA_SELECT,
      });

      await this.logAktivitas.catat(
        {
          penggunaId: actor.id,
          aksi: 'ubah_pengguna',
          objek: 'pengguna',
          objekId: user.id,
          ringkasan: `Admin "${actor.username}" mengaktifkan kembali akun "${user.username}" (${user.peran}).`,
        },
        tx,
      );

      return user;
    });

    return this.formatResponse(updated);
  }

  async resetPassword(
    actor: AuthUser,
    id: string,
    dto: ResetPasswordPenggunaDto,
  ): Promise<{ pesan: string; pengguna: PenggunaResponse }> {
    if (
      dto.konfirmasi_password !== undefined &&
      dto.password_baru !== dto.konfirmasi_password
    ) {
      throw new BadRequestException('Konfirmasi kata sandi sementara tidak cocok.');
    }

    const target = await this.prisma.pengguna.findUnique({
      where: { id },
      select: PENGGUNA_SELECT,
    });
    if (!target) {
      throw new NotFoundException('Pengguna tidak ditemukan.');
    }

    // PRD 6.1 & 6.13: Admin hanya mereset kata sandi Operator; pemulihan Admin lewat skrip server
    if (target.peran === 'Admin') {
      throw new ForbiddenException(
        'Reset kata sandi melalui antarmuka hanya diperbolehkan untuk akun Operator. Pemulihan akun Admin dilakukan melalui prosedur server.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password_baru, BCRYPT_SALT_ROUNDS);

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.pengguna.update({
        where: { id },
        data: {
          passwordHash,
          wajibGantiPassword: true,
          gagalLoginCount: 0,
          terkunciSampai: null,
          lastActivityAt: null,
        },
        select: PENGGUNA_SELECT,
      });

      await this.logAktivitas.catat(
        {
          penggunaId: actor.id,
          aksi: 'ubah_pengguna',
          objek: 'pengguna',
          objekId: user.id,
          ringkasan: `Admin "${actor.username}" mereset kata sandi Operator "${user.username}" (wajib ganti kata sandi pada login berikutnya).`,
        },
        tx,
      );

      return user;
    });

    return {
      pesan: `Kata sandi Operator "${updated.username}" berhasil direset. Pengguna wajib mengganti kata sandi pada login berikutnya.`,
      pengguna: this.formatResponse(updated),
    };
  }
}
