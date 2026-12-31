import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { JENIS_PERISTIWA_MANUAL_LIST } from '../siswa.constants';
import { trimOptionalToNull, trimRequiredText } from './create-siswa.dto';

export class CreatePeristiwaDto {
  @Transform(trimRequiredText)
  @IsString({ message: 'Jenis peristiwa wajib dipilih.' })
  @IsIn(JENIS_PERISTIWA_MANUAL_LIST, {
    message:
      'Jenis peristiwa harus salah satu dari: mutasi_masuk, mutasi_keluar, keluar, atau lulus.',
  })
  jenis!: (typeof JENIS_PERISTIWA_MANUAL_LIST)[number];

  @Transform(trimRequiredText)
  @IsString({ message: 'Tanggal peristiwa wajib diisi.' })
  @IsNotEmpty({ message: 'Tanggal peristiwa wajib diisi.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Format tanggal peristiwa harus YYYY-MM-DD.',
  })
  tanggal!: string;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Keterangan/alasan harus berupa teks.' })
  @MaxLength(1000, { message: 'Keterangan/alasan maksimal 1000 karakter.' })
  keterangan?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nomor surat/ijazah harus berupa teks.' })
  @MaxLength(50, { message: 'Nomor surat/ijazah maksimal 50 karakter.' })
  nomor_surat?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString({ message: 'Nama sekolah terkait harus berupa teks.' })
  @MaxLength(150, { message: 'Nama sekolah terkait maksimal 150 karakter.' })
  sekolah_terkait?: string | null;

  @Transform(trimOptionalToNull)
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsUUID('4', { message: 'Format kelas tujuan tidak valid.' })
  kelas_tujuan_id?: string | null;
}
