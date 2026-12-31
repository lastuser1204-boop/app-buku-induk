import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export const JENJANG_SEKOLAH_LIST = ['SD', 'SMP', 'SMA', 'SMK', 'lainnya'] as const;
export type JenjangSekolah = (typeof JENJANG_SEKOLAH_LIST)[number];

function trimRequired({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

function trimOptionalToNull({ value }: { value: unknown }) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

export class UpdateSekolahDto {
  @Transform(trimRequired)
  @IsString({ message: 'Nama sekolah harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama sekolah wajib diisi.' })
  @MaxLength(200, { message: 'Nama sekolah maksimal 200 karakter.' })
  nama!: string;

  @Transform(trimRequired)
  @IsString({ message: 'NPSN harus berupa teks.' })
  @IsNotEmpty({ message: 'NPSN wajib diisi.' })
  @MaxLength(20, { message: 'NPSN maksimal 20 karakter.' })
  npsn!: string;

  @Transform(trimRequired)
  @IsString({ message: 'Alamat sekolah harus berupa teks.' })
  @IsNotEmpty({ message: 'Alamat sekolah wajib diisi.' })
  alamat!: string;

  @Transform(trimRequired)
  @IsString({ message: 'Kabupaten/Kota harus berupa teks.' })
  @IsNotEmpty({ message: 'Kabupaten/Kota wajib diisi.' })
  @MaxLength(100, { message: 'Kabupaten/Kota maksimal 100 karakter.' })
  kabupaten_kota!: string;

  @Transform(trimRequired)
  @IsString({ message: 'Provinsi harus berupa teks.' })
  @IsNotEmpty({ message: 'Provinsi wajib diisi.' })
  @MaxLength(100, { message: 'Provinsi maksimal 100 karakter.' })
  provinsi!: string;

  @Transform(trimRequired)
  @IsString({ message: 'Nama kepala sekolah harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama kepala sekolah wajib diisi.' })
  @MaxLength(150, { message: 'Nama kepala sekolah maksimal 150 karakter.' })
  nama_kepala_sekolah!: string;

  @Transform(trimOptionalToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString({ message: 'NIP kepala sekolah harus berupa teks.' })
  @MaxLength(30, { message: 'NIP kepala sekolah maksimal 30 karakter.' })
  nip_kepala_sekolah?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString({ message: 'Nomor telepon harus berupa teks.' })
  @MaxLength(30, { message: 'Nomor telepon maksimal 30 karakter.' })
  telepon?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsEmail({}, { message: 'Format alamat email tidak valid.' })
  @MaxLength(150, { message: 'Alamat email maksimal 150 karakter.' })
  email?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsIn(JENJANG_SEKOLAH_LIST, {
    message: 'Jenjang sekolah harus salah satu dari: SD, SMP, SMA, SMK, atau lainnya.',
  })
  jenjang?: JenjangSekolah | null;
}
