import { Global, Module } from '@nestjs/common';
import { LogAktivitasService } from './log-aktivitas.service';

// Pada Tahap 1 hanya menyediakan service internal untuk mencatat log auth & setup.
// Endpoint GET /api/v1/log-aktivitas baru ditambahkan pada Tahap 5.
@Global()
@Module({
  providers: [LogAktivitasService],
  exports: [LogAktivitasService],
})
export class LogAktivitasModule {}
