import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

const DEFAULT_MESSAGE_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Permintaan tidak valid. Periksa kembali data yang dikirim.',
  [HttpStatus.UNAUTHORIZED]: 'Sesi tidak valid atau belum login. Silakan masuk terlebih dahulu.',
  [HttpStatus.FORBIDDEN]: 'Anda tidak memiliki hak akses untuk tindakan ini.',
  [HttpStatus.NOT_FOUND]: 'Data atau alamat yang diminta tidak ditemukan.',
  [HttpStatus.CONFLICT]: 'Terjadi konflik aturan bisnis.',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Ukuran berkas melebihi batas maksimal yang diizinkan.',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Terlalu banyak percobaan. Silakan tunggu sebentar lalu coba lagi.',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Terjadi kesalahan pada server.',
};

const ERROR_LABEL_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.UNAUTHORIZED]: 'Unauthorized',
  [HttpStatus.FORBIDDEN]: 'Forbidden',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Payload Too Large',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too Many Requests',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Internal Server Error',
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = DEFAULT_MESSAGE_BY_STATUS[statusCode];
    let kode: string | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const body = res as Record<string, unknown>;
        if (typeof body.kode === 'string') {
          kode = body.kode;
        }
        if (Array.isArray(body.message)) {
          message = body.message.map((m) => String(m));
        } else if (typeof body.message === 'string') {
          message =
            body.message === 'Unauthorized'
              ? DEFAULT_MESSAGE_BY_STATUS[HttpStatus.UNAUTHORIZED]
              : body.message === 'Forbidden resource'
                ? DEFAULT_MESSAGE_BY_STATUS[HttpStatus.FORBIDDEN]
                : body.message === 'File too large'
                  ? 'Ukuran berkas melebihi batas maksimal 2 MB.'
                  : body.message;
        } else {
          message = DEFAULT_MESSAGE_BY_STATUS[statusCode] ?? message;
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        statusCode = HttpStatus.CONFLICT;
        message = 'Data yang sama sudah terdaftar di sistem.';
        kode = 'DATA_DUPLIKAT';
      } else if (exception.code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        message = 'Data tidak ditemukan.';
      } else if (exception.code === 'P2003') {
        statusCode = HttpStatus.CONFLICT;
        message = 'Data masih digunakan oleh rekaman lain dan tidak dapat diubah atau dihapus.';
      } else {
        this.logger.error(`Prisma error ${exception.code}: ${exception.message}`);
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
    } else {
      this.logger.error(`Unhandled non-Error exception: ${String(exception)}`);
    }

    response.status(statusCode).json({
      statusCode,
      error: ERROR_LABEL_BY_STATUS[statusCode] ?? 'Error',
      message,
      ...(kode ? { kode } : {}),
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
