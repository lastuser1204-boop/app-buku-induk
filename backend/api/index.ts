import type { Request, Response } from 'express';
import { getServerlessApp } from '../dist/serverless';

export default async function handler(req: Request, res: Response): Promise<void> {
  const app = await getServerlessApp();
  app(req, res);
}
