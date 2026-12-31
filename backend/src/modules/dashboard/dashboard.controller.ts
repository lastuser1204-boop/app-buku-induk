import { Controller, Get, Query } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { TidakLengkapQueryDto } from './dto/tidak-lengkap-query.dto';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  getRingkasan() {
    return this.dashboardService.getRingkasan();
  }

  @Get('tidak-lengkap')
  getTidakLengkap(@Query() query: TidakLengkapQueryDto) {
    return this.dashboardService.getTidakLengkap(query);
  }
}
