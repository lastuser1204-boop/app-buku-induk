import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap() {
  process.env.TZ = process.env.TZ || 'Asia/Jakarta';

  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  configureApp(app, config);

  const port = config.get<number>('PORT', 3000);
  await app.listen(port);
  console.log(`Backend Buku Induk berjalan di http://localhost:${port}/api/v1`);
}

void bootstrap();
