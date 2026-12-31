import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as fs from 'fs/promises';
import * as path from 'path';
import { StorageDriver } from '../../config/env.validation';

export interface StoragePutOptions {
  contentType?: string;
  upsert?: boolean;
  cacheControl?: string;
}

export type SignedUploadUrlResult =
  | {
      mode: 'signed';
      key: string;
      signedUrl: string;
      token: string;
    }
  | {
      mode: 'direct';
      key: string;
    };

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: StorageDriver;
  private readonly baseStorageDir: string;
  private readonly bucket: string;
  private readonly supabaseClient: SupabaseClient | null;

  constructor(private readonly config: ConfigService) {
    this.driver = this.config.get<StorageDriver>('STORAGE_DRIVER', 'local');
    this.baseStorageDir = path.resolve(
      this.config.get<string>('STORAGE_PATH', './storage'),
    );
    this.bucket = this.config.get<string>(
      'SUPABASE_STORAGE_BUCKET',
      'buku-induk-storage',
    );

    if (this.driver === 'supabase') {
      const supabaseUrl = this.config.get<string>('SUPABASE_URL');
      const serviceRoleKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
      if (!supabaseUrl || !serviceRoleKey) {
        throw new Error(
          'SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib tersedia saat STORAGE_DRIVER=supabase.',
        );
      }

      this.supabaseClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });
    } else {
      this.supabaseClient = null;
    }
  }

  getDriver(): StorageDriver {
    return this.driver;
  }

  getBucket(): string {
    return this.bucket;
  }

  supportsSignedUpload(): boolean {
    return this.driver === 'supabase' && this.supabaseClient !== null;
  }

  async createSignedUploadUrl(
    relativePath: string,
    options?: { upsert?: boolean },
  ): Promise<SignedUploadUrlResult> {
    const key = this.normalizeKey(relativePath);

    if (this.driver !== 'supabase') {
      return {
        mode: 'direct',
        key,
      };
    }

    const supabase = this.getSupabase();
    const { data, error } = await supabase.storage
      .from(this.bucket)
      .createSignedUploadUrl(key, {
        upsert: options?.upsert ?? false,
      });

    if (error || !data?.signedUrl || !data?.token) {
      this.logger.error(
        `Gagal membuat signed upload URL untuk "${key}" di bucket "${this.bucket}": ${JSON.stringify(error)}`,
      );
      throw new InternalServerErrorException(
        'Gagal menyiapkan URL unggah berkas ke penyimpanan server.',
      );
    }

    return {
      mode: 'signed',
      key: data.path || key,
      signedUrl: data.signedUrl,
      token: data.token,
    };
  }

  /**
   * Normalisasi key objek penyimpanan relatif (mis. "logo/uuid.png") dan cegah path traversal.
   */
  normalizeKey(relativePath: string): string {
    const raw = (relativePath ?? '').trim().replace(/\\/g, '/');
    if (!raw || raw.includes('\0')) {
      throw new BadRequestException('Path berkas penyimpanan tidak valid.');
    }
    if (raw.startsWith('/') || /^[a-zA-Z]:/.test(raw)) {
      throw new BadRequestException('Path berkas penyimpanan tidak boleh absolut.');
    }

    const segments = raw.split('/').filter((seg) => seg.length > 0);
    if (segments.length === 0) {
      throw new BadRequestException('Path berkas penyimpanan tidak valid.');
    }
    for (const seg of segments) {
      if (seg === '.' || seg === '..') {
        throw new BadRequestException('Path berkas penyimpanan tidak valid.');
      }
    }

    return segments.join('/');
  }

  private resolveLocalPath(normalizedKey: string): string {
    const fullPath = path.resolve(this.baseStorageDir, normalizedKey);
    const allowedPrefix = this.baseStorageDir.endsWith(path.sep)
      ? this.baseStorageDir
      : `${this.baseStorageDir}${path.sep}`;
    if (!fullPath.startsWith(allowedPrefix)) {
      throw new BadRequestException('Path berkas penyimpanan di luar direktori yang diizinkan.');
    }
    return fullPath;
  }

  private getSupabase(): SupabaseClient {
    if (!this.supabaseClient) {
      throw new InternalServerErrorException(
        'Klien Supabase Storage belum diinisialisasi.',
      );
    }
    return this.supabaseClient;
  }

  private isSupabaseNotFoundError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const record = err as {
      statusCode?: string | number;
      status?: number;
      error?: string;
      message?: string;
    };
    const statusCode = String(record.statusCode ?? record.status ?? '');
    if (statusCode === '404') return true;
    const combined = `${record.error ?? ''} ${record.message ?? ''}`.toLowerCase();
    return (
      combined.includes('object not found') ||
      combined.includes('not_found') ||
      combined.includes('no such file') ||
      combined.includes('resource was not found')
    );
  }

  async put(
    relativePath: string,
    data: Buffer,
    options?: StoragePutOptions,
  ): Promise<string> {
    const key = this.normalizeKey(relativePath);

    if (this.driver === 'local') {
      const fullPath = this.resolveLocalPath(key);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, data);
      return key;
    }

    const supabase = this.getSupabase();
    const { error } = await supabase.storage.from(this.bucket).upload(key, data, {
      contentType: options?.contentType ?? 'application/octet-stream',
      upsert: options?.upsert ?? false,
      ...(options?.cacheControl ? { cacheControl: options.cacheControl } : {}),
    });

    if (error) {
      this.logger.error(
        `Gagal mengunggah berkas "${key}" ke Supabase Storage bucket "${this.bucket}": ${JSON.stringify(error)}`,
      );
      throw new InternalServerErrorException(
        'Gagal menyimpan berkas ke penyimpanan server.',
      );
    }

    return key;
  }

  async get(relativePath: string): Promise<Buffer> {
    const key = this.normalizeKey(relativePath);

    if (this.driver === 'local') {
      const fullPath = this.resolveLocalPath(key);
      try {
        return await fs.readFile(fullPath);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code === 'ENOENT' || code === 'ENOTDIR') {
          throw new NotFoundException('Berkas tidak ditemukan di penyimpanan server.');
        }
        this.logger.error(`Gagal membaca berkas lokal "${key}": ${String(err)}`);
        throw new InternalServerErrorException(
          'Gagal membaca berkas dari penyimpanan server.',
        );
      }
    }

    const supabase = this.getSupabase();
    const { data, error } = await supabase.storage.from(this.bucket).download(key);

    if (error) {
      if (this.isSupabaseNotFoundError(error)) {
        throw new NotFoundException('Berkas tidak ditemukan di penyimpanan server.');
      }
      this.logger.error(
        `Gagal mengunduh berkas "${key}" dari Supabase Storage bucket "${this.bucket}": ${JSON.stringify(error)}`,
      );
      throw new InternalServerErrorException(
        'Gagal membaca berkas dari penyimpanan server.',
      );
    }

    if (!data) {
      throw new NotFoundException('Berkas tidak ditemukan di penyimpanan server.');
    }

    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async remove(relativePath: string): Promise<void> {
    let key: string;
    try {
      key = this.normalizeKey(relativePath);
    } catch {
      return;
    }

    if (this.driver === 'local') {
      try {
        const fullPath = this.resolveLocalPath(key);
        await fs.unlink(fullPath);
      } catch {
        // Best-effort cleanup
      }
      return;
    }

    try {
      const supabase = this.getSupabase();
      const { error } = await supabase.storage.from(this.bucket).remove([key]);
      if (error) {
        this.logger.warn(
          `Gagal menghapus berkas "${key}" dari Supabase Storage bucket "${this.bucket}": ${JSON.stringify(error)}`,
        );
      }
    } catch (err) {
      this.logger.warn(
        `Gagal menghapus berkas "${key}" dari Supabase Storage: ${String(err)}`,
      );
    }
  }
}
