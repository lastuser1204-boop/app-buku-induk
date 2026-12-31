import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Min, ValidateIf } from 'class-validator';
import { ALLOWED_PAGE_SIZES } from '../../siswa/siswa.constants';

export const FIELD_KURANG_KEYS = [
  'nisn',
  'tanggal_lahir',
  'agama',
  'ibu_nama',
  'alamat',
  'hp_orang_tua',
  'foto',
] as const;
export type FieldKurangKey = (typeof FIELD_KURANG_KEYS)[number];

function toOptionalInt({ value }: { value: unknown }) {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isNaN(num) ? value : num;
}

export class TidakLengkapQueryDto {
  @IsOptional()
  @IsIn(FIELD_KURANG_KEYS, {
    message:
      'Parameter field harus salah satu dari: nisn, tanggal_lahir, agama, ibu_nama, alamat, hp_orang_tua, foto.',
  })
  field?: FieldKurangKey;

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
