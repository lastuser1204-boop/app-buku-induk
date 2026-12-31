import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ParseUuidIdPipe } from '../../common/pipes/parse-uuid-id.pipe';
import { CreateTahunPelajaranDto } from './dto/create-tahun-pelajaran.dto';
import { UpdateStatusTahunPelajaranDto } from './dto/update-status-tahun-pelajaran.dto';
import { UpdateTahunPelajaranDto } from './dto/update-tahun-pelajaran.dto';
import { TahunPelajaranService } from './tahun-pelajaran.service';

@Controller('tahun-pelajaran')
export class TahunPelajaranController {
  constructor(private readonly tahunPelajaranService: TahunPelajaranService) {}

  @Get()
  findAll() {
    return this.tahunPelajaranService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUuidIdPipe) id: string) {
    return this.tahunPelajaranService.findOne(id);
  }

  @Post()
  @Roles('Admin')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTahunPelajaranDto) {
    return this.tahunPelajaranService.create(user, dto);
  }

  @Patch(':id')
  @Roles('Admin')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: UpdateTahunPelajaranDto,
  ) {
    return this.tahunPelajaranService.update(user, id, dto);
  }

  @Post(':id/status')
  @Roles('Admin')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: UpdateStatusTahunPelajaranDto,
  ) {
    return this.tahunPelajaranService.updateStatus(user, id, dto);
  }
}
