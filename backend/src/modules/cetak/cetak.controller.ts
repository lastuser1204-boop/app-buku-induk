import { Body, Controller, HttpCode, HttpStatus, Param, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { ParseUuidIdPipe } from '../../common/pipes/parse-uuid-id.pipe';
import { CetakService } from './cetak.service';
import { CetakBatchDto } from './dto/cetak-batch.dto';
import { CetakSiswaBodyDto, CetakSiswaQueryDto } from './dto/cetak-siswa.dto';

@Controller('cetak')
@Roles('Admin', 'Operator')
export class CetakController {
  constructor(private readonly cetakService: CetakService) {}

  @Post('siswa/:id')
  @HttpCode(HttpStatus.OK)
  async cetakSiswa(
    @Param('id', ParseUuidIdPipe) id: string,
    @Query() query: CetakSiswaQueryDto,
    @Body() body: CetakSiswaBodyDto | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const sertakanFoto = query.sertakan_foto ?? body?.sertakan_foto ?? true;
    const sertakanRapor = query.sertakan_rapor ?? body?.sertakan_rapor ?? true;
    const lampirkanPdfRapor =
      query.lampirkan_pdf_rapor ?? body?.lampirkan_pdf_rapor ?? false;
    const hasil = await this.cetakService.cetakSatuSiswa(id, {
      sertakanFoto,
      sertakanRapor,
      lampirkanPdfRapor,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${hasil.filename}"`);
    res.setHeader('X-Jumlah-Siswa', String(hasil.jumlahSiswa));
    res.setHeader('X-Rapor-Terlampir', String(hasil.jumlahRaporTerlampir));
    res.setHeader('X-Durasi-Ms', String(hasil.durasiMs));
    res.setHeader('Cache-Control', 'no-store');
    res.send(hasil.buffer);
  }

  @Post('batch/pratinjau')
  @HttpCode(HttpStatus.OK)
  pratinjauBatch(@Body() dto: CetakBatchDto) {
    return this.cetakService.pratinjauBatch(dto);
  }

  @Post('batch')
  @HttpCode(HttpStatus.OK)
  async cetakBatch(
    @Body() dto: CetakBatchDto,
    @Res() res: Response,
  ): Promise<void> {
    if (dto.pratinjau === true) {
      const preview = await this.cetakService.pratinjauBatch(dto);
      res.json(preview);
      return;
    }

    const hasil = await this.cetakService.cetakBatch(dto);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${hasil.filename}"`);
    res.setHeader('X-Jumlah-Siswa', String(hasil.jumlahSiswa));
    res.setHeader('X-Rapor-Terlampir', String(hasil.jumlahRaporTerlampir));
    res.setHeader('X-Durasi-Ms', String(hasil.durasiMs));
    res.setHeader('Cache-Control', 'no-store');
    res.send(hasil.buffer);
  }
}
