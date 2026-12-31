import { IsIn, IsOptional, IsUUID } from 'class-validator';

export class PetakanRombelDto {
  @IsUUID('all', { message: 'kelas_asal_id harus berupa UUID yang valid.' })
  kelas_asal_id!: string;

  @IsUUID('all', { message: 'kelas_tujuan_id harus berupa UUID yang valid.' })
  kelas_tujuan_id!: string;

  @IsOptional()
  @IsIn(['naik', 'tinggal'], {
    message: 'keputusan_filter hanya boleh naik atau tinggal.',
  })
  keputusan_filter?: 'naik' | 'tinggal';
}
