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
import { JENIS_KELAMIN_LIST } from '../siswa.constants';

export function trimRequiredText({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

export function trimOptionalToNull({ value }: { value: unknown }) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

export function toOptionalIntOrNull({ value }: { value: unknown }) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return null;
    if (/^-?\d+$/.test(trimmed)) return Number(trimmed);
  }
  return value;
}

export class OrangTuaWaliDto {
  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nama ayah harus berupa teks.' })
  @MaxLength(150, { message: 'Nama ayah maksimal 150 karakter.' })
  ayah_nama?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Pendidikan ayah harus berupa teks.' })
  @MaxLength(50, { message: 'Pendidikan ayah maksimal 50 karakter.' })
  ayah_pendidikan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Pekerjaan ayah harus berupa teks.' })
  @MaxLength(80, { message: 'Pekerjaan ayah maksimal 80 karakter.' })
  ayah_pekerjaan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Penghasilan ayah harus berupa teks.' })
  @MaxLength(50, { message: 'Penghasilan ayah maksimal 50 karakter.' })
  ayah_penghasilan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'NIK ayah harus berupa teks.' })
  @Matches(/^\d{16}$/, { message: 'NIK ayah harus terdiri dari tepat 16 digit angka.' })
  ayah_nik?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nama ibu harus berupa teks.' })
  @MaxLength(150, { message: 'Nama ibu maksimal 150 karakter.' })
  ibu_nama?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Pendidikan ibu harus berupa teks.' })
  @MaxLength(50, { message: 'Pendidikan ibu maksimal 50 karakter.' })
  ibu_pendidikan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Pekerjaan ibu harus berupa teks.' })
  @MaxLength(80, { message: 'Pekerjaan ibu maksimal 80 karakter.' })
  ibu_pekerjaan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Penghasilan ibu harus berupa teks.' })
  @MaxLength(50, { message: 'Penghasilan ibu maksimal 50 karakter.' })
  ibu_penghasilan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'NIK ibu harus berupa teks.' })
  @Matches(/^\d{16}$/, { message: 'NIK ibu harus terdiri dari tepat 16 digit angka.' })
  ibu_nik?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nama wali harus berupa teks.' })
  @MaxLength(150, { message: 'Nama wali maksimal 150 karakter.' })
  wali_nama?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Pendidikan wali harus berupa teks.' })
  @MaxLength(50, { message: 'Pendidikan wali maksimal 50 karakter.' })
  wali_pendidikan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Pekerjaan wali harus berupa teks.' })
  @MaxLength(80, { message: 'Pekerjaan wali maksimal 80 karakter.' })
  wali_pekerjaan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Penghasilan wali harus berupa teks.' })
  @MaxLength(50, { message: 'Penghasilan wali maksimal 50 karakter.' })
  wali_penghasilan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'NIK wali harus berupa teks.' })
  @Matches(/^\d{16}$/, { message: 'NIK wali harus terdiri dari tepat 16 digit angka.' })
  wali_nik?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nomor HP orang tua/wali harus berupa teks.' })
  @MaxLength(20, { message: 'Nomor HP orang tua/wali maksimal 20 karakter.' })
  hp_orang_tua?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Alamat orang tua/wali harus berupa teks.' })
  alamat_orang_tua?: string | null;
}

export class CreateSiswaDto {
  @Transform(trimRequiredText)
  @IsString({ message: 'NIS harus berupa teks.' })
  @IsNotEmpty({ message: 'NIS wajib diisi.' })
  @MaxLength(30, { message: 'NIS maksimal 30 karakter.' })
  nis!: string;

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
  @IsString({ message: 'Nama lengkap harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama lengkap wajib diisi.' })
  @MaxLength(150, { message: 'Nama lengkap maksimal 150 karakter.' })
  nama_lengkap!: string;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nama panggilan harus berupa teks.' })
  @MaxLength(50, { message: 'Nama panggilan maksimal 50 karakter.' })
  nama_panggilan?: string | null;

  @Transform(trimRequiredText)
  @IsString({ message: 'Jenis kelamin wajib dipilih.' })
  @IsIn(JENIS_KELAMIN_LIST, { message: 'Jenis kelamin harus L atau P.' })
  jenis_kelamin!: (typeof JENIS_KELAMIN_LIST)[number];

  @Transform(trimRequiredText)
  @IsString({ message: 'Tempat lahir harus berupa teks.' })
  @IsNotEmpty({ message: 'Tempat lahir wajib diisi.' })
  @MaxLength(100, { message: 'Tempat lahir maksimal 100 karakter.' })
  tempat_lahir!: string;

  @Transform(trimRequiredText)
  @IsString({ message: 'Tanggal lahir wajib diisi.' })
  @IsNotEmpty({ message: 'Tanggal lahir wajib diisi.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal lahir harus YYYY-MM-DD.',
  })
  tanggal_lahir!: string;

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
  @IsString({ message: 'Tanggal diterima wajib diisi.' })
  @IsNotEmpty({ message: 'Tanggal diterima wajib diisi.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal diterima harus YYYY-MM-DD.',
  })
  tanggal_diterima!: string;

  @Transform(trimRequiredText)
  @IsString({ message: 'Kelas saat diterima harus berupa teks.' })
  @IsNotEmpty({ message: 'Kelas saat diterima wajib diisi.' })
  @MaxLength(50, { message: 'Kelas saat diterima maksimal 50 karakter.' })
  kelas_saat_diterima!: string;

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

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsIn(['Aktif', 'Terdaftar'], {
    message: 'Status awal siswa baru hanya boleh Aktif atau Terdaftar.',
  })
  status?: 'Aktif' | 'Terdaftar' | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsIn(['masuk', 'mutasi_masuk'], {
    message: 'Jenis masuk harus masuk atau mutasi_masuk.',
  })
  jenis_masuk?: 'masuk' | 'mutasi_masuk' | null;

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
