import { Body, Controller, Get, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { DEFAULT_JWT_COOKIE_NAME } from '../../common/constants/auth.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { SkipPasswordChange } from '../../common/decorators/skip-password-change.decorator';
import { buildSessionCookieOptions } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { AuthService } from './auth.service';
import { GantiPasswordDto } from './dto/ganti-password.dto';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const { token, pengguna } = await this.authService.login(dto);
    const cookieName = this.config.get<string>('JWT_COOKIE_NAME', DEFAULT_JWT_COOKIE_NAME);
    res.cookie(cookieName, token, buildSessionCookieOptions(this.config));

    return {
      pesan: 'Berhasil masuk.',
      pengguna,
    };
  }

  @SkipPasswordChange()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response) {
    const hasil = await this.authService.logout(user);
    const cookieName = this.config.get<string>('JWT_COOKIE_NAME', DEFAULT_JWT_COOKIE_NAME);
    res.clearCookie(cookieName, {
      httpOnly: true,
      secure: this.config.get<boolean>('COOKIE_SECURE', false),
      sameSite: this.config.get<'lax' | 'strict' | 'none'>('COOKIE_SAME_SITE', 'lax'),
      path: '/',
    });
    return hasil;
  }

  @SkipPasswordChange()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return {
      id: user.id,
      nama: user.nama,
      username: user.username,
      peran: user.peran,
      aktif: user.aktif,
      wajib_ganti_password: user.wajib_ganti_password,
      last_activity_at: user.last_activity_at,
    };
  }

  @SkipPasswordChange()
  @HttpCode(HttpStatus.OK)
  @Post('ganti-password')
  gantiPassword(@CurrentUser() user: AuthUser, @Body() dto: GantiPasswordDto) {
    return this.authService.gantiPassword(user, dto);
  }
}
