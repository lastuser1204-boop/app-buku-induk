import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractApiErrorMessage, extractApiErrorMessageAsync } from '../api/client';
import { getKelasList } from '../api/kelas.api';
import {
  deleteRaporPdf,
  downloadRaporPdf,
  formatUkuranFile,
  getRaporList,
  getRaporUploadMode,
  openRaporPdfInTab,
  postPratinjauBatchRapor,
  uploadRaporPdf,
  type BatchPratinjauRaporItem,
  type MatchStatusRapor,
  type RaporDokumenItem,
  type RaporSiswaCandidate,
  type SemesterRapor,
} from '../api/rapor.api';
import {
  getSiswaList,
  type FilterArsip,
  type PageSizeOption,
} from '../api/siswa.api';
import { getTahunPelajaranList } from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/auth.context';
import { RaporUploadModal } from '../features/rapor/RaporUploadModal';
import { formatTanggalIndonesia, formatWaktuIndonesia } from '../utils/date';

type ActiveTab = 'batch' | 'daftar';

interface BatchRowState {
  clientId: string;
  file: File;
  preview: BatchPratinjauRaporItem;
  selectedSiswa: RaporSiswaCandidate | null;
  checked: boolean;
  uploadResult?: 'berhasil' | 'diganti' | 'dilewati' | 'gagal';
  uploadMessage?: string;
}

const MATCH_BADGE: Record<
  MatchStatusRapor,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  cocok: { label: 'Cocok', variant: 'success' },
  sudah_ada: { label: 'Sudah Ada', variant: 'warning' },
  duplikat_di_batch: { label: 'Duplikat di Batch', variant: 'danger' },
  tidak_ditemukan: { label: 'Tidak Ditemukan', variant: 'warning' },
  ganda_kandidat: { label: 'Kandidat Ganda', variant: 'warning' },
  ditolak_format: { label: 'Bukan PDF', variant: 'danger' },
  ditolak_ukuran: { label: 'Ukuran Melebihi Batas', variant: 'danger' },
  ditolak_akses: { label: 'Khusus Admin', variant: 'danger' },
};

