import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  process.env.TZ = process.env.TZ || 'Asia/Jakarta';

  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api/v1');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-origin' },
    }),
  );
  app.use(cookieParser());

  const frontendOrigin = config.get<string>('FRONTEND_ORIGIN', 'http://localhost:5173');
  app.enableCors({
    origin: frontendOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        const collectMessages = (
          items: typeof errors,
        ): string[] =>
          items.flatMap((err) => {
            const own = err.constraints ? Object.values(err.constraints) : [];
            const nested = err.children?.length ? collectMessages(err.children) : [];
            return [...own, ...nested];
          });

        const messages = collectMessages(errors);
        return new BadRequestException({
          message: messages.length > 0 ? messages : ['Data input tidak valid.'],
          kode: 'VALIDASI_GAGAL',
        });
      },
    }),
  );

  const port = config.get<number>('PORT', 3000);
  await app.listen(port);
  console.log(`Backend Buku Induk berjalan di http://localhost:${port}/api/v1`);
}

void bootstrap();
