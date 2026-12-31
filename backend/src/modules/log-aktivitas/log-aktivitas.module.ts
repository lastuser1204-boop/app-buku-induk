import { Global, Module } from '@nestjs/common';
import { LogAktivitasController } from './log-aktivitas.controller';
import { LogAktivitasService } from './log-aktivitas.service';

@Global()
@Module({
  controllers: [LogAktivitasController],
  providers: [LogAktivitasService],
  exports: [LogAktivitasService],
})
export class LogAktivitasModule {}
