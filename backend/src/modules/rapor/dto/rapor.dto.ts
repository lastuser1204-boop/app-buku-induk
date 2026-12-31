import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ALLOWED_PAGE_SIZES } from '../../siswa/siswa.constants';
import { MAX_RAPOR_SIZE_BYTES, SEMESTER_LIST, SemesterRapor } from '../rapor.constants';

function trimOptional({ value }: { value: unknown }) {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return value;
}

function parseOptionalBoolean({ value }: { value: unknown }): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return value as boolean;
}

export class ListRaporQueryDto {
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
  @IsIn(SEMESTER_LIST, { message: 'Filter semester harus Ganjil atau Genap.' })
  semester?: SemesterRapor;

  @Transform(trimOptional)
  @IsOptional()
  @IsIn(['false', 'true', 'semua'], {
    message: 'Filter arsip harus false, true, atau semua.',
  })
  arsip?: 'false' | 'true' | 'semua';

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'Halaman harus berupa bilangan bulat.' })
  @Min(1, { message: 'Halaman minimal 1.' })
  page?: number;

  @Type(() => Number)
  @IsOptional()
  @IsIn(ALLOWED_PAGE_SIZES, {
    message: 'Jumlah baris per halaman harus 25, 50, atau 100.',
  })
  page_size?: (typeof ALLOWED_PAGE_SIZES)[number];
}

export class UploadRaporFieldsDto {
  @IsUUID('all', { message: 'Tahun pelajaran tidak valid.' })
  tahun_pelajaran_id!: string;

  @IsIn(SEMESTER_LIST, { message: 'Semester harus Ganjil atau Genap.' })
  semester!: SemesterRapor;

  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Tanggal rapor harus berupa teks YYYY-MM-DD.' })
  @MaxLength(10, { message: 'Format tanggal rapor tidak valid.' })
  tanggal_rapor?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Catatan rapor harus berupa teks.' })
  @MaxLength(500, { message: 'Catatan rapor maksimal 500 karakter.' })
  catatan?: string;

  @Transform(parseOptionalBoolean)
  @IsOptional()
  @IsBoolean({ message: 'Opsi timpa harus berupa boolean.' })
  timpa?: boolean;
}

export class RequestUploadUrlDto {
  @IsUUID('all', { message: 'ID siswa tidak valid.' })
  siswa_id!: string;

  @IsUUID('all', { message: 'Tahun pelajaran tidak valid.' })
  tahun_pelajaran_id!: string;

  @IsIn(SEMESTER_LIST, { message: 'Semester harus Ganjil atau Genap.' })
  semester!: SemesterRapor;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nama berkas wajib diisi.' })
  @MaxLength(255, { message: 'Nama berkas maksimal 255 karakter.' })
  nama_file!: string;

  @Type(() => Number)
  @IsInt({ message: 'Ukuran berkas harus berupa bilangan bulat (byte).' })
  @Min(1, { message: 'Berkas PDF kosong atau tidak valid.' })
  @Max(MAX_RAPOR_SIZE_BYTES, { message: 'Ukuran berkas PDF rapor maksimal 10 MB.' })
  ukuran_byte!: number;

  @Transform(parseOptionalBoolean)
  @IsOptional()
  @IsBoolean({ message: 'Opsi timpa harus berupa boolean.' })
  timpa?: boolean;
}

export class KonfirmasiUploadRaporDto {
  @IsString({ message: 'Token unggah wajib diisi.' })
  @MaxLength(2000, { message: 'Token unggah tidak valid.' })
  upload_token!: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Tanggal rapor harus berupa teks YYYY-MM-DD.' })
  @MaxLength(10, { message: 'Format tanggal rapor tidak valid.' })
  tanggal_rapor?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString({ message: 'Catatan rapor harus berupa teks.' })
  @MaxLength(500, { message: 'Catatan rapor maksimal 500 karakter.' })
  catatan?: string;

  @Transform(parseOptionalBoolean)
  @IsOptional()
  @IsBoolean({ message: 'Opsi timpa harus berupa boolean.' })
  timpa?: boolean;
}

export class BatchPratinjauFileItemDto {
  @IsString({ message: 'ID item berkas wajib diisi.' })
  @MaxLength(100, { message: 'ID item berkas terlalu panjang.' })
  client_id!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nama berkas wajib diisi.' })
  @MaxLength(255, { message: 'Nama berkas maksimal 255 karakter.' })
  nama_file!: string;

  @Type(() => Number)
  @IsInt({ message: 'Ukuran berkas harus berupa bilangan bulat (byte).' })
  @Min(0, { message: 'Ukuran berkas tidak boleh negatif.' })
  ukuran_byte!: number;
}

export class BatchPratinjauRaporDto {
  @IsUUID('all', { message: 'Tahun pelajaran tidak valid.' })
  tahun_pelajaran_id!: string;

  @IsIn(SEMESTER_LIST, { message: 'Semester harus Ganjil atau Genap.' })
  semester!: SemesterRapor;

  @IsArray({ message: 'Daftar berkas harus berupa array.' })
  @ArrayMinSize(1, { message: 'Pilih minimal 1 berkas PDF rapor.' })
  @ArrayMaxSize(200, { message: 'Maksimal 200 berkas PDF per sesi unggah massal.' })
  @ValidateNested({ each: true })
  @Type(() => BatchPratinjauFileItemDto)
  files!: BatchPratinjauFileItemDto[];
}
