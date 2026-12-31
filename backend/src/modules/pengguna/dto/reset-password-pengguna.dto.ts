import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { MIN_PASSWORD_LENGTH } from '../../../common/constants/auth.constants';

export class ResetPasswordPenggunaDto {
  @IsString({ message: 'Kata sandi sementara harus berupa teks.' })
  @MinLength(MIN_PASSWORD_LENGTH, {
    message: `Kata sandi sementara minimal ${MIN_PASSWORD_LENGTH} karakter.`,
  })
  @MaxLength(128, { message: 'Kata sandi sementara maksimal 128 karakter.' })
  password_baru!: string;

  @IsOptional()
  @IsString({ message: 'Konfirmasi kata sandi harus berupa teks.' })
  konfirmasi_password?: string;
}
