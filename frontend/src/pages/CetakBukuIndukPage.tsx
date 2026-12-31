import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  postCetakBatchPdf,
  postCetakSiswaPdf,
  postPratinjauCetakBatch,
  type UrutanCetakBatch,
} from '../api/cetak.api';
import { extractApiErrorMessage, extractApiErrorMessageAsync } from '../api/client';
import { getKelasList } from '../api/kelas.api';
import { getSekolah } from '../api/sekolah.api';
import {
  getSiswaList,
  type FilterArsip,
  type FilterKelengkapan,
  type JenisKelamin,
  type StatusSiswa,
} from '../api/siswa.api';
import { getTahunPelajaranList } from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/auth.context';
import { STATUS_SISWA_BADGE } from '../features/siswa/siswa.constants';

type ActiveTab = 'batch' | 'satuan';

export function CetakBukuIndukPage() {
  const { user } = useAuth();
  const isAdmin = user?.peran === 'Admin';
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    searchParams.get('mode') === 'satuan' ? 'satuan' : 'batch',
  );

  // Filter batch — diinisialisasi dari URL query jika dibuka dari Daftar Siswa
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [tahunId, setTahunId] = useState(searchParams.get('tahun_pelajaran_id') ?? '');
  const [kelasId, setKelasId] = useState(searchParams.get('kelas_id') ?? '');
  const [status, setStatus] = useState<StatusSiswa | 'semua' | ''>(
    (searchParams.get('status') as StatusSiswa | 'semua' | null) ?? '',
  );
  const [jenisKelamin, setJenisKelamin] = useState<JenisKelamin | ''>(
    (searchParams.get('jenis_kelamin') as JenisKelamin | null) ?? '',
  );
  const [kelengkapan, setKelengkapan] = useState<FilterKelengkapan | ''>(
    (searchParams.get('kelengkapan') as FilterKelengkapan | null) ?? '',
  );
  const [arsip, setArsip] = useState<FilterArsip>(
    (searchParams.get('arsip') as FilterArsip | null) ?? 'false',
  );
  const [siswaBaru, setSiswaBaru] = useState(searchParams.get('siswa_baru') ?? '');
  const [fieldKurang, setFieldKurang] = useState(searchParams.get('field_kurang') ?? '');
  const [urutan, setUrutan] = useState<UrutanCetakBatch>('nis');
  const [sertakanFotoBatch, setSertakanFotoBatch] = useState(true);
  const [sertakanRaporBatch, setSertakanRaporBatch] = useState(true);
  const [lampirkanPdfRaporBatch, setLampirkanPdfRaporBatch] = useState(false);

  // State satuan
  const [searchSatuanInput, setSearchSatuanInput] = useState('');
  const [searchSatuan, setSearchSatuan] = useState('');
  const [sertakanFotoSatuan, setSertakanFotoSatuan] = useState(true);
  const [sertakanRaporSatuan, setSertakanRaporSatuan] = useState(true);
  const [lampirkanPdfRaporSatuan, setLampirkanPdfRaporSatuan] = useState(false);

  // Feedback & loading aksi cetak
  const [printingBatch, setPrintingBatch] = useState(false);
  const [printingSiswaId, setPrintingSiswaId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data: sekolah } = useQuery({
    queryKey: ['sekolah'],
    queryFn: getSekolah,
  });

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const tahunBerjalan = useMemo(
    () => tahunData?.items.find((t) => t.status === 'Berjalan') ?? null,
    [tahunData],
  );

  const isDefaultActiveMode =
    !tahunId && arsip === 'false' && (!status || status === 'Aktif');
  const selectedTahunDropdown = tahunId
    ? tahunId
    : isDefaultActiveMode && tahunBerjalan
      ? tahunBerjalan.id
      : 'semua';

  const kelasFilterTahunId =
    selectedTahunDropdown && selectedTahunDropdown !== 'semua'
      ? selectedTahunDropdown
      : undefined;

  const { data: kelasData, isLoading: loadingKelas } = useQuery({
    queryKey: ['kelas-list', kelasFilterTahunId],
    queryFn: () => getKelasList(kelasFilterTahunId),
    enabled: Boolean(kelasFilterTahunId),
  });

  const batchPayload = useMemo(
    () => ({
      q: q.trim() || undefined,
      tahun_pelajaran_id: tahunId || undefined,
      kelas_id: kelasId || undefined,
      status: (status || undefined) as StatusSiswa | 'semua' | undefined,
      jenis_kelamin: (jenisKelamin || undefined) as JenisKelamin | undefined,
      kelengkapan: (kelengkapan || undefined) as FilterKelengkapan | undefined,
      arsip,
      siswa_baru: siswaBaru === 'true' ? ('true' as const) : undefined,
      field_kurang: fieldKurang || undefined,
      urutan,
      sertakan_foto: sertakanFotoBatch,
      sertakan_rapor: sertakanRaporBatch,
      lampirkan_pdf_rapor: lampirkanPdfRaporBatch,
    }),
    [
      q,
      tahunId,
      kelasId,
      status,
      jenisKelamin,
      kelengkapan,
      arsip,
      siswaBaru,
      fieldKurang,
      urutan,
      sertakanFotoBatch,
      sertakanRaporBatch,
      lampirkanPdfRaporBatch,
    ],
  );

  const {
    data: pratinjau,
    isLoading: loadingPratinjau,
    isFetching: fetchingPratinjau,
    isError: errorPratinjau,
    error: pratinjauErr,
  } = useQuery({
    queryKey: ['cetak-batch-pratinjau', batchPayload],
    queryFn: () => postPratinjauCetakBatch(batchPayload),
    enabled: activeTab === 'batch',
  });

  const {
    data: satuanData,
    isLoading: loadingSatuan,
    isError: errorSatuan,
    error: satuanErr,
  } = useQuery({
    queryKey: ['cetak-satuan-siswa', searchSatuan],
    queryFn: () =>
      getSiswaList({
        q: searchSatuan || undefined,
        status: 'semua',
        tahun_pelajaran_id: 'semua',
        arsip: 'semua',
        page: 1,
        page_size: 25,
      }),
    enabled: activeTab === 'satuan',
  });

  useEffect(() => {
    setErrorMessage(null);
    setSuccessMessage(null);
  }, [activeTab]);

  const handleResetBatchFilter = () => {
    setQ('');
    setTahunId('');
    setKelasId('');
    setStatus('');
    setJenisKelamin('');
    setKelengkapan('');
    setArsip('false');
    setSiswaBaru('');
    setFieldKurang('');
    setUrutan('nis');
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleUnduhBatch = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setPrintingBatch(true);
    try {
      const hasil = await postCetakBatchPdf(batchPayload);
      const durasiInfo =
        hasil.durasiMs !== null ? ` (${(hasil.durasiMs / 1000).toFixed(2)} detik)` : '';
      const raporInfo =
        hasil.jumlahRaporTerlampir > 0
          ? ` dengan ${hasil.jumlahRaporTerlampir} lampiran PDF rapor`
          : '';
      setSuccessMessage(
        `PDF batch berisi ${hasil.jumlahSiswa} siswa${raporInfo} berhasil dibuat dan diunduh: ${hasil.filename}${durasiInfo}.`,
      );
    } catch (err) {
      setErrorMessage(
        await extractApiErrorMessageAsync(err, 'Gagal mencetak PDF batch Buku Induk.'),
      );
    } finally {
      setPrintingBatch(false);
    }
  };

  const handleUnduhSatuan = async (siswaId: string, nis: string, nama: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setPrintingSiswaId(siswaId);
    try {
      const hasil = await postCetakSiswaPdf(
        siswaId,
        {
          sertakanFoto: sertakanFotoSatuan,
          sertakanRapor: sertakanRaporSatuan,
          lampirkanPdfRapor: lampirkanPdfRaporSatuan,
        },
        nis,
      );
      const durasiInfo =
        hasil.durasiMs !== null ? ` (${(hasil.durasiMs / 1000).toFixed(2)} detik)` : '';
      const raporInfo =
        hasil.jumlahRaporTerlampir > 0
          ? ` + ${hasil.jumlahRaporTerlampir} PDF rapor digabungkan`
          : '';
      setSuccessMessage(
        `PDF Buku Induk untuk ${nama} (NIS ${nis}) berhasil diunduh: ${hasil.filename}${raporInfo}${durasiInfo}.`,
      );
    } catch (err) {
      setErrorMessage(
        await extractApiErrorMessageAsync(err, 'Gagal mencetak PDF Buku Induk siswa.'),
      );
    } finally {
      setPrintingSiswaId(null);
    }
  };

  const selectClass =
    'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200';

  const profilBelumSiap = sekolah && !sekolah.siap_cetak;
  const jumlahBatch = pratinjau?.jumlah_siswa ?? 0;
  const effectiveStatusDisplay = status || (arsip === 'true' ? 'semua' : 'Aktif');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Cetak Buku Induk Siswa (PDF)</h1>
        <p className="mt-1 text-sm text-slate-600">
          Menghasilkan dokumen PDF siap arsip per siswa maupun gabungan batch per kelas atau hasil
          filter, lengkap dengan opsi daftar arsip dan lampiran file PDF rapor.
        </p>
      </div>

      {profilBelumSiap && (
        <Alert variant="warning">
          <strong>Profil sekolah belum lengkap untuk cetak.</strong> Nama sekolah dan nama kepala
          sekolah wajib terisi sebelum PDF dapat dihasilkan.{' '}
          {isAdmin ? (
            <Link to="/profil-sekolah" className="font-semibold underline">
              Lengkapi Profil Sekolah
            </Link>
          ) : (
            'Hubungi Admin untuk melengkapi Profil Sekolah.'
          )}
        </Alert>
      )}

      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}
      {successMessage && <Alert variant="success">{successMessage}</Alert>}

      {/* Pilihan Tab */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('batch')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'batch'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Cetak Batch (Per Kelas / Filter)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('satuan')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'satuan'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Cetak Per Siswa (Satuan)
        </button>
      </div>

      {activeTab === 'batch' ? (
        <div className="space-y-5">
          {/* Form Filter & Opsi */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Filter Siswa &amp; Pengaturan Cetakan
              </h2>
              <Button variant="secondary" onClick={handleResetBatchFilter}>
                Reset Filter
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <label htmlFor="cetak-q" className="block text-xs font-medium text-slate-700">
                  Kata Kunci (Opsional — Nama, NIS, NISN, NIK)
                </label>
                <input
                  id="cetak-q"
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Kosongkan untuk mencetak seluruh siswa sesuai filter kelas/status..."
                  className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="cetak-tahun" className="block text-xs font-medium text-slate-700">
                  Tahun Pelajaran
                </label>
                <select
                  id="cetak-tahun"
                  className={selectClass}
                  value={selectedTahunDropdown}
                  onChange={(e) => {
                    setTahunId(e.target.value);
                    setKelasId('');
                  }}
                >
                  <option value="semua">Semua Tahun Pelajaran</option>
                  {(tahunData?.items ?? []).map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.nama} ({tp.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="cetak-kelas" className="block text-xs font-medium text-slate-700">
                  Kelas / Rombel
                </label>
                <select
                  id="cetak-kelas"
                  className={selectClass}
                  disabled={!kelasFilterTahunId || loadingKelas}
                  value={kelasId}
                  onChange={(e) => setKelasId(e.target.value)}
                >
                  <option value="">
                    {!kelasFilterTahunId
                      ? 'Pilih tahun dulu'
                      : loadingKelas
                        ? 'Memuat kelas...'
                        : 'Semua Kelas'}
                  </option>
                  {(kelasData?.items ?? []).map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_rombel} (Tkt {k.tingkat}
                      {!k.aktif ? ' · Nonaktif' : ''})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="cetak-status" className="block text-xs font-medium text-slate-700">
                  Status Siswa
                </label>
                <select
                  id="cetak-status"
                  className={selectClass}
                  value={effectiveStatusDisplay}
                  onChange={(e) => {
                    const val = e.target.value as StatusSiswa | 'semua';
                    setStatus(val);
                    if (val !== 'Aktif' && !tahunId) {
                      setTahunId('semua');
                      setKelasId('');
                    } else if (val === 'Aktif' && tahunId === 'semua') {
                      setTahunId('');
                      setKelasId('');
                    }
                  }}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="semua">Semua Status</option>
                  <option value="Terdaftar">Terdaftar</option>
                  <option value="Pindah">Pindah</option>
                  <option value="Lulus">Lulus</option>
                  <option value="Keluar">Keluar</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="cetak-jk" className="block text-xs font-medium text-slate-700">
                  Jenis Kelamin
                </label>
                <select
                  id="cetak-jk"
                  className={selectClass}
                  value={jenisKelamin}
                  onChange={(e) => setJenisKelamin(e.target.value as JenisKelamin | '')}
                >
                  <option value="">Semua</option>
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cetak-kelengkapan"
                  className="block text-xs font-medium text-slate-700"
                >
                  Kelengkapan Data
                </label>
                <select
                  id="cetak-kelengkapan"
                  className={selectClass}
                  value={kelengkapan}
                  onChange={(e) => setKelengkapan(e.target.value as FilterKelengkapan | '')}
                >
                  <option value="">Semua</option>
                  <option value="lengkap">Lengkap</option>
                  <option value="tidak_lengkap">Belum Lengkap</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="cetak-arsip" className="block text-xs font-medium text-slate-700">
                  Arsip
                </label>
                <select
                  id="cetak-arsip"
                  className={selectClass}
                  value={arsip}
                  onChange={(e) => {
                    const val = e.target.value as FilterArsip;
                    setArsip(val);
                    if (val === 'true') {
                      setStatus('semua');
                      setTahunId('semua');
                      setKelasId('');
                    }
                  }}
                >
                  <option value="false">Tidak Diarsipkan</option>
                  <option value="true">Hanya Diarsipkan</option>
                  <option value="semua">Semua (Termasuk Arsip)</option>
                </select>
              </div>
            </div>

            {(siswaBaru === 'true' || fieldKurang) && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
                <span className="font-medium text-slate-600">Filter tambahan aktif:</span>
                {siswaBaru === 'true' && (
                  <button
                    type="button"
                    onClick={() => setSiswaBaru('')}
                    className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-800 hover:bg-slate-200"
                  >
                    Siswa Baru Tahun Ini ×
                  </button>
                )}
                {fieldKurang && (
                  <button
                    type="button"
                    onClick={() => setFieldKurang('')}
                    className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-900 hover:bg-amber-100"
                  >
                    Kosong: {fieldKurang} ×
                  </button>
                )}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-slate-200 pt-4">
              <div className="flex items-center gap-2">
                <label htmlFor="cetak-urutan" className="text-sm font-medium text-slate-800">
                  Urutkan berdasarkan:
                </label>
                <select
                  id="cetak-urutan"
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  value={urutan}
                  onChange={(e) => setUrutan(e.target.value as UrutanCetakBatch)}
                >
                  <option value="nis">NIS (A–Z / Kecil–Besar)</option>
                  <option value="nama">Nama Lengkap (A–Z)</option>
                </select>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={sertakanFotoBatch}
                  onChange={(e) => setSertakanFotoBatch(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                Sertakan pasfoto siswa
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={sertakanRaporBatch}
                  onChange={(e) => setSertakanRaporBatch(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                Tampilkan daftar arsip rapor
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={lampirkanPdfRaporBatch}
                  onChange={(e) => setLampirkanPdfRaporBatch(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                Gabungkan file PDF rapor (maks. 20 siswa)
              </label>
            </div>
          </section>

          {/* Ringkasan Jumlah Siswa & Unduh */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            {errorPratinjau && (
              <Alert variant="error">
                {extractApiErrorMessage(pratinjauErr, 'Gagal menghitung jumlah siswa cetak batch.')}
              </Alert>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Jumlah Siswa Akan Dicetak
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {loadingPratinjau ? '...' : `${jumlahBatch} siswa`}
                  {pratinjau && pratinjau.jumlah_rapor > 0 && (
                    <span className="ml-2 text-sm font-medium text-slate-600">
                      ({pratinjau.jumlah_rapor} berkas PDF rapor tersedia)
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {pratinjau?.filter_aktif.tahun_pelajaran_nama
                    ? `TP ${pratinjau.filter_aktif.tahun_pelajaran_nama}`
                    : 'Semua Tahun Pelajaran'}{' '}
                  · Status: {pratinjau?.filter_aktif.status ?? 'semua'} · Urut:{' '}
                  {urutan === 'nama' ? 'Nama Lengkap' : 'NIS'} · Nomor halaman berlanjut dalam satu
                  PDF
                  {fetchingPratinjau && !loadingPratinjau ? ' · memperbarui...' : ''}
                </p>
              </div>

              <Button
                onClick={handleUnduhBatch}
                disabled={
                  printingBatch ||
                  loadingPratinjau ||
                  jumlahBatch === 0 ||
                  Boolean(pratinjau && !pratinjau.siap_cetak)
                }
              >
                {printingBatch
                  ? 'Membuat PDF Batch...'
                  : `Unduh PDF Batch (${jumlahBatch} Siswa)`}
              </Button>
            </div>

            {pratinjau && pratinjau.contoh_siswa.length > 0 && (
              <div className="mt-4 border-t border-slate-200 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Pratinjau Urutan Siswa ({pratinjau.contoh_siswa.length} teratas dari {jumlahBatch})
                </p>
                <div className="mt-2 overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">NIS</th>
                        <th className="px-3 py-2">Nama Lengkap</th>
                        <th className="px-3 py-2">Kelas</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Pasfoto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {pratinjau.contoh_siswa.map((s, idx) => (
                        <tr key={s.id}>
                          <td className="px-3 py-2 text-xs text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2 font-mono text-xs font-semibold text-slate-900">
                            {s.nis}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {s.nama_lengkap}
                            {s.diarsipkan && (
                              <span className="ml-2">
                                <Badge variant="danger">Arsip</Badge>
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{s.nama_rombel ?? '-'}</td>
                          <td className="px-3 py-2 text-slate-700">{s.status}</td>
                          <td className="px-3 py-2 text-xs text-slate-600">
                            {s.ada_foto ? 'Tersedia' : 'Kosong'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchSatuan(searchSatuanInput.trim());
              }}
              className="flex min-w-[260px] flex-1 gap-2"
            >
              <input
                type="text"
                value={searchSatuanInput}
                onChange={(e) => setSearchSatuanInput(e.target.value)}
                placeholder="Cari siswa (termasuk pindah, lulus, keluar, & arsip)..."
                className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
              <Button type="submit">Cari</Button>
            </form>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={sertakanFotoSatuan}
                  onChange={(e) => setSertakanFotoSatuan(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                Pasfoto
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={sertakanRaporSatuan}
                  onChange={(e) => setSertakanRaporSatuan(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                Daftar Rapor
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={lampirkanPdfRaporSatuan}
                  onChange={(e) => setLampirkanPdfRaporSatuan(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                Gabung PDF Rapor
              </label>
            </div>
          </div>

          {errorSatuan && (
            <div className="mt-4">
              <Alert variant="error">
                {extractApiErrorMessage(satuanErr, 'Gagal memuat daftar siswa.')}
              </Alert>
            </div>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">NIS</th>
                  <th className="px-4 py-2.5">NISN</th>
                  <th className="px-4 py-2.5">Nama Lengkap</th>
                  <th className="px-4 py-2.5">Kelas</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Cetak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loadingSatuan ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      Memuat daftar siswa...
                    </td>
                  </tr>
                ) : (satuanData?.items ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-600">
                      Tidak ada siswa yang cocok dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  (satuanData?.items ?? []).map((s) => {
                    const badge = STATUS_SISWA_BADGE[s.status] ?? {
                      label: s.status,
                      variant: 'neutral' as const,
                    };
                    return (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">
                          {s.nis}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-700">
                          {s.nisn ?? '-'}
                        </td>
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/siswa/${s.id}`}
                            className="font-semibold text-slate-900 hover:underline"
                          >
                            {s.nama_lengkap}
                          </Link>
                          {s.diarsipkan && (
                            <span className="ml-2">
                              <Badge variant="danger">Arsip</Badge>
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                          {s.kelas?.nama_rombel ?? '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <Button
                            variant="secondary"
                            disabled={printingSiswaId === s.id || Boolean(profilBelumSiap)}
                            onClick={() => handleUnduhSatuan(s.id, s.nis, s.nama_lengkap)}
                          >
                            {printingSiswaId === s.id ? 'Mencetak...' : 'Unduh PDF'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {satuanData && satuanData.meta.total > 25 && (
            <p className="mt-3 text-xs text-slate-600">
              Menampilkan 25 dari {satuanData.meta.total} siswa. Persempit pencarian berdasarkan
              nama, NIS, NISN, atau NIK.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
