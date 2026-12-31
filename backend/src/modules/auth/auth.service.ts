import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import {
  ACCOUNT_LOCK_DURATION_MS,
  BCRYPT_SALT_ROUNDS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  PeranPengguna,
} from '../../common/constants/auth.constants';
import { AuthUser, JwtPayload } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import { GantiPasswordDto } from './dto/ganti-password.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  async login(dto: LoginDto): Promise<{ token: string; pengguna: AuthUser }> {
    const instalasi = await this.prisma.instalasi.findUnique({ where: { id: 1 } });
    if (!instalasi?.adminAwalDibuat) {
      const jumlahAdmin = await this.prisma.pengguna.count({ where: { peran: 'Admin' } });
      if (jumlahAdmin === 0) {
        throw new ForbiddenException({
          message: 'Instalasi awal belum selesai. Silakan buat akun Admin awal terlebih dahulu.',
          kode: 'BELUM_INSTALASI',
        });
      }
    }

    const user = await this.prisma.pengguna.findUnique({
      where: { username: dto.username },
    });

    if (!user) {
      await this.logAktivitas.catat({
        penggunaId: null,
        aksi: 'login_gagal',
        objek: 'pengguna',
        ringkasan: `Login gagal: nama pengguna "${dto.username.slice(0, 50)}" tidak ditemukan.`,
      });
      throw new UnauthorizedException('Nama pengguna atau kata sandi salah.');
    }

    if (!user.aktif) {
      await this.logAktivitas.catat({
        penggunaId: user.id,
        aksi: 'login_gagal',
        objek: 'pengguna',
        objekId: user.id,
        ringkasan: `Login gagal untuk "${user.username}": akun tidak aktif.`,
      });
      throw new ForbiddenException('Akun tidak aktif. Hubungi Admin untuk mengaktifkan kembali.');
    }

    const now = new Date();
    if (user.terkunciSampai && user.terkunciSampai > now) {
      const sisaMenit = Math.max(1, Math.ceil((user.terkunciSampai.getTime() - now.getTime()) / 60000));
      await this.logAktivitas.catat({
        penggunaId: user.id,
        aksi: 'login_gagal',
        objek: 'pengguna',
        objekId: user.id,
        ringkasan: `Login gagal untuk "${user.username}": akun masih terkunci (${sisaMenit} menit tersisa).`,
      });
      throw new ForbiddenException(
        `Akun dikunci sementara karena 5 kali gagal login. Coba lagi dalam ${sisaMenit} menit.`,
      );
    }

    const cocok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!cocok) {
      // Jika masa kunci sebelumnya sudah lewat, mulai hitung ulang dari 0
      const baseCount =
        user.terkunciSampai && user.terkunciSampai <= now ? 0 : user.gagalLoginCount;
      const nextCount = baseCount + 1;
      const akanDikunci = nextCount >= MAX_FAILED_LOGIN_ATTEMPTS;
      const terkunciSampai = akanDikunci
        ? new Date(now.getTime() + ACCOUNT_LOCK_DURATION_MS)
        : null;

      await this.prisma.pengguna.update({
        where: { id: user.id },
        data: {
          gagalLoginCount: nextCount,
          terkunciSampai,
        },
      });

      await this.logAktivitas.catat({
        penggunaId: user.id,
        aksi: 'login_gagal',
        objek: 'pengguna',
        objekId: user.id,
        ringkasan: akanDikunci
          ? `Login gagal ke-${nextCount} untuk "${user.username}". Akun dikunci selama 15 menit.`
          : `Login gagal ke-${nextCount} untuk "${user.username}": kata sandi salah.`,
      });

      if (akanDikunci) {
        throw new ForbiddenException(
          'Kata sandi salah 5 kali berturut-turut. Akun dikunci selama 15 menit.',
        );
      }

      const sisaPercobaan = MAX_FAILED_LOGIN_ATTEMPTS - nextCount;
      throw new UnauthorizedException(
        `Nama pengguna atau kata sandi salah. Sisa percobaan sebelum akun dikunci: ${sisaPercobaan}.`,
      );
    }

    await this.prisma.pengguna.update({
      where: { id: user.id },
      data: {
        gagalLoginCount: 0,
        terkunciSampai: null,
        lastActivityAt: now,
      },
    });

    await this.logAktivitas.catat({
      penggunaId: user.id,
      aksi: 'login_berhasil',
      objek: 'pengguna',
      objekId: user.id,
      ringkasan: `Pengguna "${user.username}" (${user.peran}) berhasil masuk.`,
    });

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      peran: user.peran as PeranPengguna,
    };

    const token = await this.jwtService.signAsync(payload);

    return {
      token,
      pengguna: {
        id: user.id,
        nama: user.nama,
        username: user.username,
        peran: user.peran as PeranPengguna,
        aktif: user.aktif,
        wajib_ganti_password: user.wajibGantiPassword,
        last_activity_at: now,
      },
    };
  }

  async logout(user: AuthUser): Promise<{ pesan: string }> {
    await this.prisma.pengguna.update({
      where: { id: user.id },
      data: { lastActivityAt: null },
    });

    await this.logAktivitas.catat({
      penggunaId: user.id,
      aksi: 'logout',
      objek: 'pengguna',
      objekId: user.id,
      ringkasan: `Pengguna "${user.username}" keluar dari sistem.`,
    });

    return { pesan: 'Berhasil keluar dari sistem.' };
  }

  async gantiPassword(
    user: AuthUser,
    dto: GantiPasswordDto,
  ): Promise<{ pesan: string; wajib_ganti_password: false }> {
    if (
      dto.konfirmasi_password !== undefined &&
      dto.password_baru !== dto.konfirmasi_password
    ) {
      throw new BadRequestException('Konfirmasi kata sandi baru tidak cocok.');
    }

    if (dto.password_lama === dto.password_baru) {
      throw new BadRequestException('Kata sandi baru tidak boleh sama dengan kata sandi lama.');
    }

    const dbUser = await this.prisma.pengguna.findUnique({ where: { id: user.id } });
    if (!dbUser) {
      throw new UnauthorizedException('Pengguna tidak ditemukan.');
    }

    const cocok = await bcrypt.compare(dto.password_lama, dbUser.passwordHash);
    if (!cocok) {
      throw new BadRequestException('Kata sandi lama tidak sesuai.');
    }

    const passwordHash = await bcrypt.hash(dto.password_baru, BCRYPT_SALT_ROUNDS);

    await this.prisma.$transaction(async (tx) => {
      await tx.pengguna.update({
        where: { id: user.id },
        data: {
          passwordHash,
          wajibGantiPassword: false,
          lastActivityAt: new Date(),
        },
      });

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'ganti_password',
          objek: 'pengguna',
          objekId: user.id,
          ringkasan: `Pengguna "${user.username}" mengganti kata sandi.`,
        },
        tx,
      );
    });

    return {
      pesan: 'Kata sandi berhasil diperbarui.',
      wajib_ganti_password: false,
    };
  }
}
