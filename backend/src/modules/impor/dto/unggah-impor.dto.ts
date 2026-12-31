import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';

function toBoolean({ value }: { value: unknown }) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1' || lower === 'on') return true;
    if (lower === 'false' || lower === '0' || lower === 'off') return false;
  }
  return value;
}

function toInt({ value }: { value: unknown }) {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isNaN(num) ? value : num;
}

export class UnggahImporDto {
  @IsUUID('all', { message: 'tahun_tujuan_id harus berupa UUID yang valid.' })
  tahun_tujuan_id!: string;

  @IsOptional()
  @IsIn(['insert', 'update'], {
    message: 'Mode impor hanya boleh insert atau update.',
  })
  mode?: 'insert' | 'update';

  @Transform(toInt)
  @IsOptional()
  @IsInt({ message: 'Baris header harus berupa angka bulat.' })
  @Min(1, { message: 'Baris header minimal 1.' })
  baris_header?: number;

  @Transform(toBoolean)
  @IsOptional()
  @IsBoolean({ message: 'buat_kelas_otomatis harus berupa boolean.' })
  buat_kelas_otomatis?: boolean;

  @Transform(toBoolean)
  @IsOptional()
  @IsBoolean({ message: 'izinkan_timpa_kosong harus berupa boolean.' })
  izinkan_timpa_kosong?: boolean;
}
