import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { extractApiErrorMessage } from '../api/client';
import { formatAksiLogLabel, getLogAktivitas } from '../api/log-aktivitas.api';
import type { PageSizeOption } from '../api/siswa.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { formatWaktuIndonesia } from '../utils/date';

const AKSI_BADGE_VARIANT: Record<string, 'success' | 'danger' | 'warning' | 'info' | 'neutral'> = {
  login_berhasil: 'success',
  login_gagal: 'danger',
  arsip_siswa: 'danger',
  ekspor: 'info',
  impor: 'info',
  naik_kelas: 'warning',
  batal_naik_kelas: 'warning',
  pulihkan_admin: 'warning',
  unggah_rapor: 'success',
  ganti_rapor: 'info',
  hapus_rapor: 'danger',
};

export function LogAktivitasPage() {
  const [aksi, setAksi] = useState('');
  const [penggunaId, setPenggunaId] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(25);

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: [
      'log-aktivitas',
      { aksi, penggunaId, tanggalMulai, tanggalSelesai, q, page, pageSize },
    ],
    queryFn: () =>
      getLogAktivitas({
        aksi: aksi || undefined,
        pengguna_id: penggunaId || undefined,
        tanggal_mulai: tanggalMulai || undefined,
        tanggal_selesai: tanggalSelesai || undefined,
        q: q || undefined,
        page,
        page_size: pageSize,
      }),
  });

  const handleReset = () => {
    setAksi('');
    setPenggunaId('');
    setTanggalMulai('');
    setTanggalSelesai('');
    setSearchInput('');
    setQ('');
    setPage(1);
  };

  const items = data?.items ?? [];
  const meta = data?.meta ?? { page: 1, page_size: pageSize, total: 0, total_pages: 0 };
  const selectClass =
    'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Log Aktivitas</h1>
        <p className="mt-1 text-sm text-slate-600">
          Jejak audit aktivitas inti sistem (khusus Admin, hanya baca). Log tidak dapat diubah atau
          dihapus dari antarmuka.
        </p>
      </div>

      {/* Filter */}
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
            placeholder="Cari ringkasan aktivitas..."
            className="min-w-[220px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
          <Button type="submit">Cari</Button>
          <Button variant="secondary" onClick={handleReset}>
            Reset Filter
          </Button>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="log-tgl-mulai" className="block text-xs font-medium text-slate-700">
              Tanggal Mulai
            </label>
            <input
              id="log-tgl-mulai"
              type="date"
              value={tanggalMulai}
              onChange={(e) => {
                setTanggalMulai(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="log-tgl-selesai" className="block text-xs font-medium text-slate-700">
              Tanggal Selesai
            </label>
            <input
              id="log-tgl-selesai"
              type="date"
              value={tanggalSelesai}
              onChange={(e) => {
                setTanggalSelesai(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="log-aksi" className="block text-xs font-medium text-slate-700">
              Jenis Aksi
            </label>
            <select
              id="log-aksi"
              className={selectClass}
              value={aksi}
              onChange={(e) => {
                setAksi(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Aksi</option>
              {(data?.filter_opsi.aksi ?? []).map((kode) => (
                <option key={kode} value={kode}>
                  {formatAksiLogLabel(kode)} ({kode})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="log-pengguna" className="block text-xs font-medium text-slate-700">
              Pengguna
            </label>
            <select
              id="log-pengguna"
              className={selectClass}
              value={penggunaId}
              onChange={(e) => {
                setPenggunaId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Pengguna</option>
              <option value="tidak_dikenal">Tidak dikenal / Sistem</option>
              {(data?.filter_opsi.pengguna ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama} (@{p.username} · {p.peran}
                  {!p.aktif ? ' · Nonaktif' : ''})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {isError && (
        <Alert variant="error">
          {extractApiErrorMessage(error, 'Gagal memuat log aktivitas.')}
        </Alert>
      )}

      {/* Tabel Log Hanya Baca */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 text-sm">
          <p className="text-slate-700">
            Menampilkan <strong>{items.length}</strong> dari <strong>{meta.total}</strong> catatan
            log
            {isFetching && !isLoading ? ' (memperbarui...)' : ''}
          </p>

          <div className="flex items-center gap-2">
            <label htmlFor="log-page-size" className="text-xs font-medium text-slate-700">
              Baris/halaman:
            </label>
            <select
              id="log-page-size"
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
                <th className="px-4 py-3">Waktu (WIB)</th>
                <th className="px-4 py-3">Pengguna</th>
                <th className="px-4 py-3">Aksi</th>
                <th className="px-4 py-3">Objek</th>
                <th className="px-4 py-3">Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Memuat log aktivitas...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-600">
                    Tidak ada catatan log yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {formatWaktuIndonesia(row.waktu)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">
                      {row.pengguna ? (
                        <div>
                          <p className="font-semibold text-slate-900">{row.pengguna.nama}</p>
                          <p className="text-slate-500">
                            @{row.pengguna.username} · {row.pengguna.peran}
                            {!row.pengguna.aktif ? ' (Nonaktif)' : ''}
                          </p>
                        </div>
                      ) : (
                        <span className="italic text-slate-500">Tidak dikenal / Sistem</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={AKSI_BADGE_VARIANT[row.aksi] ?? 'neutral'}>
                        {formatAksiLogLabel(row.aksi)}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                      {row.objek ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-xs leading-relaxed text-slate-800">
                      {row.ringkasan}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm">
          <p className="text-xs text-slate-600">
            Halaman <strong>{meta.total_pages === 0 ? 0 : meta.page}</strong> dari{' '}
            <strong>{meta.total_pages}</strong> (total {meta.total} catatan)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              disabled={meta.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </Button>
            <Button
              variant="secondary"
              disabled={meta.page >= meta.total_pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
