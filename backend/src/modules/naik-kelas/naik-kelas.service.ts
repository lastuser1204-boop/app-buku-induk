import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import {
  getTodayJakartaDateString,
  parseDateOnlyUtc,
} from '../siswa/siswa.constants';
import { CreatePratinjauNaikKelasDto } from './dto/create-pratinjau-naik-kelas.dto';
import { PetakanRombelDto } from './dto/petakan-rombel.dto';
import { UpdateNaikKelasItemDto } from './dto/update-naik-kelas-item.dto';

function mapJenjangToTingkatAkhir(jenjang: string | null | undefined): number | null {
  switch (jenjang) {
    case 'SD':
      return 6;
    case 'SMP':
      return 9;
    case 'SMA':
    case 'SMK':
      return 12;
    default:
      return null;
  }
}

/**
 * Mencari padanan rombel tujuan secara cerdas (misal "7A" tingkat 7 -> "8A" tingkat 8).
 * Mengembalikan null bila tidak ditemukan padanan unik agar Admin memetakan manual.
 */
function suggestKelasTujuanId(
  kelasAsal: { namaRombel: string; tingkat: number },
  kelasTujuanList: Array<{ id: string; namaRombel: string; tingkat: number }>,
): string | null {
  const nextTingkat = kelasAsal.tingkat + 1;
  const candidates = kelasTujuanList.filter((k) => k.tingkat === nextTingkat);
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0].id;

  const expectedName = kelasAsal.namaRombel.replace(
    String(kelasAsal.tingkat),
    String(nextTingkat),
  );
  const exactMatch = candidates.find(
    (k) => k.namaRombel.trim().toLowerCase() === expectedName.trim().toLowerCase(),
  );
  if (exactMatch) return exactMatch.id;

  const suffixAsal = kelasAsal.namaRombel.replace(/^\D*\d+/, '').trim().toLowerCase();
  if (suffixAsal) {
    const suffixMatches = candidates.filter((k) => {
      const suf = k.namaRombel.replace(/^\D*\d+/, '').trim().toLowerCase();
      return suf === suffixAsal;
    });
    if (suffixMatches.length === 1) return suffixMatches[0].id;
  }

  return null;
}

@Injectable()
export class NaikKelasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  async listProses() {
    const rows = await this.prisma.prosesNaikKelas.findMany({
      take: 30,
      orderBy: { createdAt: 'desc' },
      include: {
        tahunAsal: { select: { id: true, nama: true, status: true } },
        tahunTujuan: { select: { id: true, nama: true, status: true } },
        createdBy: { select: { id: true, nama: true, username: true } },
        _count: { select: { items: true } },
      },
    });

    const sekolah = await this.prisma.sekolah.findUnique({
      where: { id: 1 },
      select: { jenjang: true },
    });

