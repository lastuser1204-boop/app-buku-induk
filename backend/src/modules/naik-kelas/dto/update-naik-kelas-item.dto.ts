import { IsIn, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export const KEPUTUSAN_NAIK_KELAS_LIST = [
  'naik',
  'tinggal',
  'lulus',
  'dikecualikan',
] as const;
export type KeputusanNaikKelas = (typeof KEPUTUSAN_NAIK_KELAS_LIST)[number];

export class UpdateNaikKelasItemDto {
  @IsOptional()
  @IsIn(KEPUTUSAN_NAIK_KELAS_LIST, {
    message:
      'Keputusan harus salah satu dari: naik, tinggal, lulus, atau dikecualikan.',
  })
  keputusan?: KeputusanNaikKelas;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsUUID('all', { message: 'kelas_tujuan_id harus berupa UUID yang valid.' })
  kelas_tujuan_id?: string | null;
}
