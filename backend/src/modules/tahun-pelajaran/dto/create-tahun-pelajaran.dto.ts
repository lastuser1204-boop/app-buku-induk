import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';

export const STATUS_TAHUN_PELAJARAN_LIST = [
  'Persiapan',
  'Berjalan',
  'Aktif-koreksi',
  'Ditutup',
] as const;

export type StatusTahunPelajaran = (typeof STATUS_TAHUN_PELAJARAN_LIST)[number];

function trimString({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

function trimOptionalDate({ value }: { value: unknown }) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

export class CreateTahunPelajaranDto {
  @Transform(trimString)
  @IsString({ message: 'Nama tahun pelajaran harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama tahun pelajaran wajib diisi.' })
  @Matches(/^\d{4}\/\d{4}$/, {
    message: 'Format tahun pelajaran harus YYYY/YYYY, misalnya 2026/2027.',
  })
  nama!: string;

  @IsOptional()
  @IsIn(STATUS_TAHUN_PELAJARAN_LIST, {
    message:
      'Status tahun pelajaran harus salah satu dari: Persiapan, Berjalan, Aktif-koreksi, atau Ditutup.',
  })
  status?: StatusTahunPelajaran;

  @Transform(trimOptionalDate)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString({ message: 'Tanggal mulai harus berupa teks tanggal YYYY-MM-DD.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal mulai harus YYYY-MM-DD.',
  })
  tanggal_mulai?: string | null;

  @Transform(trimOptionalDate)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString({ message: 'Tanggal selesai harus berupa teks tanggal YYYY-MM-DD.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal selesai harus YYYY-MM-DD.',
  })
  tanggal_selesai?: string | null;
}
