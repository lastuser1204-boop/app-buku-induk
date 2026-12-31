import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ParseUuidIdPipe } from '../../common/pipes/parse-uuid-id.pipe';
import { CreatePratinjauNaikKelasDto } from './dto/create-pratinjau-naik-kelas.dto';
import { PetakanRombelDto } from './dto/petakan-rombel.dto';
import { UpdateNaikKelasItemDto } from './dto/update-naik-kelas-item.dto';
import { NaikKelasService } from './naik-kelas.service';

@Controller('naik-kelas')
@Roles('Admin')
export class NaikKelasController {
  constructor(private readonly naikKelasService: NaikKelasService) {}

  @Get()
  listProses() {
    return this.naikKelasService.listProses();
  }

  @Post('pratinjau')
  buatPratinjau(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePratinjauNaikKelasDto,
  ) {
    return this.naikKelasService.buatPratinjau(user, dto);
  }

  @Get(':id')
  getDetail(@Param('id', ParseUuidIdPipe) id: string) {
    return this.naikKelasService.getDetail(id);
  }

  @Patch(':id/item/:itemId')
  updateItem(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Param('itemId', ParseUuidIdPipe) itemId: string,
    @Body() dto: UpdateNaikKelasItemDto,
  ) {
    return this.naikKelasService.updateItem(user, id, itemId, dto);
  }

  @Post(':id/petakan-rombel')
  petakanRombel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: PetakanRombelDto,
  ) {
    return this.naikKelasService.petakanRombel(user, id, dto);
  }

  @Post(':id/konfirmasi')
  konfirmasi(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
  ) {
    return this.naikKelasService.konfirmasi(user, id);
  }

  @Post(':id/batal')
  batal(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
  ) {
    return this.naikKelasService.batal(user, id);
  }
}
