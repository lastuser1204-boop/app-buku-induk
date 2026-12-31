import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  ALLOWED_PAGE_SIZES,
  JENIS_KELAMIN_LIST,
  STATUS_SISWA_LIST,
} from '../siswa.constants';
import { FIELD_KURANG_KEYS } from '../../dashboard/dto/tidak-lengkap-query.dto';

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

const STATUS_FILTER_VALUES = [...STATUS_SISWA_LIST, 'semua'] as const;
const KELENGKAPAN_VALUES = ['lengkap', 'tidak_lengkap'] as const;
const ARSIP_VALUES = ['false', 'true', 'semua'] as const;

export class ListSiswaQueryDto {
  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Kata kunci pencarian harus berupa teks.' })
  @MaxLength(150, { message: 'Kata kunci pencarian maksimal 150 karakter.' })
  q?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Filter tahun pelajaran tidak valid.' })
  tahun_pelajaran_id?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Filter kelas tidak valid.' })
  kelas_id?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsIn(STATUS_FILTER_VALUES, {
    message:
      'Filter status harus salah satu dari: Terdaftar, Aktif, Pindah, Lulus, Keluar, atau semua.',
  })
  status?: (typeof STATUS_FILTER_VALUES)[number];

  @Transform(trimOptional)
  @IsOptional()
  @IsIn(JENIS_KELAMIN_LIST, {
    message: 'Filter jenis kelamin harus L atau P.',
  })
  jenis_kelamin?: (typeof JENIS_KELAMIN_LIST)[number];

  @Transform(trimOptional)
  @IsOptional()
  @IsIn(KELENGKAPAN_VALUES, {
    message: 'Filter kelengkapan harus lengkap atau tidak_lengkap.',
  })
  kelengkapan?: (typeof KELENGKAPAN_VALUES)[number];

  @Transform(trimOptional)
  @IsOptional()
  @IsIn(ARSIP_VALUES, {
    message: 'Filter arsip harus false, true, atau semua.',
  })
  arsip?: (typeof ARSIP_VALUES)[number];

  @Transform(trimOptional)
  @IsOptional()
  @IsIn(['true', 'false'], {
    message: 'Filter siswa_baru harus true atau false.',
  })
  siswa_baru?: 'true' | 'false';

  @Transform(trimOptional)
  @IsOptional()
  @IsIn(FIELD_KURANG_KEYS, {
    message:
      'Filter field_kurang harus salah satu dari: nisn, tanggal_lahir, agama, ibu_nama, alamat, hp_orang_tua, foto.',
  })
  field_kurang?: (typeof FIELD_KURANG_KEYS)[number];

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
