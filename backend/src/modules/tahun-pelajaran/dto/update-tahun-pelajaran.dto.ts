import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, ValidateIf } from 'class-validator';

function trimOptionalString({ value }: { value: unknown }) {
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

export class UpdateTahunPelajaranDto {
  @IsOptional()
  @Transform(trimOptionalString)
  @IsString({ message: 'Nama tahun pelajaran harus berupa teks.' })
  @Matches(/^\d{4}\/\d{4}$/, {
    message: 'Format tahun pelajaran harus YYYY/YYYY, misalnya 2026/2027.',
  })
  nama?: string;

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
