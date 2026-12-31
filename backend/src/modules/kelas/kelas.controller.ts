import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ParseUuidIdPipe } from '../../common/pipes/parse-uuid-id.pipe';
import { CreateKelasDto } from './dto/create-kelas.dto';
import { ListKelasQueryDto } from './dto/list-kelas-query.dto';
import { UpdateKelasDto } from './dto/update-kelas.dto';
import { KelasService } from './kelas.service';

@Controller('kelas')
export class KelasController {
  constructor(private readonly kelasService: KelasService) {}

  @Get()
  findAll(@Query() query: ListKelasQueryDto) {
    return this.kelasService.findAll(query);
  }

  @Post()
  @Roles('Admin')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateKelasDto) {
    return this.kelasService.create(user, dto);
  }

  @Patch(':id')
  @Roles('Admin')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: UpdateKelasDto,
  ) {
    return this.kelasService.update(user, id, dto);
  }

  @Post(':id/nonaktifkan')
  @Roles('Admin')
  nonaktifkan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
  ) {
    return this.kelasService.nonaktifkan(user, id);
  }
}
