import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/auth.context';

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-slate-900 text-white'
        : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
      <aside className="w-full border-b border-slate-200 bg-white md:min-h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 md:block">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Buku Induk Digital
            </p>
            <p className="text-sm font-bold text-slate-900">Satuan Pendidikan</p>
          </div>
          {user && (
            <span className="inline-flex rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800 md:mt-2">
              Peran: {user.peran}
            </span>
          )}
        </div>

        <nav aria-label="Menu utama" className="flex gap-2 overflow-x-auto p-3 md:flex-col md:gap-1">
          <NavLink to="/" end className={navLinkClass}>
            Beranda
          </NavLink>
          <NavLink to="/ganti-password" className={navLinkClass}>
            Ganti Kata Sandi
          </NavLink>
        </nav>

        <div className="hidden border-t border-slate-200 p-4 md:block">
          <p className="text-xs leading-relaxed text-slate-600">
            Tahap 1 — Fondasi. Menu modul Data Master, Data Siswa, Impor, dan Keluaran akan
            diaktifkan pada tahap berikutnya.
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

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
