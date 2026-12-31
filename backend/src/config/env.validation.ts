export type StorageDriver = 'local' | 'supabase';

export interface EnvConfig {
  DATABASE_URL: string;
  DIRECT_URL?: string;
  JWT_SECRET: string;
  JWT_COOKIE_NAME: string;
  COOKIE_SECURE: boolean;
  COOKIE_SAME_SITE: 'lax' | 'strict' | 'none';
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  FRONTEND_ORIGIN: string;
  TZ: string;
  STORAGE_DRIVER: StorageDriver;
  STORAGE_PATH: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_STORAGE_BUCKET: string;
  PUPPETEER_EXECUTABLE_PATH?: string;
}

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const databaseUrl = String(config.DATABASE_URL ?? '').trim();
  if (!databaseUrl) {
    throw new Error('Konfigurasi environment tidak valid: DATABASE_URL wajib diisi.');
  }

  const directUrl = String(config.DIRECT_URL ?? '').trim();

  const jwtSecret = String(config.JWT_SECRET ?? '').trim();
  if (jwtSecret.length < 16) {
    throw new Error(
      'Konfigurasi environment tidak valid: JWT_SECRET minimal 16 karakter (disarankan minimal 32 karakter acak).',
    );
  }

  const rawSameSite = String(config.COOKIE_SAME_SITE ?? 'lax').toLowerCase();
  if (rawSameSite !== 'lax' && rawSameSite !== 'strict' && rawSameSite !== 'none') {
    throw new Error('COOKIE_SAME_SITE harus bernilai lax, strict, atau none.');
  }

  const rawNodeEnv = String(config.NODE_ENV ?? 'development');
  if (rawNodeEnv !== 'development' && rawNodeEnv !== 'production' && rawNodeEnv !== 'test') {
    throw new Error('NODE_ENV harus bernilai development, production, atau test.');
  }

  const port = Number(config.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error('PORT harus berupa bilangan bulat positif.');
  }

  const rawStorageDriver = String(config.STORAGE_DRIVER ?? 'local').trim().toLowerCase();
  if (rawStorageDriver !== 'local' && rawStorageDriver !== 'supabase') {
    throw new Error('STORAGE_DRIVER harus bernilai local atau supabase.');
  }

  const supabaseUrl = String(config.SUPABASE_URL ?? '').trim();
  const supabaseServiceRoleKey = String(config.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  const supabaseStorageBucket =
    String(config.SUPABASE_STORAGE_BUCKET ?? 'buku-induk-storage').trim() ||
    'buku-induk-storage';

  if (supabaseUrl && !/^https?:\/\//i.test(supabaseUrl)) {
    throw new Error('SUPABASE_URL harus diawali dengan http:// atau https://.');
  }

  if (rawStorageDriver === 'supabase') {
    if (!supabaseUrl) {
      throw new Error(
        'Konfigurasi environment tidak valid: SUPABASE_URL wajib diisi bila STORAGE_DRIVER=supabase.',
      );
    }
    if (!supabaseServiceRoleKey) {
      throw new Error(
        'Konfigurasi environment tidak valid: SUPABASE_SERVICE_ROLE_KEY wajib diisi bila STORAGE_DRIVER=supabase.',
      );
    }
    if (!supabaseStorageBucket) {
      throw new Error(
        'Konfigurasi environment tidak valid: SUPABASE_STORAGE_BUCKET wajib diisi bila STORAGE_DRIVER=supabase.',
      );
    }
  }

  const puppeteerExecutablePath = String(config.PUPPETEER_EXECUTABLE_PATH ?? '').trim();

  return {
    DATABASE_URL: databaseUrl,
    DIRECT_URL: directUrl || undefined,
    JWT_SECRET: jwtSecret,
    JWT_COOKIE_NAME:
      String(config.JWT_COOKIE_NAME ?? 'buku_induk_session').trim() || 'buku_induk_session',
    COOKIE_SECURE: String(config.COOKIE_SECURE ?? 'false').toLowerCase() === 'true',
    COOKIE_SAME_SITE: rawSameSite,
    PORT: port,
    NODE_ENV: rawNodeEnv,
    FRONTEND_ORIGIN: String(config.FRONTEND_ORIGIN ?? 'http://localhost:5173').trim(),
    TZ: String(config.TZ ?? 'Asia/Jakarta').trim(),
    STORAGE_DRIVER: rawStorageDriver,
    STORAGE_PATH: String(config.STORAGE_PATH ?? './storage').trim(),
    SUPABASE_URL: supabaseUrl || undefined,
    SUPABASE_SERVICE_ROLE_KEY: supabaseServiceRoleKey || undefined,
    SUPABASE_STORAGE_BUCKET: supabaseStorageBucket,
    PUPPETEER_EXECUTABLE_PATH: puppeteerExecutablePath || undefined,
  };
}
