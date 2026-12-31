import { useQuery } from '@tanstack/react-query';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { getSekolah } from '../api/sekolah.api';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/auth.context';

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const { data: sekolah } = useQuery({
    queryKey: ['sekolah'],
    queryFn: getSekolah,
    enabled: Boolean(user && !user.wajib_ganti_password),
    staleTime: 60_000,
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `block whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-slate-900 text-white'
        : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900'
    }`;

  const isAdmin = user?.peran === 'Admin';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
      <aside className="w-full border-b border-slate-200 bg-white md:min-h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 md:block">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Buku Induk Digital
            </p>
            <p className="truncate text-sm font-bold text-slate-900">
              {sekolah?.nama?.trim() ? sekolah.nama : 'Satuan Pendidikan'}
            </p>
          </div>
          {user && (
            <span className="inline-flex rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800 md:mt-2">
              Peran: {user.peran}
            </span>
          )}
        </div>

        <nav aria-label="Menu utama" className="flex gap-2 overflow-x-auto p-3 md:flex-col md:gap-1">
          <NavLink to="/" end className={navLinkClass}>
            Dashboard
          </NavLink>

          <p className="hidden px-3 pt-3 text-xs font-semibold uppercase tracking-wider text-slate-500 md:block">
            Data Siswa
          </p>
          <NavLink to="/siswa" className={navLinkClass}>
            Daftar Siswa
          </NavLink>
          <NavLink to="/rapor" className={navLinkClass}>
            Arsip Rapor (PDF)
          </NavLink>
          <NavLink to="/impor" className={navLinkClass}>
            Impor Dapodik
          </NavLink>
          <NavLink to="/cetak" className={navLinkClass}>
            Cetak Buku Induk
          </NavLink>

          {isAdmin && (
            <>
              <NavLink to="/naik-kelas" className={navLinkClass}>
                Naik Kelas
              </NavLink>
              <p className="hidden px-3 pt-3 text-xs font-semibold uppercase tracking-wider text-slate-500 md:block">
                Data Master
              </p>
              <NavLink to="/profil-sekolah" className={navLinkClass}>
                Profil Sekolah
              </NavLink>
              <NavLink to="/tahun-pelajaran" className={navLinkClass}>
                Tahun Pelajaran
              </NavLink>
              <NavLink to="/kelas" className={navLinkClass}>
                Kelas / Rombel
              </NavLink>
              <NavLink to="/pengguna" className={navLinkClass}>
                Pengguna
              </NavLink>
              <p className="hidden px-3 pt-3 text-xs font-semibold uppercase tracking-wider text-slate-500 md:block">
                Arsip &amp; Audit
              </p>
              <NavLink to="/ekspor" className={navLinkClass}>
                Ekspor Cadangan
              </NavLink>
              <NavLink to="/log-aktivitas" className={navLinkClass}>
                Log Aktivitas
              </NavLink>
            </>
          )}

          <p className="hidden px-3 pt-3 text-xs font-semibold uppercase tracking-wider text-slate-500 md:block">
            Akun
          </p>
          <NavLink to="/ganti-password" className={navLinkClass}>
            Ganti Kata Sandi
          </NavLink>
        </nav>

        <div className="hidden border-t border-slate-200 p-4 md:block">
          <p className="text-xs leading-relaxed text-slate-600">
            Versi awal fungsional lengkap (Tahap 1–5): Fondasi, Data Master, Data Siswa,
            Operasional, Cetak PDF, Ekspor Cadangan, dan Log Aktivitas.
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{user?.nama}</p>
            <p className="text-xs text-slate-600">
              @{user?.username} · {user?.peran}
            </p>
          </div>
          <Button variant="secondary" onClick={handleLogout}>
            Keluar
          </Button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
