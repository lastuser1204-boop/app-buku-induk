import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { JENIS_KELAMIN_LIST, STATUS_SISWA_LIST } from '../siswa.constants';
import {
  OrangTuaWaliDto,
  toOptionalIntOrNull,
  trimOptionalToNull,
  trimRequiredText,
} from './create-siswa.dto';

export class UpdateSiswaDto {
  @Transform(trimRequiredText)
  @IsOptional()
  @IsString({ message: 'NIS harus berupa teks.' })
  @IsNotEmpty({ message: 'NIS wajib diisi.' })
  @MaxLength(30, { message: 'NIS maksimal 30 karakter.' })
  nis?: string;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'NISN harus berupa teks (bukan angka).' })
  @Matches(/^\d{10}$/, { message: 'NISN harus terdiri dari tepat 10 digit angka.' })
  nisn?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'NIK harus berupa teks (bukan angka).' })
  @Matches(/^\d{16}$/, { message: 'NIK harus terdiri dari tepat 16 digit angka.' })
  nik?: string | null;

  @Transform(trimRequiredText)
  @IsOptional()
  @IsString({ message: 'Nama lengkap harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama lengkap wajib diisi.' })
  @MaxLength(150, { message: 'Nama lengkap maksimal 150 karakter.' })
  nama_lengkap?: string;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nama panggilan harus berupa teks.' })
  @MaxLength(50, { message: 'Nama panggilan maksimal 50 karakter.' })
  nama_panggilan?: string | null;

  @Transform(trimRequiredText)
  @IsOptional()
  @IsIn(JENIS_KELAMIN_LIST, { message: 'Jenis kelamin harus L atau P.' })
  jenis_kelamin?: (typeof JENIS_KELAMIN_LIST)[number];

  @Transform(trimRequiredText)
  @IsOptional()
  @IsString({ message: 'Tempat lahir harus berupa teks.' })
  @IsNotEmpty({ message: 'Tempat lahir wajib diisi.' })
  @MaxLength(100, { message: 'Tempat lahir maksimal 100 karakter.' })
  tempat_lahir?: string;

  @Transform(trimRequiredText)
  @IsOptional()
  @IsString({ message: 'Tanggal lahir wajib diisi.' })
  @IsNotEmpty({ message: 'Tanggal lahir wajib diisi.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal lahir harus YYYY-MM-DD.',
  })
  tanggal_lahir?: string;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Agama harus berupa teks.' })
  @MaxLength(30, { message: 'Agama maksimal 30 karakter.' })
  agama?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Kewarganegaraan harus berupa teks.' })
  @MaxLength(30, { message: 'Kewarganegaraan maksimal 30 karakter.' })
  kewarganegaraan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nomor KK harus berupa teks (bukan angka).' })
  @MaxLength(16, { message: 'Nomor KK maksimal 16 karakter.' })
  no_kk?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nomor akta lahir harus berupa teks.' })
  @MaxLength(50, { message: 'Nomor akta lahir maksimal 50 karakter.' })
  no_akta_lahir?: string | null;

  @Transform(toOptionalIntOrNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsInt({ message: 'Anak ke harus berupa angka bulat.' })
  @Min(1, { message: 'Anak ke minimal 1.' })
  @Max(99, { message: 'Anak ke maksimal 99.' })
  anak_ke?: number | null;

  @Transform(toOptionalIntOrNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsInt({ message: 'Jumlah saudara kandung harus berupa angka bulat.' })
  @Min(0, { message: 'Jumlah saudara kandung tidak boleh negatif.' })
  @Max(99, { message: 'Jumlah saudara kandung maksimal 99.' })
  jumlah_saudara_kandung?: number | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Kebutuhan khusus harus berupa teks.' })
  @MaxLength(100, { message: 'Kebutuhan khusus maksimal 100 karakter.' })
  kebutuhan_khusus?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Alamat harus berupa teks.' })
  alamat?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'RT harus berupa teks.' })
  @MaxLength(5, { message: 'RT maksimal 5 karakter.' })
  rt?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'RW harus berupa teks.' })
  @MaxLength(5, { message: 'RW maksimal 5 karakter.' })
  rw?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Desa/Kelurahan harus berupa teks.' })
  @MaxLength(100, { message: 'Desa/Kelurahan maksimal 100 karakter.' })
  desa_kelurahan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Kecamatan harus berupa teks.' })
  @MaxLength(100, { message: 'Kecamatan maksimal 100 karakter.' })
  kecamatan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Kabupaten/Kota harus berupa teks.' })
  @MaxLength(100, { message: 'Kabupaten/Kota maksimal 100 karakter.' })
  kabupaten_kota?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Provinsi harus berupa teks.' })
  @MaxLength(100, { message: 'Provinsi maksimal 100 karakter.' })
  provinsi?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Kode pos harus berupa teks.' })
  @MaxLength(10, { message: 'Kode pos maksimal 10 karakter.' })
  kode_pos?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nomor HP siswa harus berupa teks.' })
  @MaxLength(20, { message: 'Nomor HP siswa maksimal 20 karakter.' })
  hp_siswa?: string | null;

  @Transform(trimRequiredText)
  @IsOptional()
  @IsString({ message: 'Tanggal diterima wajib diisi.' })
  @IsNotEmpty({ message: 'Tanggal diterima wajib diisi.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal diterima harus YYYY-MM-DD.',
  })
  tanggal_diterima?: string;

  @Transform(trimRequiredText)
  @IsOptional()
  @IsString({ message: 'Kelas saat diterima harus berupa teks.' })
  @IsNotEmpty({ message: 'Kelas saat diterima wajib diisi.' })
  @MaxLength(50, { message: 'Kelas saat diterima maksimal 50 karakter.' })
  kelas_saat_diterima?: string;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Sekolah asal harus berupa teks.' })
  @MaxLength(150, { message: 'Sekolah asal maksimal 150 karakter.' })
  sekolah_asal?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nomor dokumen asal harus berupa teks.' })
  @MaxLength(50, { message: 'Nomor dokumen asal maksimal 50 karakter.' })
  no_dokumen_asal?: string | null;

  @Transform(trimRequiredText)
  @IsOptional()
  @IsIn(STATUS_SISWA_LIST, {
    message: 'Status siswa harus Terdaftar, Aktif, Pindah, Lulus, atau Keluar.',
  })
  status?: (typeof STATUS_SISWA_LIST)[number];

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsUUID('4', { message: 'Format tahun pelajaran tidak valid.' })
  tahun_pelajaran_id?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsUUID('4', { message: 'Format kelas tidak valid.' })
  kelas_id?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => OrangTuaWaliDto)
  orang_tua_wali?: OrangTuaWaliDto;
}
