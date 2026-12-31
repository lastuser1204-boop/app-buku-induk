import { BadRequestException, Injectable } from '@nestjs/common';
import { parse as parseCsvSync } from 'csv-parse/sync';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface ParsedSheetMatrix {
  namaSheet: string | null;
  totalBaris: number;
  rows: string[][];
}

export interface LogBarisForExport {
  nomorBaris: number;
  nis: string | null;
  nama: string | null;
  hasil: string;
  alasan: string | null;
}

/**
 * Mengekstrak nilai sel ExcelJS menjadi teks secara aman agar NISN, NIK, No. KK,
 * dan nomor HP tidak berubah menjadi angka atau notasi ilmiah.
 */
function excelCellValueToString(
  rawValue: ExcelJS.CellValue,
  numFmt?: string,
): string {
  if (rawValue === null || rawValue === undefined) {
    return '';
  }

  if (typeof rawValue === 'string') {
    return rawValue.trim();
  }

  if (typeof rawValue === 'boolean') {
    return rawValue ? 'TRUE' : 'FALSE';
  }

  if (rawValue instanceof Date) {
    if (Number.isNaN(rawValue.getTime())) return '';
    // ExcelJS mengembalikan tanggal Excel sebagai Date UTC; ambil komponen UTC agar tidak geser hari.
    const y = String(rawValue.getUTCFullYear()).padStart(4, '0');
    const m = String(rawValue.getUTCMonth() + 1).padStart(2, '0');
    const d = String(rawValue.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof rawValue === 'number') {
    if (!Number.isFinite(rawValue)) return '';
    if (Number.isInteger(rawValue)) {
      const asText = rawValue.toLocaleString('en-US', {
        useGrouping: false,
        maximumFractionDigits: 0,
      });
      // Pertahankan leading zero jika numFmt bertipe "0000000000"
      if (numFmt && /^0+$/.test(numFmt.trim()) && asText.length < numFmt.trim().length) {
        return asText.padStart(numFmt.trim().length, '0');
      }
      return asText;
    }
    return String(rawValue);
  }

  if (typeof rawValue === 'object') {
    if ('richText' in rawValue && Array.isArray(rawValue.richText)) {
      return rawValue.richText
        .map((part) => part.text ?? '')
        .join('')
        .trim();
    }
    if ('result' in rawValue) {
      return excelCellValueToString(rawValue.result as ExcelJS.CellValue, numFmt);
    }
    if ('text' in rawValue && typeof rawValue.text === 'string') {
      return rawValue.text.trim();
    }
    if ('error' in rawValue) {
      return '';
    }
  }

  return String(rawValue).trim();
}

function detectCsvDelimiter(content: string): string {
  const firstLines = content.split(/\r?\n/).slice(0, 5).join('\n');
  const countSemi = (firstLines.match(/;/g) || []).length;
  const countComma = (firstLines.match(/,/g) || []).length;
  const countTab = (firstLines.match(/\t/g) || []).length;

  if (countSemi >= countComma && countSemi >= countTab && countSemi > 0) return ';';
  if (countTab > countComma && countTab > countSemi) return '\t';
  return ',';
}

@Injectable()
export class ImporParserService {
  async parseFile(filePath: string, originalExt?: string): Promise<ParsedSheetMatrix> {
    const ext = (originalExt ?? path.extname(filePath)).toLowerCase();
    let rawBuffer: Buffer;
    try {
      rawBuffer = await fs.readFile(filePath);
    } catch {
      throw new BadRequestException('Berkas impor tidak dapat dibaca.');
    }
    return this.parseBuffer(rawBuffer, ext);
  }

  async parseBuffer(rawBuffer: Buffer, originalExt: string): Promise<ParsedSheetMatrix> {
    const ext = originalExt.toLowerCase();

    if (ext === '.xlsx') {
      return this.parseXlsxBuffer(rawBuffer);
    }
    if (ext === '.csv') {
      return this.parseCsvBuffer(rawBuffer);
    }
    throw new BadRequestException(
      'Format berkas impor tidak didukung. Gunakan file .xlsx atau .csv.',
    );
  }

  private async parseXlsxBuffer(rawBuffer: Buffer): Promise<ParsedSheetMatrix> {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(
        rawBuffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
      );
    } catch {
      throw new BadRequestException(
        'Berkas Excel (.xlsx) tidak dapat dibaca atau rusak.',
      );
    }

    const sheet = workbook.worksheets[0];
    if (!sheet) {
      throw new BadRequestException('Berkas Excel tidak memiliki lembar kerja (sheet).');
    }

    const rows: string[][] = [];
    const maxRow = sheet.rowCount;
    let maxCol = sheet.columnCount;

    // Pastikan tidak ada kolom tambahan terlewat pada baris-baris awal
    for (let r = 1; r <= maxRow; r++) {
      const row = sheet.getRow(r);
      if (row.cellCount > maxCol) {
        maxCol = row.cellCount;
      }
    }

    for (let r = 1; r <= maxRow; r++) {
      const row = sheet.getRow(r);
      const values: string[] = [];
      for (let c = 1; c <= maxCol; c++) {
        const cell = row.getCell(c);
        // Hindari cell merged formula duplikat tanpa isi jika perlu
        const val = excelCellValueToString(cell.value, cell.numFmt);
        values.push(val);
      }
      rows.push(values);
    }

    return {
      namaSheet: sheet.name ?? null,
      totalBaris: rows.length,
      rows,
    };
  }

  private async parseCsvBuffer(rawBuffer: Buffer): Promise<ParsedSheetMatrix> {
    let content = rawBuffer.toString('utf8');
    // Hapus UTF-8 BOM jika ada
    if (content.charCodeAt(0) === 0xfeff) {
      content = content.slice(1);
    }

    if (!content.trim()) {
      throw new BadRequestException('Berkas CSV kosong.');
    }

    const delimiter = detectCsvDelimiter(content);
    let parsed: string[][];
    try {
      parsed = parseCsvSync(content, {
        delimiter,
        bom: true,
        cast: false, // Pertahankan semua kolom sebagai teks!
        relax_column_count: true,
        skip_empty_lines: false,
        trim: true,
      }) as string[][];
    } catch {
      throw new BadRequestException(
        'Struktur berkas CSV tidak valid atau tidak dapat diurai.',
      );
    }

    return {
      namaSheet: 'CSV',
      totalBaris: parsed.length,
      rows: parsed.map((row) => row.map((v) => (v ?? '').trim())),
    };
  }

  /**
   * Membangun daftar header unik untuk satu baris header terpilih.
   * Jika ada sel header kosong, diberi nama "(Kolom N)" agar tidak bertabrakan.
   */
  extractHeaders(rows: string[][], barisHeader: number): string[] {
    const idx = barisHeader - 1;
    if (idx < 0 || idx >= rows.length) {
      throw new BadRequestException(
        `Baris header ke-${barisHeader} di luar jumlah baris file (${rows.length} baris).`,
      );
    }

    const rawHeader = rows[idx] ?? [];
    const seen = new Map<string, number>();
    return rawHeader.map((col, i) => {
      const base = col.trim() || `(Kolom ${i + 1})`;
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      return count === 0 ? base : `${base} (${count + 1})`;
    });
  }

  async generateLogXlsx(
    targetPath: string,
    meta: {
      namaFile: string;
      mode: string;
      waktuIso: string;
      jumlahBerhasil: number;
      jumlahDilewati: number;
      jumlahGagal: number;
    },
    baris: LogBarisForExport[],
  ): Promise<void> {
    const buffer = await this.generateLogXlsxBuffer(meta, baris);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);
  }

  async generateLogXlsxBuffer(
    meta: {
      namaFile: string;
      mode: string;
      waktuIso: string;
      jumlahBerhasil: number;
      jumlahDilewati: number;
      jumlahGagal: number;
    },
    baris: LogBarisForExport[],
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Aplikasi Buku Induk Siswa Digital';

    const ringkasan = workbook.addWorksheet('Ringkasan');
    ringkasan.columns = [
      { header: 'Keterangan', key: 'k', width: 28 },
      { header: 'Nilai', key: 'v', width: 45 },
    ];
    ringkasan.addRow({ k: 'Nama File Sumber', v: meta.namaFile });
    ringkasan.addRow({ k: 'Mode Impor', v: meta.mode });
    ringkasan.addRow({ k: 'Waktu Impor', v: meta.waktuIso });
    ringkasan.addRow({ k: 'Jumlah Berhasil', v: meta.jumlahBerhasil });
    ringkasan.addRow({ k: 'Jumlah Dilewati', v: meta.jumlahDilewati });
    ringkasan.addRow({ k: 'Jumlah Gagal', v: meta.jumlahGagal });
    ringkasan.getRow(1).font = { bold: true };

    const detail = workbook.addWorksheet('Detail Baris');
    detail.columns = [
      { header: 'Baris', key: 'nomorBaris', width: 10 },
      { header: 'NIS', key: 'nis', width: 18, style: { numFmt: '@' } },
      { header: 'Nama', key: 'nama', width: 32 },
      { header: 'Hasil', key: 'hasil', width: 14 },
      { header: 'Alasan / Catatan', key: 'alasan', width: 60 },
    ];
    detail.getRow(1).font = { bold: true };

    for (const row of baris) {
      const added = detail.addRow({
        nomorBaris: row.nomorBaris,
        nis: row.nis ?? '',
        nama: row.nama ?? '',
        hasil: row.hasil,
        alasan: row.alasan ?? '',
      });
      // Pastikan sel NIS tetap bertipe teks
      added.getCell('nis').numFmt = '@';
    }

    const raw = await workbook.xlsx.writeBuffer();
    return Buffer.from(raw);
  }

  buildLogCsv(baris: LogBarisForExport[]): string {
    const escapeCsv = (val: string | number | null | undefined) => {
      const s = val === null || val === undefined ? '' : String(val);
      if (/[";\r\n,]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const lines = ['Baris;NIS;Nama;Hasil;Alasan'];
    for (const b of baris) {
      lines.push(
        [
          escapeCsv(b.nomorBaris),
          escapeCsv(b.nis ?? ''),
          escapeCsv(b.nama ?? ''),
          escapeCsv(b.hasil),
          escapeCsv(b.alasan ?? ''),
        ].join(';'),
      );
    }
    // Tambahkan UTF-8 BOM agar Excel langsung membaca karakter & pemisah dengan rapi
    return '\uFEFF' + lines.join('\r\n');
  }
}
