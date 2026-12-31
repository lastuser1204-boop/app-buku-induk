import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { CookieOptions, Request, Response } from 'express';
import {
  DEFAULT_JWT_COOKIE_NAME,
  SESSION_IDLE_TIMEOUT_MS,
} from '../constants/auth.constants';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { SKIP_PASSWORD_CHANGE_KEY } from '../decorators/skip-password-change.decorator';
import { AuthUser } from '../interfaces/auth-user.interface';

export function buildSessionCookieOptions(config: ConfigService): CookieOptions {
  return {
    httpOnly: true,
    secure: config.get<boolean>('COOKIE_SECURE', false),
    sameSite: config.get<'lax' | 'strict' | 'none'>('COOKIE_SAME_SITE', 'lax'),
    path: '/',
    maxAge: SESSION_IDLE_TIMEOUT_MS,
  };
}

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const valid = (await super.canActivate(context)) as boolean;
    if (!valid) {
      return false;
    }

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const res = context.switchToHttp().getResponse<Response>();
    const cookieName = this.config.get<string>('JWT_COOKIE_NAME', DEFAULT_JWT_COOKIE_NAME);
    const token = req.cookies?.[cookieName] as string | undefined;

    if (token) {
      res.cookie(cookieName, token, buildSessionCookieOptions(this.config));
    }

    const user = req.user;
    if (!user) {
      throw new UnauthorizedException('Sesi tidak valid. Silakan masuk kembali.');
    }

    const skipPasswordChange = this.reflector.getAllAndOverride<boolean>(
      SKIP_PASSWORD_CHANGE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (user.wajib_ganti_password && !skipPasswordChange) {
      throw new ForbiddenException({
        message: 'Anda wajib mengganti kata sandi terlebih dahulu sebelum mengakses fitur ini.',
        kode: 'WAJIB_GANTI_PASSWORD',
      });
    }

    return true;
  }

  handleRequest<TUser = AuthUser>(err: unknown, user: TUser): TUser {
    if (err instanceof Error) {
      throw err;
    }
    if (!user) {
      throw new UnauthorizedException('Sesi tidak valid atau belum login. Silakan masuk terlebih dahulu.');
    }
    return user;
  }
}
