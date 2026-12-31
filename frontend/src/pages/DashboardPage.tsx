import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import {
  getDashboardSummary,
  getDashboardTidakLengkap,
  type FieldKurangKey,
} from '../api/dashboard.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/auth.context';

export function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.peran === 'Admin';
  const [selectedField, setSelectedField] = useState<FieldKurangKey | undefined>(undefined);
  const [page, setPage] = useState(1);

  const {
    data: summary,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: getDashboardSummary,
  });

  const { data: incompleteData, isLoading: loadingIncomplete } = useQuery({
    queryKey: ['dashboard-tidak-lengkap', selectedField, page],
    queryFn: () =>
      getDashboardTidakLengkap({
        field: selectedField,
        page,
        page_size: 25,
      }),
    enabled: Boolean(summary?.tahun_berjalan),
  });

  const tp = summary?.tahun_berjalan ?? null;

  const buildSiswaUrl = (extra: Record<string, string>) => {
    const params = new URLSearchParams();
    if (tp) params.set('tahun_pelajaran_id', tp.id);
    params.set('status', 'Aktif');
    params.set('arsip', 'false');
    for (const [k, v] of Object.entries(extra)) {
      params.set(k, v);
    }
    return `/siswa?${params.toString()}`;
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Memuat ringkasan dashboard...
      </div>
    );
  }

  if (isError) {
    return (
      <Alert variant="error">
        {extractApiErrorMessage(error, 'Gagal memuat data dashboard.')}
      </Alert>
    );
  }

  const totalAktif = summary?.jumlah_siswa_aktif ?? 0;
  const jumlahL = summary?.distribusi_jenis_kelamin.laki_laki ?? 0;
  const jumlahP = summary?.distribusi_jenis_kelamin.perempuan ?? 0;
  const totalTidakLengkap = summary?.ringkasan_tidak_lengkap.total_tidak_lengkap ?? 0;
  const jumlahSiswaBaru = summary?.jumlah_siswa_baru ?? 0;
  const jumlahArsip = summary?.jumlah_arsip ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard Operasional</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan peserta didik aktif pada tahun pelajaran Berjalan. Klik setiap angka untuk
            membuka daftar siswa yang sudah terfilter.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {tp ? (
            <Badge variant="success">Tahun Berjalan: {tp.nama}</Badge>
          ) : (
            <Badge variant="warning">Belum ada Tahun Berjalan</Badge>
          )}
        </div>
      </div>

      {!tp && (
        <Alert variant="warning">
          Belum ada tahun pelajaran berstatus <strong>Berjalan</strong>.{' '}
          {isAdmin ? (
            <>
              Tetapkan tahun Berjalan di menu{' '}
              <Link to="/tahun-pelajaran" className="font-semibold underline">
                Tahun Pelajaran
              </Link>{' '}
              agar statistik dashboard aktif dapat dihitung.
            </>
          ) : (
            'Minta Admin menetapkan tahun pelajaran Berjalan terlebih dahulu.'
          )}
        </Alert>
      )}

      {/* Kartu Angka Utama */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to={buildSiswaUrl({})}
          className="group rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-slate-500 hover:bg-slate-50"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Siswa Aktif
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{totalAktif}</p>
          <p className="mt-1 text-xs text-slate-600 group-hover:text-slate-900">
            {tp ? `TP ${tp.nama} · tidak termasuk arsip →` : 'Lihat daftar siswa →'}
          </p>
        </Link>

        <Link
          to={buildSiswaUrl({ siswa_baru: 'true' })}
          className="group rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-slate-500 hover:bg-slate-50"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Siswa Baru Tahun Ini
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{jumlahSiswaBaru}</p>
          <p className="mt-1 text-xs text-slate-600 group-hover:text-slate-900">
            Termasuk mutasi masuk →
          </p>
        </Link>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Distribusi Jenis Kelamin
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Link
              to={buildSiswaUrl({ jenis_kelamin: 'L' })}
              className="rounded border border-slate-200 bg-slate-50 px-3 py-2 transition-colors hover:border-slate-500"
            >
              <span className="block text-[11px] font-medium text-slate-600">Laki-laki</span>
              <span className="text-xl font-bold text-slate-900">{jumlahL}</span>
            </Link>
            <Link
              to={buildSiswaUrl({ jenis_kelamin: 'P' })}
              className="rounded border border-slate-200 bg-slate-50 px-3 py-2 transition-colors hover:border-slate-500"
            >
              <span className="block text-[11px] font-medium text-slate-600">Perempuan</span>
              <span className="text-xl font-bold text-slate-900">{jumlahP}</span>
            </Link>
          </div>
        </div>

        <Link
          to={buildSiswaUrl({ kelengkapan: 'tidak_lengkap' })}
          className={`group rounded-lg border p-5 shadow-sm transition-colors ${
            totalTidakLengkap > 0
              ? 'border-amber-300 bg-amber-50 hover:border-amber-500'
              : 'border-slate-200 bg-white hover:border-slate-500'
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
            Data Tidak Lengkap
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{totalTidakLengkap}</p>
          <p className="mt-1 text-xs text-amber-900 group-hover:underline">
            {totalTidakLengkap > 0
              ? 'Perlu dilengkapi segera →'
              : 'Seluruh siswa aktif lengkap →'}
          </p>
        </Link>
      </section>

      <p className="text-xs text-slate-600">
        Catatan: Siswa berstatus arsip ({jumlahArsip} siswa) tidak masuk hitungan dashboard aktif.{' '}
        <Link
          to="/siswa?arsip=true&status=semua&tahun_pelajaran_id=semua"
          className="font-semibold text-slate-800 underline"
        >
          Lihat data arsip
        </Link>
        .
      </p>

      {/* Distribusi per Kelas */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Distribusi Siswa Aktif per Kelas
            </h2>
            <p className="text-xs text-slate-600">
              Klik nama kelas atau jumlah siswa untuk membuka daftar siswa kelas tersebut.
            </p>
          </div>
          <Link to="/impor">
            <Button variant="secondary">Impor Dapodik</Button>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-5 py-3">Kelas / Rombel</th>
                <th className="px-5 py-3">Tingkat</th>
                <th className="px-5 py-3">Laki-laki</th>
                <th className="px-5 py-3">Perempuan</th>
                <th className="px-5 py-3">Total Aktif</th>
                <th className="px-5 py-3">Proporsi / Kapasitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(summary?.distribusi_kelas ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-500">
                    Belum ada kelas aktif pada tahun pelajaran Berjalan.
                  </td>
                </tr>
              ) : (
                summary!.distribusi_kelas.map((k) => {
                  const pct =
                    k.kapasitas && k.kapasitas > 0
                      ? Math.min(100, Math.round((k.jumlah_siswa / k.kapasitas) * 100))
                      : totalAktif > 0
                        ? Math.round((k.jumlah_siswa / totalAktif) * 100)
                        : 0;
                  return (
                    <tr key={k.kelas_id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        <Link
                          to={buildSiswaUrl({ kelas_id: k.kelas_id })}
                          className="hover:underline"
                        >
                          {k.nama_rombel}
                        </Link>
                        {!k.aktif && (
                          <span className="ml-2">
                            <Badge variant="neutral">Nonaktif</Badge>
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-700">Tingkat {k.tingkat}</td>
                      <td className="px-5 py-3">
                        <Link
                          to={buildSiswaUrl({ kelas_id: k.kelas_id, jenis_kelamin: 'L' })}
                          className="font-medium text-slate-800 hover:underline"
                        >
                          {k.laki_laki}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <Link
                          to={buildSiswaUrl({ kelas_id: k.kelas_id, jenis_kelamin: 'P' })}
                          className="font-medium text-slate-800 hover:underline"
                        >
                          {k.perempuan}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <Link
                          to={buildSiswaUrl({ kelas_id: k.kelas_id })}
                          className="font-bold text-slate-900 hover:underline"
                        >
                          {k.jumlah_siswa}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-slate-800"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-600">
                            {k.kapasitas
                              ? `${k.jumlah_siswa}/${k.kapasitas}`
                              : `${pct}%`}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Peringatan Data Tidak Lengkap */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Peringatan Data Tidak Lengkap
              </h2>
              <p className="text-xs text-slate-600">
                Siswa aktif yang kosong pada NISN, tanggal lahir, agama, nama ibu, alamat, HP
                orang tua/wali, atau foto.
              </p>
            </div>
            <Link
              to={buildSiswaUrl(
                selectedField
                  ? { kelengkapan: 'tidak_lengkap', field_kurang: selectedField }
                  : { kelengkapan: 'tidak_lengkap' },
              )}
              className="text-xs font-semibold text-slate-800 underline"
            >
              Buka di Daftar Siswa →
            </Link>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedField(undefined);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                !selectedField
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              Semua ({totalTidakLengkap})
            </button>
            {(summary?.ringkasan_tidak_lengkap.per_field ?? []).map((f) => (
              <button
                key={f.field}
                type="button"
                onClick={() => {
                  setSelectedField(f.field);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  selectedField === f.field
                    ? 'border-amber-700 bg-amber-700 text-white'
                    : f.jumlah > 0
                      ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                }`}
              >
                {f.label}: {f.jumlah}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-5 py-3">NIS</th>
                <th className="px-5 py-3">Nama Lengkap</th>
                <th className="px-5 py-3">Kelas</th>
                <th className="px-5 py-3">Field Kosong</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loadingIncomplete ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-slate-500">
                    Memuat daftar data tidak lengkap...
                  </td>
                </tr>
              ) : (incompleteData?.items ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-slate-600">
                    Tidak ada siswa aktif dengan field tersebut yang kosong.
                  </td>
                </tr>
              ) : (
                incompleteData!.items.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold text-slate-900">
                      {s.nis}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      <Link to={`/siswa/${s.id}`} className="hover:underline">
                        {s.nama_lengkap}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                      {s.kelas?.nama_rombel ?? '-'}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {s.field_kurang.map((label) => (
                          <Badge key={label} variant="warning">
                            {label}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <Link
                        to={`/siswa/${s.id}/ubah`}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                      >
                        Lengkapi
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {incompleteData && incompleteData.meta.total_pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <span>
              Halaman <strong>{incompleteData.meta.page}</strong> dari{' '}
              <strong>{incompleteData.meta.total_pages}</strong> ({incompleteData.meta.total}{' '}
              siswa)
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
                disabled={page >= incompleteData.meta.total_pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Pintasan Operasional */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link
          to="/siswa/tambah"
          className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-500"
        >
          <p className="text-sm font-semibold text-slate-900">+ Tambah Siswa Baru</p>
          <p className="mt-1 text-xs text-slate-600">Input satu siswa beserta data orang tua.</p>
        </Link>
        <Link
          to="/impor"
          className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-500"
        >
          <p className="text-sm font-semibold text-slate-900">Impor File Dapodik</p>
          <p className="mt-1 text-xs text-slate-600">
            Unggah Daftar PD (.xlsx/.csv) dengan pratinjau wajib.
          </p>
        </Link>
        {isAdmin ? (
          <Link
            to="/naik-kelas"
            className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-500"
          >
            <p className="text-sm font-semibold text-slate-900">Naik Kelas Massal</p>
            <p className="mt-1 text-xs text-slate-600">
              Pratinjau naik, tinggal, atau lulus antar tahun pelajaran.
            </p>
          </Link>
        ) : (
          <Link
            to="/siswa"
            className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-500"
          >
            <p className="text-sm font-semibold text-slate-900">Cari &amp; Filter Siswa</p>
            <p className="mt-1 text-xs text-slate-600">
              Telusuri data induk siswa, alumni, dan arsip.
            </p>
          </Link>
        )}
      </section>
    </div>
  );
}
