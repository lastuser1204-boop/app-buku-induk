import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { EksporDto } from './dto/ekspor.dto';
import { EksporService } from './ekspor.service';

@Controller('ekspor')
@Roles('Admin')
export class EksporController {
  constructor(private readonly eksporService: EksporService) {}

  @Get('ringkasan')
  getRingkasan() {
    return this.eksporService.getRingkasan();
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  async ekspor(
    @CurrentUser() user: AuthUser,
    @Query() query: EksporDto,
    @Body() body: EksporDto | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const format = body?.format ?? query.format ?? 'xlsx';
    const hasil = await this.eksporService.eksporSemua(user, format);

    res.setHeader('Content-Type', hasil.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${hasil.filename}"`);
    res.setHeader('X-Ekspor-Jumlah-Siswa', String(hasil.jumlahSiswa));
    res.setHeader('Cache-Control', 'no-store');
    res.send(hasil.buffer);
  }
}
