import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { getKelasList } from '../api/kelas.api';
import {
  getSiswaList,
  type FilterArsip,
  type FilterKelengkapan,
  type JenisKelamin,
  type PageSizeOption,
  type SiswaListItem,
  type StatusSiswa,
} from '../api/siswa.api';
import { getTahunPelajaranList } from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/auth.context';
import { ArsipSiswaModal } from '../features/siswa/ArsipSiswaModal';
import { STATUS_SISWA_BADGE } from '../features/siswa/siswa.constants';

const VALID_PAGE_SIZES: PageSizeOption[] = [25, 50, 100];

export function SiswaListPage() {
  const { user } = useAuth();
  const isAdmin = user?.peran === 'Admin';
  const [searchParams, setSearchParams] = useSearchParams();

  const qParam = searchParams.get('q') ?? '';
  const tahunParam = searchParams.get('tahun_pelajaran_id') ?? '';
  const kelasParam = searchParams.get('kelas_id') ?? '';
  const statusParam = (searchParams.get('status') as StatusSiswa | 'semua' | null) ?? '';
  const jkParam = (searchParams.get('jenis_kelamin') as JenisKelamin | null) ?? '';
  const kelengkapanParam =
    (searchParams.get('kelengkapan') as FilterKelengkapan | null) ?? '';
  const arsipParam = (searchParams.get('arsip') as FilterArsip | null) ?? 'false';
  const siswaBaruParam = searchParams.get('siswa_baru') ?? '';
  const fieldKurangParam = searchParams.get('field_kurang') ?? '';
  const pageParam = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const rawPageSize = Number(searchParams.get('page_size') ?? '25');
  const pageSizeParam: PageSizeOption = VALID_PAGE_SIZES.includes(rawPageSize as PageSizeOption)
    ? (rawPageSize as PageSizeOption)
    : 25;

  const [searchInput, setSearchInput] = useState(qParam);
  const [arsipTarget, setArsipTarget] = useState<SiswaListItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const tahunBerjalan = useMemo(
    () => tahunData?.items.find((t) => t.status === 'Berjalan') ?? null,
    [tahunData],
  );

  // Nilai tahun yang tampil di dropdown: default Tahun Berjalan bila sedang mode aktif & bukan arsip
  const isDefaultActiveMode =
    !tahunParam && arsipParam === 'false' && (!statusParam || statusParam === 'Aktif');
  const selectedTahunDropdown = tahunParam
    ? tahunParam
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

  const queryParams = useMemo(
    () => ({
      q: qParam || undefined,
      tahun_pelajaran_id: tahunParam || undefined,
      kelas_id: kelasParam || undefined,
      status: (statusParam || undefined) as StatusSiswa | 'semua' | undefined,
      jenis_kelamin: (jkParam || undefined) as JenisKelamin | undefined,
      kelengkapan: (kelengkapanParam || undefined) as FilterKelengkapan | undefined,
      arsip: arsipParam,
      siswa_baru: siswaBaruParam === 'true' ? ('true' as const) : undefined,
      field_kurang: fieldKurangParam || undefined,
      page: pageParam,
      page_size: pageSizeParam,
    }),
    [
      qParam,
      tahunParam,
      kelasParam,
      statusParam,
      jkParam,
      kelengkapanParam,
      arsipParam,
      siswaBaruParam,
      fieldKurangParam,
      pageParam,
      pageSizeParam,
    ],
  );

  const {
    data: listData,
    isLoading,
    isError,
    error,
    isFetching,
  } = useQuery({
    queryKey: ['siswa-list', queryParams],
    queryFn: () => getSiswaList(queryParams),
  });

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    if (resetPage) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ q: searchInput.trim() || null });
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  const items = listData?.items ?? [];
  const meta = listData?.meta ?? { page: 1, page_size: pageSizeParam, total: 0, total_pages: 0 };
  const effectiveStatusDisplay =
    statusParam || (arsipParam === 'true' ? 'semua' : 'Aktif');

  const selectClass =
    'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200';

  const cetakBatchHref = useMemo(() => {
    const p = new URLSearchParams(searchParams);
    p.delete('page');
    p.delete('page_size');
    const qs = p.toString();
    return qs ? `/cetak?${qs}` : '/cetak';
  }, [searchParams]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Daftar Siswa</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pengelolaan data induk peserta didik. Tampilan default memuat siswa berstatus{' '}
            <strong>Aktif</strong> pada tahun pelajaran <strong>Berjalan</strong>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={cetakBatchHref}>
            <Button variant="secondary">Cetak Batch Filter Ini</Button>
          </Link>
          <Link to="/siswa/tambah">
            <Button>+ Tambah Siswa</Button>
          </Link>
        </div>
      </div>

      {feedback && <Alert variant="success">{feedback}</Alert>}

      {!tahunBerjalan && isDefaultActiveMode && (
        <Alert variant="warning">
          Belum ada tahun pelajaran berstatus <strong>Berjalan</strong>.{' '}
          {isAdmin ? (
            <>
              Tetapkan tahun Berjalan di menu{' '}
              <Link to="/tahun-pelajaran" className="font-semibold underline">
                Tahun Pelajaran
              </Link>{' '}
              atau ubah filter Tahun Pelajaran ke <strong>Semua Tahun</strong>.
            </>
          ) : (
            'Minta Admin menetapkan tahun pelajaran Berjalan, atau ubah filter Tahun Pelajaran ke Semua Tahun.'
          )}
        </Alert>
      )}

      {/* Kotak Pencarian & Filter */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-2">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="cari-siswa" className="sr-only">
              Cari siswa berdasarkan nama, NIS, NISN, atau NIK
            </label>
            <input
              id="cari-siswa"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama, NIS, NISN (tanpa nol di depan tetap ketemu), atau NIK..."
              className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>
          <Button type="submit">Cari</Button>
          <Button variant="secondary" onClick={handleResetFilters}>
            Reset Filter
          </Button>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {/* Tahun Pelajaran */}
          <div className="space-y-1">
            <label htmlFor="filter-tahun" className="block text-xs font-medium text-slate-700">
              Tahun Pelajaran
            </label>
            <select
              id="filter-tahun"
              className={selectClass}
              value={selectedTahunDropdown}
              onChange={(e) => {
                const val = e.target.value;
                updateParams({
                  tahun_pelajaran_id: val,
                  kelas_id: null,
                });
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

          {/* Kelas */}
          <div className="space-y-1">
            <label htmlFor="filter-kelas" className="block text-xs font-medium text-slate-700">
              Kelas / Rombel
            </label>
            <select
              id="filter-kelas"
              className={selectClass}
              disabled={!kelasFilterTahunId || loadingKelas}
              value={kelasParam}
              onChange={(e) => updateParams({ kelas_id: e.target.value || null })}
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

          {/* Status */}
          <div className="space-y-1">
            <label htmlFor="filter-status" className="block text-xs font-medium text-slate-700">
              Status Siswa
            </label>
            <select
              id="filter-status"
              className={selectClass}
              value={effectiveStatusDisplay}
              onChange={(e) => {
                const val = e.target.value;
                // Jika berpindah ke status non-Aktif dan tahun belum dipilih manual, tampilkan semua tahun agar alumni/pindah langsung terlihat
                const nextUpdates: Record<string, string | null> = { status: val };
                if (val !== 'Aktif' && !tahunParam) {
                  nextUpdates.tahun_pelajaran_id = 'semua';
                  nextUpdates.kelas_id = null;
                } else if (val === 'Aktif' && tahunParam === 'semua') {
                  nextUpdates.tahun_pelajaran_id = null;
                  nextUpdates.kelas_id = null;
                }
                updateParams(nextUpdates);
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

          {/* Jenis Kelamin */}
          <div className="space-y-1">
            <label htmlFor="filter-jk" className="block text-xs font-medium text-slate-700">
              Jenis Kelamin
            </label>
            <select
              id="filter-jk"
              className={selectClass}
              value={jkParam}
              onChange={(e) => updateParams({ jenis_kelamin: e.target.value || null })}
            >
              <option value="">Semua</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
          </div>

          {/* Kelengkapan */}
          <div className="space-y-1">
            <label
              htmlFor="filter-kelengkapan"
              className="block text-xs font-medium text-slate-700"
            >
              Kelengkapan Data
            </label>
            <select
              id="filter-kelengkapan"
              className={selectClass}
              value={kelengkapanParam}
              onChange={(e) => updateParams({ kelengkapan: e.target.value || null })}
            >
              <option value="">Semua</option>
              <option value="lengkap">Lengkap</option>
              <option value="tidak_lengkap">Belum Lengkap</option>
            </select>
          </div>

          {/* Arsip */}
          <div className="space-y-1">
            <label htmlFor="filter-arsip" className="block text-xs font-medium text-slate-700">
              Arsip
            </label>
            <select
              id="filter-arsip"
              className={selectClass}
              value={arsipParam}
              onChange={(e) => {
                const val = e.target.value as FilterArsip;
                const nextUpdates: Record<string, string | null> = { arsip: val };
                if (val === 'true') {
                  nextUpdates.status = 'semua';
                  nextUpdates.tahun_pelajaran_id = 'semua';
                  nextUpdates.kelas_id = null;
                } else if (val === 'false' && statusParam === 'semua' && tahunParam === 'semua') {
                  nextUpdates.status = null;
                  nextUpdates.tahun_pelajaran_id = null;
                }
                updateParams(nextUpdates);
              }}
            >
              <option value="false">Tidak Diarsipkan</option>
              <option value="true">Hanya Diarsipkan</option>
              <option value="semua">Semua (Termasuk Arsip)</option>
            </select>
          </div>
        </div>

        {(siswaBaruParam === 'true' || fieldKurangParam) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
            <span className="font-medium text-slate-600">Filter dari Dashboard:</span>
            {siswaBaruParam === 'true' && (
              <button
                type="button"
                onClick={() => updateParams({ siswa_baru: null })}
                className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-800 hover:bg-slate-200"
              >
                Siswa Baru Tahun Ini ×
              </button>
            )}
            {fieldKurangParam && (
              <button
                type="button"
                onClick={() => updateParams({ field_kurang: null })}
                className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-900 hover:bg-amber-100"
              >
                Kosong: {fieldKurangParam} ×
              </button>
            )}
          </div>
        )}
      </section>

      {isError && (
        <Alert variant="error">
          {extractApiErrorMessage(error, 'Gagal memuat daftar siswa.')}
        </Alert>
      )}

      {/* Tabel Data Siswa */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 text-sm">
          <p className="text-slate-700">
            Menampilkan <strong>{items.length}</strong> dari <strong>{meta.total}</strong> siswa
            {listData?.filter_aktif.tahun_pelajaran_nama
              ? ` · TP ${listData.filter_aktif.tahun_pelajaran_nama}`
              : ' · Semua Tahun Pelajaran'}
            {isFetching && !isLoading ? ' (memperbarui...)' : ''}
          </p>

          <div className="flex items-center gap-2">
            <label htmlFor="page-size" className="text-xs font-medium text-slate-700">
              Baris/halaman:
            </label>
            <select
              id="page-size"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-900"
              value={pageSizeParam}
              onChange={(e) => updateParams({ page_size: e.target.value })}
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
                <th className="px-4 py-3">NIS</th>
                <th className="px-4 py-3">NISN</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">L/P</th>
                <th className="px-4 py-3">Kelas</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Kelengkapan</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Memuat data siswa...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-600">
                    <p>Tidak ada data siswa yang cocok dengan filter saat ini.</p>
                    {qParam && effectiveStatusDisplay === 'Aktif' && (
                      <p className="mt-2 text-xs text-slate-500">
                        Mencari siswa yang sudah pindah, lulus, keluar, atau diarsipkan?{' '}
                        <button
                          type="button"
                          onClick={() =>
                            updateParams({
                              status: 'semua',
                              tahun_pelajaran_id: 'semua',
                              kelas_id: null,
                              arsip: 'semua',
                            })
                          }
                          className="font-semibold text-slate-800 underline"
                        >
                          Cari di semua status &amp; arsip
                        </button>
                      </p>
                    )}
                  </td>
                </tr>
              ) : (
                items.map((siswa) => {
                  const statusBadge = STATUS_SISWA_BADGE[siswa.status] ?? {
                    label: siswa.status,
                    variant: 'neutral' as const,
                  };
                  return (
                    <tr key={siswa.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        {siswa.nis}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {siswa.nisn ?? '-'}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/siswa/${siswa.id}`}
                          className="font-semibold text-slate-900 hover:underline"
                        >
                          {siswa.nama_lengkap}
                        </Link>
                        {siswa.diarsipkan && (
                          <div className="mt-0.5">
                            <Badge variant="danger">Arsip</Badge>
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {siswa.jenis_kelamin}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {siswa.kelas?.nama_rombel ? (
                          <span>
                            {siswa.kelas.nama_rombel}{' '}
                            <span className="text-xs text-slate-500">
                              ({siswa.kelas.tahun_pelajaran_nama})
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Belum ditempatkan</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {siswa.kelengkapan.lengkap ? (
                          <Badge variant="success">Lengkap</Badge>
                        ) : (
                          <span title={`Kurang: ${siswa.kelengkapan.field_kurang.join(', ')}`}>
                            <Badge variant="warning">
                              Kurang {siswa.kelengkapan.field_kurang.length} field
                            </Badge>
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/siswa/${siswa.id}`}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                          >
                            Detail
                          </Link>
                          {siswa.dapat_diubah && (
                            <Link
                              to={`/siswa/${siswa.id}/ubah`}
                              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                            >
                              Ubah
                            </Link>
                          )}
                          {isAdmin && !siswa.diarsipkan && (
                            <button
                              type="button"
                              onClick={() => {
                                setFeedback(null);
                                setArsipTarget(siswa);
                              }}
                              className="rounded border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-100"
                            >
                              Arsipkan
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm">
          <p className="text-xs text-slate-600">
            Halaman <strong>{meta.total_pages === 0 ? 0 : meta.page}</strong> dari{' '}
            <strong>{meta.total_pages}</strong> (total {meta.total} siswa)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              disabled={meta.page <= 1}
              onClick={() => updateParams({ page: String(meta.page - 1) }, false)}
            >
              Sebelumnya
            </Button>
            <Button
              variant="secondary"
              disabled={meta.page >= meta.total_pages}
              onClick={() => updateParams({ page: String(meta.page + 1) }, false)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      </section>

      {isAdmin && arsipTarget && (
        <ArsipSiswaModal
          siswa={arsipTarget}
          onClose={() => setArsipTarget(null)}
          onSuccess={() =>
            setFeedback(
              `Data siswa "${arsipTarget.nama_lengkap}" (NIS ${arsipTarget.nis}) berhasil diarsipkan.`,
            )
          }
        />
      )}
    </div>
  );
}
