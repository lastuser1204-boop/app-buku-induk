import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Sekolah } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import { UpdateSekolahDto } from './dto/update-sekolah.dto';

export const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_LOGO_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);
const ALLOWED_LOGO_MIMES = new Set(['image/jpeg', 'image/png']);

export interface SekolahResponse {
  id: number;
  nama: string | null;
  npsn: string | null;
  alamat: string | null;
  kabupaten_kota: string | null;
  provinsi: string | null;
  nama_kepala_sekolah: string | null;
  nip_kepala_sekolah: string | null;
  telepon: string | null;
  email: string | null;
  logo_path: string | null;
  logo_url: string | null;
  jenjang: string | null;
  siap_cetak: boolean;
  updated_at: string;
  updated_by: { id: string; nama: string } | null;
}

type SekolahWithUpdater = Sekolah & {
  updatedBy: { id: string; nama: string } | null;
};

@Injectable()
export class SekolahService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  private getLogoStorageDir(): string {
    const baseStorage = this.config.get<string>('STORAGE_PATH', './storage');
    return path.resolve(baseStorage, 'logo');
  }

  private formatResponse(record: SekolahWithUpdater): SekolahResponse {
    const siapCetak = Boolean(
      record.nama?.trim() && record.namaKepalaSekolah?.trim(),
    );
    return {
      id: record.id,
      nama: record.nama,
      npsn: record.npsn,
      alamat: record.alamat,
      kabupaten_kota: record.kabupatenKota,
      provinsi: record.provinsi,
      nama_kepala_sekolah: record.namaKepalaSekolah,
      nip_kepala_sekolah: record.nipKepalaSekolah,
      telepon: record.telepon,
      email: record.email,
      logo_path: record.logoPath,
      logo_url: record.logoPath ? '/api/v1/sekolah/logo' : null,
      jenjang: record.jenjang,
      siap_cetak: siapCetak,
      updated_at: record.updatedAt.toISOString(),
      updated_by: record.updatedBy,
    };
  }

  private async ensureRow(): Promise<SekolahWithUpdater> {
    const existing = await this.prisma.sekolah.findUnique({
      where: { id: 1 },
      include: {
        updatedBy: { select: { id: true, nama: true } },
      },
    });
    if (existing) {
      return existing;
    }
    return this.prisma.sekolah.create({
      data: { id: 1 },
      include: {
        updatedBy: { select: { id: true, nama: true } },
      },
    });
  }

  async getProfil(): Promise<SekolahResponse> {
    const record = await this.ensureRow();
    return this.formatResponse(record);
  }

  /**
   * Validasi profil cetak untuk dipakai modul Cetak PDF pada Tahap 5 (PRD 6.2 & 15.9).
   */
  async pastikanSiapCetak(): Promise<Sekolah> {
    const sekolah = await this.prisma.sekolah.findUnique({ where: { id: 1 } });
    const namaKosong = !sekolah?.nama?.trim();
    const kepalaKosong = !sekolah?.namaKepalaSekolah?.trim();

    if (!sekolah || namaKosong || kepalaKosong) {
      const kurang: string[] = [];
      if (namaKosong) kurang.push('nama sekolah');
      if (kepalaKosong) kurang.push('nama kepala sekolah');
      throw new BadRequestException(
        `Cetak PDF ditolak karena profil sekolah belum lengkap: ${kurang.join(' dan ')} masih kosong. Lengkapi profil sekolah terlebih dahulu.`,
      );
    }
    return sekolah;
  }

  async updateProfil(user: AuthUser, dto: UpdateSekolahDto): Promise<SekolahResponse> {
    const sebelumnya = await this.ensureRow();

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.sekolah.upsert({
        where: { id: 1 },
        create: {
          id: 1,
          nama: dto.nama,
          npsn: dto.npsn,
          alamat: dto.alamat,
          kabupatenKota: dto.kabupaten_kota,
          provinsi: dto.provinsi,
          namaKepalaSekolah: dto.nama_kepala_sekolah,
          nipKepalaSekolah: dto.nip_kepala_sekolah ?? null,
          telepon: dto.telepon ?? null,
          email: dto.email ?? null,
          jenjang: dto.jenjang ?? null,
          updatedById: user.id,
        },
        update: {
          nama: dto.nama,
          npsn: dto.npsn,
          alamat: dto.alamat,
          kabupatenKota: dto.kabupaten_kota,
          provinsi: dto.provinsi,
          namaKepalaSekolah: dto.nama_kepala_sekolah,
          nipKepalaSekolah: dto.nip_kepala_sekolah ?? null,
          telepon: dto.telepon ?? null,
          email: dto.email ?? null,
          jenjang: dto.jenjang ?? null,
          updatedById: user.id,
        },
        include: {
          updatedBy: { select: { id: true, nama: true } },
        },
      });

      const berubah: string[] = [];
      if (sebelumnya.nama !== result.nama) berubah.push('nama');
      if (sebelumnya.npsn !== result.npsn) berubah.push('npsn');
      if (sebelumnya.alamat !== result.alamat) berubah.push('alamat');
      if (sebelumnya.kabupatenKota !== result.kabupatenKota) berubah.push('kabupaten_kota');
      if (sebelumnya.provinsi !== result.provinsi) berubah.push('provinsi');
      if (sebelumnya.namaKepalaSekolah !== result.namaKepalaSekolah) {
        berubah.push('nama_kepala_sekolah');
      }
      if (sebelumnya.nipKepalaSekolah !== result.nipKepalaSekolah) {
        berubah.push('nip_kepala_sekolah');
      }
      if (sebelumnya.telepon !== result.telepon) berubah.push('telepon');
      if (sebelumnya.email !== result.email) berubah.push('email');
      if (sebelumnya.jenjang !== result.jenjang) berubah.push('jenjang');

      const ringkasan =
        berubah.length > 0
          ? `Admin "${user.username}" memperbarui profil sekolah (${berubah.join(', ')}).`
          : `Admin "${user.username}" menyimpan profil sekolah tanpa perubahan field.`;

      await this.logAktivitas.catat(
        {
          penggunaId: user.id,
          aksi: 'ubah_profil_sekolah',
          objek: 'sekolah',
          objekId: '1',
          ringkasan,
        },
        tx,
      );

      return result;
    });

    return this.formatResponse(updated);
  }

  private detectImageType(buffer: Buffer): 'jpeg' | 'png' | null {
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return 'jpeg';
    }
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return 'png';
    }
    return null;
  }

  async uploadLogo(
    user: AuthUser,
    file?: Express.Multer.File,
  ): Promise<SekolahResponse> {
    if (!file) {
      throw new BadRequestException('Berkas logo wajib diunggah.');
    }

    if (!file.buffer || file.size <= 0) {
      throw new BadRequestException('Berkas logo kosong atau tidak dapat dibaca.');
    }

    if (file.size > MAX_LOGO_SIZE_BYTES) {
      throw new BadRequestException('Ukuran berkas logo maksimal 2 MB.');
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_LOGO_EXTENSIONS.has(ext)) {
      throw new BadRequestException('Ekstensi berkas logo harus .jpg, .jpeg, atau .png.');
    }

    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_LOGO_MIMES.has(mime)) {
      throw new BadRequestException(
        'Format MIME berkas logo tidak didukung. Gunakan berkas JPG atau PNG.',
      );
    }

    const detected = this.detectImageType(file.buffer);
    if (!detected) {
      throw new BadRequestException(
        'Isi berkas bukan gambar JPG atau PNG yang sah.',
      );
    }

    if (
      (detected === 'jpeg' && (mime !== 'image/jpeg' || ext === '.png')) ||
      (detected === 'png' && (mime !== 'image/png' || ext !== '.png'))
    ) {
      throw new BadRequestException(
        'Ekstensi, tipe MIME, dan isi berkas logo tidak cocok. Gunakan berkas JPG atau PNG yang valid.',
      );
    }

    const finalExt = detected === 'png' ? '.png' : '.jpg';
    const uuidFileName = `${randomUUID()}${finalExt}`;
    const logoDir = this.getLogoStorageDir();
    await fs.mkdir(logoDir, { recursive: true });

    const targetPath = path.join(logoDir, uuidFileName);
    await fs.writeFile(targetPath, file.buffer);

    const relativeLogoPath = `logo/${uuidFileName}`;
    const sebelumnya = await this.ensureRow();

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const result = await tx.sekolah.upsert({
          where: { id: 1 },
          create: {
            id: 1,
            logoPath: relativeLogoPath,
            updatedById: user.id,
          },
          update: {
            logoPath: relativeLogoPath,
            updatedById: user.id,
          },
          include: {
            updatedBy: { select: { id: true, nama: true } },
          },
        });

        await this.logAktivitas.catat(
          {
            penggunaId: user.id,
            aksi: 'ubah_profil_sekolah',
            objek: 'sekolah',
            objekId: '1',
            ringkasan: `Admin "${user.username}" mengunggah logo sekolah baru (${uuidFileName}).`,
          },
          tx,
        );

        return result;
      });

      // Hapus berkas logo lama jika ada
      if (sebelumnya.logoPath && sebelumnya.logoPath !== relativeLogoPath) {
        const oldName = path.basename(sebelumnya.logoPath);
        const oldPath = path.join(logoDir, oldName);
        await fs.unlink(oldPath).catch(() => undefined);
      }

      return this.formatResponse(updated);
    } catch (err) {
      await fs.unlink(targetPath).catch(() => undefined);
      throw err;
    }
  }

  async getLogoFile(): Promise<{ buffer: Buffer; contentType: string }> {
    const sekolah = await this.prisma.sekolah.findUnique({ where: { id: 1 } });
    if (!sekolah?.logoPath) {
      throw new NotFoundException('Logo sekolah belum diunggah.');
    }

    const logoDir = this.getLogoStorageDir();
    const safeFileName = path.basename(sekolah.logoPath);
    const fullPath = path.resolve(logoDir, safeFileName);
    if (!fullPath.startsWith(logoDir)) {
      throw new NotFoundException('Berkas logo tidak ditemukan.');
    }

    try {
      const buffer = await fs.readFile(fullPath);
      const ext = path.extname(safeFileName).toLowerCase();
      const contentType = ext === '.png' ? 'image/png' : 'image/jpeg';
      return { buffer, contentType };
    } catch {
      throw new NotFoundException('Berkas logo tidak ditemukan di penyimpanan server.');
    }
  }
}
