import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Express, Request, Response } from 'express';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

let cachedApp: Express | null = null;
let bootstrapPromise: Promise<Express> | null = null;

export async function getServerlessApp(): Promise<Express> {
  if (cachedApp) {
    return cachedApp;
  }

  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      process.env.TZ = process.env.TZ || 'Asia/Jakarta';

      const expressApp = express();
      const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp), {
        logger: ['error', 'warn', 'log'],
      });
      const config = app.get(ConfigService);

      configureApp(app, config);
      await app.init();

      cachedApp = expressApp;
      return expressApp;
    })().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }

  return bootstrapPromise;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  const expressApp = await getServerlessApp();
  expressApp(req, res);
}
