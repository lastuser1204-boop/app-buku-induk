import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { ListLogAktivitasQueryDto } from './dto/list-log-aktivitas-query.dto';
import { LogAktivitasService } from './log-aktivitas.service';

@Controller('log-aktivitas')
@Roles('Admin')
export class LogAktivitasController {
  constructor(private readonly logAktivitasService: LogAktivitasService) {}

  @Get()
  list(@Query() query: ListLogAktivitasQueryDto) {
    return this.logAktivitasService.list(query);
  }
}
