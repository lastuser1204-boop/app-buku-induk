import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ParseUuidIdPipe } from '../../common/pipes/parse-uuid-id.pipe';
import {
  BatchPratinjauRaporDto,
  KonfirmasiUploadRaporDto,
  ListRaporQueryDto,
  RequestUploadUrlDto,
  UploadRaporFieldsDto,
} from './dto/rapor.dto';
import { MAX_RAPOR_SIZE_BYTES } from './rapor.constants';
import { RaporService } from './rapor.service';

@Controller('rapor')
@Roles('Admin', 'Operator')
export class RaporController {
  constructor(private readonly raporService: RaporService) {}

  @Get('upload-mode')
  getUploadMode() {
    return this.raporService.getUploadMode();
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListRaporQueryDto) {
    return this.raporService.list(user, query);
  }

  @Get('siswa/:siswaId')
  listBySiswa(
    @CurrentUser() user: AuthUser,
    @Param('siswaId', ParseUuidIdPipe) siswaId: string,
  ) {
    return this.raporService.listBySiswa(user, siswaId);
  }

  @Post('batch/pratinjau')
  @HttpCode(HttpStatus.OK)
  pratinjauBatch(
    @CurrentUser() user: AuthUser,
    @Body() dto: BatchPratinjauRaporDto,
  ) {
    return this.raporService.pratinjauBatch(user, dto);
  }

  @Post('upload-url')
  @HttpCode(HttpStatus.OK)
  requestUploadUrl(
    @CurrentUser() user: AuthUser,
    @Body() dto: RequestUploadUrlDto,
  ) {
    return this.raporService.requestUploadUrl(user, dto);
  }

  @Post('konfirmasi')
  @HttpCode(HttpStatus.CREATED)
  konfirmasiUpload(
    @CurrentUser() user: AuthUser,
    @Body() dto: KonfirmasiUploadRaporDto,
  ) {
    return this.raporService.konfirmasiUpload(user, dto);
  }

  @Post('siswa/:siswaId')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      // Sedikit di atas 10 MB agar service dapat memberi pesan 400 Bahasa Indonesia yang jelas.
      limits: { fileSize: MAX_RAPOR_SIZE_BYTES + 1024 * 1024 },
    }),
  )
  uploadLangsung(
    @CurrentUser() user: AuthUser,
    @Param('siswaId', ParseUuidIdPipe) siswaId: string,
    @Body() dto: UploadRaporFieldsDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.raporService.uploadLangsung(user, siswaId, dto, file);
  }

  @Get(':id/file')
  async getFile(
    @Param('id', ParseUuidIdPipe) id: string,
    @Query('download') download: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.raporService.getFile(id);
    const isDownload = download === '1' || download === 'true';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${filename}"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buffer);
  }

  @Delete(':id')
  @Roles('Admin')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
  ) {
    return this.raporService.remove(user, id);
  }
}
