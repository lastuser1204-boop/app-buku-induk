import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  formatDateOnlyIso,
  hitungKelengkapanSiswa,
  parseDateOnlyUtc,
} from '../siswa/siswa.constants';
import { FieldKurangKey, TidakLengkapQueryDto } from './dto/tidak-lengkap-query.dto';

export function resolveRentangTahunPelajaran(tp: {
  nama: string;
  tanggalMulai: Date | null;
  tanggalSelesai: Date | null;
}): { mulai: Date; selesai: Date } {
  const match = /^(\d{4})\/(\d{4})$/.exec(tp.nama);
  const fallbackMulai = match
    ? new Date(Date.UTC(Number(match[1]), 6, 1)) // 1 Juli tahun awal
    : new Date(Date.UTC(new Date().getUTCFullYear(), 6, 1));
  const fallbackSelesai = match
    ? new Date(Date.UTC(Number(match[2]), 5, 30)) // 30 Juni tahun akhir
    : new Date(Date.UTC(new Date().getUTCFullYear() + 1, 5, 30));

  return {
    mulai: tp.tanggalMulai ?? fallbackMulai,
    selesai: tp.tanggalSelesai ?? fallbackSelesai,
  };
}

export function buildFieldKurangWhere(field?: FieldKurangKey): Prisma.SiswaWhereInput {
  if (!field) {
    return {
      OR: [
        { nisn: null },
        { nisn: '' },
        { agama: null },
        { agama: '' },
        { alamat: null },
        { alamat: '' },
        { fotoPath: null },
        { fotoPath: '' },
        { orangTuaWali: { is: null } },
        { orangTuaWali: { is: { ibuNama: null } } },
        { orangTuaWali: { is: { ibuNama: '' } } },
        { orangTuaWali: { is: { hpOrangTua: null } } },
        { orangTuaWali: { is: { hpOrangTua: '' } } },
      ],
    };
  }

  switch (field) {
    case 'nisn':
      return { OR: [{ nisn: null }, { nisn: '' }] };
    case 'tanggal_lahir':
      // Kolom DB tanggal_lahir NOT NULL; tetap sediakan ekspresi aman untuk konsistensi filter
      return { tanggalLahir: { lt: parseDateOnlyUtc('1000-01-01')! } };
    case 'agama':
      return { OR: [{ agama: null }, { agama: '' }] };
    case 'ibu_nama':
      return {
        OR: [
          { orangTuaWali: { is: null } },
          { orangTuaWali: { is: { ibuNama: null } } },
          { orangTuaWali: { is: { ibuNama: '' } } },
        ],
      };
    case 'alamat':
      return { OR: [{ alamat: null }, { alamat: '' }] };
    case 'hp_orang_tua':
      return {
        OR: [
          { orangTuaWali: { is: null } },
          { orangTuaWali: { is: { hpOrangTua: null } } },
          { orangTuaWali: { is: { hpOrangTua: '' } } },
        ],
      };
    case 'foto':
      return { OR: [{ fotoPath: null }, { fotoPath: '' }] };
  }
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private activeBaseWhere(tahunBerjalanId: string): Prisma.SiswaWhereInput {
    return {
      diarsipkan: false,
      status: 'Aktif',
      keanggotaanKelas: {
        some: {
          tahunPelajaranId: tahunBerjalanId,
          kelasId: { not: null },
        },
      },
    };
  }

  async getRingkasan() {
    const tahunBerjalan = await this.prisma.tahunPelajaran.findFirst({
      where: { status: 'Berjalan' },
      select: {
        id: true,
        nama: true,
        status: true,
        tanggalMulai: true,
        tanggalSelesai: true,
      },
    });

    if (!tahunBerjalan) {
      return {
        tahun_berjalan: null,
        jumlah_siswa_aktif: 0,
        jumlah_siswa_baru: 0,
        rentang_siswa_baru: null,
        distribusi_jenis_kelamin: {
          laki_laki: 0,
          perempuan: 0,
        },
        distribusi_kelas: [],
        ringkasan_tidak_lengkap: {
          total_tidak_lengkap: 0,
          per_field: [
            { field: 'nisn', label: 'NISN', jumlah: 0 },
            { field: 'tanggal_lahir', label: 'Tanggal lahir', jumlah: 0 },
            { field: 'agama', label: 'Agama', jumlah: 0 },
            { field: 'ibu_nama', label: 'Nama ibu', jumlah: 0 },
            { field: 'alamat', label: 'Alamat', jumlah: 0 },
            { field: 'hp_orang_tua', label: 'HP orang tua/wali', jumlah: 0 },
            { field: 'foto', label: 'Foto', jumlah: 0 },
          ],
        },
        jumlah_arsip: await this.prisma.siswa.count({ where: { diarsipkan: true } }),
      };
    }

    const baseWhere = this.activeBaseWhere(tahunBerjalan.id);
    const rentang = resolveRentangTahunPelajaran(tahunBerjalan);

    const [
      kelasList,
      aktifSiswaRows,
      jumlahSiswaBaru,
      jumlahArsip,
    ] = await Promise.all([
      this.prisma.kelas.findMany({
        where: { tahunPelajaranId: tahunBerjalan.id },
        orderBy: [{ tingkat: 'asc' }, { namaRombel: 'asc' }],
        select: {
          id: true,
          namaRombel: true,
          tingkat: true,
          kapasitas: true,
          aktif: true,
        },
      }),
      this.prisma.siswa.findMany({
        where: baseWhere,
        select: {
          id: true,
          jenisKelamin: true,
          nisn: true,
          tanggalLahir: true,
          agama: true,
          alamat: true,
          fotoPath: true,
          orangTuaWali: {
            select: {
              ibuNama: true,
              hpOrangTua: true,
            },
          },
          keanggotaanKelas: {
            where: { tahunPelajaranId: tahunBerjalan.id },
            select: { kelasId: true },
          },
        },
      }),
      this.prisma.siswa.count({
        where: {
          ...baseWhere,
          OR: [
            {
              tanggalDiterima: {
                gte: rentang.mulai,
                lte: rentang.selesai,
              },
            },
            {
              peristiwa: {
                some: {
                  jenis: { in: ['masuk', 'mutasi_masuk'] },
                  tanggal: {
                    gte: rentang.mulai,
                    lte: rentang.selesai,
                  },
                },
              },
            },
          ],
        },
      }),
      this.prisma.siswa.count({ where: { diarsipkan: true } }),
    ]);

    let lakiLaki = 0;
    let perempuan = 0;
    const perKelasMap = new Map<string, { jumlah: number; l: number; p: number }>();

    let totalTidakLengkap = 0;
    const fieldCounts: Record<FieldKurangKey, number> = {
      nisn: 0,
      tanggal_lahir: 0,
      agama: 0,
      ibu_nama: 0,
      alamat: 0,
      hp_orang_tua: 0,
      foto: 0,
    };

    for (const s of aktifSiswaRows) {
      if (s.jenisKelamin === 'L') lakiLaki += 1;
      else if (s.jenisKelamin === 'P') perempuan += 1;

      const kelasId = s.keanggotaanKelas[0]?.kelasId;
      if (kelasId) {
        const entry = perKelasMap.get(kelasId) ?? { jumlah: 0, l: 0, p: 0 };
        entry.jumlah += 1;
        if (s.jenisKelamin === 'L') entry.l += 1;
        else if (s.jenisKelamin === 'P') entry.p += 1;
        perKelasMap.set(kelasId, entry);
      }

      const kel = hitungKelengkapanSiswa(s);
      if (!kel.lengkap) {
        totalTidakLengkap += 1;
      }
      if (!s.nisn?.trim()) fieldCounts.nisn += 1;
      if (!s.tanggalLahir) fieldCounts.tanggal_lahir += 1;
      if (!s.agama?.trim()) fieldCounts.agama += 1;
      if (!s.orangTuaWali?.ibuNama?.trim()) fieldCounts.ibu_nama += 1;
      if (!s.alamat?.trim()) fieldCounts.alamat += 1;
      if (!s.orangTuaWali?.hpOrangTua?.trim()) fieldCounts.hp_orang_tua += 1;
      if (!s.fotoPath?.trim()) fieldCounts.foto += 1;
    }

    const distribusiKelas = kelasList
      .filter((k) => k.aktif || (perKelasMap.get(k.id)?.jumlah ?? 0) > 0)
      .map((k) => {
        const stat = perKelasMap.get(k.id) ?? { jumlah: 0, l: 0, p: 0 };
        return {
          kelas_id: k.id,
          nama_rombel: k.namaRombel,
          tingkat: k.tingkat,
          kapasitas: k.kapasitas,
          aktif: k.aktif,
          jumlah_siswa: stat.jumlah,
          laki_laki: stat.l,
          perempuan: stat.p,
        };
      });

    return {
      tahun_berjalan: {
        id: tahunBerjalan.id,
        nama: tahunBerjalan.nama,
        status: tahunBerjalan.status,
        tanggal_mulai: formatDateOnlyIso(tahunBerjalan.tanggalMulai),
        tanggal_selesai: formatDateOnlyIso(tahunBerjalan.tanggalSelesai),
      },
      jumlah_siswa_aktif: aktifSiswaRows.length,
      jumlah_siswa_baru: jumlahSiswaBaru,
      rentang_siswa_baru: {
        mulai: formatDateOnlyIso(rentang.mulai),
        selesai: formatDateOnlyIso(rentang.selesai),
      },
      distribusi_jenis_kelamin: {
        laki_laki: lakiLaki,
        perempuan: perempuan,
      },
      distribusi_kelas: distribusiKelas,
      ringkasan_tidak_lengkap: {
        total_tidak_lengkap: totalTidakLengkap,
        per_field: [
          { field: 'nisn', label: 'NISN', jumlah: fieldCounts.nisn },
          { field: 'tanggal_lahir', label: 'Tanggal lahir', jumlah: fieldCounts.tanggal_lahir },
          { field: 'agama', label: 'Agama', jumlah: fieldCounts.agama },
          { field: 'ibu_nama', label: 'Nama ibu', jumlah: fieldCounts.ibu_nama },
          { field: 'alamat', label: 'Alamat', jumlah: fieldCounts.alamat },
          { field: 'hp_orang_tua', label: 'HP orang tua/wali', jumlah: fieldCounts.hp_orang_tua },
          { field: 'foto', label: 'Foto', jumlah: fieldCounts.foto },
        ],
      },
      jumlah_arsip: jumlahArsip,
    };
  }

  async getTidakLengkap(query: TidakLengkapQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.page_size ?? 25;

    const tahunBerjalan = await this.prisma.tahunPelajaran.findFirst({
      where: { status: 'Berjalan' },
      select: { id: true, nama: true },
    });

    if (!tahunBerjalan) {
      return {
        tahun_berjalan: null,
        field_filter: query.field ?? null,
        items: [],
        meta: { page, page_size: pageSize, total: 0, total_pages: 0 },
      };
    }

    const where: Prisma.SiswaWhereInput = {
      AND: [this.activeBaseWhere(tahunBerjalan.id), buildFieldKurangWhere(query.field)],
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.siswa.count({ where }),
      this.prisma.siswa.findMany({
        where,
        orderBy: [{ namaLengkap: 'asc' }, { nis: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          nis: true,
          nisn: true,
          namaLengkap: true,
          jenisKelamin: true,
          tanggalLahir: true,
          agama: true,
          alamat: true,
          fotoPath: true,
          orangTuaWali: {
            select: {
              ibuNama: true,
              hpOrangTua: true,
            },
          },
          keanggotaanKelas: {
            where: { tahunPelajaranId: tahunBerjalan.id },
            select: {
              kelas: {
                select: { id: true, namaRombel: true, tingkat: true },
              },
            },
          },
        },
      }),
    ]);

    return {
      tahun_berjalan: tahunBerjalan,
      field_filter: query.field ?? null,
      items: rows.map((s) => {
        const kel = hitungKelengkapanSiswa(s);
        const kelas = s.keanggotaanKelas[0]?.kelas ?? null;
        return {
          id: s.id,
          nis: s.nis,
          nisn: s.nisn,
          nama_lengkap: s.namaLengkap,
          jenis_kelamin: s.jenisKelamin,
          kelas: kelas
            ? { id: kelas.id, nama_rombel: kelas.namaRombel, tingkat: kelas.tingkat }
            : null,
          field_kurang: kel.field_kurang,
        };
      }),
      meta: {
        page,
        page_size: pageSize,
        total,
        total_pages: total === 0 ? 0 : Math.ceil(total / pageSize),
      },
    };
  }
}
