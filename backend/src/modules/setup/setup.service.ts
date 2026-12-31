import { ConflictException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { BCRYPT_SALT_ROUNDS } from '../../common/constants/auth.constants';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import { AdminAwalDto } from './dto/admin-awal.dto';

@Injectable()
export class SetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  async getStatus(): Promise<{ admin_awal_dibuat: boolean }> {
    const instalasi = await this.prisma.instalasi.findUnique({ where: { id: 1 } });
    if (instalasi?.adminAwalDibuat) {
      return { admin_awal_dibuat: true };
    }

    // Jaga konsistensi bila Admin sudah dibuat melalui skrip server langsung
    const jumlahAdmin = await this.prisma.pengguna.count({ where: { peran: 'Admin' } });
    return { admin_awal_dibuat: jumlahAdmin > 0 };
  }

  async buatAdminAwal(dto: AdminAwalDto) {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    const hasil = await this.prisma.$transaction(async (tx) => {
      // Pastikan baris instalasi id=1 ada sebelum penguncian atomik
      await tx.$executeRaw`
        INSERT INTO "instalasi" ("id", "admin_awal_dibuat", "dibuat_pada")
        VALUES (1, false, NULL)
        ON CONFLICT ("id") DO NOTHING
      `;

      // Pastikan baris sekolah id=1 juga tersedia dalam kondisi kosong
      await tx.$executeRaw`
        INSERT INTO "sekolah" ("id", "updated_at")
        VALUES (1, CURRENT_TIMESTAMP)
        ON CONFLICT ("id") DO NOTHING
      `;

      // Kunci atomik agar instalasi tidak dapat dijalankan dua kali secara bersamaan
      const updatedRows = await tx.$queryRaw<Array<{ id: number }>>`
        UPDATE "instalasi"
        SET "admin_awal_dibuat" = true, "dibuat_pada" = CURRENT_TIMESTAMP
        WHERE "id" = 1 AND "admin_awal_dibuat" = false
        RETURNING "id"
      `;

      if (updatedRows.length === 0) {
        throw new ConflictException(
          'Admin awal sudah dibuat. Proses instalasi tidak dapat diulang.',
        );
      }

      const jumlahAdmin = await tx.pengguna.count({ where: { peran: 'Admin' } });
      if (jumlahAdmin > 0) {
        throw new ConflictException(
          'Akun Admin sudah tersedia. Proses instalasi tidak dapat diulang.',
        );
      }

      const existingUsername = await tx.pengguna.findUnique({
        where: { username: dto.username },
      });
      if (existingUsername) {
        throw new ConflictException('Nama pengguna sudah digunakan.');
      }

      const admin = await tx.pengguna.create({
        data: {
          nama: dto.nama,
          username: dto.username,
          passwordHash,
          peran: 'Admin',
          aktif: true,
          wajibGantiPassword: false,
        },
        select: {
          id: true,
          nama: true,
          username: true,
          peran: true,
          aktif: true,
          wajibGantiPassword: true,
          createdAt: true,
        },
      });

      await this.logAktivitas.catat(
        {
          penggunaId: admin.id,
          aksi: 'setup_admin_awal',
          objek: 'pengguna',
          objekId: admin.id,
          ringkasan: `Akun Admin awal "${admin.username}" berhasil dibuat pada instalasi pertama.`,
        },
        tx,
      );

      return admin;
    });

    return {
      pesan: 'Admin awal berhasil dibuat. Silakan masuk dengan akun tersebut.',
      pengguna: {
        id: hasil.id,
        nama: hasil.nama,
        username: hasil.username,
        peran: hasil.peran,
        aktif: hasil.aktif,
        wajib_ganti_password: hasil.wajibGantiPassword,
        created_at: hasil.createdAt,
      },
    };
  }
}
