import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ParseUuidIdPipe } from '../../common/pipes/parse-uuid-id.pipe';
import { JalankanImporDto } from './dto/jalankan-impor.dto';
import { UnggahImporDto } from './dto/unggah-impor.dto';
import { UpdatePemetaanDto } from './dto/update-pemetaan.dto';
import { MAX_IMPOR_SIZE_BYTES } from './impor.constants';
import { ImporService } from './impor.service';

@Controller('impor')
@Roles('Admin', 'Operator')
export class ImporController {
  constructor(private readonly imporService: ImporService) {}

  @Get()
  listSesi() {
    return this.imporService.listSesi();
  }

  @Post('unggah')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'file', maxCount: 1 },
        { name: 'berkas', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        limits: { fileSize: MAX_IMPOR_SIZE_BYTES + 1024 * 1024 },
      },
    ),
  )
  unggah(
    @CurrentUser() user: AuthUser,
    @Body() dto: UnggahImporDto,
    @UploadedFiles()
    files?: { file?: Express.Multer.File[]; berkas?: Express.Multer.File[] },
  ) {
    const uploaded = files?.file?.[0] ?? files?.berkas?.[0];
    return this.imporService.unggah(user, dto, uploaded);
  }

  @Get(':id')
  getSesi(@Param('id', ParseUuidIdPipe) id: string) {
    return this.imporService.getSesiDetail(id);
  }

  @Put(':id/pemetaan')
  updatePemetaan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: UpdatePemetaanDto,
  ) {
    return this.imporService.updatePemetaan(user, id, dto);
  }

  @Get(':id/pratinjau')
  pratinjau(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
  ) {
    return this.imporService.pratinjau(user, id);
  }

  @Post(':id/jalankan')
  jalankan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: JalankanImporDto,
  ) {
    return this.imporService.jalankan(user, id, dto);
  }

  @Get(':id/log')
  getLog(@Param('id', ParseUuidIdPipe) id: string) {
    return this.imporService.getLog(id);
  }

  @Get(':id/log/unduh')
  async unduhLog(
    @Param('id', ParseUuidIdPipe) id: string,
    @Query('format') format: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const chosenFormat = format?.toLowerCase() === 'csv' ? 'csv' : 'xlsx';
    const { buffer, contentType, filename } = await this.imporService.getLogDownload(
      id,
      chosenFormat,
    );
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-cache');
    res.send(buffer);
  }
}
