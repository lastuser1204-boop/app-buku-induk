import { Body, Controller, Get, Post } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { AdminAwalDto } from './dto/admin-awal.dto';
import { SetupService } from './setup.service';

@Public()
@Controller('setup')
export class SetupController {
  constructor(private readonly setupService: SetupService) {}

  @Get('status')
  getStatus() {
    return this.setupService.getStatus();
  }

  @Post('admin-awal')
  buatAdminAwal(@Body() dto: AdminAwalDto) {
    return this.setupService.buatAdminAwal(dto);
  }
}
