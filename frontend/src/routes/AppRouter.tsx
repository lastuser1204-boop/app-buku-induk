import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { AksesDitolakPage } from '../pages/AksesDitolakPage';
import { ArsipRaporPage } from '../pages/ArsipRaporPage';
import { CetakBukuIndukPage } from '../pages/CetakBukuIndukPage';
import { DashboardPage } from '../pages/DashboardPage';
import { EksporCadanganPage } from '../pages/EksporCadanganPage';
import { GantiPasswordPage } from '../pages/GantiPasswordPage';
import { ImporDapodikPage } from '../pages/ImporDapodikPage';
import { KelasPage } from '../pages/KelasPage';
import { LogAktivitasPage } from '../pages/LogAktivitasPage';
import { LoginPage } from '../pages/LoginPage';
import { NaikKelasPage } from '../pages/NaikKelasPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PenggunaPage } from '../pages/PenggunaPage';
import { ProfilSekolahPage } from '../pages/ProfilSekolahPage';
import { SetupAdminPage } from '../pages/SetupAdminPage';
import { SiswaDetailPage } from '../pages/SiswaDetailPage';
import { SiswaFormPage } from '../pages/SiswaFormPage';
import { SiswaFotoPage } from '../pages/SiswaFotoPage';
import { SiswaListPage } from '../pages/SiswaListPage';
import { SiswaMutasiPage } from '../pages/SiswaMutasiPage';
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
              <Route path="/" element={<DashboardPage />} />

              <Route path="/siswa" element={<SiswaListPage />} />
              <Route path="/siswa/tambah" element={<SiswaFormPage mode="create" />} />
              <Route path="/siswa/:id" element={<SiswaDetailPage />} />
              <Route path="/siswa/:id/ubah" element={<SiswaFormPage mode="edit" />} />
              <Route path="/siswa/:id/foto" element={<SiswaFotoPage />} />
              <Route path="/siswa/:id/mutasi" element={<SiswaMutasiPage />} />

              <Route path="/impor" element={<ImporDapodikPage />} />
              <Route path="/rapor" element={<ArsipRaporPage />} />
              <Route path="/cetak" element={<CetakBukuIndukPage />} />

              <Route element={<RoleRoute roles={['Admin']} />}>
                <Route path="/naik-kelas" element={<NaikKelasPage />} />
                <Route path="/profil-sekolah" element={<ProfilSekolahPage />} />
                <Route path="/tahun-pelajaran" element={<TahunPelajaranPage />} />
                <Route path="/kelas" element={<KelasPage />} />
                <Route path="/pengguna" element={<PenggunaPage />} />
                <Route path="/ekspor" element={<EksporCadanganPage />} />
                <Route path="/log-aktivitas" element={<LogAktivitasPage />} />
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
