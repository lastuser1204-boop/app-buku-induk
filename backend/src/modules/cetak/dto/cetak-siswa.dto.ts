import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export function parseOptionalBoolean({ value }: { value: unknown }): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return value as boolean;
}

export class CetakSiswaQueryDto {
  @Transform(parseOptionalBoolean)
  @IsOptional()
  @IsBoolean({ message: 'Opsi sertakan_foto harus berupa nilai boolean (true atau false).' })
  sertakan_foto?: boolean;
}

export class CetakSiswaBodyDto {
  @Transform(parseOptionalBoolean)
  @IsOptional()
  @IsBoolean({ message: 'Opsi sertakan_foto harus berupa nilai boolean (true atau false).' })
  sertakan_foto?: boolean;
}
