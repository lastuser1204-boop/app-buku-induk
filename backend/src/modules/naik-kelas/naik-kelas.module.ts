import { Module } from '@nestjs/common';
import { NaikKelasController } from './naik-kelas.controller';
import { NaikKelasService } from './naik-kelas.service';

@Module({
  controllers: [NaikKelasController],
  providers: [NaikKelasService],
  exports: [NaikKelasService],
})
export class NaikKelasModule {}
