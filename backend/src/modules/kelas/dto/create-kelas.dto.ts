import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

function trimString({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

function emptyToNullNumber({ value }: { value: unknown }) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return Number(value);
}

export class CreateKelasDto {
  @IsNotEmpty({ message: 'Tahun pelajaran wajib dipilih.' })
  @IsUUID(undefined, { message: 'ID tahun pelajaran harus berupa UUID yang valid.' })
  tahun_pelajaran_id!: string;

  @Transform(trimString)
  @IsString({ message: 'Nama rombel harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama rombel wajib diisi.' })
  @MaxLength(50, { message: 'Nama rombel maksimal 50 karakter.' })
  nama_rombel!: string;

  @Type(() => Number)
  @IsInt({ message: 'Tingkat kelas harus berupa bilangan bulat.' })
  @Min(1, { message: 'Tingkat kelas minimal 1.' })
  @Max(12, { message: 'Tingkat kelas maksimal 12.' })
  tingkat!: number;

  @IsOptional()
  @Transform(emptyToNullNumber)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsInt({ message: 'Kapasitas kelas harus berupa bilangan bulat.' })
  @Min(1, { message: 'Kapasitas kelas minimal 1.' })
  @Max(500, { message: 'Kapasitas kelas maksimal 500.' })
  kapasitas?: number | null;
}
