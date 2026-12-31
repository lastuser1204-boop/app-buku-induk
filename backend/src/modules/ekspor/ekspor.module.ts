import { Module } from '@nestjs/common';
import { EksporController } from './ekspor.controller';
import { EksporService } from './ekspor.service';

@Module({
  controllers: [EksporController],
  providers: [EksporService],
})
export class EksporModule {}
