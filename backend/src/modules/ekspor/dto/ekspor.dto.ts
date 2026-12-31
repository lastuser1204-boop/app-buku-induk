import { Transform } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

export const FORMAT_EKSPOR_LIST = ['xlsx', 'csv'] as const;
export type FormatEkspor = (typeof FORMAT_EKSPOR_LIST)[number];

export class EksporDto {
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    return typeof value === 'string' ? value.trim().toLowerCase() : value;
  })
  @IsOptional()
  @IsIn(FORMAT_EKSPOR_LIST, {
    message: 'Format ekspor harus "xlsx" atau "csv".',
  })
  format?: FormatEkspor;
}