    return {
      jenjang_sekolah: sekolah?.jenjang ?? null,
      tingkat_akhir_default: mapJenjangToTingkatAkhir(sekolah?.jenjang),
      items: rows.map((r) => ({
        id: r.id,
        tahun_asal: r.tahunAsal,
        tahun_tujuan: r.tahunTujuan,
        status: r.status,
        jumlah_siswa: r._count.items,
        created_by: r.createdBy,
        created_at: r.createdAt.toISOString(),
        dikonfirmasi_pada: r.dikonfirmasiPada?.toISOString() ?? null,
        dibatalkan_pada: r.dibatalkanPada?.toISOString() ?? null,
      })),
    };
  }

  async buatPratinjau(user: AuthUser, dto: CreatePratinjauNaikKelasDto) {
    if (dto.tahun_asal_id === dto.tahun_tujuan_id) {
      throw new BadRequestException(
        'Tahun pelajaran asal dan tahun pelajaran tujuan tidak boleh sama.',
      );
    }

    const [tahunAsal, tahunTujuan, sekolah] = await Promise.all([
      this.prisma.tahunPelajaran.findUnique({
        where: { id: dto.tahun_asal_id },
        select: { id: true, nama: true, status: true },
      }),
      this.prisma.tahunPelajaran.findUnique({
        where: { id: dto.tahun_tujuan_id },
        select: { id: true, nama: true, status: true },
      }),
      this.prisma.sekolah.findUnique({
        where: { id: 1 },
        select: { jenjang: true },
      }),
    ]);

    if (!tahunAsal) {
      throw new NotFoundException('Tahun pelajaran asal tidak ditemukan.');
    }
    if (!tahunTujuan) {
      throw new NotFoundException('Tahun pelajaran tujuan tidak ditemukan.');
    }
    if (tahunAsal.status === 'Ditutup') {
      throw new ConflictException(
        `Tahun pelajaran asal "${tahunAsal.nama}" berstatus Ditutup. Buka kembali sebagai Aktif-koreksi terlebih dahulu.`,
      );
    }
    if (tahunTujuan.status === 'Ditutup') {
      throw new ConflictException(
        `Tahun pelajaran tujuan "${tahunTujuan.nama}" berstatus Ditutup. Buka kembali sebagai Aktif-koreksi terlebih dahulu.`,
      );
    }

    // Cek tingkat akhir dari profil sekolah atau input eksplisit Admin (jangan menebak diam-diam!)
    const tingkatAkhirFromProfil = mapJenjangToTingkatAkhir(sekolah?.jenjang);
    const tingkatAkhir = dto.tingkat_akhir ?? tingkatAkhirFromProfil;
    if (!tingkatAkhir) {
      throw new BadRequestException(
        'Jenjang sekolah belum diisi pada Profil Sekolah. Lengkapi jenjang (SD/SMP/SMA/SMK) di Profil Sekolah atau tentukan tingkat akhir secara eksplisit sebelum membuat pratinjau naik kelas.',
      );
    }

    // Cek apakah pasangan tahun sudah pernah dikonfirmasi
    const sudahDikonfirmasi = await this.prisma.prosesNaikKelas.findFirst({
      where: {
        tahunAsalId: dto.tahun_asal_id,
        tahunTujuanId: dto.tahun_tujuan_id,
        status: 'dikonfirmasi',
      },
      select: { id: true },
    });
    if (sudahDikonfirmasi) {
      throw new ConflictException(
        `Proses naik kelas dari ${tahunAsal.nama} ke ${tahunTujuan.nama} sudah pernah dikonfirmasi. Batalkan proses sebelumnya terlebih dahulu jika ingin menjalankan ulang.`,
      );
    }

    // Cek apakah masih ada pratinjau aktif untuk pasangan tahun yang sama
    const pratinjauAktif = await this.prisma.prosesNaikKelas.findFirst({
      where: {
        tahunAsalId: dto.tahun_asal_id,
        tahunTujuanId: dto.tahun_tujuan_id,
        status: 'pratinjau',
      },
      select: { id: true },
    });
    if (pratinjauAktif) {
      throw new ConflictException({
        message: `Sudah ada pratinjau naik kelas dari ${tahunAsal.nama} ke ${tahunTujuan.nama} yang belum dikonfirmasi. Buka atau batalkan pratinjau tersebut terlebih dahulu.`,
        kode: 'PRATINJAU_SUDAH_ADA',
        proses_id: pratinjauAktif.id,
      });
    }

    const [keanggotaanAsal, kelasTujuanAktif] = await Promise.all([
      this.prisma.keanggotaanKelas.findMany({
        where: {
          tahunPelajaranId: dto.tahun_asal_id,
          kelasId: { not: null },
          siswa: {
            status: 'Aktif',
            diarsipkan: false,
          },
        },
        include: {
          siswa: {
            select: { id: true, nis: true, namaLengkap: true },
          },
          kelas: {
            select: { id: true, namaRombel: true, tingkat: true },
          },
        },
        orderBy: [
          { kelas: { tingkat: 'asc' } },
          { kelas: { namaRombel: 'asc' } },
          { siswa: { namaLengkap: 'asc' } },
        ],
      }),
      this.prisma.kelas.findMany({
        where: {
          tahunPelajaranId: dto.tahun_tujuan_id,
          aktif: true,
        },
        select: { id: true, namaRombel: true, tingkat: true },
        orderBy: [{ tingkat: 'asc' }, { namaRombel: 'asc' }],
      }),
    ]);

    if (keanggotaanAsal.length === 0) {
      throw new BadRequestException(
        `Tidak ada siswa berstatus Aktif yang memiliki kelas pada tahun pelajaran asal "${tahunAsal.nama}".`,
      );
    }

    // Hanya menulis tabel pratinjau proses_naik_kelas & item — TIDAK mengubah data siswa!
    const created = await this.prisma.$transaction(async (tx) => {
      const proses = await tx.prosesNaikKelas.create({
        data: {
          tahunAsalId: dto.tahun_asal_id,
          tahunTujuanId: dto.tahun_tujuan_id,
          status: 'pratinjau',
          createdById: user.id,
        },
      });

      const itemsData = keanggotaanAsal.map((k) => {
        const kelasAsal = k.kelas!;
        const isTingkatAkhir = kelasAsal.tingkat >= tingkatAkhir;
        const keputusan = isTingkatAkhir ? 'lulus' : 'naik';
        const kelasTujuanId = isTingkatAkhir
          ? null
          : suggestKelasTujuanId(kelasAsal, kelasTujuanAktif);

        return {
          prosesId: proses.id,
          siswaId: k.siswaId,
          kelasAsalId: kelasAsal.id,
          keputusan,
          kelasTujuanId,
        };
      });

      await tx.prosesNaikKelasItem.createMany({ data: itemsData });
      return proses;
    });

    return this.getDetail(created.id, tingkatAkhir);
  }

  async getDetail(id: string, overrideTingkatAkhir?: number) {
    const [proses, sekolah] = await Promise.all([
      this.prisma.prosesNaikKelas.findUnique({
        where: { id },
        include: {
          tahunAsal: { select: { id: true, nama: true, status: true } },
          tahunTujuan: {
            select: {
              id: true,
              nama: true,
              status: true,
              tanggalMulai: true,
            },
          },
          createdBy: { select: { id: true, nama: true, username: true } },
          items: {
            include: {
              siswa: {
                select: {
                  id: true,
                  nis: true,
                  nisn: true,
                  namaLengkap: true,
                  jenisKelamin: true,
                  status: true,
                  diarsipkan: true,
                },
              },
              kelasAsal: {
                select: { id: true, namaRombel: true, tingkat: true },
              },
              kelasTujuan: {
                select: { id: true, namaRombel: true, tingkat: true, aktif: true },
              },
            },
            orderBy: [
              { kelasAsal: { tingkat: 'asc' } },
              { kelasAsal: { namaRombel: 'asc' } },
              { siswa: { namaLengkap: 'asc' } },
            ],
          },
        },
      }),
      this.prisma.sekolah.findUnique({
        where: { id: 1 },
        select: { jenjang: true },
      }),
    ]);

    if (!proses) {
      throw new NotFoundException('Proses naik kelas tidak ditemukan.');
    }

    const kelasTujuanTersedia = await this.prisma.kelas.findMany({
      where: {
        tahunPelajaranId: proses.tahunTujuanId,
        aktif: true,
      },
      orderBy: [{ tingkat: 'asc' }, { namaRombel: 'asc' }],
      select: { id: true, namaRombel: true, tingkat: true, kapasitas: true },
    });

    const ringkasan = {
      total: proses.items.length,
      naik: 0,
      tinggal: 0,
      lulus: 0,
      dikecualikan: 0,
      belum_dipetakan: 0,
    };

    const rombelGroupMap = new Map<
      string,
      {
        kelas_asal_id: string;
        nama_rombel: string;
        tingkat: number;
        total: number;
        naik: number;
        tinggal: number;
        lulus: number;
        dikecualikan: number;
        belum_dipetakan: number;
      }
    >();

    for (const item of proses.items) {
      if (item.keputusan === 'naik') ringkasan.naik += 1;
      else if (item.keputusan === 'tinggal') ringkasan.tinggal += 1;
      else if (item.keputusan === 'lulus') ringkasan.lulus += 1;
      else if (item.keputusan === 'dikecualikan') ringkasan.dikecualikan += 1;

      const perluKelas = item.keputusan === 'naik' || item.keputusan === 'tinggal';
      const kurangKelas = perluKelas && !item.kelasTujuanId;
      if (kurangKelas) ringkasan.belum_dipetakan += 1;

      const grp = rombelGroupMap.get(item.kelasAsalId) ?? {
        kelas_asal_id: item.kelasAsalId,
        nama_rombel: item.kelasAsal.namaRombel,
        tingkat: item.kelasAsal.tingkat,
        total: 0,
        naik: 0,
        tinggal: 0,
        lulus: 0,
        dikecualikan: 0,
        belum_dipetakan: 0,
      };
      grp.total += 1;
      if (item.keputusan === 'naik') grp.naik += 1;
      else if (item.keputusan === 'tinggal') grp.tinggal += 1;
      else if (item.keputusan === 'lulus') grp.lulus += 1;
      else if (item.keputusan === 'dikecualikan') grp.dikecualikan += 1;
      if (kurangKelas) grp.belum_dipetakan += 1;
      rombelGroupMap.set(item.kelasAsalId, grp);
    }

    return {
      id: proses.id,
      status: proses.status,
      jenjang_sekolah: sekolah?.jenjang ?? null,
      tingkat_akhir:
        overrideTingkatAkhir ?? mapJenjangToTingkatAkhir(sekolah?.jenjang),
      tahun_asal: proses.tahunAsal,
      tahun_tujuan: {
        id: proses.tahunTujuan.id,
        nama: proses.tahunTujuan.nama,
        status: proses.tahunTujuan.status,
      },
      created_by: proses.createdBy,
      created_at: proses.createdAt.toISOString(),
      dikonfirmasi_pada: proses.dikonfirmasiPada?.toISOString() ?? null,
      dibatalkan_pada: proses.dibatalkanPada?.toISOString() ?? null,
      ringkasan,
      siap_konfirmasi:
        proses.status === 'pratinjau' && ringkasan.belum_dipetakan === 0,
      kelas_tujuan_tersedia: kelasTujuanTersedia.map((k) => ({
        id: k.id,
        nama_rombel: k.namaRombel,
        tingkat: k.tingkat,
        kapasitas: k.kapasitas,
      })),
      pemetaan_rombel_ringkas: Array.from(rombelGroupMap.values()).sort(
        (a, b) => a.tingkat - b.tingkat || a.nama_rombel.localeCompare(b.nama_rombel),
      ),
      items: proses.items.map((item) => ({
        id: item.id,
        siswa_id: item.siswaId,
        nis: item.siswa.nis,
        nisn: item.siswa.nisn,
        nama_lengkap: item.siswa.namaLengkap,
        jenis_kelamin: item.siswa.jenisKelamin,
        status_siswa_saat_ini: item.siswa.status,
        kelas_asal: {
          id: item.kelasAsal.id,
          nama_rombel: item.kelasAsal.namaRombel,
          tingkat: item.kelasAsal.tingkat,
        },
        keputusan: item.keputusan,
        kelas_tujuan: item.kelasTujuan
          ? {
              id: item.kelasTujuan.id,
              nama_rombel: item.kelasTujuan.namaRombel,
              tingkat: item.kelasTujuan.tingkat,
            }
          : null,
        kelas_tujuan_id: item.kelasTujuanId,
      })),
    };
  }

  async updateItem(
    _user: AuthUser,
    prosesId: string,
    itemId: string,
    dto: UpdateNaikKelasItemDto,
  ) {
    const proses = await this.prisma.prosesNaikKelas.findUnique({
      where: { id: prosesId },
      select: { id: true, status: true, tahunTujuanId: true },
    });
    if (!proses) {
      throw new NotFoundException('Proses naik kelas tidak ditemukan.');
    }
    if (proses.status !== 'pratinjau') {
      throw new ConflictException(
        `Item tidak dapat diubah karena proses sudah berstatus "${proses.status}".`,
      );
    }

    const item = await this.prisma.prosesNaikKelasItem.findFirst({
      where: { id: itemId, prosesId },
      include: {
        kelasAsal: { select: { id: true, namaRombel: true, tingkat: true } },
        siswa: { select: { namaLengkap: true } },
      },
    });
    if (!item) {
      throw new NotFoundException('Item siswa dalam pratinjau tidak ditemukan.');
    }

    const nextKeputusan = dto.keputusan ?? item.keputusan;
    let nextKelasTujuanId: string | null =
      dto.kelas_tujuan_id !== undefined ? (dto.kelas_tujuan_id || null) : item.kelasTujuanId;

    if (nextKeputusan === 'lulus' || nextKeputusan === 'dikecualikan') {
      nextKelasTujuanId = null;
    } else if (nextKelasTujuanId) {
      const kelasTujuan = await this.prisma.kelas.findFirst({
        where: {
          id: nextKelasTujuanId,
          tahunPelajaranId: proses.tahunTujuanId,
        },
        select: { id: true, namaRombel: true, tingkat: true, aktif: true },
      });
      if (!kelasTujuan) {
        throw new BadRequestException(
          'Kelas tujuan tidak ditemukan pada tahun pelajaran tujuan.',
        );
      }
      if (!kelasTujuan.aktif) {
        throw new BadRequestException(
          `Kelas tujuan "${kelasTujuan.namaRombel}" berstatus nonaktif.`,
        );
      }
      if (nextKeputusan === 'tinggal' && kelasTujuan.tingkat !== item.kelasAsal.tingkat) {
        throw new BadRequestException(
          `Siswa tinggal kelas harus ditempatkan pada rombel tingkat ${item.kelasAsal.tingkat} (bukan "${kelasTujuan.namaRombel}" tingkat ${kelasTujuan.tingkat}).`,
        );
      }
      if (nextKeputusan === 'naik' && kelasTujuan.tingkat <= item.kelasAsal.tingkat) {
        throw new BadRequestException(
          `Siswa naik kelas harus ditempatkan pada rombel dengan tingkat lebih tinggi dari tingkat ${item.kelasAsal.tingkat} (bukan "${kelasTujuan.namaRombel}" tingkat ${kelasTujuan.tingkat}).`,
        );
      }
    } else if (
      dto.keputusan !== undefined &&
      dto.keputusan !== item.keputusan &&
      dto.kelas_tujuan_id === undefined
    ) {
      // Saat Admin mengubah Naik -> Tinggal (atau sebaliknya) tanpa mengirim kelas baru, kosongkan kelas lama agar dipetakan ulang
      nextKelasTujuanId = null;
    }

    await this.prisma.prosesNaikKelasItem.update({
      where: { id: itemId },
      data: {
        keputusan: nextKeputusan,
        kelasTujuanId: nextKelasTujuanId,
      },
    });

    return this.getDetail(prosesId);
  }

  async petakanRombel(
    _user: AuthUser,
    prosesId: string,
    dto: PetakanRombelDto,
  ) {
    const proses = await this.prisma.prosesNaikKelas.findUnique({
      where: { id: prosesId },
      select: { id: true, status: true, tahunTujuanId: true },
    });
    if (!proses) {
      throw new NotFoundException('Proses naik kelas tidak ditemukan.');
    }
    if (proses.status !== 'pratinjau') {
      throw new ConflictException(
        `Pemetaan rombel tidak dapat diubah karena proses berstatus "${proses.status}".`,
      );
    }

    const [kelasAsal, kelasTujuan] = await Promise.all([
      this.prisma.kelas.findUnique({
        where: { id: dto.kelas_asal_id },
        select: { id: true, namaRombel: true, tingkat: true },
      }),
      this.prisma.kelas.findFirst({
        where: {
          id: dto.kelas_tujuan_id,
          tahunPelajaranId: proses.tahunTujuanId,
          aktif: true,
        },
        select: { id: true, namaRombel: true, tingkat: true },
      }),
    ]);

    if (!kelasAsal) {
      throw new NotFoundException('Kelas asal tidak ditemukan.');
    }
    if (!kelasTujuan) {
      throw new BadRequestException(
        'Kelas tujuan tidak ditemukan atau nonaktif pada tahun pelajaran tujuan.',
      );
    }

    const targetKeputusan = dto.keputusan_filter ?? 'naik';
    if (targetKeputusan === 'tinggal' && kelasTujuan.tingkat !== kelasAsal.tingkat) {
      throw new BadRequestException(
        `Pemetaan massal siswa tinggal kelas harus menuju tingkat ${kelasAsal.tingkat}.`,
      );
    }
    if (targetKeputusan === 'naik' && kelasTujuan.tingkat <= kelasAsal.tingkat) {
      throw new BadRequestException(
        `Pemetaan massal siswa naik kelas harus menuju tingkat lebih tinggi dari ${kelasAsal.tingkat}.`,
      );
    }

    await this.prisma.prosesNaikKelasItem.updateMany({
      where: {
        prosesId,
        kelasAsalId: dto.kelas_asal_id,
        keputusan: targetKeputusan,
      },
      data: {
        kelasTujuanId: dto.kelas_tujuan_id,
      },
    });

    return this.getDetail(prosesId);
  }

  async konfirmasi(user: AuthUser, prosesId: string) {
    const tanggalProses = parseDateOnlyUtc(getTodayJakartaDateString())!;

    const result = await this.prisma.$transaction(
      async (tx) => {
        const proses = await tx.prosesNaikKelas.findUnique({
          where: { id: prosesId },
          include: {
            tahunAsal: { select: { id: true, nama: true, status: true } },
            tahunTujuan: {
              select: { id: true, nama: true, status: true, tanggalMulai: true },
            },
            items: {
              include: {
                siswa: { select: { id: true, nis: true, namaLengkap: true, status: true } },
                kelasAsal: { select: { id: true, namaRombel: true, tingkat: true } },
                kelasTujuan: {
                  select: {
                    id: true,
                    namaRombel: true,
                    tingkat: true,
                    tahunPelajaranId: true,
                    aktif: true,
                  },
                },
              },
            },
          },
        });

        if (!proses) {
          throw new NotFoundException('Proses naik kelas tidak ditemukan.');
        }
        if (proses.status !== 'pratinjau') {
          throw new ConflictException(
            `Proses tidak dapat dikonfirmasi karena sudah berstatus "${proses.status}".`,
          );
        }

        const sudahDikonfirmasi = await tx.prosesNaikKelas.findFirst({
          where: {
            tahunAsalId: proses.tahunAsalId,
            tahunTujuanId: proses.tahunTujuanId,
            status: 'dikonfirmasi',
            id: { not: proses.id },
          },
          select: { id: true },
        });
        if (sudahDikonfirmasi) {
          throw new ConflictException(
            `Sudah ada proses naik kelas terkonfirmasi untuk pasangan ${proses.tahunAsal.nama} ke ${proses.tahunTujuan.nama}.`,
          );
        }

        // Validasi kelengkapan pemetaan kelas tujuan untuk naik / tinggal
        const belumLengkap = proses.items.filter(
          (i) => (i.keputusan === 'naik' || i.keputusan === 'tinggal') && !i.kelasTujuanId,
        );
        if (belumLengkap.length > 0) {
          const contoh = belumLengkap
            .slice(0, 5)
            .map((i) => `${i.siswa.namaLengkap} (${i.kelasAsal.namaRombel})`)
            .join(', ');
          throw new BadRequestException(
            `Konfirmasi ditolak: masih ada ${belumLengkap.length} siswa (keputusan Naik/Tinggal) yang belum dipetakan ke kelas tujuan (${contoh}${belumLengkap.length > 5 ? ', ...' : ''}).`,
          );
        }

        // Validasi kesesuaian tingkat & keaktifan kelas tujuan
        for (const item of proses.items) {
          if (item.keputusan === 'naik' || item.keputusan === 'tinggal') {
            const kt = item.kelasTujuan;
            if (!kt || kt.tahunPelajaranId !== proses.tahunTujuanId || !kt.aktif) {
              throw new BadRequestException(
                `Kelas tujuan untuk siswa "${item.siswa.namaLengkap}" tidak valid atau nonaktif.`,
              );
            }
            if (item.keputusan === 'tinggal' && kt.tingkat !== item.kelasAsal.tingkat) {
              throw new BadRequestException(
                `Siswa tinggal kelas "${item.siswa.namaLengkap}" harus tetap di tingkat ${item.kelasAsal.tingkat} (bukan "${kt.namaRombel}" tingkat ${kt.tingkat}).`,
              );
            }
            if (item.keputusan === 'naik' && kt.tingkat <= item.kelasAsal.tingkat) {
              throw new BadRequestException(
                `Siswa naik kelas "${item.siswa.namaLengkap}" harus menuju tingkat lebih tinggi dari ${item.kelasAsal.tingkat} (bukan "${kt.namaRombel}" tingkat ${kt.tingkat}).`,
              );
            }
          }
        }

        // Cek bentrok keanggotaan existing pada tahun tujuan
        const siswaNaikTinggalIds = proses.items
          .filter((i) => i.keputusan === 'naik' || i.keputusan === 'tinggal')
          .map((i) => i.siswaId);

        if (siswaNaikTinggalIds.length > 0) {
          const bentrok = await tx.keanggotaanKelas.findMany({
            where: {
              tahunPelajaranId: proses.tahunTujuanId,
              siswaId: { in: siswaNaikTinggalIds },
            },
            include: { siswa: { select: { namaLengkap: true, nis: true } } },
            take: 5,
          });
          if (bentrok.length > 0) {
            const daftar = bentrok
              .map((b) => `${b.siswa.namaLengkap} (NIS ${b.siswa.nis})`)
              .join(', ');
            throw new ConflictException(
              `Konfirmasi ditolak: beberapa siswa sudah memiliki keanggotaan kelas pada tahun tujuan ${proses.tahunTujuan.nama}: ${daftar}.`,
            );
          }
        }

        const effectiveDate = proses.tahunTujuan.tanggalMulai ?? tanggalProses;
        let countNaik = 0;
        let countTinggal = 0;
        let countLulus = 0;
        let countKecuali = 0;

        for (const item of proses.items) {
          if (item.keputusan === 'dikecualikan') {
            countKecuali += 1;
            continue;
          }

          if (item.keputusan === 'naik') {
            // Riwayat tahun asal TIDAK diubah — hanya tambah baris baru untuk tahun tujuan!
            await tx.keanggotaanKelas.create({
              data: {
                siswaId: item.siswaId,
                tahunPelajaranId: proses.tahunTujuanId,
                kelasId: item.kelasTujuanId!,
                statusKeanggotaan: 'aktif',
                createdById: user.id,
              },
            });
            await tx.peristiwaSiswa.create({
              data: {
                siswaId: item.siswaId,
                jenis: 'naik',
                tanggal: effectiveDate,
                keterangan: `Naik kelas dari ${item.kelasAsal.namaRombel} (${proses.tahunAsal.nama}) ke ${item.kelasTujuan!.namaRombel} (${proses.tahunTujuan.nama}). [Proses:${proses.id}]`,
                tahunAsalId: proses.tahunAsalId,
                kelasAsalId: item.kelasAsalId,
                tahunTujuanId: proses.tahunTujuanId,
                kelasTujuanId: item.kelasTujuanId!,
                createdById: user.id,
              },
            });
            countNaik += 1;
          } else if (item.keputusan === 'tinggal') {
            // Tetap di tingkat yang sama pada tahun tujuan; riwayat tahun asal TIDAK diubah!
            await tx.keanggotaanKelas.create({
              data: {
                siswaId: item.siswaId,
                tahunPelajaranId: proses.tahunTujuanId,
                kelasId: item.kelasTujuanId!,
                statusKeanggotaan: 'tinggal',
                createdById: user.id,
              },
            });
            await tx.peristiwaSiswa.create({
              data: {
                siswaId: item.siswaId,
                jenis: 'tinggal',
                tanggal: effectiveDate,
                keterangan: `Tinggal kelas di tingkat ${item.kelasAsal.tingkat}: dari ${item.kelasAsal.namaRombel} (${proses.tahunAsal.nama}) ke ${item.kelasTujuan!.namaRombel} (${proses.tahunTujuan.nama}). [Proses:${proses.id}]`,
                tahunAsalId: proses.tahunAsalId,
                kelasAsalId: item.kelasAsalId,
                tahunTujuanId: proses.tahunTujuanId,
                kelasTujuanId: item.kelasTujuanId!,
                createdById: user.id,
              },
            });
            countTinggal += 1;
          } else if (item.keputusan === 'lulus') {
            // Lulus: status siswa -> Lulus, TIDAK mendapat kelas di tahun tujuan!
            await tx.siswa.update({
              where: { id: item.siswaId },
              data: {
                status: 'Lulus',
                updatedById: user.id,
              },
            });
            await tx.peristiwaSiswa.create({
              data: {
                siswaId: item.siswaId,
                jenis: 'lulus',
                tanggal: effectiveDate,
                keterangan: `Lulus dari ${item.kelasAsal.namaRombel} (${proses.tahunAsal.nama}). [Proses:${proses.id}]`,
                tahunAsalId: proses.tahunAsalId,
                kelasAsalId: item.kelasAsalId,
                tahunTujuanId: proses.tahunTujuanId,
                createdById: user.id,
              },
            });
            countLulus += 1;
          }
        }

        const now = new Date();
        await tx.prosesNaikKelas.update({
          where: { id: proses.id },
          data: {
            status: 'dikonfirmasi',
            dikonfirmasiPada: now,
          },
        });

        await this.logAktivitas.catat(
          {
            penggunaId: user.id,
            aksi: 'naik_kelas',
            objek: 'proses_naik_kelas',
            objekId: proses.id,
            ringkasan: `Admin "${user.username}" mengonfirmasi naik kelas ${proses.tahunAsal.nama} -> ${proses.tahunTujuan.nama}: ${countNaik} naik, ${countTinggal} tinggal, ${countLulus} lulus, ${countKecuali} dikecualikan.`,
          },
          tx,
        );

        return { countNaik, countTinggal, countLulus, countKecuali };
      },
      {
        maxWait: 10_000,
        timeout: 60_000,
      },
    );

    const detail = await this.getDetail(prosesId);
    return {
      ...detail,
      hasil_konfirmasi: {
        naik: result.countNaik,
        tinggal: result.countTinggal,
        lulus: result.countLulus,
        dikecualikan: result.countKecuali,
      },
    };
  }

  async batal(user: AuthUser, prosesId: string) {
    try {
      await this.prisma.$transaction(
        async (tx) => {
          const proses = await tx.prosesNaikKelas.findUnique({
            where: { id: prosesId },
            include: {
              tahunAsal: { select: { nama: true } },
              tahunTujuan: { select: { nama: true } },
              items: true,
            },
          });
          if (!proses) {
            throw new NotFoundException('Proses naik kelas tidak ditemukan.');
          }
          if (proses.status === 'dibatalkan') {
            throw new ConflictException('Proses naik kelas ini sudah dibatalkan sebelumnya.');
          }

          const now = new Date();
          let ringkasan: string;

          if (proses.status === 'pratinjau') {
            await tx.prosesNaikKelas.update({
              where: { id: prosesId },
              data: {
                status: 'dibatalkan',
                dibatalkanPada: now,
              },
            });
            ringkasan = `Admin "${user.username}" membatalkan pratinjau naik kelas ${proses.tahunAsal.nama} -> ${proses.tahunTujuan.nama}.`;
          } else {
            // Pembatalan hasil konfirmasi agar pasangan tahun dapat diproses ulang (PRD 15.7)
            const lulusIds = proses.items
              .filter((i) => i.keputusan === 'lulus')
              .map((i) => i.siswaId);

            if (lulusIds.length > 0) {
              await tx.siswa.updateMany({
                where: {
                  id: { in: lulusIds },
                  status: 'Lulus',
                },
                data: {
                  status: 'Aktif',
                  updatedById: user.id,
                },
              });
            }

            const naikTinggalItems = proses.items.filter(
              (i) => (i.keputusan === 'naik' || i.keputusan === 'tinggal') && i.kelasTujuanId,
            );
            for (const item of naikTinggalItems) {
              await tx.keanggotaanKelas.deleteMany({
                where: {
                  siswaId: item.siswaId,
                  tahunPelajaranId: proses.tahunTujuanId,
                  kelasId: item.kelasTujuanId!,
                },
              });
            }

            // Hapus peristiwa yang secara spesifik ditandai milik proses ini
            await tx.peristiwaSiswa.deleteMany({
              where: {
                keterangan: {
                  contains: `[Proses:${proses.id}]`,
                },
              },
            });

            await tx.prosesNaikKelas.update({
              where: { id: prosesId },
              data: {
                status: 'dibatalkan',
                dibatalkanPada: now,
              },
            });

            ringkasan = `Admin "${user.username}" membatalkan hasil konfirmasi naik kelas ${proses.tahunAsal.nama} -> ${proses.tahunTujuan.nama} sehingga pasangan tahun dapat diproses ulang.`;
          }

          await this.logAktivitas.catat(
            {
              penggunaId: user.id,
              aksi: 'batal_naik_kelas',
              objek: 'proses_naik_kelas',
              objekId: prosesId,
              ringkasan,
            },
            tx,
          );
        },
        {
          maxWait: 10_000,
          timeout: 60_000,
        },
      );
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
        throw new NotFoundException('Proses naik kelas tidak ditemukan.');
      }
      throw err;
    }

    return this.getDetail(prosesId);
  }
}
