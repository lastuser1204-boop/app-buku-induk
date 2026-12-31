import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import {
  DEFAULT_JWT_COOKIE_NAME,
  PeranPengguna,
  SESSION_IDLE_TIMEOUT_MS,
} from '../../../common/constants/auth.constants';
import { AuthUser, JwtPayload } from '../../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const cookieName = config.get<string>('JWT_COOKIE_NAME', DEFAULT_JWT_COOKIE_NAME);
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => {
          const token = req?.cookies?.[cookieName] as string | undefined;
          return token ?? null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.pengguna.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        nama: true,
        username: true,
        peran: true,
        aktif: true,
        wajibGantiPassword: true,
        lastActivityAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Sesi tidak valid. Silakan masuk kembali.');
    }

    if (!user.aktif) {
      throw new UnauthorizedException('Akun tidak aktif. Hubungi Admin.');
    }

    if (!user.lastActivityAt) {
      throw new UnauthorizedException('Sesi telah berakhir. Silakan masuk kembali.');
    }

    const now = new Date();
    const idleMs = now.getTime() - user.lastActivityAt.getTime();
    if (idleMs > SESSION_IDLE_TIMEOUT_MS) {
      await this.prisma.pengguna.update({
        where: { id: user.id },
        data: { lastActivityAt: null },
      });
      throw new UnauthorizedException(
        'Sesi berakhir karena tidak aktif selama 8 jam. Silakan masuk kembali.',
      );
    }

    await this.prisma.pengguna.update({
      where: { id: user.id },
      data: { lastActivityAt: now },
    });

    return {
      id: user.id,
      nama: user.nama,
      username: user.username,
      peran: user.peran as PeranPengguna,
      aktif: user.aktif,
      wajib_ganti_password: user.wajibGantiPassword,
      last_activity_at: now,
    };
  }
}
