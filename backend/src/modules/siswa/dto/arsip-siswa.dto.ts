import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { trimRequiredText } from './create-siswa.dto';

export class ArsipSiswaDto {
  @Transform(trimRequiredText)
  @IsString({ message: 'Alasan pengarsipan harus berupa teks.' })
  @IsNotEmpty({ message: 'Alasan pengarsipan wajib diisi.' })
  @MaxLength(1000, { message: 'Alasan pengarsipan maksimal 1000 karakter.' })
  alasan!: string;
}
