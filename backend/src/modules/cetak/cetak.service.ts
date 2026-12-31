import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as path from 'path';
import { PDFDocument } from 'pdf-lib';
import { PrismaService } from '../../prisma/prisma.service';
import { SekolahService } from '../sekolah/sekolah.service';
import { SiswaService } from '../siswa/siswa.service';
import { StorageService } from '../storage/storage.service';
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
  jumlahRaporTerlampir: number;
  durasiMs: number;
}

const MAX_BATCH_WITH_RAPOR_PDF = 20;

@Injectable()
export class CetakService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly sekolahService: SekolahService,
    private readonly siswaService: SiswaService,
    private readonly templateService: CetakTemplateService,
    private readonly pdfRenderer: CetakPdfRendererService,
  ) {}

  private async mergeSheetWithRaporPdfs(
    mergedDoc: PDFDocument,
    sheetBuffer: Buffer,
    item: SiswaCetakItem,
    strict: boolean,
  ): Promise<number> {
    const sheetDoc = await PDFDocument.load(sheetBuffer);
    const sheetPages = await mergedDoc.copyPages(sheetDoc, sheetDoc.getPageIndices());
    for (const page of sheetPages) {
      mergedDoc.addPage(page);
    }

    let attached = 0;
    for (const rapor of item.siswa.raporDokumen) {
      try {
        const raporBuf = await this.storage.get(rapor.pathFile);
        const raporDoc = await PDFDocument.load(raporBuf, { ignoreEncryption: true });
        const raporPages = await mergedDoc.copyPages(raporDoc, raporDoc.getPageIndices());
        for (const page of raporPages) {
          mergedDoc.addPage(page);
        }
        attached += 1;
      } catch (err) {
        if (strict) {
          throw new BadRequestException(
            `Gagal menggabungkan PDF rapor TP ${rapor.tahunPelajaran.nama} Semester ${rapor.semester} (${rapor.namaFileAsli}): ${err instanceof Error ? err.message : 'berkas tidak dapat dibaca'}.`,
          );
        }
      }
    }
    return attached;
  }

  private async readImageAsDataUri(relativePath: string | null | undefined, folder: 'logo' | 'foto'): Promise<string | null> {
    if (!relativePath?.trim()) return null;
    const safeName = path.posix.basename(relativePath.replace(/\\/g, '/'));
    try {
      const key = this.storage.normalizeKey(`${folder}/${safeName}`);
      const buffer = await this.storage.get(key);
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
    const key = `cetak/${prefix}-${randomUUID()}.pdf`;
    await this.storage.put(key, buffer, { contentType: 'application/pdf' });
  }

  async cetakSatuSiswa(
    id: string,
    opts?: {
      sertakanFoto?: boolean;
      sertakanRapor?: boolean;
      lampirkanPdfRapor?: boolean;
    },
  ): Promise<HasilPdfCetak> {
    const startedAt = Date.now();
    const sertakanFoto = opts?.sertakanFoto ?? true;
    const sertakanRapor = opts?.sertakanRapor ?? true;
    const lampirkanPdfRapor = opts?.lampirkanPdfRapor ?? false;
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

    const item: SiswaCetakItem = { siswa, fotoDataUri };
    const { html, footerTemplate } = this.templateService.buildHtmlDocument({
      sekolah,
      logoDataUri,
      items: [item],
      sertakanFoto,
      sertakanRapor,
      lampirkanPdfRapor,
      tanggalCetak: new Date(),
      judulDokumen: `Buku Induk Siswa - ${siswa.nis} - ${siswa.namaLengkap}`,
    });

    const baseBuffer = await this.pdfRenderer.renderPdf({ html, footerTemplate });

    let finalBuffer = baseBuffer;
    let jumlahRaporTerlampir = 0;

    if (lampirkanPdfRapor && siswa.raporDokumen.length > 0) {
      const mergedDoc = await PDFDocument.create();
      jumlahRaporTerlampir = await this.mergeSheetWithRaporPdfs(
        mergedDoc,
        baseBuffer,
        item,
        true,
      );
      finalBuffer = Buffer.from(await mergedDoc.save());
    }

    await this.savePdfToStorage('siswa', finalBuffer);

    const safeNis = this.sanitizeFilenamePart(siswa.nis);
    return {
      buffer: finalBuffer,
      filename: `buku-induk-${safeNis}.pdf`,
      jumlahSiswa: 1,
      jumlahRaporTerlampir,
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
        jumlah_rapor: 0,
        urutan,
        sertakan_foto: dto.sertakan_foto ?? true,
        sertakan_rapor: dto.sertakan_rapor ?? true,
        lampirkan_pdf_rapor: dto.lampirkan_pdf_rapor ?? false,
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

    const [jumlahSiswa, jumlahRapor, contohRows] = await this.prisma.$transaction([
      this.prisma.siswa.count({ where: resolved.where }),
      this.prisma.raporDokumen.count({ where: { siswa: resolved.where } }),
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
          _count: { select: { raporDokumen: true } },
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
      jumlah_rapor: jumlahRapor,
      urutan,
      sertakan_foto: dto.sertakan_foto ?? true,
      sertakan_rapor: dto.sertakan_rapor ?? true,
      lampirkan_pdf_rapor: dto.lampirkan_pdf_rapor ?? false,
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
          jumlah_rapor: s._count.raporDokumen,
          nama_rombel: chosen?.kelas?.namaRombel ?? null,
        };
      }),
    };
  }

  async cetakBatch(dto: CetakBatchDto): Promise<HasilPdfCetak> {
    const startedAt = Date.now();
    const sekolah = await this.sekolahService.pastikanSiapCetak();
    const sertakanFoto = dto.sertakan_foto ?? true;
    const sertakanRapor = dto.sertakan_rapor ?? true;
    const lampirkanPdfRapor = dto.lampirkan_pdf_rapor ?? false;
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

    if (lampirkanPdfRapor && siswaList.length > MAX_BATCH_WITH_RAPOR_PDF) {
      throw new BadRequestException(
        `Penggabungan lampiran PDF rapor pada cetak batch dibatasi maksimal ${MAX_BATCH_WITH_RAPOR_PDF} siswa sekaligus (filter saat ini memuat ${siswaList.length} siswa). Persempit filter per kelas atau matikan opsi "Gabungkan file PDF rapor".`,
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
    const hasAnyRaporPdf =
      lampirkanPdfRapor && items.some((it) => it.siswa.raporDokumen.length > 0);

    let buffer: Buffer;
    let jumlahRaporTerlampir = 0;

    if (hasAnyRaporPdf) {
      const docs = items.map((item) =>
        this.templateService.buildHtmlDocument({
          sekolah,
          logoDataUri,
          items: [item],
          sertakanFoto,
          sertakanRapor,
          lampirkanPdfRapor: true,
          tanggalCetak,
          judulDokumen: `Buku Induk Siswa - ${item.siswa.nis}`,
        }),
      );
      const sheetBuffers = await this.pdfRenderer.renderPdfMany(docs);
      const mergedDoc = await PDFDocument.create();
      for (let i = 0; i < items.length; i += 1) {
        jumlahRaporTerlampir += await this.mergeSheetWithRaporPdfs(
          mergedDoc,
          sheetBuffers[i],
          items[i],
          false,
        );
      }
      buffer = Buffer.from(await mergedDoc.save());
    } else {
      const { html, footerTemplate } = this.templateService.buildHtmlDocument({
        sekolah,
        logoDataUri,
        items,
        sertakanFoto,
        sertakanRapor,
        lampirkanPdfRapor: false,
        tanggalCetak,
        judulDokumen: `Buku Induk Siswa Batch (${siswaList.length} siswa)`,
      });
      buffer = await this.pdfRenderer.renderPdf({ html, footerTemplate });
    }

    await this.savePdfToStorage('batch', buffer);

    const stamp = this.formatDateStampJakarta(tanggalCetak);
    return {
      buffer,
      filename: `buku-induk-batch-${stamp}-${siswaList.length}-siswa.pdf`,
      jumlahSiswa: siswaList.length,
      jumlahRaporTerlampir,
      durasiMs: Date.now() - startedAt,
    };
  }
}
