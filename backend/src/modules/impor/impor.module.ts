import { Module } from '@nestjs/common';
import { ImporParserService } from './impor-parser.service';
import { ImporController } from './impor.controller';
import { ImporService } from './impor.service';

@Module({
  controllers: [ImporController],
  providers: [ImporParserService, ImporService],
  exports: [ImporService, ImporParserService],
})
export class ImporModule {}
