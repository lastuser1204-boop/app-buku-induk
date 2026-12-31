import { BadRequestException, INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

export function configureApp(app: INestApplication, config: ConfigService): void {
  const isServerlessOrProd =
    process.env.VERCEL === '1' ||
    config.get<string>('NODE_ENV') === 'production';

  if (isServerlessOrProd) {
    const instance = app.getHttpAdapter()?.getInstance?.();
    if (instance && typeof instance.set === 'function') {
      instance.set('trust proxy', 1);
    }
  }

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
    exposedHeaders: [
      'Content-Disposition',
      'X-Jumlah-Siswa',
      'X-Durasi-Ms',
      'X-Ekspor-Jumlah-Siswa',
      'X-Rapor-Terlampir',
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        const collectMessages = (items: typeof errors): string[] =>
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
}
