import {
  Body,
  Controller,
  Get,
  Post,
  Put,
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
import { UpdateSekolahDto } from './dto/update-sekolah.dto';
import { MAX_LOGO_SIZE_BYTES, SekolahService } from './sekolah.service';

@Controller('sekolah')
export class SekolahController {
  constructor(private readonly sekolahService: SekolahService) {}

  @Get()
  getProfil() {
    return this.sekolahService.getProfil();
  }

  @Get('logo')
  async getLogo(@Res() res: Response): Promise<void> {
    const { buffer, contentType } = await this.sekolahService.getLogoFile();
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, no-cache');
    res.send(buffer);
  }

  @Put()
  @Roles('Admin')
  updateProfil(@CurrentUser() user: AuthUser, @Body() dto: UpdateSekolahDto) {
    return this.sekolahService.updateProfil(user, dto);
  }

  @Post('logo')
  @Roles('Admin')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'file', maxCount: 1 },
        { name: 'logo', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        // Batas multer sedikit di atas 2 MB agar service dapat memberi pesan validasi 400 Bahasa Indonesia,
        // namun tetap melindungi memori server dari berkas berukuran sangat besar.
        limits: { fileSize: MAX_LOGO_SIZE_BYTES * 3 },
      },
    ),
  )
  uploadLogo(
    @CurrentUser() user: AuthUser,
    @UploadedFiles()
    files?: { file?: Express.Multer.File[]; logo?: Express.Multer.File[] },
  ) {
    const uploaded = files?.file?.[0] ?? files?.logo?.[0];
    return this.sekolahService.uploadLogo(user, uploaded);
  }
}