function ManualPickSiswaModal({
  fileName,
  onSelect,
  onClose,
}: {
  fileName: string;
  onSelect: (siswa: RaporSiswaCandidate) => void;
  onClose: () => void;
}) {
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');

  const { data, isFetching } = useQuery({
    queryKey: ['rapor-manual-pick', q],
    queryFn: () =>
      getSiswaList({
        q: q || undefined,
        status: 'semua',
        tahun_pelajaran_id: 'semua',
        arsip: 'semua',
        page: 1,
        page_size: 25,
      }),
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">Pilih Siswa untuk Berkas PDF</h3>
            <p className="mt-0.5 truncate text-xs text-slate-600">Berkas: {fileName}</p>
          </div>
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQ(input.trim());
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Cari nama, NIS, NISN, atau NIK..."
            className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
          <Button type="submit">Cari</Button>
        </form>

        <div className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
          {isFetching ? (
            <p className="px-3 py-4 text-center text-xs text-slate-500">Mencari siswa...</p>
          ) : (data?.items ?? []).length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-slate-500">
              Tidak ada siswa ditemukan.
            </p>
          ) : (
            (data?.items ?? []).map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={!s.dapat_diubah}
                onClick={() => {
                  onSelect({
                    id: s.id,
                    nis: s.nis,
                    nisn: s.nisn,
                    nama_lengkap: s.nama_lengkap,
                    status: s.status,
                    diarsipkan: s.diarsipkan,
                    nama_rombel: s.kelas?.nama_rombel ?? null,
                    boleh_unggah: s.dapat_diubah,
                  });
                  onClose();
                }}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div>
                  <span className="font-semibold text-slate-900">{s.nama_lengkap}</span>
                  <span className="ml-2 font-mono text-slate-600">NIS {s.nis}</span>
                  {s.nisn && <span className="ml-2 font-mono text-slate-500">NISN {s.nisn}</span>}
                  {s.kelas?.nama_rombel && (
                    <span className="ml-2 text-slate-500">({s.kelas.nama_rombel})</span>
                  )}
                </div>
                <span className="shrink-0 text-slate-500">
                  {s.diarsipkan ? 'Arsip' : s.status}
                  {!s.dapat_diubah ? ' · Admin saja' : ''}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function ArsipRaporPage() {
  const { user } = useAuth();
  const isAdmin = user?.peran === 'Admin';
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('daftar');
  const [showSatuanModal, setShowSatuanModal] = useState(false);

  const [globalSuccess, setGlobalSuccess] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Filter Daftar Arsip
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [filterTahunId, setFilterTahunId] = useState('');
  const [filterKelasId, setFilterKelasId] = useState('');
  const [filterSemester, setFilterSemester] = useState<SemesterRapor | ''>('');
  const [filterArsip, setFilterArsip] = useState<FilterArsip>('false');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(25);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // State Upload Massal (Batch)
  const [batchTahunId, setBatchTahunId] = useState('');
  const [batchSemester, setBatchSemester] = useState<SemesterRapor>('Ganjil');
  const [batchTimpa, setBatchTimpa] = useState(false);
  const [batchFiles, setBatchFiles] = useState<Array<{ clientId: string; file: File }>>([]);
  const [batchRows, setBatchRows] = useState<BatchRowState[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [checkingPreview, setCheckingPreview] = useState(false);
  const [uploadingBatch, setUploadingBatch] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const [manualPickClientId, setManualPickClientId] = useState<string | null>(null);

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const { data: uploadMode } = useQuery({
    queryKey: ['rapor-upload-mode'],
    queryFn: getRaporUploadMode,
    staleTime: 5 * 60_000,
  });

  const tahunBerjalan = useMemo(
    () => tahunData?.items.find((t) => t.status === 'Berjalan') ?? tahunData?.items[0] ?? null,
    [tahunData],
  );

  useEffect(() => {
    if (!batchTahunId && tahunBerjalan) {
      setBatchTahunId(tahunBerjalan.id);
    }
  }, [batchTahunId, tahunBerjalan]);

  const kelasFilterTahunId = filterTahunId && filterTahunId !== 'semua' ? filterTahunId : undefined;
  const { data: kelasData } = useQuery({
    queryKey: ['kelas-list', kelasFilterTahunId],
    queryFn: () => getKelasList(kelasFilterTahunId),
    enabled: Boolean(kelasFilterTahunId),
  });

  const {
    data: listData,
    isLoading: loadingList,
    isFetching: fetchingList,
    isError: isListError,
    error: listError,
  } = useQuery({
    queryKey: [
      'rapor-list',
      { q, filterTahunId, filterKelasId, filterSemester, filterArsip, page, pageSize },
    ],
    queryFn: () =>
      getRaporList({
        q: q || undefined,
        tahun_pelajaran_id: filterTahunId || undefined,
        kelas_id: filterKelasId || undefined,
        semester: filterSemester || undefined,
        arsip: filterArsip,
        page,
        page_size: pageSize,
      }),
    enabled: activeTab === 'daftar',
  });

  const maxLimitLabel =
    uploadMode?.mode === 'signed'
      ? '10 MB/file (unggah langsung ke penyimpanan)'
      : '4 MB/file (mode server langsung)';

  const appendSelectedFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const existingKeys = new Set(
      batchFiles.map((f) => `${f.file.name}:${f.file.size}:${f.file.lastModified}`),
    );
    const added: Array<{ clientId: string; file: File }> = [];
    for (const file of incoming) {
      const k = `${file.name}:${file.size}:${file.lastModified}`;
      if (existingKeys.has(k)) continue;
      existingKeys.add(k);
      added.push({
        clientId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
      });
    }

    if (added.length > 0) {
      setBatchFiles((prev) => [...prev, ...added].slice(0, 200));
      setBatchRows([]);
      setUploadProgress(null);
      setGlobalError(null);
      setGlobalSuccess(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      appendSelectedFiles(e.dataTransfer.files);
    }
  };

  const handleClearBatch = () => {
    setBatchFiles([]);
    setBatchRows([]);
    setUploadProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setGlobalError(null);
    setGlobalSuccess(null);
  };

  const handlePeriksaBatch = async () => {
    setGlobalError(null);
    setGlobalSuccess(null);
    setUploadProgress(null);

    if (!batchTahunId) {
      setGlobalError('Pilih tahun pelajaran terlebih dahulu.');
      return;
    }
    if (batchFiles.length === 0) {
      setGlobalError('Pilih minimal 1 berkas PDF rapor terlebih dahulu.');
      return;
    }

    setCheckingPreview(true);
    try {
      const res = await postPratinjauBatchRapor({
        tahun_pelajaran_id: batchTahunId,
        semester: batchSemester,
        files: batchFiles.map((f) => ({
          client_id: f.clientId,
          nama_file: f.file.name,
          ukuran_byte: f.file.size,
        })),
      });

      const fileMap = new Map(batchFiles.map((f) => [f.clientId, f.file]));
      const rows: BatchRowState[] = res.items
        .map((item) => {
          const file = fileMap.get(item.client_id);
          if (!file) return null;
          const autoChecked =
            item.status_cocok === 'cocok' ||
            (item.status_cocok === 'sudah_ada' && batchTimpa);
          return {
            clientId: item.client_id,
            file,
            preview: item,
            selectedSiswa:
              item.status_cocok === 'cocok' ||
              item.status_cocok === 'sudah_ada' ||
              item.status_cocok === 'duplikat_di_batch' ||
              item.status_cocok === 'ditolak_akses'
                ? item.siswa
                : null,
            checked: autoChecked,
          };
        })
        .filter((r): r is BatchRowState => r !== null);

      setBatchRows(rows);
    } catch (err) {
      setGlobalError(
        extractApiErrorMessage(err, 'Gagal memeriksa dan mencocokkan berkas PDF rapor.'),
      );
    } finally {
      setCheckingPreview(false);
    }
  };

  // Sinkronkan checkbox baris "sudah_ada" saat pengguna mengubah toggle batchTimpa
  useEffect(() => {
    if (batchRows.length === 0 || uploadingBatch) return;
    setBatchRows((prev) =>
      prev.map((row) => {
        if (row.uploadResult) return row;
        if (row.preview.status_cocok === 'sudah_ada') {
          return { ...row, checked: batchTimpa };
        }
        return row;
      }),
    );
  }, [batchTimpa]);

  const manualPickRow = batchRows.find((r) => r.clientId === manualPickClientId) ?? null;

  const handleAssignManualSiswa = (clientId: string, siswa: RaporSiswaCandidate) => {
    setBatchRows((prev) =>
      prev.map((row) => {
        if (row.clientId !== clientId) return row;
        const canCheck =
          row.preview.status_cocok !== 'ditolak_format' &&
          row.preview.status_cocok !== 'ditolak_ukuran' &&
          siswa.boleh_unggah;
        return {
          ...row,
          selectedSiswa: siswa,
          checked: canCheck,
          uploadResult: undefined,
          uploadMessage: undefined,
        };
      }),
    );
  };

  const selectedReadyRows = useMemo(
    () =>
      batchRows.filter(
        (r) =>
          r.checked &&
          r.selectedSiswa &&
          r.selectedSiswa.boleh_unggah &&
          r.preview.status_cocok !== 'ditolak_format' &&
          r.preview.status_cocok !== 'ditolak_ukuran' &&
          r.uploadResult !== 'berhasil' &&
          r.uploadResult !== 'diganti',
      ),
    [batchRows],
  );

  // Deteksi bentrok siswa pada baris yang dicentang (termasuk setelah pilihan manual)
  const duplicateCheckedSiswaIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of selectedReadyRows) {
      if (!r.selectedSiswa) continue;
      counts.set(r.selectedSiswa.id, (counts.get(r.selectedSiswa.id) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [id, count] of counts.entries()) {
      if (count > 1) dups.add(id);
    }
    return dups;
  }, [selectedReadyRows]);

  const handleRunBatchUpload = async () => {
    setGlobalError(null);
    setGlobalSuccess(null);

    if (selectedReadyRows.length === 0) {
      setGlobalError('Tidak ada berkas yang dipilih dan siap diunggah.');
      return;
    }
    if (duplicateCheckedSiswaIds.size > 0) {
      setGlobalError(
        'Ada lebih dari satu berkas yang dicentang untuk siswa yang sama. Hilangkan centang salah satunya terlebih dahulu.',
      );
      return;
    }

    setUploadingBatch(true);
    setUploadProgress({ done: 0, total: selectedReadyRows.length });

    let berhasil = 0;
    let diganti = 0;
    let gagal = 0;

    for (let idx = 0; idx < selectedReadyRows.length; idx += 1) {
      const target = selectedReadyRows[idx];
      const siswa = target.selectedSiswa!;
      try {
        const res = await uploadRaporPdf({
          siswaId: siswa.id,
          tahunPelajaranId: batchTahunId,
          semester: batchSemester,
          file: target.file,
          timpa: batchTimpa,
        });
        if (res.diganti) {
          diganti += 1;
        } else {
          berhasil += 1;
        }
        setBatchRows((prev) =>
          prev.map((row) =>
            row.clientId === target.clientId
              ? {
                  ...row,
                  checked: false,
                  uploadResult: res.diganti ? 'diganti' : 'berhasil',
                  uploadMessage: res.diganti
                    ? `Berhasil mengganti rapor ${siswa.nama_lengkap}.`
                    : `Berhasil disimpan ke ${siswa.nama_lengkap}.`,
                }
              : row,
          ),
        );
      } catch (err) {
        gagal += 1;
        const msg = extractApiErrorMessage(err, 'Gagal mengunggah berkas.');
        setBatchRows((prev) =>
          prev.map((row) =>
            row.clientId === target.clientId
              ? {
                  ...row,
                  uploadResult: 'gagal',
                  uploadMessage: msg,
                }
              : row,
          ),
        );
      }
      setUploadProgress({ done: idx + 1, total: selectedReadyRows.length });
    }

    setUploadingBatch(false);
    await queryClient.invalidateQueries({ queryKey: ['rapor-list'] });
    await queryClient.invalidateQueries({ queryKey: ['rapor-siswa'] });
    await queryClient.invalidateQueries({ queryKey: ['ekspor-ringkasan'] });
    await queryClient.invalidateQueries({ queryKey: ['cetak-batch-pratinjau'] });

    const ringkasanMsg = `Selesai unggah massal: ${berhasil} baru, ${diganti} diganti, ${gagal} gagal.`;
    if (gagal > 0) {
      setGlobalError(ringkasanMsg);
    } else {
      setGlobalSuccess(ringkasanMsg);
    }
  };

  const handleDownloadList = async (row: RaporDokumenItem) => {
    setGlobalError(null);
    setDownloadingId(row.id);
    try {
      await downloadRaporPdf(row);
    } catch (err) {
      setGlobalError(await extractApiErrorMessageAsync(err, 'Gagal mengunduh PDF rapor.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteList = async (row: RaporDokumenItem) => {
    const ok = window.confirm(
      `Hapus arsip PDF rapor ${row.siswa.nama_lengkap} (NIS ${row.siswa.nis}) TP ${row.tahun_pelajaran.nama} Semester ${row.semester}?\n\nBerkas "${row.nama_file_asli}" akan dihapus permanen.`,
    );
    if (!ok) return;

    setGlobalError(null);
    setGlobalSuccess(null);
    setDeletingId(row.id);
    try {
      await deleteRaporPdf(row.id);
      setGlobalSuccess(
        `Arsip PDF rapor ${row.siswa.nama_lengkap} TP ${row.tahun_pelajaran.nama} Semester ${row.semester} berhasil dihapus.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['rapor-list'] });
      await queryClient.invalidateQueries({ queryKey: ['rapor-siswa', row.siswa_id] });
      await queryClient.invalidateQueries({ queryKey: ['ekspor-ringkasan'] });
    } catch (err) {
      setGlobalError(extractApiErrorMessage(err, 'Gagal menghapus arsip PDF rapor.'));
    } finally {
      setDeletingId(null);
    }
  };

  const selectClass =
    'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200';

  const items = listData?.items ?? [];
  const meta = listData?.meta ?? { page: 1, page_size: pageSize, total: 0, total_pages: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Arsip Rapor Siswa (PDF)</h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola berkas PDF rapor resmi (hasil e-Rapor atau scan) per siswa, per tahun
            pelajaran, dan per semester. Mendukung unggah satuan maupun unggah massal satu kelas.
          </p>
        </div>

        <Button
          onClick={() => {
            setGlobalError(null);
            setGlobalSuccess(null);
            setShowSatuanModal(true);
          }}
        >
          + Unggah Satuan
        </Button>
      </div>

      {globalError && <Alert variant="error">{globalError}</Alert>}
      {globalSuccess && <Alert variant="success">{globalSuccess}</Alert>}

      {/* Tab Navigasi */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('daftar')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'daftar'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Daftar Arsip Rapor
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('batch')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'batch'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Upload Massal (Banyak PDF)
        </button>
      </div>

      {activeTab === 'daftar' ? (
        <div className="space-y-5">
          {/* Filter Daftar */}
          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setQ(searchInput.trim());
                setPage(1);
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama siswa, NIS, NISN, nama file PDF, atau catatan..."
                className="min-w-[220px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
              <Button type="submit">Cari</Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchInput('');
                  setQ('');
                  setFilterTahunId('');
                  setFilterKelasId('');
                  setFilterSemester('');
                  setFilterArsip('false');
                  setPage(1);
                }}
              >
                Reset
              </Button>
            </form>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <label htmlFor="filter-rapor-tahun" className="block text-xs font-medium text-slate-700">
                  Tahun Pelajaran
                </label>
                <select
                  id="filter-rapor-tahun"
                  className={selectClass}
                  value={filterTahunId}
                  onChange={(e) => {
                    setFilterTahunId(e.target.value);
                    setFilterKelasId('');
                    setPage(1);
                  }}
                >
                  <option value="">Semua Tahun Pelajaran</option>
                  {(tahunData?.items ?? []).map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.nama} ({tp.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="filter-rapor-kelas" className="block text-xs font-medium text-slate-700">
                  Kelas / Rombel
                </label>
                <select
                  id="filter-rapor-kelas"
                  className={selectClass}
                  disabled={!kelasFilterTahunId}
                  value={filterKelasId}
                  onChange={(e) => {
                    setFilterKelasId(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">
                    {!kelasFilterTahunId ? 'Pilih tahun dulu' : 'Semua Kelas'}
                  </option>
                  {(kelasData?.items ?? []).map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_rombel} (Tkt {k.tingkat})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="filter-rapor-sem" className="block text-xs font-medium text-slate-700">
                  Semester
                </label>
                <select
                  id="filter-rapor-sem"
                  className={selectClass}
                  value={filterSemester}
                  onChange={(e) => {
                    setFilterSemester(e.target.value as SemesterRapor | '');
                    setPage(1);
                  }}
                >
                  <option value="">Semua Semester</option>
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="filter-rapor-arsip" className="block text-xs font-medium text-slate-700">
                  Arsip Siswa
                </label>
                <select
                  id="filter-rapor-arsip"
                  className={selectClass}
                  value={filterArsip}
                  onChange={(e) => {
                    setFilterArsip(e.target.value as FilterArsip);
                    setPage(1);
                  }}
                >
                  <option value="false">Tidak Diarsipkan</option>
                  <option value="true">Hanya Siswa Arsip</option>
                  <option value="semua">Semua Siswa</option>
                </select>
              </div>
            </div>
          </section>

          {isListError && (
            <Alert variant="error">
              {extractApiErrorMessage(listError, 'Gagal memuat daftar arsip rapor.')}
            </Alert>
          )}

          {/* Tabel Arsip */}
          <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 text-sm">
              <p className="text-slate-700">
                Menampilkan <strong>{items.length}</strong> dari <strong>{meta.total}</strong> arsip
                rapor
                {fetchingList && !loadingList ? ' (memperbarui...)' : ''}
              </p>

              <div className="flex items-center gap-2">
                <label htmlFor="rapor-page-size" className="text-xs font-medium text-slate-700">
                  Baris/halaman:
                </label>
                <select
                  id="rapor-page-size"
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-900"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value) as PageSizeOption);
                    setPage(1);
                  }}
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Siswa</th>
                    <th className="px-4 py-3">TP &amp; Semester</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3">Berkas PDF</th>
                    <th className="px-4 py-3">Tanggal Rapor</th>
                    <th className="px-4 py-3">Diperbarui</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loadingList ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Memuat daftar arsip rapor...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-600">
                        Belum ada arsip PDF rapor sesuai filter. Gunakan tombol{' '}
                        <strong>+ Unggah Satuan</strong> atau tab <strong>Upload Massal</strong>.
                      </td>
                    </tr>
                  ) : (
                    items.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <Link
                            to={`/siswa/${row.siswa.id}`}
                            className="font-semibold text-slate-900 hover:underline"
                          >
                            {row.siswa.nama_lengkap}
                          </Link>
                          <p className="text-xs text-slate-600">
                            NIS <span className="font-mono">{row.siswa.nis}</span>
                            {row.siswa.nisn ? ` · NISN ${row.siswa.nisn}` : ''}
                            {row.siswa.diarsipkan ? ' · Arsip' : ''}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <p className="font-medium text-slate-900">{row.tahun_pelajaran.nama}</p>
                          <Badge variant={row.semester === 'Ganjil' ? 'info' : 'success'}>
                            {row.semester}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {row.kelas?.nama_rombel ?? '-'}
                        </td>
                        <td className="px-4 py-3">
                          <p className="max-w-xs truncate font-medium text-slate-900">
                            {row.nama_file_asli}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatUkuranFile(row.ukuran_byte)}
                            {row.catatan ? ` · ${row.catatan}` : ''}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {row.tanggal_rapor ? formatTanggalIndonesia(row.tanggal_rapor) : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          <p>{row.diperbarui_oleh.nama}</p>
                          <p>{formatWaktuIndonesia(row.updated_at)}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button variant="secondary" onClick={() => openRaporPdfInTab(row.id)}>
                              Lihat
                            </Button>
                            <Button
                              variant="secondary"
                              disabled={downloadingId === row.id}
                              onClick={() => handleDownloadList(row)}
                            >
                              {downloadingId === row.id ? '...' : 'Unduh'}
                            </Button>
                            {isAdmin && row.dapat_dihapus && (
                              <Button
                                variant="danger"
                                disabled={deletingId === row.id}
                                onClick={() => handleDeleteList(row)}
                              >
                                {deletingId === row.id ? '...' : 'Hapus'}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {meta.total_pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
                <span>
                  Halaman <strong>{meta.page}</strong> dari <strong>{meta.total_pages}</strong>
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={page >= meta.total_pages}
                    onClick={() => setPage((p) => Math.min(meta.total_pages, p + 1))}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Panduan & Pengaturan Batch */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              1. Pilih Tahun Pelajaran, Semester &amp; Berkas PDF
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Beri nama setiap berkas PDF dengan menyertakan <strong>NIS</strong> atau{' '}
              <strong>NISN</strong> (contoh: <code className="rounded bg-slate-100 px-1">24001.pdf</code>{' '}
              atau <code className="rounded bg-slate-100 px-1">0091234567_Budi.pdf</code>) agar
              sistem otomatis mencocokkan ke profil masing-masing siswa. Berkas yang belum cocok
              tetap dapat dipilihkan siswanya secara manual pada tabel pratinjau.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="batch-tahun" className="block text-xs font-medium text-slate-700">
                  Tahun Pelajaran Tujuan <span className="text-red-600">*</span>
                </label>
                <select
                  id="batch-tahun"
                  className={selectClass}
                  value={batchTahunId}
                  disabled={uploadingBatch}
                  onChange={(e) => {
                    setBatchTahunId(e.target.value);
                    setBatchRows([]);
                  }}
                >
                  <option value="">-- Pilih Tahun Pelajaran --</option>
                  {(tahunData?.items ?? []).map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.nama} ({tp.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="batch-semester" className="block text-xs font-medium text-slate-700">
                  Semester <span className="text-red-600">*</span>
                </label>
                <select
                  id="batch-semester"
                  className={selectClass}
                  value={batchSemester}
                  disabled={uploadingBatch}
                  onChange={(e) => {
                    setBatchSemester(e.target.value as SemesterRapor);
                    setBatchRows([]);
                  }}
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>

              <div className="flex items-end pb-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-800">
                  <input
                    type="checkbox"
                    checked={batchTimpa}
                    disabled={uploadingBatch}
                    onChange={(e) => setBatchTimpa(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900"
                  />
                  Ganti otomatis jika rapor siswa sudah ada
                </label>
              </div>
            </div>

            {/* Area Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`mt-4 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-slate-900 bg-slate-100'
                  : 'border-slate-300 bg-slate-50 hover:border-slate-400'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900">
                Tarik &amp; lepaskan banyak file PDF rapor di sini
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Maksimal 200 berkas per sesi · {maxLimitLabel}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  disabled={uploadingBatch}
                  onChange={(e) => {
                    if (e.target.files) {
                      appendSelectedFiles(e.target.files);
                    }
                  }}
                  className="hidden"
                />
                <Button
                  variant="secondary"
                  disabled={uploadingBatch}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Pilih File PDF...
                </Button>
                {batchFiles.length > 0 && (
                  <Button variant="secondary" disabled={uploadingBatch} onClick={handleClearBatch}>
                    Kosongkan Pilihan ({batchFiles.length})
                  </Button>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                Total file dipilih: <strong>{batchFiles.length}</strong> berkas (belum diunggah ke
                server).
              </p>
              <Button
                onClick={handlePeriksaBatch}
                disabled={
                  checkingPreview || uploadingBatch || batchFiles.length === 0 || !batchTahunId
                }
              >
                {checkingPreview ? 'Memeriksa & Mencocokkan...' : 'Periksa & Cocokkan NIS/NISN'}
              </Button>
            </div>
          </section>

          {/* Tabel Pratinjau & Proses Upload */}
          {batchRows.length > 0 && (
            <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    2. Pratinjau Pencocokan &amp; Simpan ({batchRows.length} Berkas)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Siap diunggah (dicentang): <strong>{selectedReadyRows.length}</strong> berkas.
                    Setiap berkas diunggah satu per satu agar stabil dan tidak melebihi batas server.
                  </p>
                </div>

                <Button
                  onClick={handleRunBatchUpload}
                  disabled={
                    uploadingBatch ||
                    selectedReadyRows.length === 0 ||
                    duplicateCheckedSiswaIds.size > 0
                  }
                >
                  {uploadingBatch
                    ? `Mengunggah ${uploadProgress?.done ?? 0}/${uploadProgress?.total ?? 0}...`
                    : `Unggah & Simpan (${selectedReadyRows.length} Berkas)`}
                </Button>
              </div>

              {duplicateCheckedSiswaIds.size > 0 && (
                <div className="mt-3">
                  <Alert variant="warning">
                    Terdapat lebih dari satu berkas yang dicentang untuk siswa yang sama. Hilangkan
                    centang salah satu baris duplikat sebelum mengunggah.
                  </Alert>
                </div>
              )}

              {uploadProgress && (
                <div className="mt-4 space-y-1">
                  <div className="flex justify-between text-xs text-slate-700">
                    <span>Progres unggah massal</span>
                    <span>
                      {uploadProgress.done} / {uploadProgress.total} (
                      {Math.round((uploadProgress.done / Math.max(1, uploadProgress.total)) * 100)}
                      %)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-slate-900 transition-all"
                      style={{
                        width: `${Math.round(
                          (uploadProgress.done / Math.max(1, uploadProgress.total)) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Pilih</th>
                      <th className="px-3 py-2.5">Nama Berkas PDF</th>
                      <th className="px-3 py-2.5">Status Pencocokan</th>
                      <th className="px-3 py-2.5">Siswa Tujuan</th>
                      <th className="px-3 py-2.5">Keterangan / Hasil</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {batchRows.map((row) => {
                      const badge = MATCH_BADGE[row.preview.status_cocok];
                      const isDupChecked = Boolean(
                        row.checked &&
                          row.selectedSiswa &&
                          duplicateCheckedSiswaIds.has(row.selectedSiswa.id),
                      );
                      const disabledCheck =
                        uploadingBatch ||
                        row.preview.status_cocok === 'ditolak_format' ||
                        row.preview.status_cocok === 'ditolak_ukuran' ||
                        !row.selectedSiswa ||
                        !row.selectedSiswa.boleh_unggah ||
                        row.uploadResult === 'berhasil' ||
                        row.uploadResult === 'diganti';

                      return (
                        <tr
                          key={row.clientId}
                          className={isDupChecked ? 'bg-red-50' : 'hover:bg-slate-50'}
                        >
                          <td className="px-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={row.checked}
                              disabled={disabledCheck}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setBatchRows((prev) =>
                                  prev.map((r) =>
                                    r.clientId === row.clientId ? { ...r, checked } : r,
                                  ),
                                );
                              }}
                              className="h-4 w-4 rounded border-slate-300 text-slate-900"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="max-w-xs truncate font-medium text-slate-900">
                              {row.file.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatUkuranFile(row.file.size)}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5">
                            {row.uploadResult ? (
                              <Badge
                                variant={
                                  row.uploadResult === 'gagal'
                                    ? 'danger'
                                    : row.uploadResult === 'diganti'
                                      ? 'info'
                                      : 'success'
                                }
                              >
                                {row.uploadResult === 'berhasil'
                                  ? 'Tersimpan'
                                  : row.uploadResult === 'diganti'
                                    ? 'Diganti'
                                    : 'Gagal'}
                              </Badge>
                            ) : (
                              <Badge variant={badge.variant}>{badge.label}</Badge>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {row.selectedSiswa ? (
                              <div className="space-y-1">
                                <p className="font-semibold text-slate-900">
                                  {row.selectedSiswa.nama_lengkap}
                                </p>
                                <p className="text-xs text-slate-600">
                                  NIS <span className="font-mono">{row.selectedSiswa.nis}</span>
                                  {row.selectedSiswa.nama_rombel
                                    ? ` · ${row.selectedSiswa.nama_rombel}`
                                    : ''}
                                </p>
                                {!uploadingBatch &&
                                  row.uploadResult !== 'berhasil' &&
                                  row.uploadResult !== 'diganti' && (
                                    <button
                                      type="button"
                                      onClick={() => setManualPickClientId(row.clientId)}
                                      className="text-xs font-medium text-slate-700 underline hover:text-slate-900"
                                    >
                                      Ubah siswa
                                    </button>
                                  )}
                              </div>
                            ) : row.preview.kandidat_ganda.length > 0 ? (
                              <div className="space-y-1">
                                <select
                                  className="block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                  defaultValue=""
                                  onChange={(e) => {
                                    const cand = row.preview.kandidat_ganda.find(
                                      (c) => c.id === e.target.value,
                                    );
                                    if (cand) handleAssignManualSiswa(row.clientId, cand);
                                  }}
                                >
                                  <option value="">-- Pilih kandidat --</option>
                                  {row.preview.kandidat_ganda.map((cand) => (
                                    <option key={cand.id} value={cand.id}>
                                      {cand.nama_lengkap} (NIS {cand.nis})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setManualPickClientId(row.clientId)}
                                  className="text-xs font-medium text-slate-700 underline"
                                >
                                  Atau cari siswa lain
                                </button>
                              </div>
                            ) : row.preview.status_cocok !== 'ditolak_format' &&
                              row.preview.status_cocok !== 'ditolak_ukuran' ? (
                              <Button
                                variant="secondary"
                                disabled={uploadingBatch}
                                onClick={() => setManualPickClientId(row.clientId)}
                              >
                                Pilih Siswa...
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-500">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-700">
                            {row.uploadMessage ??
                              (isDupChecked
                                ? 'Duplikat: siswa ini dipilih di lebih dari satu baris.'
                                : row.preview.pesan)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {showSatuanModal && (
        <RaporUploadModal
          defaultTahunId={batchTahunId}
          defaultSemester={batchSemester}
          onClose={() => setShowSatuanModal(false)}
          onSuccess={(msg) => setGlobalSuccess(msg)}
        />
      )}

      {manualPickRow && (
        <ManualPickSiswaModal
          fileName={manualPickRow.file.name}
          onClose={() => setManualPickClientId(null)}
          onSelect={(siswa) => handleAssignManualSiswa(manualPickRow.clientId, siswa)}
        />
      )}
    </div>
  );
}
