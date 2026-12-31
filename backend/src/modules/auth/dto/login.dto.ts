import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nama pengguna harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama pengguna wajib diisi.' })
  @MaxLength(50, { message: 'Nama pengguna maksimal 50 karakter.' })
  username!: string;

  @IsString({ message: 'Kata sandi harus berupa teks.' })
  @IsNotEmpty({ message: 'Kata sandi wajib diisi.' })
  @MaxLength(128, { message: 'Kata sandi maksimal 128 karakter.' })
  password!: string;
}
