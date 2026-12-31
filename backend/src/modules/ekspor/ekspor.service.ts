import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import ExcelJS from 'exceljs';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  formatTanggalDateOnlyIndonesia,
  formatWaktuIndonesia,
} from '../../common/utils/date.util';
import { PrismaService } from '../../prisma/prisma.service';
import { LogAktivitasService } from '../log-aktivitas/log-aktivitas.service';
import { formatDateOnlyIso } from '../siswa/siswa.constants';
import { StorageService } from '../storage/storage.service';
import { FormatEkspor } from './dto/ekspor.dto';

export interface HasilEkspor {
  buffer: Buffer;
  contentType: string;
  filename: string;
  jumlahSiswa: number;
  jumlahArsip: number;
}

const SISWA_TEXT_KEYS = new Set([
  'nis',
  'nisn',
  'nik',
  'no_kk',
  'no_akta_lahir',
  'rt',
  'rw',
  'kode_pos',
  'hp_siswa',
  'no_dokumen_asal',
  'ayah_nik',
  'ibu_nik',
  'wali_nik',
  'hp_orang_tua',
]);

@Injectable()
export class EksporService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly logAktivitas: LogAktivitasService,
  ) {}

  private formatDateStampJakarta(date: Date): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }

  private escapeCsvCell(value: string | number | null | undefined, forceQuote = false): string {
    const str = value === null || value === undefined ? '' : String(value);
    if (forceQuote || /[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  async getRingkasan() {
    const [
      totalSiswa,
      siswaAktif,
      siswaArsip,
      totalTahunPelajaran,
      totalKelas,
      totalKeanggotaanKelas,
      totalPeristiwa,
      totalRapor,
      eksporTerakhir,
    ] = await Promise.all([
      this.prisma.siswa.count(),
      this.prisma.siswa.count({ where: { diarsipkan: false, status: 'Aktif' } }),
      this.prisma.siswa.count({ where: { diarsipkan: true } }),
      this.prisma.tahunPelajaran.count(),
      this.prisma.kelas.count(),
      this.prisma.keanggotaanKelas.count(),
      this.prisma.peristiwaSiswa.count(),
      this.prisma.raporDokumen.count(),
      this.prisma.logAktivitas.findFirst({
        where: { aksi: 'ekspor' },
        orderBy: { waktu: 'desc' },
        include: {
          pengguna: { select: { id: true, nama: true, username: true } },
        },
      }),
    ]);

    return {
      total_siswa: totalSiswa,
      siswa_aktif: siswaAktif,
      siswa_arsip: siswaArsip,
      total_tahun_pelajaran: totalTahunPelajaran,
      total_kelas: totalKelas,
      total_keanggotaan_kelas: totalKeanggotaanKelas,
      total_peristiwa: totalPeristiwa,
      total_rapor: totalRapor,
      ekspor_terakhir: eksporTerakhir
        ? {
            id: eksporTerakhir.id,
            waktu: eksporTerakhir.waktu.toISOString(),
            ringkasan: eksporTerakhir.ringkasan,
            pengguna: eksporTerakhir.pengguna,
          }
        : null,
    };
  }

  async eksporSemua(user: AuthUser, format: FormatEkspor = 'xlsx'): Promise<HasilEkspor> {
    const waktuEkspor = new Date();
    const [sekolah, siswaList, tahunList, kelasList] = await Promise.all([
      this.prisma.sekolah.findUnique({ where: { id: 1 } }),
      this.prisma.siswa.findMany({
        orderBy: [{ nis: 'asc' }, { namaLengkap: 'asc' }],
        include: {
          orangTuaWali: true,
          keanggotaanKelas: {
            include: {
              tahunPelajaran: { select: { nama: true, status: true } },
              kelas: { select: { namaRombel: true, tingkat: true } },
            },
            orderBy: [{ tahunPelajaran: { nama: 'asc' } }, { createdAt: 'asc' }],
          },
          peristiwa: {
            include: {
              tahunAsal: { select: { nama: true } },
              kelasAsal: { select: { namaRombel: true } },
              tahunTujuan: { select: { nama: true } },
              kelasTujuan: { select: { namaRombel: true } },
            },
            orderBy: [{ tanggal: 'asc' }, { createdAt: 'asc' }],
          },
          raporDokumen: {
            include: {
              tahunPelajaran: { select: { nama: true } },
              kelas: { select: { namaRombel: true } },
              diunggahOleh: { select: { nama: true, username: true } },
            },
            orderBy: [{ tahunPelajaran: { nama: 'asc' } }, { semester: 'asc' }],
          },
        },
      }),
      this.prisma.tahunPelajaran.findMany({
        orderBy: { nama: 'desc' },
      }),
      this.prisma.kelas.findMany({
        include: {
          tahunPelajaran: { select: { nama: true, status: true } },
        },
        orderBy: [
          { tahunPelajaran: { nama: 'desc' } },
          { tingkat: 'asc' },
          { namaRombel: 'asc' },
        ],
      }),
    ]);

    const totalSiswa = siswaList.length;
    const totalArsip = siswaList.filter((s) => s.diarsipkan).length;
    const fileId = randomUUID();
    const storedKey = `ekspor/cadangan-${fileId}.${format}`;
    const stamp = this.formatDateStampJakarta(waktuEkspor);

    let buffer: Buffer;
    let contentType: string;
    let filename: string;

    if (format === 'csv') {
      const headers = [
        'nis',
        'nisn',
        'nik',
        'nama_lengkap',
        'nama_panggilan',
        'jenis_kelamin',
        'tempat_lahir',
        'tanggal_lahir',
        'agama',
        'kewarganegaraan',
        'no_kk',
        'no_akta_lahir',
        'anak_ke',
        'jumlah_saudara_kandung',
        'kebutuhan_khusus',
        'alamat',
        'rt',
        'rw',
        'desa_kelurahan',
        'kecamatan',
        'kabupaten_kota',
        'provinsi',
        'kode_pos',
        'hp_siswa',
        'tanggal_diterima',
        'kelas_saat_diterima',
        'sekolah_asal',
        'no_dokumen_asal',
        'status',
        'diarsipkan',
        'alasan_arsip',
        'diarsipkan_pada',
        'tahun_pelajaran_terakhir',
        'kelas_terakhir',
        'ayah_nama',
        'ayah_pendidikan',
        'ayah_pekerjaan',
        'ayah_penghasilan',
        'ayah_nik',
        'ibu_nama',
        'ibu_pendidikan',
        'ibu_pekerjaan',
        'ibu_penghasilan',
        'ibu_nik',
        'wali_nama',
        'wali_pendidikan',
        'wali_pekerjaan',
        'wali_penghasilan',
        'wali_nik',
        'hp_orang_tua',
        'alamat_orang_tua',
        'riwayat_kelas',
        'riwayat_peristiwa',
        'arsip_rapor',
      ];

      const lines: string[] = [headers.join(',')];

      for (const s of siswaList) {
        const ortu = s.orangTuaWali;
        const lastKelas =
          s.keanggotaanKelas.find((k) => k.tahunPelajaran.status === 'Berjalan') ??
          s.keanggotaanKelas[s.keanggotaanKelas.length - 1] ??
          null;

        const riwayatKelasText = s.keanggotaanKelas
          .map(
            (k) =>
              `${k.tahunPelajaran.nama}: ${k.kelas?.namaRombel ?? 'Belum ditempatkan'} (${k.statusKeanggotaan})`,
          )
          .join(' | ');

        const riwayatPeristiwaText = s.peristiwa
          .map((p) => {
            const detail = [p.sekolahTerkait, p.nomorSurat, p.keterangan]
              .filter((v) => v && v.trim())
              .join('; ');
            return `${formatDateOnlyIso(p.tanggal) ?? '-'} - ${p.jenis}${detail ? ` (${detail})` : ''}`;
          })
          .join(' | ');

        const arsipRaporText = s.raporDokumen
          .map((r) => `${r.tahunPelajaran.nama} ${r.semester}: ${r.namaFileAsli}`)
          .join(' | ');

        const rowValues: Record<string, string | number | null | undefined> = {
          nis: s.nis,
          nisn: s.nisn ?? '',
          nik: s.nik ?? '',
          nama_lengkap: s.namaLengkap,
          nama_panggilan: s.namaPanggilan ?? '',
          jenis_kelamin: s.jenisKelamin,
          tempat_lahir: s.tempatLahir,
          tanggal_lahir: formatDateOnlyIso(s.tanggalLahir) ?? '',
          agama: s.agama ?? '',
          kewarganegaraan: s.kewarganegaraan,
          no_kk: s.noKk ?? '',
          no_akta_lahir: s.noAktaLahir ?? '',
          anak_ke: s.anakKe ?? '',
          jumlah_saudara_kandung: s.jumlahSaudaraKandung ?? '',
          kebutuhan_khusus: s.kebutuhanKhusus ?? '',
          alamat: s.alamat ?? '',
          rt: s.rt ?? '',
          rw: s.rw ?? '',
          desa_kelurahan: s.desaKelurahan ?? '',
          kecamatan: s.kecamatan ?? '',
          kabupaten_kota: s.kabupatenKota ?? '',
          provinsi: s.provinsi ?? '',
          kode_pos: s.kodePos ?? '',
          hp_siswa: s.hpSiswa ?? '',
          tanggal_diterima: formatDateOnlyIso(s.tanggalDiterima) ?? '',
          kelas_saat_diterima: s.kelasSaatDiterima,
          sekolah_asal: s.sekolahAsal ?? '',
          no_dokumen_asal: s.noDokumenAsal ?? '',
          status: s.status,
          diarsipkan: s.diarsipkan ? 'Ya' : 'Tidak',
          alasan_arsip: s.alasanArsip ?? '',
          diarsipkan_pada: s.diarsipkanPada ? s.diarsipkanPada.toISOString() : '',
          tahun_pelajaran_terakhir: lastKelas?.tahunPelajaran.nama ?? '',
          kelas_terakhir: lastKelas?.kelas?.namaRombel ?? '',
          ayah_nama: ortu?.ayahNama ?? '',
          ayah_pendidikan: ortu?.ayahPendidikan ?? '',
          ayah_pekerjaan: ortu?.ayahPekerjaan ?? '',
          ayah_penghasilan: ortu?.ayahPenghasilan ?? '',
          ayah_nik: ortu?.ayahNik ?? '',
          ibu_nama: ortu?.ibuNama ?? '',
          ibu_pendidikan: ortu?.ibuPendidikan ?? '',
          ibu_pekerjaan: ortu?.ibuPekerjaan ?? '',
          ibu_penghasilan: ortu?.ibuPenghasilan ?? '',
          ibu_nik: ortu?.ibuNik ?? '',
          wali_nama: ortu?.waliNama ?? '',
          wali_pendidikan: ortu?.waliPendidikan ?? '',
          wali_pekerjaan: ortu?.waliPekerjaan ?? '',
          wali_penghasilan: ortu?.waliPenghasilan ?? '',
          wali_nik: ortu?.waliNik ?? '',
          hp_orang_tua: ortu?.hpOrangTua ?? '',
          alamat_orang_tua: ortu?.alamatOrangTua ?? '',
          riwayat_kelas: riwayatKelasText,
          riwayat_peristiwa: riwayatPeristiwaText,
          arsip_rapor: arsipRaporText,
        };

        lines.push(
          headers
            .map((key) => this.escapeCsvCell(rowValues[key], SISWA_TEXT_KEYS.has(key)))
            .join(','),
        );
      }

      const csvContent = '\uFEFF' + lines.join('\r\n');
      buffer = Buffer.from(csvContent, 'utf8');
      contentType = 'text/csv; charset=utf-8';
      await this.storage.put(storedKey, buffer, { contentType });
      filename = `cadangan-buku-induk-${stamp}.csv`;
    } else {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Aplikasi Buku Induk Siswa Digital';
      workbook.created = waktuEkspor;

      // Sheet 1: Siswa & Orang Tua (tepat 1 baris per siswa termasuk arsip)
      const siswaColumns: Partial<ExcelJS.Column>[] = [
        { header: 'NIS', key: 'nis', width: 16 },
        { header: 'NISN', key: 'nisn', width: 15 },
        { header: 'NIK', key: 'nik', width: 20 },
        { header: 'Nama Lengkap', key: 'nama_lengkap', width: 30 },
        { header: 'Nama Panggilan', key: 'nama_panggilan', width: 18 },
        { header: 'JK', key: 'jenis_kelamin', width: 6 },
        { header: 'Tempat Lahir', key: 'tempat_lahir', width: 18 },
        { header: 'Tanggal Lahir', key: 'tanggal_lahir', width: 14 },
        { header: 'Agama', key: 'agama', width: 14 },
        { header: 'Kewarganegaraan', key: 'kewarganegaraan', width: 16 },
        { header: 'No. KK', key: 'no_kk', width: 20 },
        { header: 'No. Akta Lahir', key: 'no_akta_lahir', width: 22 },
        { header: 'Anak Ke-', key: 'anak_ke', width: 10 },
        { header: 'Jumlah Saudara Kandung', key: 'jumlah_saudara_kandung', width: 20 },
        { header: 'Kebutuhan Khusus', key: 'kebutuhan_khusus', width: 18 },
        { header: 'Alamat', key: 'alamat', width: 32 },
        { header: 'RT', key: 'rt', width: 8 },
        { header: 'RW', key: 'rw', width: 8 },
        { header: 'Desa/Kelurahan', key: 'desa_kelurahan', width: 20 },
        { header: 'Kecamatan', key: 'kecamatan', width: 18 },
        { header: 'Kabupaten/Kota', key: 'kabupaten_kota', width: 20 },
        { header: 'Provinsi', key: 'provinsi', width: 18 },
        { header: 'Kode Pos', key: 'kode_pos', width: 12 },
        { header: 'HP Siswa', key: 'hp_siswa', width: 18 },
        { header: 'Tanggal Diterima', key: 'tanggal_diterima', width: 15 },
        { header: 'Kelas Saat Diterima', key: 'kelas_saat_diterima', width: 18 },
        { header: 'Sekolah Asal', key: 'sekolah_asal', width: 26 },
        { header: 'No. Dokumen Asal', key: 'no_dokumen_asal', width: 22 },
        { header: 'Status', key: 'status', width: 12 },
        { header: 'Diarsipkan', key: 'diarsipkan', width: 12 },
        { header: 'Alasan Arsip', key: 'alasan_arsip', width: 28 },
        { header: 'Diarsipkan Pada', key: 'diarsipkan_pada', width: 22 },
        { header: 'Tahun Pelajaran Terakhir', key: 'tahun_pelajaran_terakhir', width: 22 },
        { header: 'Kelas Terakhir', key: 'kelas_terakhir', width: 14 },
        { header: 'Nama Ayah', key: 'ayah_nama', width: 24 },
        { header: 'Pendidikan Ayah', key: 'ayah_pendidikan', width: 18 },
        { header: 'Pekerjaan Ayah', key: 'ayah_pekerjaan', width: 20 },
        { header: 'Penghasilan Ayah', key: 'ayah_penghasilan', width: 20 },
        { header: 'NIK Ayah', key: 'ayah_nik', width: 20 },
        { header: 'Nama Ibu', key: 'ibu_nama', width: 24 },
        { header: 'Pendidikan Ibu', key: 'ibu_pendidikan', width: 18 },
        { header: 'Pekerjaan Ibu', key: 'ibu_pekerjaan', width: 20 },
        { header: 'Penghasilan Ibu', key: 'ibu_penghasilan', width: 20 },
        { header: 'NIK Ibu', key: 'ibu_nik', width: 20 },
        { header: 'Nama Wali', key: 'wali_nama', width: 24 },
        { header: 'Pendidikan Wali', key: 'wali_pendidikan', width: 18 },
        { header: 'Pekerjaan Wali', key: 'wali_pekerjaan', width: 20 },
        { header: 'Penghasilan Wali', key: 'wali_penghasilan', width: 20 },
        { header: 'NIK Wali', key: 'wali_nik', width: 20 },
        { header: 'HP Orang Tua/Wali', key: 'hp_orang_tua', width: 18 },
        { header: 'Alamat Orang Tua/Wali', key: 'alamat_orang_tua', width: 32 },
      ].map((col) => ({
        ...col,
        style: col.key && SISWA_TEXT_KEYS.has(col.key) ? { numFmt: '@' } : undefined,
      }));

      const sheetSiswa = workbook.addWorksheet('Siswa & Orang Tua');
      sheetSiswa.columns = siswaColumns;
      sheetSiswa.getRow(1).font = { bold: true };
      sheetSiswa.views = [{ state: 'frozen', ySplit: 1 }];

      for (const s of siswaList) {
        const ortu = s.orangTuaWali;
        const lastKelas =
          s.keanggotaanKelas.find((k) => k.tahunPelajaran.status === 'Berjalan') ??
          s.keanggotaanKelas[s.keanggotaanKelas.length - 1] ??
          null;

        const added = sheetSiswa.addRow({
          nis: String(s.nis),
          nisn: s.nisn ? String(s.nisn) : '',
          nik: s.nik ? String(s.nik) : '',
          nama_lengkap: s.namaLengkap,
          nama_panggilan: s.namaPanggilan ?? '',
          jenis_kelamin: s.jenisKelamin,
          tempat_lahir: s.tempatLahir,
          tanggal_lahir: formatDateOnlyIso(s.tanggalLahir) ?? '',
          agama: s.agama ?? '',
          kewarganegaraan: s.kewarganegaraan,
          no_kk: s.noKk ? String(s.noKk) : '',
          no_akta_lahir: s.noAktaLahir ? String(s.noAktaLahir) : '',
          anak_ke: s.anakKe ?? '',
          jumlah_saudara_kandung: s.jumlahSaudaraKandung ?? '',
          kebutuhan_khusus: s.kebutuhanKhusus ?? '',
          alamat: s.alamat ?? '',
          rt: s.rt ? String(s.rt) : '',
          rw: s.rw ? String(s.rw) : '',
          desa_kelurahan: s.desaKelurahan ?? '',
          kecamatan: s.kecamatan ?? '',
          kabupaten_kota: s.kabupatenKota ?? '',
          provinsi: s.provinsi ?? '',
          kode_pos: s.kodePos ? String(s.kodePos) : '',
          hp_siswa: s.hpSiswa ? String(s.hpSiswa) : '',
          tanggal_diterima: formatDateOnlyIso(s.tanggalDiterima) ?? '',
          kelas_saat_diterima: s.kelasSaatDiterima,
          sekolah_asal: s.sekolahAsal ?? '',
          no_dokumen_asal: s.noDokumenAsal ? String(s.noDokumenAsal) : '',
          status: s.status,
          diarsipkan: s.diarsipkan ? 'Ya' : 'Tidak',
          alasan_arsip: s.alasanArsip ?? '',
          diarsipkan_pada: s.diarsipkanPada
            ? formatWaktuIndonesia(s.diarsipkanPada)
            : '',
          tahun_pelajaran_terakhir: lastKelas?.tahunPelajaran.nama ?? '',
          kelas_terakhir: lastKelas?.kelas?.namaRombel ?? '',
          ayah_nama: ortu?.ayahNama ?? '',
          ayah_pendidikan: ortu?.ayahPendidikan ?? '',
          ayah_pekerjaan: ortu?.ayahPekerjaan ?? '',
          ayah_penghasilan: ortu?.ayahPenghasilan ?? '',
          ayah_nik: ortu?.ayahNik ? String(ortu.ayahNik) : '',
          ibu_nama: ortu?.ibuNama ?? '',
          ibu_pendidikan: ortu?.ibuPendidikan ?? '',
          ibu_pekerjaan: ortu?.ibuPekerjaan ?? '',
          ibu_penghasilan: ortu?.ibuPenghasilan ?? '',
          ibu_nik: ortu?.ibuNik ? String(ortu.ibuNik) : '',
          wali_nama: ortu?.waliNama ?? '',
          wali_pendidikan: ortu?.waliPendidikan ?? '',
          wali_pekerjaan: ortu?.waliPekerjaan ?? '',
          wali_penghasilan: ortu?.waliPenghasilan ?? '',
          wali_nik: ortu?.waliNik ? String(ortu.waliNik) : '',
          hp_orang_tua: ortu?.hpOrangTua ? String(ortu.hpOrangTua) : '',
          alamat_orang_tua: ortu?.alamatOrangTua ?? '',
        });

        for (const textKey of SISWA_TEXT_KEYS) {
          const cell = added.getCell(textKey);
          cell.numFmt = '@';
          cell.value = cell.value === null || cell.value === undefined ? '' : String(cell.value);
        }
      }

      // Sheet 2: Riwayat Kelas
      const sheetKelasHistory = workbook.addWorksheet('Riwayat Kelas');
      sheetKelasHistory.columns = [
        { header: 'NIS', key: 'nis', width: 16, style: { numFmt: '@' } },
        { header: 'Nama Siswa', key: 'nama_siswa', width: 30 },
        { header: 'Diarsipkan', key: 'diarsipkan', width: 12 },
        { header: 'Tahun Pelajaran', key: 'tahun_pelajaran', width: 18 },
        { header: 'Kelas / Rombel', key: 'nama_rombel', width: 16 },
        { header: 'Tingkat', key: 'tingkat', width: 10 },
        { header: 'Status Keanggotaan', key: 'status_keanggotaan', width: 20 },
        { header: 'Dicatat Pada', key: 'created_at', width: 26 },
      ];
      sheetKelasHistory.getRow(1).font = { bold: true };
      sheetKelasHistory.views = [{ state: 'frozen', ySplit: 1 }];

      let totalKeanggotaan = 0;
      for (const s of siswaList) {
        for (const rk of s.keanggotaanKelas) {
          totalKeanggotaan += 1;
          const row = sheetKelasHistory.addRow({
            nis: String(s.nis),
            nama_siswa: s.namaLengkap,
            diarsipkan: s.diarsipkan ? 'Ya' : 'Tidak',
            tahun_pelajaran: rk.tahunPelajaran.nama,
            nama_rombel: rk.kelas?.namaRombel ?? 'Belum ditempatkan',
            tingkat: rk.kelas?.tingkat ?? '',
            status_keanggotaan: rk.statusKeanggotaan,
            created_at: formatWaktuIndonesia(rk.createdAt),
          });
          row.getCell('nis').numFmt = '@';
          row.getCell('nis').value = String(s.nis);
        }
      }

      // Sheet 3: Riwayat Peristiwa
      const sheetPeristiwa = workbook.addWorksheet('Riwayat Peristiwa');
      sheetPeristiwa.columns = [
        { header: 'NIS', key: 'nis', width: 16, style: { numFmt: '@' } },
        { header: 'Nama Siswa', key: 'nama_siswa', width: 30 },
        { header: 'Jenis Peristiwa', key: 'jenis', width: 18 },
        { header: 'Tanggal', key: 'tanggal', width: 18 },
        { header: 'Sekolah Terkait', key: 'sekolah_terkait', width: 26 },
        { header: 'Nomor Surat / Ijazah', key: 'nomor_surat', width: 24, style: { numFmt: '@' } },
        { header: 'Keterangan / Alasan', key: 'keterangan', width: 34 },
        { header: 'Tahun Asal', key: 'tahun_asal', width: 14 },
        { header: 'Kelas Asal', key: 'kelas_asal', width: 12 },
        { header: 'Tahun Tujuan', key: 'tahun_tujuan', width: 14 },
        { header: 'Kelas Tujuan', key: 'kelas_tujuan', width: 12 },
        { header: 'Dicatat Pada', key: 'created_at', width: 26 },
      ];
      sheetPeristiwa.getRow(1).font = { bold: true };
      sheetPeristiwa.views = [{ state: 'frozen', ySplit: 1 }];

      let totalPeristiwa = 0;
      for (const s of siswaList) {
        for (const p of s.peristiwa) {
          totalPeristiwa += 1;
          const row = sheetPeristiwa.addRow({
            nis: String(s.nis),
            nama_siswa: s.namaLengkap,
            jenis: p.jenis,
            tanggal: formatTanggalDateOnlyIndonesia(p.tanggal),
            sekolah_terkait: p.sekolahTerkait ?? '',
            nomor_surat: p.nomorSurat ? String(p.nomorSurat) : '',
            keterangan: p.keterangan ?? '',
            tahun_asal: p.tahunAsal?.nama ?? '',
            kelas_asal: p.kelasAsal?.namaRombel ?? '',
            tahun_tujuan: p.tahunTujuan?.nama ?? '',
            kelas_tujuan: p.kelasTujuan?.namaRombel ?? '',
            created_at: formatWaktuIndonesia(p.createdAt),
          });
          row.getCell('nis').numFmt = '@';
          row.getCell('nis').value = String(s.nis);
          row.getCell('nomor_surat').numFmt = '@';
          row.getCell('nomor_surat').value = p.nomorSurat ? String(p.nomorSurat) : '';
        }
      }

      // Sheet 4: Kelas
      const sheetKelas = workbook.addWorksheet('Kelas');
      sheetKelas.columns = [
        { header: 'ID Kelas', key: 'id', width: 38 },
        { header: 'Tahun Pelajaran', key: 'tahun_pelajaran', width: 18 },
        { header: 'Status Tahun', key: 'status_tahun', width: 16 },
        { header: 'Nama Rombel', key: 'nama_rombel', width: 16 },
        { header: 'Tingkat', key: 'tingkat', width: 10 },
        { header: 'Kapasitas', key: 'kapasitas', width: 12 },
        { header: 'Aktif', key: 'aktif', width: 10 },
      ];
      sheetKelas.getRow(1).font = { bold: true };
      sheetKelas.views = [{ state: 'frozen', ySplit: 1 }];

      for (const k of kelasList) {
        sheetKelas.addRow({
          id: k.id,
          tahun_pelajaran: k.tahunPelajaran.nama,
          status_tahun: k.tahunPelajaran.status,
          nama_rombel: k.namaRombel,
          tingkat: k.tingkat,
          kapasitas: k.kapasitas ?? '',
          aktif: k.aktif ? 'Ya' : 'Tidak',
        });
      }

      // Sheet 5: Tahun Pelajaran
      const sheetTahun = workbook.addWorksheet('Tahun Pelajaran');
      sheetTahun.columns = [
        { header: 'ID Tahun', key: 'id', width: 38 },
        { header: 'Nama Tahun Pelajaran', key: 'nama', width: 22 },
        { header: 'Status', key: 'status', width: 18 },
        { header: 'Tanggal Mulai', key: 'tanggal_mulai', width: 18 },
        { header: 'Tanggal Selesai', key: 'tanggal_selesai', width: 18 },
      ];
      sheetTahun.getRow(1).font = { bold: true };
      sheetTahun.views = [{ state: 'frozen', ySplit: 1 }];

      for (const tp of tahunList) {
        sheetTahun.addRow({
          id: tp.id,
          nama: tp.nama,
          status: tp.status,
          tanggal_mulai: formatDateOnlyIso(tp.tanggalMulai) ?? '',
          tanggal_selesai: formatDateOnlyIso(tp.tanggalSelesai) ?? '',
        });
      }

      // Sheet 6: Arsip Rapor (PDF)
      const sheetRapor = workbook.addWorksheet('Arsip Rapor');
      sheetRapor.columns = [
        { header: 'NIS', key: 'nis', width: 16, style: { numFmt: '@' } },
        { header: 'Nama Siswa', key: 'nama_siswa', width: 30 },
        { header: 'Tahun Pelajaran', key: 'tahun_pelajaran', width: 18 },
        { header: 'Kelas / Rombel', key: 'nama_rombel', width: 16 },
        { header: 'Semester', key: 'semester', width: 12 },
        { header: 'Tanggal Rapor', key: 'tanggal_rapor', width: 16 },
        { header: 'Nama File Asli', key: 'nama_file_asli', width: 36 },
        { header: 'Ukuran (Byte)', key: 'ukuran_byte', width: 16 },
        { header: 'Catatan', key: 'catatan', width: 30 },
        { header: 'Diunggah Oleh', key: 'diunggah_oleh', width: 24 },
        { header: 'Waktu Diperbarui', key: 'updated_at', width: 24 },
      ];
      sheetRapor.getRow(1).font = { bold: true };
      sheetRapor.views = [{ state: 'frozen', ySplit: 1 }];

      let totalRapor = 0;
      for (const s of siswaList) {
        for (const r of s.raporDokumen) {
          totalRapor += 1;
          const row = sheetRapor.addRow({
            nis: String(s.nis),
            nama_siswa: s.namaLengkap,
            tahun_pelajaran: r.tahunPelajaran.nama,
            nama_rombel: r.kelas?.namaRombel ?? '',
            semester: r.semester,
            tanggal_rapor: formatDateOnlyIso(r.tanggalRapor) ?? '',
            nama_file_asli: r.namaFileAsli,
            ukuran_byte: r.ukuranByte,
            catatan: r.catatan ?? '',
            diunggah_oleh: `${r.diunggahOleh.nama} (@${r.diunggahOleh.username})`,
            updated_at: formatWaktuIndonesia(r.updatedAt),
          });
          row.getCell('nis').numFmt = '@';
          row.getCell('nis').value = String(s.nis);
        }
      }

      // Sheet 7: Ringkasan Cadangan
      const sheetRingkasan = workbook.addWorksheet('Ringkasan Cadangan');
      sheetRingkasan.columns = [
        { header: 'Informasi', key: 'label', width: 34 },
        { header: 'Nilai', key: 'value', width: 48 },
      ];
      sheetRingkasan.getRow(1).font = { bold: true };
      sheetRingkasan.addRow({ label: 'Nama Sekolah', value: sekolah?.nama ?? '-' });
      const npsnRow = sheetRingkasan.addRow({ label: 'NPSN', value: sekolah?.npsn ?? '-' });
      npsnRow.getCell('value').numFmt = '@';
      sheetRingkasan.addRow({ label: 'Waktu Ekspor', value: formatWaktuIndonesia(waktuEkspor) });
      sheetRingkasan.addRow({ label: 'Diekspor Oleh', value: `${user.nama} (@${user.username})` });
      sheetRingkasan.addRow({ label: 'Total Siswa (Termasuk Arsip)', value: totalSiswa });
      sheetRingkasan.addRow({ label: 'Jumlah Siswa Arsip', value: totalArsip });
      sheetRingkasan.addRow({ label: 'Total Baris Riwayat Kelas', value: totalKeanggotaan });
      sheetRingkasan.addRow({ label: 'Total Baris Riwayat Peristiwa', value: totalPeristiwa });
      sheetRingkasan.addRow({ label: 'Total Arsip Rapor (PDF)', value: totalRapor });
      sheetRingkasan.addRow({ label: 'Total Kelas / Rombel', value: kelasList.length });
      sheetRingkasan.addRow({ label: 'Total Tahun Pelajaran', value: tahunList.length });

      const rawWorkbook = await workbook.xlsx.writeBuffer();
      buffer = Buffer.from(rawWorkbook);
      contentType =
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      await this.storage.put(storedKey, buffer, { contentType });
      filename = `cadangan-buku-induk-${stamp}.xlsx`;
    }

    await this.logAktivitas.catat({
      penggunaId: user.id,
      aksi: 'ekspor',
      objek: 'ekspor',
      objekId: fileId,
      ringkasan: `Admin "${user.username}" mengekspor cadangan penuh format ${format.toUpperCase()} (${totalSiswa} siswa termasuk ${totalArsip} arsip, berkas: ${filename}).`,
    });

    return {
      buffer,
      contentType,
      filename,
      jumlahSiswa: totalSiswa,
      jumlahArsip: totalArsip,
    };
  }
}
