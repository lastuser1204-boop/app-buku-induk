import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface CatatLogInput {
  penggunaId?: string | null;
  aksi: string;
  objek?: string | null;
  objekId?: string | null;
  ringkasan: string;
}

@Injectable()
export class LogAktivitasService {
  constructor(private readonly prisma: PrismaService) {}

  async catat(input: CatatLogInput, tx?: Prisma.TransactionClient): Promise<void> {
    const db = tx ?? this.prisma;
    await db.logAktivitas.create({
      data: {
        penggunaId: input.penggunaId ?? null,
        aksi: input.aksi,
        objek: input.objek ?? null,
        objekId: input.objekId ?? null,
        ringkasan: input.ringkasan,
      },
    });
  }
}
