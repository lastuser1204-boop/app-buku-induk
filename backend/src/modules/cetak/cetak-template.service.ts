import { Injectable } from '@nestjs/common';
import { Prisma, Sekolah } from '@prisma/client';
import {
  formatTanggalDateOnlyIndonesia,
  formatTanggalIndonesia,
} from '../../common/utils/date.util';

export const CETAK_SISWA_INCLUDE = {
  orangTuaWali: true,
  keanggotaanKelas: {
    include: {
      tahunPelajaran: { select: { id: true, nama: true, status: true } },
      kelas: { select: { id: true, namaRombel: true, tingkat: true } },
    },
    orderBy: [{ tahunPelajaran: { nama: 'asc' } }, { createdAt: 'asc' }],
  },
  peristiwa: {
    include: {
      tahunAsal: { select: { id: true, nama: true } },
      kelasAsal: { select: { id: true, namaRombel: true, tingkat: true } },
      tahunTujuan: { select: { id: true, nama: true } },
      kelasTujuan: { select: { id: true, namaRombel: true, tingkat: true } },
    },
    orderBy: [{ tanggal: 'asc' }, { createdAt: 'asc' }],
  },
  raporDokumen: {
    include: {
      tahunPelajaran: { select: { id: true, nama: true, status: true } },
      kelas: { select: { id: true, namaRombel: true, tingkat: true } },
    },
    orderBy: [{ tahunPelajaran: { nama: 'asc' } }, { semester: 'asc' }],
  },
} satisfies Prisma.SiswaInclude;

export type SiswaCetakRecord = Prisma.SiswaGetPayload<{
  include: typeof CETAK_SISWA_INCLUDE;
}>;

export interface SiswaCetakItem {
  siswa: SiswaCetakRecord;
  fotoDataUri: string | null;
}

const JENIS_PERISTIWA_LABEL_MAP: Record<string, string> = {
  masuk: 'Diterima / Masuk',
  mutasi_masuk: 'Mutasi Masuk',
  mutasi_keluar: 'Mutasi Keluar (Pindah)',
  keluar: 'Keluar',
  lulus: 'Lulus',
  naik: 'Naik Kelas',
  tinggal: 'Tinggal Kelas',
};

const STATUS_KEANGGOTAAN_LABEL_MAP: Record<string, string> = {
  aktif: 'Aktif',
  naik: 'Naik Kelas',
  tinggal: 'Tinggal Kelas',
  lulus: 'Lulus',
  keluar: 'Keluar',
  pindah: 'Pindah',
};

