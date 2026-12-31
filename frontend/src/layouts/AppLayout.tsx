import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  ArrowUpCircle,
  BookOpen,
  Building2,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  History,
  Home,
  KeyRound,
  LogOut,
  Menu,
  Printer,
  School,
  Search,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { getDashboardSummary } from '../api/dashboard.api';
import { getSekolah } from '../api/sekolah.api';
import { useAuth } from '../features/auth/auth.context';

function getInitials(name?: string) {
  if (!name?.trim()) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    siswa: true,
    master: true,
    audit: true,
    akun: false,
  });

  const isAdmin = user?.peran === 'Admin';
  const enabledData = Boolean(user && !user.wajib_ganti_password);

  const { data: sekolah } = useQuery({
    queryKey: ['sekolah'],
    queryFn: getSekolah,
    enabled: enabledData,
    staleTime: 60_000,
  });

  const { data: dashboardSummary } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: getDashboardSummary,
    enabled: enabledData,
    staleTime: 60_000,
  });

  const jumlahTidakLengkap = dashboardSummary?.ringkasan_tidak_lengkap.total_tidak_lengkap ?? 0;

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (q) {
      navigate(`/siswa?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/siswa');
    }
    setMobileOpen(false);
  };

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const closeMobile = () => setMobileOpen(false);

  const renderNavLink = (
    to: string,
    label: string,
    icon: ReactNode,
    options?: { end?: boolean; badge?: number; badgeColor?: string; indent?: boolean },
  ) => (
    <NavLink
      to={to}
      end={options?.end}
      onClick={closeMobile}
      className={({ isActive }) =>
        `group flex items-center justify-between gap-2 transition-colors ${
          options?.indent ? 'py-2 pl-9 pr-4 text-[13px]' : 'px-4 py-2.5 text-sm'
        } ${
          isActive
            ? 'bg-brand-mint font-semibold text-white'
            : options?.indent
              ? 'bg-brand-light/20 text-white/90 hover:bg-brand-light/35 hover:text-white'
              : 'text-white/90 hover:bg-brand-dark/60 hover:text-white'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="flex min-w-0 items-center gap-3">
            <span className="shrink-0 opacity-95">{icon}</span>
            <span className="truncate">{label}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {typeof options?.badge === 'number' && options.badge > 0 && (
              <span
                className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none text-white ${
                  options.badgeColor ?? 'bg-red-500'
                }`}
              >
                {options.badge > 99 ? '99+' : options.badge}
              </span>
            )}
            {isActive && !options?.indent && <ChevronRight className="h-4 w-4 text-white/90" />}
          </span>
        </>
      )}
    </NavLink>
  );

  const renderGroupHeader = (key: string, label: string, icon: ReactNode, isActiveGroup = false) => {
    const isOpen = openGroups[key];
    return (
      <button
        type="button"
        onClick={() => toggleGroup(key)}
        className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ${
          isActiveGroup
            ? 'bg-brand-dark text-white'
            : 'text-white/95 hover:bg-brand-dark/60 hover:text-white'
        }`}
      >
        <span className="flex items-center gap-3">
          <span className="shrink-0 opacity-95">{icon}</span>
          <span className="font-medium">{label}</span>
        </span>
        {isOpen ? (
          <ChevronDown className="h-4 w-4 opacity-80" />
        ) : (
          <ChevronRight className="h-4 w-4 opacity-80" />
        )}
      </button>
    );
  };

  const isSiswaActive =
    location.pathname.startsWith('/siswa') ||
    location.pathname.startsWith('/rapor') ||
    location.pathname.startsWith('/impor') ||
    location.pathname.startsWith('/cetak');
  const isMasterActive =
    location.pathname.startsWith('/naik-kelas') ||
    location.pathname.startsWith('/profil-sekolah') ||
    location.pathname.startsWith('/tahun-pelajaran') ||
    location.pathname.startsWith('/kelas') ||
    location.pathname.startsWith('/pengguna');
  const isAuditActive =
    location.pathname.startsWith('/ekspor') || location.pathname.startsWith('/log-aktivitas');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-brand text-white">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between bg-[#009688] px-4">
        <NavLink
          to="/"
          onClick={closeMobile}
          className="flex min-w-0 items-center gap-2.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-white/15">
            <BookOpen className="h-5 w-5 text-white" />
          </span>
          <span className="truncate font-display text-2xl tracking-wider text-white">
            BUKU INDUK
          </span>
        </NavLink>
        <button
          type="button"
          onClick={closeMobile}
          className="rounded-sm p-1 text-white/80 hover:bg-white/10 hover:text-white md:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* User Profile Panel */}
      <div className="shrink-0 bg-navy px-4 py-5">
        <div className="flex items-center gap-3">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white bg-brand-light font-display text-2xl tracking-wide text-white shadow-sm">
            {getInitials(user?.nama)}
            <span
              className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-navy bg-kpi-green"
              title="Aktif"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-xl leading-tight tracking-wide text-white">
              {user?.nama ?? 'Pengguna'}
            </p>
            <p className="truncate text-xs text-white/75">{user?.peran ?? 'Operator'}</p>
            <p className="mt-0.5 truncate text-[11px] text-kpi-teal">
              {sekolah?.nama?.trim() ? sekolah.nama : 'Satuan Pendidikan'}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Menu utama"
        className="sidebar-scroll flex-1 overflow-y-auto py-3"
      >
        <div className="space-y-0.5">
          {renderNavLink('/', 'Dashboard', <Home className="h-4 w-4" />, { end: true })}

          <div className="pt-1">
            {renderGroupHeader('siswa', 'Data Siswa', <Users className="h-4 w-4" />, isSiswaActive)}
            {openGroups.siswa && (
              <div className="space-y-0.5">
                {renderNavLink('/siswa', 'Daftar Siswa', <Users className="h-3.5 w-3.5" />, {
                  indent: true,
                  badge: jumlahTidakLengkap,
                  badgeColor: 'bg-kpi-orange',
                })}
                {renderNavLink(
                  '/rapor',
                  'Arsip Rapor (PDF)',
                  <FileText className="h-3.5 w-3.5" />,
                  { indent: true },
                )}
                {renderNavLink(
                  '/impor',
                  'Impor Dapodik',
                  <FileSpreadsheet className="h-3.5 w-3.5" />,
                  { indent: true },
                )}
                {renderNavLink(
                  '/cetak',
                  'Cetak Buku Induk',
                  <Printer className="h-3.5 w-3.5" />,
                  { indent: true },
                )}
              </div>
            )}
          </div>

          {isAdmin && (
            <>
              <div className="pt-1">
                {renderGroupHeader(
                  'master',
                  'Data Master',
                  <School className="h-4 w-4" />,
                  isMasterActive,
                )}
                {openGroups.master && (
                  <div className="space-y-0.5">
                    {renderNavLink(
                      '/naik-kelas',
                      'Naik Kelas',
                      <ArrowUpCircle className="h-3.5 w-3.5" />,
                      { indent: true },
                    )}
                    {renderNavLink(
                      '/profil-sekolah',
                      'Profil Sekolah',
                      <Building2 className="h-3.5 w-3.5" />,
                      { indent: true },
                    )}
                    {renderNavLink(
                      '/tahun-pelajaran',
                      'Tahun Pelajaran',
                      <CalendarRange className="h-3.5 w-3.5" />,
                      { indent: true },
                    )}
                    {renderNavLink(
                      '/kelas',
                      'Kelas / Rombel',
                      <Archive className="h-3.5 w-3.5" />,
                      { indent: true },
                    )}
                    {renderNavLink(
                      '/pengguna',
                      'Pengguna',
                      <UserCog className="h-3.5 w-3.5" />,
                      { indent: true },
                    )}
                  </div>
                )}
              </div>

              <div className="pt-1">
                {renderGroupHeader(
                  'audit',
                  'Arsip & Audit',
                  <History className="h-4 w-4" />,
                  isAuditActive,
                )}
                {openGroups.audit && (
                  <div className="space-y-0.5">
                    {renderNavLink(
                      '/ekspor',
                      'Ekspor Cadangan',
                      <DatabaseBackup className="h-3.5 w-3.5" />,
                      { indent: true },
                    )}
                    {renderNavLink(
                      '/log-aktivitas',
                      'Log Aktivitas',
                      <History className="h-3.5 w-3.5" />,
                      { indent: true },
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          <div className="pt-1">
            {renderGroupHeader(
              'akun',
              'Pengaturan',
              <Settings className="h-4 w-4" />,
              location.pathname.startsWith('/ganti-password'),
            )}
            {openGroups.akun && (
              <div className="space-y-0.5">
                {renderNavLink(
                  '/ganti-password',
                  'Ganti Kata Sandi',
                  <KeyRound className="h-3.5 w-3.5" />,
                  { indent: true },
                )}
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Sidebar Footer */}
      <div className="shrink-0 border-t border-white/15 bg-brand-dark/50 px-4 py-3">
        <p className="text-[11px] leading-relaxed text-white/75">
          Buku Induk Digital · Sistem Administrasi &amp; Arsip Peserta Didik.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-navy">
      {/* Desktop Sidebar */}
      {!sidebarHidden && (
        <aside className="hidden w-64 shrink-0 md:block md:sticky md:top-0 md:h-screen">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-navy-dark/60"
            onClick={closeMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[85vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Right Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 shadow-sm sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {/* Mobile Toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-sm p-1.5 text-navy hover:bg-slate-100 md:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-6 w-6" />
            </button>
            {/* Desktop Toggle */}
            <button
              type="button"
              onClick={() => setSidebarHidden((prev) => !prev)}
              className="hidden rounded-sm p-1.5 text-navy hover:bg-slate-100 md:inline-flex"
              aria-label="Tampilkan atau sembunyikan sidebar"
              title="Toggle Sidebar"
            >
              <Menu className="h-6 w-6" />
            </button>

            {/* Quick Search */}
            <form
              onSubmit={handleSearch}
              className="relative flex w-full max-w-md items-center"
            >
              <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="CARI SISWA (NAMA / NIS / NISN)..."
                aria-label="Cari siswa"
                className="w-full rounded-sm border border-transparent bg-slate-100/80 py-1.5 pl-9 pr-3 text-xs tracking-wide text-navy placeholder:text-slate-400 transition-colors focus:border-brand focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2.5 border-r border-slate-200 pr-3 sm:flex">
              <div className="text-right">
                <p className="max-w-[160px] truncate text-xs font-semibold uppercase tracking-wide text-navy">
                  {user?.nama}
                </p>
                <p className="text-[11px] text-slate-500">
                  @{user?.username} · {user?.peran}
                </p>
              </div>
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 font-display text-sm text-navy">
                {getInitials(user?.nama)}
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-kpi-green" />
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-sm border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-red-400 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
