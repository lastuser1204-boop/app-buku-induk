import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class ListKelasQueryDto {
  @IsOptional()
  @IsUUID(undefined, { message: 'Parameter tahun_pelajaran_id harus berupa UUID yang valid.' })
  tahun_pelajaran_id?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true' || value === '1') return true;
    if (value === false || value === 'false' || value === '0') return false;
    return value;
  })
  @IsBoolean({ message: 'Parameter hanya_aktif harus bernilai true atau false.' })
  hanya_aktif?: boolean;
}
