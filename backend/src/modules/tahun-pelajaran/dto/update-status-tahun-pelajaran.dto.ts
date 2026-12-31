import { IsIn, IsNotEmpty } from 'class-validator';
import {
  STATUS_TAHUN_PELAJARAN_LIST,
  StatusTahunPelajaran,
} from './create-tahun-pelajaran.dto';

export class UpdateStatusTahunPelajaranDto {
  @IsNotEmpty({ message: 'Status tahun pelajaran wajib diisi.' })
  @IsIn(STATUS_TAHUN_PELAJARAN_LIST, {
    message:
      'Status tahun pelajaran harus salah satu dari: Persiapan, Berjalan, Aktif-koreksi, atau Ditutup.',
  })
  status!: StatusTahunPelajaran;
}
