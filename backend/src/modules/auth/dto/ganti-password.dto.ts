import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { MIN_PASSWORD_LENGTH } from '../../../common/constants/auth.constants';

export class GantiPasswordDto {
  @IsString({ message: 'Kata sandi lama harus berupa teks.' })
  @IsNotEmpty({ message: 'Kata sandi lama wajib diisi.' })
  @MaxLength(128, { message: 'Kata sandi lama maksimal 128 karakter.' })
  password_lama!: string;

  @IsString({ message: 'Kata sandi baru harus berupa teks.' })
  @MinLength(MIN_PASSWORD_LENGTH, {
    message: `Kata sandi baru minimal ${MIN_PASSWORD_LENGTH} karakter.`,
  })
  @MaxLength(128, { message: 'Kata sandi baru maksimal 128 karakter.' })
  password_baru!: string;

  @IsOptional()
  @IsString({ message: 'Konfirmasi kata sandi harus berupa teks.' })
  @MaxLength(128, { message: 'Konfirmasi kata sandi maksimal 128 karakter.' })
  konfirmasi_password?: string;
}
