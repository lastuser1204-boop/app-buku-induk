import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import {
  getImporDetail,
  getImporList,
  getLogImpor,
  getLogUnduhUrl,
  getPratinjauImpor,
  postJalankanImpor,
  postUnggahImpor,
  putPemetaanImpor,
  type FieldSistemDef,
  type ImporDetailResponse,
  type ImporJalankanResponse,
  type ImporLogResponse,
  type ImporPratinjauResponse,
  type ModeImpor,
  type StatusBarisPratinjau,
} from '../api/impor.api';
import { getTahunPelajaranList } from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/auth.context';
import { formatWaktuIndonesia } from '../utils/date';

const STATUS_BADGE: Record<
  StatusBarisPratinjau,
  { label: string; variant: 'success' | 'warning' | 'neutral' | 'danger' }
> = {
  siap: { label: 'Siap', variant: 'success' },
  peringatan: { label: 'Peringatan', variant: 'warning' },
  dilewati: { label: 'Dilewati', variant: 'neutral' },
  ditolak: { label: 'Ditolak', variant: 'danger' },
};

const HASIL_LOG_BADGE: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'neutral' | 'danger' }
> = {
  berhasil: { label: 'Berhasil', variant: 'success' },
  peringatan: { label: 'Peringatan', variant: 'warning' },
  dilewati: { label: 'Dilewati', variant: 'neutral' },
  gagal: { label: 'Gagal', variant: 'danger' },
};

