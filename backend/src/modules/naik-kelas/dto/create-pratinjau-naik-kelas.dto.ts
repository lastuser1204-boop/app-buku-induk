import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CreatePratinjauNaikKelasDto {
  @IsUUID('all', { message: 'tahun_asal_id harus berupa UUID yang valid.' })
  tahun_asal_id!: string;

  @IsUUID('all', { message: 'tahun_tujuan_id harus berupa UUID yang valid.' })
  tahun_tujuan_id!: string;

  @IsOptional()
  @IsInt({ message: 'Tingkat akhir harus berupa angka bulat.' })
  @Min(1, { message: 'Tingkat akhir minimal 1.' })
  @Max(13, { message: 'Tingkat akhir maksimal 13.' })
  tingkat_akhir?: number;
}
