import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  CalendarRange,
  ChevronRight,
  FileSpreadsheet,
  Printer,
  UserPlus,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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

const BAR_COLORS = ['#26A69A', '#F5A623', '#008675', '#2C3E50', '#7CB342', '#E09214'];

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
      <div className="flat-card p-10 text-center text-sm text-slate-600">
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
  const totalLengkap = Math.max(0, totalAktif - totalTidakLengkap);
  const persenLengkap = totalAktif > 0 ? Math.round((totalLengkap / totalAktif) * 100) : 0;
  const jumlahSiswaBaru = summary?.jumlah_siswa_baru ?? 0;
  const jumlahArsip = summary?.jumlah_arsip ?? 0;

  const barChartData = (summary?.distribusi_kelas ?? []).map((k) => ({
    name: k.nama_rombel,
    siswa: k.jumlah_siswa,
    laki: k.laki_laki,
    perempuan: k.perempuan,
    kelasId: k.kelas_id,
  }));

  const donutData =
    totalAktif > 0
      ? [
          { name: 'Data Lengkap', value: totalLengkap, color: '#7CB342' },
          { name: 'Belum Lengkap', value: totalTidakLengkap, color: '#F5A623' },
        ]
      : [{ name: 'Belum Ada Data', value: 1, color: '#D9D9D9' }];

  return (
    <div className="space-y-5">
      {/* Page Title & Subtitle Strip */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-4xl leading-none tracking-wider text-navy">
            DASHBOARD
          </h1>
          <div className="flex items-center gap-2">
            {tp ? (
              <Badge variant="success">Tahun Berjalan: {tp.nama}</Badge>
            ) : (
              <Badge variant="warning">Belum ada Tahun Berjalan</Badge>
            )}
          </div>
        </div>
        <div className="mt-1.5 flex items-center justify-between bg-strip px-3 py-1.5 text-sm text-navy">
          <span>
            Selamat datang di Dashboard Operasional Buku Induk Digital. Klik kartu atau angka
            untuk membuka daftar siswa terfilter.
          </span>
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

      {/* Row 1: 3 Flat KPI Cards + Quick Action Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        {/* Green KPI: Siswa Aktif */}
        <Link
          to={buildSiswaUrl({})}
          className="group overflow-hidden rounded-sm bg-kpi-green text-white shadow-sm transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between bg-kpi-green-dark px-4 py-2">
            <span className="text-sm font-semibold tracking-wide">Siswa Aktif</span>
            <Users className="h-4 w-4 opacity-90" />
          </div>
          <div className="flex flex-col items-center justify-center px-4 py-7">
            <div className="flex items-center gap-2">
              <span className="font-display text-5xl leading-none tracking-wide">
                {totalAktif.toLocaleString('id-ID')}
              </span>
              <ArrowUpRight className="h-6 w-6 opacity-90 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="mt-2 text-xs text-white/90">
              L: {jumlahL} · P: {jumlahP} {tp ? `· TP ${tp.nama}` : ''}
            </span>
          </div>
        </Link>

        {/* Orange KPI: Data Belum Lengkap */}
        <Link
          to={buildSiswaUrl({ kelengkapan: 'tidak_lengkap' })}
          className="group overflow-hidden rounded-sm bg-kpi-orange text-white shadow-sm transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between bg-kpi-orange-dark px-4 py-2">
            <span className="text-sm font-semibold tracking-wide">Data Belum Lengkap</span>
            <AlertTriangle className="h-4 w-4 opacity-90" />
          </div>
          <div className="flex flex-col items-center justify-center px-4 py-7">
            <div className="flex items-center gap-2">
              <span className="font-display text-5xl leading-none tracking-wide">
                {totalTidakLengkap.toLocaleString('id-ID')}
              </span>
              <ArrowUpRight className="h-6 w-6 opacity-90 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="mt-2 text-xs text-white/90">
              {totalTidakLengkap > 0 ? 'Perlu dilengkapi segera' : 'Seluruh data siswa lengkap'}
            </span>
          </div>
        </Link>

        {/* Teal KPI: Siswa Baru */}
        <Link
          to={buildSiswaUrl({ siswa_baru: 'true' })}
          className="group overflow-hidden rounded-sm bg-kpi-teal text-white shadow-sm transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between bg-kpi-teal-dark px-4 py-2">
            <span className="text-sm font-semibold tracking-wide">Siswa Baru Tahun Ini</span>
            <UserPlus className="h-4 w-4 opacity-90" />
          </div>
          <div className="flex flex-col items-center justify-center px-4 py-7">
            <div className="flex items-center gap-2">
              <span className="font-display text-5xl leading-none tracking-wide">
                {jumlahSiswaBaru.toLocaleString('id-ID')}
              </span>
              <ArrowUpRight className="h-6 w-6 opacity-90 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="mt-2 text-xs text-white/90">Termasuk mutasi masuk</span>
          </div>
        </Link>

        {/* Quick Action Icon Strip (Navy) */}
        <div className="flex flex-row justify-between gap-1 lg:w-14 lg:flex-col">
          <Link
            to="/siswa/tambah"
            title="Tambah Siswa Baru"
            aria-label="Tambah Siswa Baru"
            className="flex flex-1 items-center justify-center rounded-sm bg-navy py-3 text-white transition-colors hover:bg-brand lg:py-0"
          >
            <UserPlus className="h-5 w-5" />
          </Link>
          <Link
            to="/impor"
            title="Impor File Dapodik"
            aria-label="Impor File Dapodik"
            className="flex flex-1 items-center justify-center rounded-sm bg-navy py-3 text-white transition-colors hover:bg-brand lg:py-0"
          >
            <FileSpreadsheet className="h-5 w-5" />
          </Link>
          <Link
            to="/cetak"
            title="Cetak Buku Induk"
            aria-label="Cetak Buku Induk"
            className="flex flex-1 items-center justify-center rounded-sm bg-navy py-3 text-white transition-colors hover:bg-brand lg:py-0"
          >
            <Printer className="h-5 w-5" />
          </Link>
        </div>
      </section>

      {/* Row 2: Bar Chart + Donut Chart */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Bar Chart: Distribusi per Kelas */}
        <div className="flex flex-col lg:col-span-7">
          <Link to="/kelas" className="flat-strip-header hover:bg-slate-300/80 transition-colors">
            <span>DISTRIBUSI SISWA PER KELAS</span>
            <ChevronRight className="h-4 w-4 text-navy" />
          </Link>
          <div className="flat-card flex-1 p-4">
            {barChartData.length === 0 ? (
              <div className="flex h-60 items-center justify-center text-sm text-slate-500">
                Belum ada kelas aktif pada tahun pelajaran Berjalan.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={barChartData}
                    margin={{ top: 10, right: 12, left: -16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#2C3E50', fontSize: 12 }}
                      axisLine={{ stroke: '#D1D5DB' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={{
                        backgroundColor: '#2C3E50',
                        border: 'none',
                        borderRadius: '2px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                      formatter={(value: unknown) => [`${value} siswa`, 'Total Aktif']}
                    />
                    <Bar dataKey="siswa" radius={[2, 2, 0, 0]} maxBarSize={42}>
                      {barChartData.map((entry, idx) => (
                        <Cell
                          key={entry.kelasId}
                          fill={BAR_COLORS[idx % BAR_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Donut Chart: Kelengkapan Data */}
        <div className="flex flex-col lg:col-span-5">
          <div className="flat-strip-header">
            <span>KELENGKAPAN DATA SISWA</span>
            <ChevronRight className="h-4 w-4 text-navy" />
          </div>
          <div className="flat-card flex flex-1 flex-col justify-between p-4">
            <div className="flex flex-1 flex-col items-center gap-4 sm:flex-row">
              <div className="space-y-2.5 text-xs sm:w-1/2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-navy">
                    <span className="h-2.5 w-2.5 rounded-none bg-kpi-green" />
                    Data Lengkap
                  </span>
                  <span className="font-semibold text-navy">{totalLengkap}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-navy">
                    <span className="h-2.5 w-2.5 rounded-none bg-kpi-orange" />
                    Belum Lengkap
                  </span>
                  <span className="font-semibold text-navy">{totalTidakLengkap}</span>
                </div>
                <div className="border-t border-slate-200 pt-2" />
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-navy">
                    <span className="h-2.5 w-2.5 rounded-none bg-brand" />
                    Laki-laki
                  </span>
                  <Link
                    to={buildSiswaUrl({ jenis_kelamin: 'L' })}
                    className="font-semibold text-brand hover:underline"
                  >
                    {jumlahL}
                  </Link>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-navy">
                    <span className="h-2.5 w-2.5 rounded-none bg-navy" />
                    Perempuan
                  </span>
                  <Link
                    to={buildSiswaUrl({ jenis_kelamin: 'P' })}
                    className="font-semibold text-navy hover:underline"
                  >
                    {jumlahP}
                  </Link>
                </div>
              </div>

              <div className="relative h-44 w-44 shrink-0 sm:mx-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={76}
                      strokeWidth={0}
                      startAngle={90}
                      endAngle={-270}
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#2C3E50',
                        border: 'none',
                        borderRadius: '2px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-4xl leading-none text-kpi-green-dark">
                    {persenLengkap}%
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Lengkap
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              Dihitung dari kelengkapan NISN, tanggal lahir, agama, nama ibu, alamat, HP orang tua,
              dan foto siswa aktif.
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: Ringkasan Report + Tabel Siswa Tidak Lengkap */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Report Panel: Ringkasan Field Kurang */}
        <div className="flex flex-col lg:col-span-4">
          <div className="flat-strip-header">
            <span>RINGKASAN FIELD KURANG</span>
          </div>
          <div className="flat-card flex flex-1 flex-col justify-between">
            <div className="divide-y divide-slate-100">
              <button
                type="button"
                onClick={() => {
                  setSelectedField(undefined);
                  setPage(1);
                }}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ${
                  !selectedField ? 'bg-brand-soft font-semibold text-brand-darker' : 'hover:bg-slate-50'
                }`}
              >
                <span>Semua Field Kosong</span>
                <span className="font-display text-xl text-navy">{totalTidakLengkap}</span>
              </button>
              {(summary?.ringkasan_tidak_lengkap.per_field ?? []).map((f) => {
                const isSelected = selectedField === f.field;
                return (
                  <button
                    key={f.field}
                    type="button"
                    onClick={() => {
                      setSelectedField(f.field);
                      setPage(1);
                    }}
                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ${
                      isSelected
                        ? 'bg-kpi-orange/15 font-semibold text-[#7a4b00]'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={
                        f.jumlah > 0 ? 'font-medium text-kpi-orange-dark' : 'text-slate-600'
                      }
                    >
                      {f.label}
                    </span>
                    <span
                      className={`font-display text-xl ${
                        f.jumlah > 0 ? 'text-kpi-orange-dark' : 'text-kpi-green-dark'
                      }`}
                    >
                      {f.jumlah}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-3">
              <Link to="/siswa/tambah">
                <Button variant="primary" className="w-full text-xs">
                  TAMBAH SISWA
                </Button>
              </Link>
              <Link to="/impor">
                <Button variant="accent" className="w-full text-xs">
                  IMPOR DAPODIK
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Table Panel: Daftar Siswa Belum Lengkap */}
        <div className="flex flex-col lg:col-span-8">
          <div className="flat-strip-header">
            <span>
              DAFTAR SISWA BELUM LENGKAP
              {selectedField ? ` · FILTER AKTIF` : ''}
            </span>
            <Link
              to={buildSiswaUrl(
                selectedField
                  ? { kelengkapan: 'tidak_lengkap', field_kurang: selectedField }
                  : { kelengkapan: 'tidak_lengkap' },
              )}
              className="flex items-center gap-1 font-sans text-xs font-semibold text-brand-darker hover:underline"
            >
              <span>Buka Semua</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="flat-card flex flex-1 flex-col justify-between overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">NIS</th>
                    <th className="px-4 py-2.5">Nama Lengkap</th>
                    <th className="px-4 py-2.5">Kelas</th>
                    <th className="px-4 py-2.5">Field Kosong</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingIncomplete ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        Memuat daftar data tidak lengkap...
                      </td>
                    </tr>
                  ) : (incompleteData?.items ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-600">
                        Tidak ada siswa aktif dengan field tersebut yang kosong.
                      </td>
                    </tr>
                  ) : (
                    incompleteData!.items.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold text-navy">
                          {s.nis}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-navy">
                          <Link to={`/siswa/${s.id}`} className="hover:text-brand hover:underline">
                            {s.nama_lengkap}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                          {s.kelas?.nama_rombel ?? '-'}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {s.field_kurang.map((label) => (
                              <Badge key={label} variant="warning">
                                {label}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <Link
                            to={`/siswa/${s.id}/ubah`}
                            className="inline-flex rounded-sm bg-brand px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-brand-dark"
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
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                <span>
                  Halaman <strong>{incompleteData.meta.page}</strong> dari{' '}
                  <strong>{incompleteData.meta.total_pages}</strong> ({incompleteData.meta.total}{' '}
                  siswa)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    className="px-2.5 py-1 text-xs"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    variant="secondary"
                    className="px-2.5 py-1 text-xs"
                    disabled={page >= incompleteData.meta.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Row 4: Info Cards + Bottom Archive Banner Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          to={isAdmin ? '/tahun-pelajaran' : '/siswa'}
          className="flat-card flex items-center gap-3 p-4 transition-colors hover:border-brand"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-navy text-white">
            <CalendarRange className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg leading-tight text-navy">
              {tp ? `TP ${tp.nama}` : 'Tahun Pelajaran'}
            </p>
            <p className="truncate text-xs text-slate-500">
              {tp?.tanggal_mulai && tp?.tanggal_selesai
                ? `${tp.tanggal_mulai} s.d. ${tp.tanggal_selesai}`
                : 'Kelola tahun pelajaran aktif'}
            </p>
          </div>
        </Link>

        <Link
          to={isAdmin ? '/naik-kelas' : '/rapor'}
          className="flat-card flex items-center gap-3 p-4 transition-colors hover:border-brand"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-brand text-white">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg leading-tight text-navy">
              {isAdmin ? 'Naik Kelas Massal' : 'Arsip Rapor PDF'}
            </p>
            <p className="truncate text-xs text-slate-500">
              {isAdmin
                ? 'Pratinjau naik, tinggal, atau lulus'
                : 'Kelola dokumen rapor peserta didik'}
            </p>
          </div>
        </Link>

        <Link
          to="/siswa?arsip=true&status=semua&tahun_pelajaran_id=semua"
          className="flat-card flex items-center gap-3 p-4 transition-colors hover:border-brand"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-kpi-green text-white">
            <Archive className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg leading-tight text-navy">
              {jumlahArsip} Siswa Arsip
            </p>
            <p className="truncate text-xs text-slate-500">
              Tidak termasuk dalam hitungan aktif
            </p>
          </div>
        </Link>
      </section>

      {/* Bottom Orange Notice Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm bg-kpi-orange px-4 py-2 text-xs font-medium text-white shadow-sm">
        <span>
          Catatan: Siswa berstatus arsip ({jumlahArsip} siswa) tidak masuk hitungan dashboard aktif.
        </span>
        <Link
          to="/siswa?arsip=true&status=semua&tahun_pelajaran_id=semua"
          className="font-semibold underline hover:text-white/90"
        >
          Lihat Data Arsip →
        </Link>
      </div>
    </div>
  );
}
