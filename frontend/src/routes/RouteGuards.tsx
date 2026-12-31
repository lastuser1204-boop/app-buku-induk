import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { LoadingScreen } from '../components/LoadingScreen';
import { useAuth } from '../features/auth/auth.context';
import type { PeranPengguna } from '../features/auth/auth.types';

export function SetupCheckGate({ children }: { children: ReactNode }) {
  const { adminAwalDibuat, setupLoading, setupError, refetchSetup } = useAuth();

  if (setupLoading) {
    return <LoadingScreen message="Memeriksa status instalasi..." />;
  }

  if (setupError || adminAwalDibuat === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <div className="w-full max-w-md space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <Alert variant="error">
            Tidak dapat memeriksa status instalasi dari server backend. Pastikan PostgreSQL dan
            server backend sudah berjalan.
          </Alert>
          <Button variant="secondary" onClick={() => void refetchSetup()} className="w-full">
            Coba Lagi
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function SetupOnlyRoute({ children }: { children: ReactNode }) {
  const { adminAwalDibuat } = useAuth();
  if (adminAwalDibuat) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function PublicAuthRoute({ children }: { children: ReactNode }) {
  const { adminAwalDibuat, user, authLoading } = useAuth();

  if (!adminAwalDibuat) {
    return <Navigate to="/setup" replace />;
  }
  if (authLoading) {
    return <LoadingScreen message="Memeriksa sesi login..." />;
  }
  if (user) {
    return <Navigate to={user.wajib_ganti_password ? '/ganti-password' : '/'} replace />;
  }
  return <>{children}</>;
}

export function ProtectedRoute({ allowWajibGanti = false }: { allowWajibGanti?: boolean }) {
  const { adminAwalDibuat, user, authLoading } = useAuth();
  const location = useLocation();

  if (!adminAwalDibuat) {
    return <Navigate to="/setup" replace />;
  }
  if (authLoading) {
    return <LoadingScreen message="Memeriksa sesi login..." />;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (user.wajib_ganti_password && !allowWajibGanti) {
    return <Navigate to="/ganti-password" replace />;
  }
  return <Outlet />;
}

export function RoleRoute({ roles }: { roles: PeranPengguna[] }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.peran)) {
    return <Navigate to="/akses-ditolak" replace />;
  }
  return <Outlet />;
}
