import { IsBoolean, IsIn, IsOptional } from 'class-validator';

export class JalankanImporDto {
  @IsOptional()
  @IsIn(['insert', 'update'], {
    message: 'Mode impor hanya boleh insert atau update.',
  })
  mode?: 'insert' | 'update';

  @IsOptional()
  @IsBoolean({ message: 'buat_kelas_otomatis harus berupa boolean.' })
  buat_kelas_otomatis?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'izinkan_timpa_kosong harus berupa boolean.' })
  izinkan_timpa_kosong?: boolean;
}
