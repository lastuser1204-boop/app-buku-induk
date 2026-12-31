import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ParseUuidIdPipe } from '../../common/pipes/parse-uuid-id.pipe';
import { CreatePenggunaDto } from './dto/create-pengguna.dto';
import { ResetPasswordPenggunaDto } from './dto/reset-password-pengguna.dto';
import { UpdatePenggunaDto } from './dto/update-pengguna.dto';
import { PenggunaService } from './pengguna.service';

@Controller('pengguna')
@Roles('Admin')
export class PenggunaController {
  constructor(private readonly penggunaService: PenggunaService) {}

  @Get()
  findAll() {
    return this.penggunaService.findAll();
  }

  @Post()
  createOperator(@CurrentUser() user: AuthUser, @Body() dto: CreatePenggunaDto) {
    return this.penggunaService.createOperator(user, dto);
  }

  @Patch(':id')
  updateNama(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: UpdatePenggunaDto,
  ) {
    return this.penggunaService.updateNama(user, id, dto);
  }

  @Post(':id/nonaktifkan')
  nonaktifkan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
  ) {
    return this.penggunaService.nonaktifkan(user, id);
  }

  @Post(':id/aktifkan')
  aktifkan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
  ) {
    return this.penggunaService.aktifkan(user, id);
  }

  @Post(':id/reset-password')
  resetPassword(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: ResetPasswordPenggunaDto,
  ) {
    return this.penggunaService.resetPassword(user, id, dto);
  }
}
