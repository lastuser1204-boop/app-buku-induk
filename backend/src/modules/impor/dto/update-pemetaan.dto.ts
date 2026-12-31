import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';

export class UpdatePemetaanDto {
  @IsInt({ message: 'Baris header harus berupa angka bulat.' })
  @Min(1, { message: 'Baris header minimal 1.' })
  baris_header!: number;

  @IsOptional()
  @IsObject({ message: 'Pemetaan kolom harus berupa objek pasangan field ke header.' })
  pemetaan?: Record<string, string | null>;

  @IsOptional()
  @IsBoolean({ message: 'auto_petakan harus berupa boolean.' })
  auto_petakan?: boolean;

  @IsOptional()
  @IsIn(['insert', 'update'], {
    message: 'Mode impor hanya boleh insert atau update.',
  })
  mode?: 'insert' | 'update';

  @IsOptional()
  @IsUUID('all', { message: 'tahun_tujuan_id harus berupa UUID yang valid.' })
  tahun_tujuan_id?: string;

  @IsOptional()
  @IsBoolean({ message: 'buat_kelas_otomatis harus berupa boolean.' })
  buat_kelas_otomatis?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'izinkan_timpa_kosong harus berupa boolean.' })
  izinkan_timpa_kosong?: boolean;
}
