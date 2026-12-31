import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { AksesDitolakPage } from '../pages/AksesDitolakPage';
import { GantiPasswordPage } from '../pages/GantiPasswordPage';
import { HomePage } from '../pages/HomePage';
import { KelasPage } from '../pages/KelasPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PenggunaPage } from '../pages/PenggunaPage';
import { ProfilSekolahPage } from '../pages/ProfilSekolahPage';
import { SetupAdminPage } from '../pages/SetupAdminPage';
import { TahunPelajaranPage } from '../pages/TahunPelajaranPage';
import { useAuth } from '../features/auth/auth.context';
import {
  ProtectedRoute,
  PublicAuthRoute,
  RoleRoute,
  SetupCheckGate,
  SetupOnlyRoute,
} from './RouteGuards';

function GantiPasswordWrapper() {
  const { user } = useAuth();
  if (user?.wajib_ganti_password) {
    return <GantiPasswordPage />;
  }
  return <AppLayout />;
}

export function AppRouter() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <SetupCheckGate>
        <Routes>
          <Route
            path="/setup"
            element={
              <SetupOnlyRoute>
                <SetupAdminPage />
              </SetupOnlyRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicAuthRoute>
                <LoginPage />
              </PublicAuthRoute>
            }
          />

          <Route element={<ProtectedRoute allowWajibGanti />}>
            <Route path="/ganti-password" element={<GantiPasswordWrapper />}>
              <Route index element={<GantiPasswordPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomePage />} />

              <Route element={<RoleRoute roles={['Admin']} />}>
                <Route path="/profil-sekolah" element={<ProfilSekolahPage />} />
                <Route path="/tahun-pelajaran" element={<TahunPelajaranPage />} />
                <Route path="/kelas" element={<KelasPage />} />
                <Route path="/pengguna" element={<PenggunaPage />} />
              </Route>

              <Route path="/akses-ditolak" element={<AksesDitolakPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SetupCheckGate>
    </BrowserRouter>
  );
}
