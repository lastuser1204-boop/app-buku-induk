import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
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
import { ArsipSiswaDto } from './dto/arsip-siswa.dto';
import { CreatePeristiwaDto } from './dto/create-peristiwa.dto';
import { CreateSiswaDto } from './dto/create-siswa.dto';
import { ListSiswaQueryDto } from './dto/list-siswa-query.dto';
import { UpdateSiswaDto } from './dto/update-siswa.dto';
import { MAX_FOTO_SIZE_BYTES } from './siswa.constants';
import { SiswaService } from './siswa.service';

@Controller('siswa')
export class SiswaController {
  constructor(private readonly siswaService: SiswaService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListSiswaQueryDto) {
    return this.siswaService.list(user, query);
  }

  @Post()
  @Roles('Admin', 'Operator')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateSiswaDto) {
    return this.siswaService.create(user, dto);
  }

  @Get(':id')
  findById(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
  ) {
    return this.siswaService.findById(user, id);
  }

  @Patch(':id')
  @Roles('Admin', 'Operator')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: UpdateSiswaDto,
  ) {
    return this.siswaService.update(user, id, dto);
  }

  @Post(':id/arsip')
  @Roles('Admin')
  arsip(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: ArsipSiswaDto,
  ) {
    return this.siswaService.arsip(user, id, dto);
  }

  @Get(':id/foto')
  async getFoto(
    @Param('id', ParseUuidIdPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, contentType } = await this.siswaService.getFotoFile(id);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, no-cache');
    res.send(buffer);
  }

  @Post(':id/foto')
  @Roles('Admin', 'Operator')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'file', maxCount: 1 },
        { name: 'foto', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        // Batas multer sedikit di atas 2 MB agar service dapat memberi pesan validasi 400 Bahasa Indonesia,
        // namun tetap melindungi memori server dari berkas berukuran sangat besar.
        limits: { fileSize: MAX_FOTO_SIZE_BYTES * 3 },
      },
    ),
  )
  uploadFoto(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @UploadedFiles()
    files?: { file?: Express.Multer.File[]; foto?: Express.Multer.File[] },
  ) {
    const uploaded = files?.file?.[0] ?? files?.foto?.[0];
    return this.siswaService.uploadFoto(user, id, uploaded);
  }

  @Get(':id/riwayat')
  getRiwayat(@Param('id', ParseUuidIdPipe) id: string) {
    return this.siswaService.getRiwayat(id);
  }

  @Post(':id/peristiwa')
  @Roles('Admin', 'Operator')
  createPeristiwa(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: CreatePeristiwaDto,
  ) {
    return this.siswaService.createPeristiwa(user, id, dto);
  }
}
