import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { SekolahService } from '../sekolah/sekolah.service';
import { SiswaService } from '../siswa/siswa.service';
import { CetakPdfRendererService } from './cetak-pdf-renderer.service';
import {
  CETAK_SISWA_INCLUDE,
  CetakTemplateService,
  SiswaCetakItem,
} from './cetak-template.service';
import { CetakBatchDto } from './dto/cetak-batch.dto';

export interface HasilPdfCetak {
  buffer: Buffer;
  filename: string;
  jumlahSiswa: number;
  durasiMs: number;
}

@Injectable()
export class CetakService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly sekolahService: SekolahService,
    private readonly siswaService: SiswaService,
    private readonly templateService: CetakTemplateService,
    private readonly pdfRenderer: CetakPdfRendererService,
  ) {}

  private getStorageBaseDir(): string {
    return path.resolve(this.config.get<string>('STORAGE_PATH', './storage'));
  }

  private getCetakDir(): string {
    return path.join(this.getStorageBaseDir(), 'cetak');
  }

  private async readImageAsDataUri(relativePath: string | null | undefined, folder: 'logo' | 'foto'): Promise<string | null> {
    if (!relativePath?.trim()) return null;
    const baseDir = path.join(this.getStorageBaseDir(), folder);
    const safeName = path.basename(relativePath);
    const fullPath = path.resolve(baseDir, safeName);
    if (!fullPath.startsWith(baseDir)) {
      return null;
    }

    try {
      const buffer = await fs.readFile(fullPath);
      const ext = path.extname(safeName).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
      return `data:${mime};base64,${buffer.toString('base64')}`;
    } catch {
      return null;
    }
  }

  private sanitizeFilenamePart(value: string): string {
    const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    return cleaned || 'siswa';
  }

  private formatDateStampJakarta(date: Date): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }

  private async savePdfToStorage(prefix: 'siswa' | 'batch', buffer: Buffer): Promise<void> {
    const cetakDir = this.getCetakDir();
    await fs.mkdir(cetakDir, { recursive: true });
    const filePath = path.join(cetakDir, `${prefix}-${randomUUID()}.pdf`);
    await fs.writeFile(filePath, buffer);
  }

  async cetakSatuSiswa(id: string, sertakanFoto = true): Promise<HasilPdfCetak> {
    const startedAt = Date.now();
    const sekolah = await this.sekolahService.pastikanSiapCetak();

    const siswa = await this.prisma.siswa.findUnique({
      where: { id },
      include: CETAK_SISWA_INCLUDE,
    });
    if (!siswa) {
      throw new NotFoundException('Data siswa tidak ditemukan.');
    }

    const [logoDataUri, fotoDataUri] = await Promise.all([
      this.readImageAsDataUri(sekolah.logoPath, 'logo'),
      sertakanFoto ? this.readImageAsDataUri(siswa.fotoPath, 'foto') : Promise.resolve(null),
    ]);

    const { html, footerTemplate } = this.templateService.buildHtmlDocument({
      sekolah,
      logoDataUri,
      items: [{ siswa, fotoDataUri }],
      sertakanFoto,
      tanggalCetak: new Date(),
      judulDokumen: `Buku Induk Siswa - ${siswa.nis} - ${siswa.namaLengkap}`,
    });

    const buffer = await this.pdfRenderer.renderPdf({ html, footerTemplate });
    await this.savePdfToStorage('siswa', buffer);

    const safeNis = this.sanitizeFilenamePart(siswa.nis);
    return {
      buffer,
      filename: `buku-induk-${safeNis}.pdf`,
      jumlahSiswa: 1,
      durasiMs: Date.now() - startedAt,
    };
  }

  async pratinjauBatch(dto: CetakBatchDto) {
    const urutan = dto.urutan ?? 'nis';
    const [profil, resolved] = await Promise.all([
      this.sekolahService.getProfil(),
      this.siswaService.resolveFilterWhere(dto),
    ]);

    const kurang: string[] = [];
    if (!profil.nama?.trim()) kurang.push('nama sekolah');
    if (!profil.nama_kepala_sekolah?.trim()) kurang.push('nama kepala sekolah');
    const siapCetak = kurang.length === 0;
    const pesanProfil = siapCetak
      ? null
      : `Cetak PDF belum dapat dijalankan karena profil sekolah belum lengkap: ${kurang.join(' dan ')} masih kosong.`;

    if (resolved.emptyBecauseNoTahunBerjalan) {
      return {
        jumlah_siswa: 0,
        urutan,
        sertakan_foto: dto.sertakan_foto ?? true,
        siap_cetak: siapCetak,
        pesan_profil: pesanProfil,
        filter_aktif: {
          tahun_pelajaran_id: null,
          tahun_pelajaran_nama: null,
          status: resolved.effectiveStatus ?? 'semua',
          arsip: resolved.arsipMode,
        },
        contoh_siswa: [],
      };
    }

    const orderBy =
      urutan === 'nama'
        ? [{ namaLengkap: 'asc' as const }, { nis: 'asc' as const }]
        : [{ nis: 'asc' as const }, { namaLengkap: 'asc' as const }];

    const [jumlahSiswa, contohRows] = await this.prisma.$transaction([
      this.prisma.siswa.count({ where: resolved.where }),
      this.prisma.siswa.findMany({
        where: resolved.where,
        orderBy,
        take: 15,
        select: {
          id: true,
          nis: true,
          nisn: true,
          namaLengkap: true,
          status: true,
          diarsipkan: true,
          fotoPath: true,
          keanggotaanKelas: {
            include: {
              tahunPelajaran: { select: { id: true, nama: true, status: true } },
              kelas: { select: { namaRombel: true } },
            },
            orderBy: [{ tahunPelajaran: { nama: 'desc' } }, { createdAt: 'desc' }],
          },
        },
      }),
    ]);

    return {
      jumlah_siswa: jumlahSiswa,
      urutan,
      sertakan_foto: dto.sertakan_foto ?? true,
      siap_cetak: siapCetak,
      pesan_profil: pesanProfil,
      filter_aktif: {
        tahun_pelajaran_id: resolved.effectiveTahunId,
        tahun_pelajaran_nama: resolved.effectiveTahunNama,
        status: resolved.effectiveStatus ?? 'semua',
        arsip: resolved.arsipMode,
      },
      contoh_siswa: contohRows.map((s) => {
        const chosen =
          (resolved.effectiveTahunId
            ? s.keanggotaanKelas.find(
                (k) => k.tahunPelajaranId === resolved.effectiveTahunId,
              )
            : null) ??
          s.keanggotaanKelas.find((k) => k.tahunPelajaran.status === 'Berjalan') ??
          s.keanggotaanKelas[0] ??
          null;
        return {
          id: s.id,
          nis: s.nis,
          nisn: s.nisn,
          nama_lengkap: s.namaLengkap,
          status: s.status,
          diarsipkan: s.diarsipkan,
          ada_foto: Boolean(s.fotoPath?.trim()),
          nama_rombel: chosen?.kelas?.namaRombel ?? null,
        };
      }),
    };
  }

  async cetakBatch(dto: CetakBatchDto): Promise<HasilPdfCetak> {
    const startedAt = Date.now();
    const sekolah = await this.sekolahService.pastikanSiapCetak();
    const sertakanFoto = dto.sertakan_foto ?? true;
    const urutan = dto.urutan ?? 'nis';

    const resolved = await this.siswaService.resolveFilterWhere(dto);
    if (resolved.emptyBecauseNoTahunBerjalan) {
      throw new BadRequestException(
        'Belum ada tahun pelajaran berstatus Berjalan sehingga tidak ada siswa yang dapat dicetak.',
      );
    }

    const orderBy =
      urutan === 'nama'
        ? [{ namaLengkap: 'asc' as const }, { nis: 'asc' as const }]
        : [{ nis: 'asc' as const }, { namaLengkap: 'asc' as const }];

    const siswaList = await this.prisma.siswa.findMany({
      where: resolved.where,
      include: CETAK_SISWA_INCLUDE,
      orderBy,
    });

    if (siswaList.length === 0) {
      throw new BadRequestException(
        'Tidak ada siswa yang sesuai dengan filter cetak batch saat ini.',
      );
    }

    const [logoDataUri, fotoList] = await Promise.all([
      this.readImageAsDataUri(sekolah.logoPath, 'logo'),
      sertakanFoto
        ? Promise.all(
            siswaList.map((s) => this.readImageAsDataUri(s.fotoPath, 'foto')),
          )
        : Promise.resolve(siswaList.map(() => null)),
    ]);

    const items: SiswaCetakItem[] = siswaList.map((siswa, idx) => ({
      siswa,
      fotoDataUri: fotoList[idx],
    }));

    const tanggalCetak = new Date();
    const { html, footerTemplate } = this.templateService.buildHtmlDocument({
      sekolah,
      logoDataUri,
      items,
      sertakanFoto,
      tanggalCetak,
      judulDokumen: `Buku Induk Siswa Batch (${siswaList.length} siswa)`,
    });

    const buffer = await this.pdfRenderer.renderPdf({ html, footerTemplate });
    await this.savePdfToStorage('batch', buffer);

    const stamp = this.formatDateStampJakarta(tanggalCetak);
    return {
      buffer,
      filename: `buku-induk-batch-${stamp}-${siswaList.length}-siswa.pdf`,
      jumlahSiswa: siswaList.length,
      durasiMs: Date.now() - startedAt,
    };
  }
}
