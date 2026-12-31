import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { validateEnv } from './config/env.validation';
import { AuthModule } from './modules/auth/auth.module';
import { CetakModule } from './modules/cetak/cetak.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { EksporModule } from './modules/ekspor/ekspor.module';
import { ImporModule } from './modules/impor/impor.module';
import { KelasModule } from './modules/kelas/kelas.module';
import { LogAktivitasModule } from './modules/log-aktivitas/log-aktivitas.module';
import { NaikKelasModule } from './modules/naik-kelas/naik-kelas.module';
import { PenggunaModule } from './modules/pengguna/pengguna.module';
import { RaporModule } from './modules/rapor/rapor.module';
import { SekolahModule } from './modules/sekolah/sekolah.module';
import { SetupModule } from './modules/setup/setup.module';
import { SiswaModule } from './modules/siswa/siswa.module';
import { StorageModule } from './modules/storage/storage.module';
import { TahunPelajaranModule } from './modules/tahun-pelajaran/tahun-pelajaran.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    PrismaModule,
    StorageModule,
    LogAktivitasModule,
    SetupModule,
    AuthModule,
    SekolahModule,
    TahunPelajaranModule,
    KelasModule,
    PenggunaModule,
    SiswaModule,
    DashboardModule,
    ImporModule,
    NaikKelasModule,
    CetakModule,
    EksporModule,
    RaporModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