export function ImporDapodikPage() {
  const { user } = useAuth();
  const isAdmin = user?.peran === 'Admin';
  const queryClient = useQueryClient();

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const tahunTersedia = useMemo(
    () => (tahunData?.items ?? []).filter((t) => t.status !== 'Ditutup'),
    [tahunData],
  );

  const { data: riwayatData } = useQuery({
    queryKey: ['impor-riwayat'],
    queryFn: getImporList,
  });

  // Form unggah
  const [file, setFile] = useState<File | null>(null);
  const [tahunTujuanId, setTahunTujuanId] = useState('');
  const [mode, setMode] = useState<ModeImpor>('insert');
  const [barisHeaderInput, setBarisHeaderInput] = useState(1);
  const [buatKelasOtomatis, setBuatKelasOtomatis] = useState(false);
  const [izinkanTimpaKosong, setIzinkanTimpaKosong] = useState(false);

  // State sesi aktif
  const [detail, setDetail] = useState<ImporDetailResponse | null>(null);
  const [pemetaan, setPemetaan] = useState<Record<string, string | null>>({});
  const [pratinjau, setPratinjau] = useState<ImporPratinjauResponse | null>(null);
  const [hasilRun, setHasilRun] = useState<ImporJalankanResponse | null>(null);
  const [logData, setLogData] = useState<ImporLogResponse | null>(null);

  const [filterPratinjau, setFilterPratinjau] = useState<'semua' | StatusBarisPratinjau>('semua');
  const [filterLog, setFilterLog] = useState<'semua' | 'berhasil' | 'dilewati' | 'gagal'>('semua');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!tahunTujuanId && tahunTersedia.length > 0) {
      const berjalan = tahunTersedia.find((t) => t.status === 'Berjalan');
      setTahunTujuanId(berjalan?.id ?? tahunTersedia[0].id);
    }
  }, [tahunTersedia, tahunTujuanId]);

  const daftarFieldSistem: FieldSistemDef[] =
    detail?.daftar_field_sistem ?? riwayatData?.daftar_field_sistem ?? [];

  const unggahMutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('Pilih file .xlsx atau .csv terlebih dahulu.');
      if (!tahunTujuanId) throw new Error('Pilih tahun pelajaran tujuan terlebih dahulu.');
      return postUnggahImpor({
        file,
        tahun_tujuan_id: tahunTujuanId,
        mode,
        baris_header: barisHeaderInput,
        buat_kelas_otomatis: isAdmin ? buatKelasOtomatis : false,
        izinkan_timpa_kosong: mode === 'update' ? izinkanTimpaKosong : false,
      });
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(`File "${res.sesi.nama_file}" berhasil diunggah. Periksa baris header dan pemetaan kolom, lalu lihat pratinjau.`);
      setDetail(res);
      setBarisHeaderInput(res.sesi.baris_header);
      setMode(res.sesi.mode);
      setBuatKelasOtomatis(res.sesi.buat_kelas_otomatis);
      setIzinkanTimpaKosong(res.sesi.izinkan_timpa_kosong);
      setPemetaan(res.pemetaan_otomatis ?? res.pemetaan ?? {});
      setPratinjau(null);
      setHasilRun(null);
      setLogData(null);
      void queryClient.invalidateQueries({ queryKey: ['impor-riwayat'] });
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg(extractApiErrorMessage(err, 'Gagal mengunggah file impor.'));
    },
  });

  const ubahHeaderMutation = useMutation({
    mutationFn: async (nomorBaris: number) => {
      if (!detail) throw new Error('Belum ada sesi impor aktif.');
      return putPemetaanImpor(detail.sesi.id, {
        baris_header: nomorBaris,
        auto_petakan: true,
        mode,
        tahun_tujuan_id: tahunTujuanId || detail.sesi.tahun_tujuan.id,
        buat_kelas_otomatis: isAdmin ? buatKelasOtomatis : false,
        izinkan_timpa_kosong: mode === 'update' ? izinkanTimpaKosong : false,
      });
    },
    onSuccess: (res, nomorBaris) => {
      setErrorMsg(null);
      setBarisHeaderInput(nomorBaris);
      setPemetaan(res.pemetaan);
      setPratinjau(null); // Reset pratinjau — wajib lihat ulang sebelum jalankan!
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              sesi: res.sesi,
              header_kolom: res.header_kolom,
              total_baris_data: res.total_baris_data,
              pemetaan: res.pemetaan,
              kolom_diabaikan: res.kolom_diabaikan,
            }
          : null,
      );
      setSuccessMsg(
        `Baris header diatur ke baris ${nomorBaris} dan pemetaan otomatis diperbarui. Silakan lihat pratinjau.`,
      );
    },
    onError: (err) => {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal memperbarui baris header.'));
    },
  });

  const pratinjauMutation = useMutation({
    mutationFn: async () => {
      if (!detail) throw new Error('Belum ada sesi impor aktif.');
      // Simpan pemetaan terbaru terlebih dahulu agar selalu sinkron
      const saved = await putPemetaanImpor(detail.sesi.id, {
        baris_header: barisHeaderInput,
        pemetaan,
        mode,
        tahun_tujuan_id: tahunTujuanId || detail.sesi.tahun_tujuan.id,
        buat_kelas_otomatis: isAdmin ? buatKelasOtomatis : false,
        izinkan_timpa_kosong: mode === 'update' ? izinkanTimpaKosong : false,
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              sesi: saved.sesi,
              header_kolom: saved.header_kolom,
              total_baris_data: saved.total_baris_data,
              pemetaan: saved.pemetaan,
              kolom_diabaikan: saved.kolom_diabaikan,
            }
          : null,
      );
      return getPratinjauImpor(detail.sesi.id);
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setPratinjau(res);
      setDetail((prev) => (prev ? { ...prev, sesi: res.sesi } : null));
      setFilterPratinjau('semua');
      setSuccessMsg('Pratinjau selesai dibuat. Periksa status setiap baris sebelum menjalankan impor.');
      void queryClient.invalidateQueries({ queryKey: ['impor-riwayat'] });
    },
    onError: (err) => {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal membuat pratinjau impor.'));
    },
  });

  const jalankanMutation = useMutation({
    mutationFn: () => {
      if (!detail) throw new Error('Belum ada sesi impor aktif.');
      return postJalankanImpor(detail.sesi.id, {
        mode,
        buat_kelas_otomatis: isAdmin ? buatKelasOtomatis : false,
        izinkan_timpa_kosong: mode === 'update' ? izinkanTimpaKosong : false,
      });
    },
    onSuccess: async (res) => {
      setErrorMsg(null);
      setHasilRun(res);
      setSuccessMsg(
        `Impor selesai: ${res.ringkasan.jumlah_berhasil} berhasil, ${res.ringkasan.jumlah_dilewati} dilewati, ${res.ringkasan.jumlah_gagal} gagal.`,
      );
      const log = await getLogImpor(res.impor_sesi_id);
      setLogData(log);
      setDetail((prev) =>
        prev ? { ...prev, sesi: { ...prev.sesi, status: 'selesai' } } : null,
      );
      void queryClient.invalidateQueries({ queryKey: ['impor-riwayat'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-tidak-lengkap'] });
      void queryClient.invalidateQueries({ queryKey: ['siswa-list'] });
      void queryClient.invalidateQueries({ queryKey: ['kelas-list'] });
    },
    onError: (err) => {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal menjalankan impor.'));
    },
  });

  const bukaSesiLama = async (sesiId: string, sudahSelesai: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const det = await getImporDetail(sesiId);
      setDetail(det);
      setBarisHeaderInput(det.sesi.baris_header);
      setMode(det.sesi.mode);
      setTahunTujuanId(det.sesi.tahun_tujuan.id);
      setBuatKelasOtomatis(det.sesi.buat_kelas_otomatis);
      setIzinkanTimpaKosong(det.sesi.izinkan_timpa_kosong);
      setPemetaan(det.pemetaan ?? det.pemetaan_otomatis ?? {});
      setHasilRun(null);
      if (sudahSelesai) {
        setPratinjau(null);
        const log = await getLogImpor(sesiId);
        setLogData(log);
      } else {
        setLogData(null);
        if (det.sesi.pratinjau_dilihat) {
          const pr = await getPratinjauImpor(sesiId);
          setPratinjau(pr);
        } else {
          setPratinjau(null);
        }
      }
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal membuka sesi impor.'));
    }
  };

  const resetForm = () => {
    setDetail(null);
    setPratinjau(null);
    setHasilRun(null);
    setLogData(null);
    setFile(null);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const pratinjauAktifUntukRun = Boolean(
    detail &&
      detail.sesi.status !== 'selesai' &&
      detail.sesi.pratinjau_dilihat &&
      pratinjau,
  );

  const barisPratinjauFiltered = useMemo(() => {
    if (!pratinjau) return [];
    if (filterPratinjau === 'semua') return pratinjau.baris;
    return pratinjau.baris.filter((b) => b.status === filterPratinjau);
  }, [pratinjau, filterPratinjau]);

  const barisLogFiltered = useMemo(() => {
    if (!logData) return [];
    if (filterLog === 'semua') return logData.baris;
    return logData.baris.filter((b) => b.hasil === filterLog);
  }, [logData, filterLog]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Impor Data Dapodik</h1>
          <p className="mt-1 text-sm text-slate-600">
            Unggah file Daftar PD (.xlsx atau .csv), sesuaikan baris header &amp; pemetaan kolom,
            tinjau pratinjau wajib, lalu jalankan impor dan unduh log hasilnya.
          </p>
        </div>
        {detail && (
          <Button variant="secondary" onClick={resetForm}>
            Impor File Baru
          </Button>
        )}
      </div>

      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}
      {successMsg && <Alert variant="success">{successMsg}</Alert>}

      {/* Langkah 1: Unggah File */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
            1
          </span>
          <h2 className="text-base font-semibold text-slate-900">
            Unggah File Daftar PD (.xlsx / .csv)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1 md:col-span-2">
            <label htmlFor="file-impor" className="block text-xs font-medium text-slate-700">
              Pilih Berkas Excel atau CSV (maks. 10 MB)
            </label>
            <input
              id="file-impor"
              type="file"
              accept=".xlsx,.csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 file:mr-3 file:rounded file:border-0 file:bg-slate-900 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="tahun-impor" className="block text-xs font-medium text-slate-700">
              Tahun Pelajaran Tujuan
            </label>
            <select
              id="tahun-impor"
              value={tahunTujuanId}
              onChange={(e) => {
                setTahunTujuanId(e.target.value);
                if (detail) setPratinjau(null);
              }}
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {tahunTersedia.length === 0 && (
                <option value="">Tidak ada tahun pelajaran aktif</option>
              )}
              {tahunTersedia.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.nama} ({tp.status})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="mode-impor" className="block text-xs font-medium text-slate-700">
              Mode Impor
            </label>
            <select
              id="mode-impor"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as ModeImpor);
                if (detail) setPratinjau(null);
              }}
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="insert">Insert (lewati duplikat NIS/NISN)</option>
              <option value="update">Update (perbarui data cocok)</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2">
            <label htmlFor="baris-header-awal" className="text-xs font-medium text-slate-700">
              Baris header:
            </label>
            <input
              id="baris-header-awal"
              type="number"
              min={1}
              value={barisHeaderInput}
              onChange={(e) => setBarisHeaderInput(Math.max(1, Number(e.target.value) || 1))}
              className="w-20 rounded-md border border-slate-300 px-2.5 py-1 text-sm text-slate-900"
            />
          </div>

          {mode === 'update' && (
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={izinkanTimpaKosong}
                onChange={(e) => {
                  setIzinkanTimpaKosong(e.target.checked);
                  if (detail) setPratinjau(null);
                }}
                className="rounded border-slate-300"
              />
              Izinkan field kosong di file menimpa data terisi
            </label>
          )}

          {isAdmin && (
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={buatKelasOtomatis}
                onChange={(e) => {
                  setBuatKelasOtomatis(e.target.checked);
                  if (detail) setPratinjau(null);
                }}
                className="rounded border-slate-300"
              />
              Buat kelas otomatis jika rombel belum ada (khusus Admin)
            </label>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-xs text-slate-600">
            Kolom NISN, NIK, No. KK, dan HP otomatis diperlakukan sebagai teks. Impor tidak pernah
            menghapus siswa yang tidak ada di file.
          </p>
          <Button
            onClick={() => unggahMutation.mutate()}
            disabled={!file || !tahunTujuanId || unggahMutation.isPending}
          >
            {unggahMutation.isPending ? 'Mengunggah...' : 'Unggah & Baca File'}
          </Button>
        </div>
      </section>

      {/* Langkah 2: Pilih Baris Header & Pemetaan Kolom */}
      {detail && detail.sesi.status !== 'selesai' && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                2
              </span>
              <h2 className="text-base font-semibold text-slate-900">
                Baris Header &amp; Pemetaan Kolom
              </h2>
            </div>
            <span className="text-xs text-slate-600">
              File: <strong>{detail.sesi.nama_file}</strong> ({detail.total_baris_data} baris data)
            </span>
          </div>

          {/* Contoh baris awal untuk memilih baris header jika ada judul laporan */}
          <div className="mb-5">
            <p className="mb-2 text-xs font-medium text-slate-700">
              Cuplikan baris awal file (klik <strong>Jadikan Header</strong> jika ada judul laporan
              di atas header):
            </p>
            <div className="max-h-56 overflow-auto rounded-md border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <tbody className="divide-y divide-slate-100">
                  {detail.baris_awal.map((row) => {
                    const isHeader = row.nomor_baris === barisHeaderInput;
                    return (
                      <tr
                        key={row.nomor_baris}
                        className={isHeader ? 'bg-slate-900 text-white' : 'hover:bg-slate-50'}
                      >
                        <td className="whitespace-nowrap px-3 py-1.5 font-mono font-semibold">
                          #{row.nomor_baris}
                        </td>
                        <td className="whitespace-nowrap px-3 py-1.5">
                          {isHeader ? (
                            <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-slate-900">
                              Header Aktif
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => ubahHeaderMutation.mutate(row.nomor_baris)}
                              disabled={ubahHeaderMutation.isPending}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-800 hover:bg-slate-100"
                            >
                              Jadikan Header
                            </button>
                          )}
                        </td>
                        <td className="max-w-xl truncate px-3 py-1.5 font-mono">
                          {row.cells.filter(Boolean).slice(0, 8).join(' | ') || '(kosong)'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {detail.kolom_diabaikan.length > 0 && (
            <Alert variant="info">
              Kolom berikut berada di luar pemetaan PRD Bagian 6.10 dan akan diabaikan:{' '}
              <strong>{detail.kolom_diabaikan.join(', ')}</strong>.
            </Alert>
          )}

          {/* Tabel Pemetaan Kolom */}
          <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Field Sistem</th>
                  <th className="px-4 py-2.5">Keterangan</th>
                  <th className="px-4 py-2.5">Kolom di File</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {daftarFieldSistem.map((f) => (
                  <tr key={f.key} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2 font-medium text-slate-900">
                      {f.label}{' '}
                      {f.wajib && <span className="font-bold text-red-600">*</span>}
                    </td>
                    <td className="px-4 py-2 text-slate-600">{f.catatan}</td>
                    <td className="px-4 py-2">
                      <select
                        value={pemetaan[f.key] ?? ''}
                        onChange={(e) => {
                          const val = e.target.value || null;
                          setPemetaan((prev) => ({ ...prev, [f.key]: val }));
                          setPratinjau(null); // Wajib lihat pratinjau ulang setelah koreksi mapping
                        }}
                        className="block w-full min-w-[200px] rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="">-- Tidak dipetakan --</option>
                        {detail.header_kolom.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
            <Button
              onClick={() => pratinjauMutation.mutate()}
              disabled={pratinjauMutation.isPending}
            >
              {pratinjauMutation.isPending ? 'Memvalidasi...' : 'Simpan Pemetaan & Lihat Pratinjau'}
            </Button>
          </div>
        </section>
      )}

      {/* Langkah 3: Pratinjau Wajib & Eksekusi */}
      {detail && detail.sesi.status !== 'selesai' && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                3
              </span>
              <h2 className="text-base font-semibold text-slate-900">
                Pratinjau Hasil Validasi &amp; Jalankan Impor
              </h2>
            </div>
            <Button
              onClick={() => jalankanMutation.mutate()}
              disabled={!pratinjauAktifUntukRun || jalankanMutation.isPending}
            >
              {jalankanMutation.isPending ? 'Menjalankan Impor...' : 'Jalankan Impor'}
            </Button>
          </div>

          {!pratinjauAktifUntukRun ? (
            <Alert variant="warning">
              Tombol <strong>Jalankan Impor</strong> dikunci sampai Anda menekan{' '}
              <strong>Simpan Pemetaan &amp; Lihat Pratinjau</strong> pada langkah 2 dan meninjau
              hasil validasi.
            </Alert>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-600">Total Baris</p>
                  <p className="text-xl font-bold text-slate-900">{pratinjau!.ringkasan.total}</p>
                </div>
                <div className="rounded border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-xs text-emerald-800">Siap</p>
                  <p className="text-xl font-bold text-emerald-900">{pratinjau!.ringkasan.siap}</p>
                </div>
                <div className="rounded border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs text-amber-800">Peringatan</p>
                  <p className="text-xl font-bold text-amber-900">
                    {pratinjau!.ringkasan.peringatan}
                  </p>
                </div>
                <div className="rounded border border-slate-300 bg-slate-100 p-3">
                  <p className="text-xs text-slate-700">Dilewati</p>
                  <p className="text-xl font-bold text-slate-900">
                    {pratinjau!.ringkasan.dilewati}
                  </p>
                </div>
                <div className="rounded border border-red-200 bg-red-50 p-3">
                  <p className="text-xs text-red-800">Ditolak</p>
                  <p className="text-xl font-bold text-red-900">{pratinjau!.ringkasan.ditolak}</p>
                </div>
              </div>

              {pratinjau!.kelas_akan_dibuat.length > 0 && (
                <Alert variant="info">
                  Kelas berikut belum ada pada TP {pratinjau!.sesi.tahun_tujuan.nama} dan akan
                  dibuat otomatis oleh Admin saat impor dijalankan:{' '}
                  <strong>{pratinjau!.kelas_akan_dibuat.join(', ')}</strong>.
                </Alert>
              )}

              <div className="flex flex-wrap gap-2">
                {(['semua', 'siap', 'peringatan', 'dilewati', 'ditolak'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterPratinjau(st)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${
                      filterPratinjau === st
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="max-h-96 overflow-auto rounded-md border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Baris</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">NIS</th>
                      <th className="px-3 py-2">NISN</th>
                      <th className="px-3 py-2">NIK</th>
                      <th className="px-3 py-2">Nama</th>
                      <th className="px-3 py-2">Rombel</th>
                      <th className="px-3 py-2">Keterangan / Peringatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {barisPratinjauFiltered.map((b) => {
                      const badge = STATUS_BADGE[b.status];
                      const note = [...b.alasan, ...b.peringatan].join(' ');
                      return (
                        <tr key={b.nomor_baris} className="hover:bg-slate-50">
                          <td className="whitespace-nowrap px-3 py-2 font-mono">{b.nomor_baris}</td>
                          <td className="whitespace-nowrap px-3 py-2">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono">
                            {b.nis ?? '-'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono">
                            {b.nisn ?? '-'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono">
                            {b.nik ?? '-'}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {b.nama_lengkap ?? '(kosong)'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">{b.rombel_saat_ini ?? '-'}</td>
                          <td className="px-3 py-2 text-slate-700">{note || '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Langkah 4: Hasil & Log Impor */}
      {logData && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                4
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Log Hasil Impor</h2>
                <p className="text-xs text-slate-600">
                  {logData.log.nama_file} · Mode {logData.log.mode} · TP{' '}
                  {logData.tahun_tujuan.nama}
                  {hasilRun ? ` · ${(hasilRun.durasi_ms / 1000).toFixed(2)} detik` : ''}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={getLogUnduhUrl(logData.impor_sesi_id, 'xlsx')}
                className="inline-flex items-center rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Unduh Log (.xlsx)
              </a>
              <a
                href={getLogUnduhUrl(logData.impor_sesi_id, 'csv')}
                className="inline-flex items-center rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Unduh Log (.csv)
              </a>
              <Link
                to="/"
                className="inline-flex items-center rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Lihat Dashboard
              </Link>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-3 gap-3">
            <div className="rounded border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-xs text-emerald-800">Berhasil</p>
              <p className="text-2xl font-bold text-emerald-900">{logData.log.jumlah_berhasil}</p>
            </div>
            <div className="rounded border border-slate-300 bg-slate-100 p-3">
              <p className="text-xs text-slate-700">Dilewati</p>
              <p className="text-2xl font-bold text-slate-900">{logData.log.jumlah_dilewati}</p>
            </div>
            <div className="rounded border border-red-200 bg-red-50 p-3">
              <p className="text-xs text-red-800">Gagal</p>
              <p className="text-2xl font-bold text-red-900">{logData.log.jumlah_gagal}</p>
            </div>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            {(['semua', 'berhasil', 'dilewati', 'gagal'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterLog(st)}
                className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${
                  filterLog === st
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="max-h-96 overflow-auto rounded-md border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2">Baris</th>
                  <th className="px-3 py-2">NIS</th>
                  <th className="px-3 py-2">Nama</th>
                  <th className="px-3 py-2">Hasil</th>
                  <th className="px-3 py-2">Alasan / Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {barisLogFiltered.map((b) => {
                  const badge = HASIL_LOG_BADGE[b.hasil] ?? {
                    label: b.hasil,
                    variant: 'neutral' as const,
                  };
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-3 py-2 font-mono">{b.nomor_baris}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono">{b.nis ?? '-'}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {b.nama ?? '(kosong)'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </td>
                      <td className="px-3 py-2 text-slate-700">{b.alasan ?? '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Riwayat Sesi Impor */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Riwayat Sesi Impor Terakhir</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Waktu</th>
                <th className="px-4 py-2.5">Nama File</th>
                <th className="px-4 py-2.5">Tahun Tujuan</th>
                <th className="px-4 py-2.5">Mode</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Ringkasan</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(riwayatData?.items ?? []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    Belum ada riwayat impor.
                  </td>
                </tr>
              ) : (
                riwayatData!.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                      {formatWaktuIndonesia(item.created_at)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{item.nama_file}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">{item.tahun_tujuan.nama}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 uppercase">{item.mode}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Badge
                        variant={
                          item.status === 'selesai'
                            ? 'success'
                            : item.status === 'pratinjau'
                              ? 'info'
                              : 'neutral'
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                      {item.log_ringkasan
                        ? `B:${item.log_ringkasan.jumlah_berhasil} / D:${item.log_ringkasan.jumlah_dilewati} / G:${item.log_ringkasan.jumlah_gagal}`
                        : '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => bukaSesiLama(item.id, item.status === 'selesai')}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                        >
                          {item.status === 'selesai' ? 'Lihat Log' : 'Lanjutkan'}
                        </button>
                        {item.status === 'selesai' && (
                          <a
                            href={getLogUnduhUrl(item.id, 'xlsx')}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                          >
                            Unduh
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
