import { Module } from '@nestjs/common';
import { TahunPelajaranController } from './tahun-pelajaran.controller';
import { TahunPelajaranService } from './tahun-pelajaran.service';

@Module({
  controllers: [TahunPelajaranController],
  providers: [TahunPelajaranService],
  exports: [TahunPelajaranService],
})
export class TahunPelajaranModule {}
