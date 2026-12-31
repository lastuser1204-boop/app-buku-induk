import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { extractApiErrorMessage, extractApiErrorMessageAsync } from '../api/client';
import {
  getEksporRingkasan,
  postEksporCadangan,
  type FormatEkspor,
} from '../api/ekspor.api';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { formatWaktuIndonesia } from '../utils/date';

export function EksporCadanganPage() {
  const queryClient = useQueryClient();
  const [format, setFormat] = useState<FormatEkspor>('xlsx');
  const [konfirmasiArsip, setKonfirmasiArsip] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    data: ringkasan,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['ekspor-ringkasan'],
    queryFn: getEksporRingkasan,
  });

  const handleEkspor = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDownloading(true);
    try {
      const hasil = await postEksporCadangan(format);
      setSuccessMsg(
        `Cadangan penuh (${format.toUpperCase()}) berhasil diunduh: ${hasil.filename}. Jumlah siswa diekspor: ${hasil.jumlahSiswa} (termasuk arsip). Aktivitas telah dicatat di Log Aktivitas.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['ekspor-ringkasan'] });
      await queryClient.invalidateQueries({ queryKey: ['log-aktivitas'] });
    } catch (err) {
      setErrorMsg(
        await extractApiErrorMessageAsync(err, 'Gagal mengekspor cadangan data.'),
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Ekspor Cadangan Data</h1>
        <p className="mt-1 text-sm text-slate-600">
          Khusus Admin. Ekspor seluruh data siswa (termasuk siswa arsip), orang tua/wali, riwayat
          kelas, peristiwa mutasi/kelulusan, kelas, dan tahun pelajaran.
        </p>
      </div>

      {isError && (
        <Alert variant="error">
          {extractApiErrorMessage(error, 'Gagal memuat ringkasan data cadangan.')}
        </Alert>
      )}
      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}
      {successMsg && <Alert variant="success">{successMsg}</Alert>}

      {/* Ringkasan Isi Cadangan */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Cakupan Data yang Akan Diekspor</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Total Siswa</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {isLoading ? '...' : (ringkasan?.total_siswa ?? 0)}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Siswa Aktif</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {isLoading ? '...' : (ringkasan?.siswa_aktif ?? 0)}
            </p>
          </div>
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs font-medium text-amber-800">Siswa Arsip (Ikut)</p>
            <p className="mt-1 text-xl font-bold text-amber-900">
              {isLoading ? '...' : (ringkasan?.siswa_arsip ?? 0)}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Tahun Pelajaran</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {isLoading ? '...' : (ringkasan?.total_tahun_pelajaran ?? 0)}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Kelas / Rombel</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {isLoading ? '...' : (ringkasan?.total_kelas ?? 0)}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Riwayat Peristiwa</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {isLoading ? '...' : (ringkasan?.total_peristiwa ?? 0)}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Arsip Rapor PDF</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {isLoading ? '...' : (ringkasan?.total_rapor ?? 0)}
            </p>
          </div>
        </div>

        {ringkasan?.ekspor_terakhir && (
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
            Ekspor terakhir: <strong>{formatWaktuIndonesia(ringkasan.ekspor_terakhir.waktu)}</strong>{' '}
            oleh <strong>{ringkasan.ekspor_terakhir.pengguna?.nama ?? 'Admin'}</strong>.
          </p>
        )}
      </section>

      {/* Pilihan Format & Konfirmasi */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Pilih Format Berkas Cadangan</h2>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label
            className={`cursor-pointer rounded-md border p-4 transition-colors ${
              format === 'xlsx'
                ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="format-ekspor"
                value="xlsx"
                checked={format === 'xlsx'}
                onChange={() => setFormat('xlsx')}
                className="mt-1 h-4 w-4 text-slate-900"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Excel Workbook (.xlsx) — Direkomendasikan
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Berisi 7 lembar kerja terpisah: Siswa &amp; Orang Tua, Riwayat Kelas, Riwayat
                  Peristiwa, Kelas, Tahun Pelajaran, Arsip Rapor (metadata PDF), dan Ringkasan
                  Cadangan.
                </p>
              </div>
            </div>
          </label>

          <label
            className={`cursor-pointer rounded-md border p-4 transition-colors ${
              format === 'csv'
                ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="format-ekspor"
                value="csv"
                checked={format === 'csv'}
                onChange={() => setFormat('csv')}
                className="mt-1 h-4 w-4 text-slate-900"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">CSV UTF-8 (.csv)</p>
                <p className="mt-1 text-xs text-slate-600">
                  Satu berkas tabel datar (UTF-8 dengan BOM) memuat seluruh siswa termasuk arsip,
                  orang tua/wali, dan ringkasan riwayat kelas/peristiwa.
                </p>
              </div>
            </div>
          </label>
        </div>

        <Alert variant="info" className="mt-4">
          <ul className="list-disc space-y-1 pl-4 text-xs">
            <li>
              <strong>Siswa arsip ikut diekspor</strong> ({ringkasan?.siswa_arsip ?? 0} rekaman
              arsip dari total {ringkasan?.total_siswa ?? 0} siswa).
            </li>
            <li>
              <strong>NIS, NISN, NIK, No. KK, dan nomor HP</strong> ditulis sebagai teks agar nol di
              depan dan 16 digit tidak rusak.
            </li>
            <li>Setiap tindakan ekspor cadangan otomatis dicatat ke Log Aktivitas.</li>
          </ul>
        </Alert>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={konfirmasiArsip}
              onChange={(e) => setKonfirmasiArsip(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
            />
            Saya memahami bahwa data siswa arsip ikut diekspor dan unduhan ini tercatat di log.
          </label>

          <Button
            onClick={handleEkspor}
            disabled={downloading || !konfirmasiArsip || isLoading}
          >
            {downloading ? 'Menyiapkan Cadangan...' : `Unduh Cadangan (.${format})`}
          </Button>
        </div>
      </section>
    </div>
  );
}
