import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { ALLOWED_PAGE_SIZES } from '../../siswa/siswa.constants';

function trimOptional({ value }: { value: unknown }) {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return value;
}

function toOptionalInt({ value }: { value: unknown }) {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isNaN(num) ? value : num;
}

export class ListLogAktivitasQueryDto {
  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Filter aksi harus berupa teks.' })
  @MaxLength(50, { message: 'Filter aksi maksimal 50 karakter.' })
  aksi?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Filter pengguna tidak valid.' })
  @MaxLength(50, { message: 'Filter pengguna tidak valid.' })
  pengguna_id?: string;

  @Transform(trimOptional)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal mulai harus YYYY-MM-DD.',
  })
  tanggal_mulai?: string;

  @Transform(trimOptional)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal selesai harus YYYY-MM-DD.',
  })
  tanggal_selesai?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Kata kunci pencarian harus berupa teks.' })
  @MaxLength(150, { message: 'Kata kunci pencarian maksimal 150 karakter.' })
  q?: string;

  @Transform(toOptionalInt)
  @ValidateIf((_o, v) => v !== undefined)
  @IsInt({ message: 'Nomor halaman harus berupa angka bulat.' })
  @Min(1, { message: 'Nomor halaman minimal 1.' })
  page?: number;

  @Transform(toOptionalInt)
  @ValidateIf((_o, v) => v !== undefined)
  @IsInt({ message: 'Ukuran halaman harus berupa angka bulat.' })
  @IsIn(ALLOWED_PAGE_SIZES, {
    message: 'Ukuran halaman hanya boleh 25, 50, atau 100.',
  })
  page_size?: number;
}
