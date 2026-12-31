import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { MIN_PASSWORD_LENGTH } from '../../../common/constants/auth.constants';

export class CreatePenggunaDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nama lengkap harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama lengkap wajib diisi.' })
  @MaxLength(150, { message: 'Nama lengkap maksimal 150 karakter.' })
  nama!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nama pengguna harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama pengguna wajib diisi.' })
  @MinLength(3, { message: 'Nama pengguna minimal 3 karakter.' })
  @MaxLength(50, { message: 'Nama pengguna maksimal 50 karakter.' })
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message:
      'Nama pengguna hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.',
  })
  username!: string;

  @IsString({ message: 'Kata sandi awal harus berupa teks.' })
  @MinLength(MIN_PASSWORD_LENGTH, {
    message: `Kata sandi awal minimal ${MIN_PASSWORD_LENGTH} karakter.`,
  })
  @MaxLength(128, { message: 'Kata sandi awal maksimal 128 karakter.' })
  password!: string;
}
