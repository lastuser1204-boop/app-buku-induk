import { Module } from '@nestjs/common';
import { SekolahModule } from '../sekolah/sekolah.module';
import { SiswaModule } from '../siswa/siswa.module';
import { CetakPdfRendererService } from './cetak-pdf-renderer.service';
import { CetakTemplateService } from './cetak-template.service';
import { CetakController } from './cetak.controller';
import { CetakService } from './cetak.service';

@Module({
  imports: [SekolahModule, SiswaModule],
  controllers: [CetakController],
  providers: [CetakService, CetakTemplateService, CetakPdfRendererService],
  exports: [CetakService],
})
export class CetakModule {}