@Injectable()
export class CetakTemplateService {
  private esc(value: string | number | null | undefined): string {
    if (value === null || value === undefined) return '-';
    const str = String(value).trim();
    if (!str) return '-';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private escRaw(value: string | number | null | undefined): string {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private formatAlamatSekolah(sekolah: Sekolah): string {
    const parts: string[] = [];
    if (sekolah.alamat?.trim()) parts.push(sekolah.alamat.trim());
    const wilayah: string[] = [];
    if (sekolah.kabupatenKota?.trim()) wilayah.push(sekolah.kabupatenKota.trim());
    if (sekolah.provinsi?.trim()) wilayah.push(sekolah.provinsi.trim());
    if (wilayah.length > 0) parts.push(wilayah.join(', '));
    return parts.join(' — ') || '-';
  }

  private formatAlamatSiswa(siswa: SiswaCetakRecord): string {
    const parts: string[] = [];
    if (siswa.alamat?.trim()) parts.push(siswa.alamat.trim());
    if (siswa.rt?.trim() || siswa.rw?.trim()) {
      parts.push(`RT ${siswa.rt?.trim() || '-'} / RW ${siswa.rw?.trim() || '-'}`);
    }
    if (siswa.desaKelurahan?.trim()) parts.push(`Desa/Kel. ${siswa.desaKelurahan.trim()}`);
    if (siswa.kecamatan?.trim()) parts.push(`Kec. ${siswa.kecamatan.trim()}`);
    if (siswa.kabupatenKota?.trim()) parts.push(siswa.kabupatenKota.trim());
    if (siswa.provinsi?.trim()) parts.push(siswa.provinsi.trim());
    if (siswa.kodePos?.trim()) parts.push(`Kode Pos ${siswa.kodePos.trim()}`);
    return parts.join(', ') || '-';
  }

  private formatJenisKelamin(jk: string): string {
    if (jk === 'L') return 'Laki-laki';
    if (jk === 'P') return 'Perempuan';
    return jk || '-';
  }

  private formatUkuranByte(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  private renderStudentSheet(
    sekolah: Sekolah,
    logoDataUri: string | null,
    item: SiswaCetakItem,
    sertakanFoto: boolean,
    sertakanRapor: boolean,
    lampirkanPdfRapor: boolean,
    tanggalCetakStr: string,
  ): string {
    const s = item.siswa;
    const ortu = s.orangTuaWali;

    const peristiwaMasuk = s.peristiwa.find(
      (p) => p.jenis === 'masuk' || p.jenis === 'mutasi_masuk',
    );
    const nomorDokumenMasuk = s.noDokumenAsal?.trim() || peristiwaMasuk?.nomorSurat?.trim() || null;

    const kontakSekolah: string[] = [];
    if (sekolah.telepon?.trim()) kontakSekolah.push(`Telp. ${this.escRaw(sekolah.telepon.trim())}`);
    if (sekolah.email?.trim()) kontakSekolah.push(`Email: ${this.escRaw(sekolah.email.trim())}`);

    const statusBadgeText = s.diarsipkan
      ? `ARSIP (${s.status})`
      : s.status !== 'Aktif'
        ? `Status: ${s.status}`
        : null;

    const fotoHtml = sertakanFoto
      ? item.fotoDataUri
        ? `<div class="photo-box"><img src="${item.fotoDataUri}" alt="Pasfoto ${this.escRaw(s.namaLengkap)}" /></div>`
        : `<div class="photo-box photo-empty"><span>Pasfoto<br/>3 &times; 4</span></div>`
      : '';

    const logoHtml = logoDataUri
      ? `<img class="school-logo" src="${logoDataUri}" alt="Logo Sekolah" />`
      : '';

    const riwayatKelasRows =
      s.keanggotaanKelas.length === 0
        ? `<tr><td colspan="4" class="empty-cell">Belum ada riwayat penempatan kelas tercatat.</td></tr>`
        : s.keanggotaanKelas
            .map((rk) => {
              const labelStatus =
                STATUS_KEANGGOTAAN_LABEL_MAP[rk.statusKeanggotaan] ?? rk.statusKeanggotaan;
              return `
                <tr>
                  <td>${this.esc(rk.tahunPelajaran.nama)}</td>
                  <td>${rk.kelas ? this.esc(rk.kelas.namaRombel) : 'Belum ditempatkan'}</td>
                  <td class="center">${rk.kelas ? this.esc(rk.kelas.tingkat) : '-'}</td>
                  <td>${this.esc(labelStatus)}</td>
                </tr>
              `;
            })
            .join('');

    const peristiwaRows =
      s.peristiwa.length === 0
        ? `<tr><td colspan="5" class="empty-cell">Belum ada riwayat peristiwa tercatat. Status saat ini: ${this.esc(s.status)}.</td></tr>`
        : s.peristiwa
            .map((p) => {
              const labelJenis = JENIS_PERISTIWA_LABEL_MAP[p.jenis] ?? p.jenis;
              const lokasiParts: string[] = [];
              if (p.sekolahTerkait?.trim()) lokasiParts.push(p.sekolahTerkait.trim());
              if (p.kelasAsal) {
                lokasiParts.push(
                  `Dari ${p.kelasAsal.namaRombel}${p.tahunAsal ? ` (${p.tahunAsal.nama})` : ''}`,
                );
              }
              if (p.kelasTujuan) {
                lokasiParts.push(
                  `Ke ${p.kelasTujuan.namaRombel}${p.tahunTujuan ? ` (${p.tahunTujuan.nama})` : ''}`,
                );
              }
              const lokasiText = lokasiParts.length > 0 ? lokasiParts.join('; ') : '-';
              return `
                <tr>
                  <td class="nowrap">${this.esc(formatTanggalDateOnlyIndonesia(p.tanggal))}</td>
                  <td class="nowrap">${this.esc(labelJenis)}</td>
                  <td>${this.esc(lokasiText)}</td>
                  <td class="mono wrap-break">${this.esc(p.nomorSurat)}</td>
                  <td class="wrap-break">${this.esc(p.keterangan)}</td>
                </tr>
              `;
            })
            .join('');

    const peristiwaKeluarLulus = s.peristiwa.filter(
      (p) => p.jenis === 'mutasi_keluar' || p.jenis === 'keluar' || p.jenis === 'lulus',
    );
    const ringkasanKeluarHtml =
      peristiwaKeluarLulus.length > 0
        ? peristiwaKeluarLulus
            .map((p) => {
              const labelJenis = JENIS_PERISTIWA_LABEL_MAP[p.jenis] ?? p.jenis;
              const bagian: string[] = [
                `<strong>${this.esc(labelJenis)}</strong> tanggal ${this.esc(formatTanggalDateOnlyIndonesia(p.tanggal))}`,
              ];
              if (p.sekolahTerkait?.trim()) {
                bagian.push(
                  p.jenis === 'lulus'
                    ? `sekolah lanjutan: ${this.esc(p.sekolahTerkait)}`
                    : `sekolah tujuan: ${this.esc(p.sekolahTerkait)}`,
                );
              }
              if (p.nomorSurat?.trim()) {
                bagian.push(
                  p.jenis === 'lulus'
                    ? `no. ijazah: <span class="mono">${this.esc(p.nomorSurat)}</span>`
                    : `no. surat: <span class="mono">${this.esc(p.nomorSurat)}</span>`,
                );
              }
              if (p.keterangan?.trim()) {
                bagian.push(`alasan/keterangan: ${this.esc(p.keterangan)}`);
              }
              return `<div class="summary-line">${bagian.join(' &middot; ')}</div>`;
            })
            .join('')
        : `<div class="summary-line">Status saat ini: <strong>${this.esc(s.status)}</strong>. Belum ada catatan mutasi keluar atau kelulusan.</div>`;

    const arsipInfoHtml = s.diarsipkan
      ? `<div class="archive-note"><strong>Catatan Arsip:</strong> Rekaman siswa ini telah diarsipkan${
          s.diarsipkanPada ? ` pada ${this.esc(formatTanggalIndonesia(s.diarsipkanPada))}` : ''
        }. Alasan: ${this.esc(s.alasanArsip)}.</div>`
      : '';

    const anakKeText = s.anakKe
      ? s.jumlahSaudaraKandung !== null && s.jumlahSaudaraKandung !== undefined
        ? `Anak ke-${s.anakKe} (dari ${s.jumlahSaudaraKandung} saudara kandung)`
        : `Anak ke-${s.anakKe}`
      : '-';

    const tempatTanggalLahir = `${this.esc(s.tempatLahir)}, ${this.esc(formatTanggalDateOnlyIndonesia(s.tanggalLahir))}`;
    const tempatTtd = sekolah.kabupatenKota?.trim() || '........................';

    const raporRows =
      s.raporDokumen.length === 0
        ? `<tr><td colspan="5" class="empty-cell">Belum ada arsip PDF rapor yang diunggah.</td></tr>`
        : s.raporDokumen
            .map((r) => `
              <tr>
                <td class="nowrap">${this.esc(r.tahunPelajaran.nama)}</td>
                <td class="nowrap">${this.esc(r.kelas?.namaRombel ?? '-')}</td>
                <td class="nowrap">${this.esc(r.semester)}</td>
                <td class="nowrap">${r.tanggalRapor ? this.esc(formatTanggalDateOnlyIndonesia(r.tanggalRapor)) : '-'}</td>
                <td class="wrap-break">${this.esc(r.namaFileAsli)} <span style="color:#64748b;font-size:7.8pt;">(${this.esc(this.formatUkuranByte(r.ukuranByte))})</span>${r.catatan?.trim() ? `<br/><span style="color:#475569;font-size:8pt;">Catatan: ${this.esc(r.catatan)}</span>` : ''}</td>
              </tr>
            `)
            .join('');

    const raporSectionHtml = sertakanRapor
      ? `
        <section class="section">
          <h2 class="section-title">F. Arsip Rapor Semester (PDF)</h2>
          <table class="grid-table">
            <thead>
              <tr>
                <th style="width: 17%;">Tahun Pelajaran</th>
                <th style="width: 13%;">Kelas</th>
                <th style="width: 12%;">Semester</th>
                <th style="width: 18%;">Tanggal Rapor</th>
                <th style="width: 40%;">Berkas PDF / Catatan</th>
              </tr>
            </thead>
            <tbody>
              ${raporRows}
            </tbody>
          </table>
          ${
            lampirkanPdfRapor && s.raporDokumen.length > 0
              ? `<div class="summary-line" style="margin-top:4px;font-size:8pt;color:#334155;"><em>Lampiran PDF rapor asli (${s.raporDokumen.length} berkas) digabungkan pada halaman setelah lembar ini.</em></div>`
              : ''
          }
        </section>
      `
      : '';

    return `
      <article class="student-sheet">
        <header class="sheet-header">
          <div class="header-inner">
            ${logoHtml}
            <div class="header-text">
              <div class="school-name">${this.esc(sekolah.nama)}</div>
              <div class="school-meta">NPSN: <span class="mono">${this.esc(sekolah.npsn)}</span></div>
              <div class="school-meta">${this.esc(this.formatAlamatSekolah(sekolah))}</div>
              ${kontakSekolah.length > 0 ? `<div class="school-meta">${kontakSekolah.join(' &middot; ')}</div>` : ''}
            </div>
          </div>
          <div class="doc-title-row">
            <h1 class="doc-title">BUKU INDUK SISWA</h1>
            ${statusBadgeText ? `<span class="status-pill">${this.esc(statusBadgeText)}</span>` : ''}
          </div>
        </header>

        <section class="section">
          <h2 class="section-title">A. Identitas Peserta Didik</h2>
          <div class="identity-layout">
            <table class="kv-table identity-table">
              <tbody>
                <tr>
                  <th>NIS</th>
                  <td class="mono strong">${this.esc(s.nis)}</td>
                </tr>
                <tr>
                  <th>NISN</th>
                  <td class="mono">${this.esc(s.nisn)}</td>
                </tr>
                <tr>
                  <th>NIK</th>
                  <td class="mono">${this.esc(s.nik)}</td>
                </tr>
                <tr>
                  <th>Nama Lengkap</th>
                  <td class="strong">${this.esc(s.namaLengkap)}</td>
                </tr>
                <tr>
                  <th>Nama Panggilan</th>
                  <td>${this.esc(s.namaPanggilan)}</td>
                </tr>
                <tr>
                  <th>Jenis Kelamin</th>
                  <td>${this.esc(this.formatJenisKelamin(s.jenisKelamin))}</td>
                </tr>
                <tr>
                  <th>Tempat, Tanggal Lahir</th>
                  <td>${tempatTanggalLahir}</td>
                </tr>
                <tr>
                  <th>Agama</th>
                  <td>${this.esc(s.agama)}</td>
                </tr>
                <tr>
                  <th>Kewarganegaraan</th>
                  <td>${this.esc(s.kewarganegaraan)}</td>
                </tr>
                <tr>
                  <th>Anak Ke-</th>
                  <td>${this.esc(anakKeText)}</td>
                </tr>
                <tr>
                  <th>No. Kartu Keluarga (KK)</th>
                  <td class="mono">${this.esc(s.noKk)}</td>
                </tr>
                <tr>
                  <th>No. Akta Lahir</th>
                  <td class="mono">${this.esc(s.noAktaLahir)}</td>
                </tr>
                <tr>
                  <th>Kebutuhan Khusus</th>
                  <td>${this.esc(s.kebutuhanKhusus)}</td>
                </tr>
                <tr>
                  <th>Nomor HP Siswa</th>
                  <td class="mono">${this.esc(s.hpSiswa)}</td>
                </tr>
                <tr>
                  <th>Alamat Lengkap</th>
                  <td>${this.esc(this.formatAlamatSiswa(s))}</td>
                </tr>
              </tbody>
            </table>
            ${fotoHtml}
          </div>
        </section>

        <section class="section">
          <h2 class="section-title">B. Data Orang Tua / Wali</h2>
          <table class="grid-table">
            <thead>
              <tr>
                <th style="width: 22%;">Keterangan</th>
                <th style="width: 26%;">Ayah</th>
                <th style="width: 26%;">Ibu</th>
                <th style="width: 26%;">Wali</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Nama Lengkap</th>
                <td>${this.esc(ortu?.ayahNama)}</td>
                <td>${this.esc(ortu?.ibuNama)}</td>
                <td>${this.esc(ortu?.waliNama)}</td>
              </tr>
              <tr>
                <th>NIK</th>
                <td class="mono">${this.esc(ortu?.ayahNik)}</td>
                <td class="mono">${this.esc(ortu?.ibuNik)}</td>
                <td class="mono">${this.esc(ortu?.waliNik)}</td>
              </tr>
              <tr>
                <th>Pendidikan</th>
                <td>${this.esc(ortu?.ayahPendidikan)}</td>
                <td>${this.esc(ortu?.ibuPendidikan)}</td>
                <td>${this.esc(ortu?.waliPendidikan)}</td>
              </tr>
              <tr>
                <th>Pekerjaan</th>
                <td>${this.esc(ortu?.ayahPekerjaan)}</td>
                <td>${this.esc(ortu?.ibuPekerjaan)}</td>
                <td>${this.esc(ortu?.waliPekerjaan)}</td>
              </tr>
              <tr>
                <th>Penghasilan</th>
                <td>${this.esc(ortu?.ayahPenghasilan)}</td>
                <td>${this.esc(ortu?.ibuPenghasilan)}</td>
                <td>${this.esc(ortu?.waliPenghasilan)}</td>
              </tr>
            </tbody>
          </table>
          <table class="kv-table contact-table">
            <tbody>
              <tr>
                <th>Nomor HP Orang Tua / Wali</th>
                <td class="mono">${this.esc(ortu?.hpOrangTua)}</td>
              </tr>
              <tr>
                <th>Alamat Orang Tua / Wali</th>
                <td>${this.esc(ortu?.alamatOrangTua)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="section">
          <h2 class="section-title">C. Riwayat Masuk / Penerimaan</h2>
          <table class="kv-table">
            <tbody>
              <tr>
                <th>Tanggal Diterima</th>
                <td>${this.esc(formatTanggalDateOnlyIndonesia(s.tanggalDiterima))}</td>
              </tr>
              <tr>
                <th>Kelas Saat Diterima</th>
                <td>${this.esc(s.kelasSaatDiterima)}</td>
              </tr>
              <tr>
                <th>Sekolah Asal</th>
                <td>${this.esc(s.sekolahAsal)}</td>
              </tr>
              <tr>
                <th>Nomor Ijazah / Surat Pindah</th>
                <td class="mono">${this.esc(nomorDokumenMasuk)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="section">
          <h2 class="section-title">D. Riwayat Kelas per Tahun Pelajaran</h2>
          <table class="grid-table">
            <thead>
              <tr>
                <th style="width: 24%;">Tahun Pelajaran</th>
                <th style="width: 28%;">Kelas / Rombel</th>
                <th style="width: 14%;" class="center">Tingkat</th>
                <th style="width: 34%;">Status Keanggotaan</th>
              </tr>
            </thead>
            <tbody>
              ${riwayatKelasRows}
            </tbody>
          </table>
        </section>

        <section class="section">
          <h2 class="section-title">E. Mutasi, Kelulusan, dan Riwayat Peristiwa</h2>
          <div class="summary-box">
            ${ringkasanKeluarHtml}
          </div>
          ${arsipInfoHtml}
          <table class="grid-table" style="margin-top: 6px;">
            <thead>
              <tr>
                <th style="width: 18%;">Tanggal</th>
                <th style="width: 20%;">Peristiwa</th>
                <th style="width: 24%;">Sekolah / Kelas Terkait</th>
                <th style="width: 16%;">No. Surat / Ijazah</th>
                <th style="width: 22%;">Alasan / Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${peristiwaRows}
            </tbody>
          </table>
        </section>

        ${raporSectionHtml}

        <section class="signature-section">
          <div class="signature-box">
            <div>${this.esc(tempatTtd)}, ${this.esc(tanggalCetakStr)}</div>
            <div class="signature-role">Kepala Sekolah,</div>
            <div class="signature-space"></div>
            <div class="signature-name">${this.esc(sekolah.namaKepalaSekolah)}</div>
            ${
              sekolah.nipKepalaSekolah?.trim()
                ? `<div class="signature-nip">NIP. <span class="mono">${this.esc(sekolah.nipKepalaSekolah.trim())}</span></div>`
                : ''
            }
          </div>
        </section>
      </article>
    `;
  }

  buildHtmlDocument(params: {
    sekolah: Sekolah;
    logoDataUri: string | null;
    items: SiswaCetakItem[];
    sertakanFoto: boolean;
    sertakanRapor?: boolean;
    lampirkanPdfRapor?: boolean;
    tanggalCetak: Date;
    judulDokumen: string;
  }): { html: string; footerTemplate: string; tanggalCetakStr: string } {
    const tanggalCetakStr = formatTanggalIndonesia(params.tanggalCetak);
    const sertakanRapor = params.sertakanRapor ?? true;
    const lampirkanPdfRapor = params.lampirkanPdfRapor ?? false;

    const sheetsHtml = params.items
      .map((item) =>
        this.renderStudentSheet(
          params.sekolah,
          params.logoDataUri,
          item,
          params.sertakanFoto,
          sertakanRapor,
          lampirkanPdfRapor,
          tanggalCetakStr,
        ),
      )
      .join('\n');

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${this.escRaw(params.judulDokumen)}</title>
  <style>
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 9.5pt;
      line-height: 1.32;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .student-sheet {
      page-break-after: always;
      break-after: page;
    }
    .student-sheet:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .sheet-header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 8px;
      margin-bottom: 10px;
    }
    .header-inner {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .school-logo {
      width: 56px;
      height: 56px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .header-text {
      flex: 1;
      text-align: center;
    }
    .school-name {
      font-size: 13.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      color: #0f172a;
    }
    .school-meta {
      font-size: 8.5pt;
      color: #334155;
      margin-top: 1px;
    }
    .doc-title-row {
      margin-top: 8px;
      padding-top: 6px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }
    .doc-title {
      margin: 0;
      font-size: 12pt;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      text-align: center;
    }
    .status-pill {
      display: inline-block;
      padding: 2px 8px;
      border: 1px solid #991b1b;
      border-radius: 3px;
      background: #fef2f2;
      color: #991b1b;
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
    }
    .section {
      margin-bottom: 9px;
    }
    .section-title {
      margin: 0 0 4px 0;
      padding: 3px 7px;
      background: #f1f5f9;
      border-left: 3px solid #1e293b;
      font-size: 9pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      color: #0f172a;
      break-after: avoid;
      page-break-after: avoid;
    }
    .identity-layout {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }
    .identity-table {
      flex: 1;
    }
    .photo-box {
      width: 3cm;
      height: 4cm;
      flex-shrink: 0;
      border: 1px solid #475569;
      overflow: hidden;
      background: #f8fafc;
      margin-top: 2px;
    }
    .photo-box img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .photo-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: #64748b;
      font-size: 8pt;
      border-style: dashed;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    .kv-table th,
    .kv-table td {
      padding: 2.5px 6px;
      border: 0.5px solid #e2e8f0;
      vertical-align: top;
      text-align: left;
    }
    .kv-table th {
      width: 33%;
      font-weight: 600;
      color: #334155;
      background: #f8fafc;
    }
    .contact-table {
      margin-top: 4px;
    }
    .contact-table th {
      width: 22%;
    }
    .grid-table {
      table-layout: fixed;
    }
    .grid-table th,
    .grid-table td {
      padding: 3px 5px;
      border: 0.5px solid #cbd5e1;
      vertical-align: top;
      text-align: left;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    .grid-table thead th {
      background: #e2e8f0;
      color: #0f172a;
      font-weight: 700;
      font-size: 8.5pt;
    }
    .grid-table tbody th {
      background: #f8fafc;
      color: #334155;
      font-weight: 600;
      font-size: 8.5pt;
    }
    .grid-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .empty-cell {
      text-align: center !important;
      color: #64748b;
      font-style: italic;
      padding: 6px !important;
    }
    .summary-box {
      border: 0.5px solid #cbd5e1;
      background: #f8fafc;
      padding: 5px 8px;
      font-size: 8.8pt;
    }
    .summary-line + .summary-line {
      margin-top: 3px;
    }
    .archive-note {
      margin-top: 4px;
      border: 0.5px solid #fca5a5;
      background: #fef2f2;
      color: #7f1d1d;
      padding: 4px 8px;
      font-size: 8.5pt;
    }
    .signature-section {
      margin-top: 12px;
      display: flex;
      justify-content: flex-end;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .signature-box {
      width: 240px;
      text-align: left;
      font-size: 9pt;
    }
    .signature-role {
      margin-top: 2px;
    }
    .signature-space {
      height: 44px;
    }
    .signature-name {
      font-weight: 700;
      text-decoration: underline;
    }
    .signature-nip {
      font-size: 8.3pt;
      color: #334155;
    }
    .mono {
      font-family: "Courier New", Courier, monospace;
      letter-spacing: 0.1px;
    }
    .strong {
      font-weight: 700;
    }
    .center {
      text-align: center !important;
    }
    .nowrap {
      white-space: nowrap;
    }
    .wrap-break {
      overflow-wrap: anywhere;
      word-break: break-word;
    }
  </style>
</head>
<body>
  ${sheetsHtml}
</body>
</html>`;

    const footerTemplate = `
      <div style="width: 100%; margin: 0 14mm; padding-top: 4px; border-top: 0.5px solid #cbd5e1; font-family: Arial, Helvetica, sans-serif; font-size: 8px; color: #334155; display: flex; justify-content: space-between; align-items: center; -webkit-print-color-adjust: exact;">
        <span>Tanggal cetak: ${this.escRaw(tanggalCetakStr)}</span>
        <span>Kepala Sekolah: ${this.escRaw(params.sekolah.namaKepalaSekolah ?? '-')}</span>
        <span>Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></span>
      </div>
    `;

    return { html, footerTemplate, tanggalCetakStr };
  }
}
