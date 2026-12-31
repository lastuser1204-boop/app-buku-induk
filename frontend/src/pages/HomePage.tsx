import { Link } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { useAuth } from '../features/auth/auth.context';

export function HomePage() {
  const { user } = useAuth();

  const waktuAktivitas = user?.last_activity_at
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(user.last_activity_at))
    : '-';

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Selamat datang, {user?.nama}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Fondasi Aplikasi Buku Induk Siswa Digital (Tahap 1) sudah aktif. Halaman ini adalah
          beranda sementara sebelum modul operasional dibangun.
        </p>

        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Nama Pengguna
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">{user?.username}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Peran</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">{user?.peran}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Aktivitas Terakhir (WIB)
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">{waktuAktivitas}</dd>
          </div>
        </dl>
      </section>

      <Alert variant="info">
        <strong>Tahap selanjutnya:</strong> Modul Data Master (profil sekolah, tahun pelajaran,
        kelas/rombel, dan pengguna) akan dibangun pada Tahap 2. Sesi akan berakhir otomatis setelah
        8 jam tidak aktif.
      </Alert>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Tindakan Tersedia Saat Ini</h2>
        <p className="mt-1 text-sm text-slate-600">
          Anda dapat memperbarui kata sandi akun melalui menu{' '}
          <Link to="/ganti-password" className="font-medium text-slate-900 underline">
            Ganti Kata Sandi
          </Link>
          .
        </p>
        {user?.peran === 'Admin' ? (
          <p className="mt-3 text-sm text-slate-700">
            Sebagai <strong>Admin</strong>, pada tahap berikutnya Anda akan mendapat akses penuh ke
            profil sekolah, tahun pelajaran, kelas/rombel, naik kelas massal, manajemen pengguna,
            ekspor cadangan, dan log aktivitas.
          </p>
        ) : (
          <p className="mt-3 text-sm text-slate-700">
            Sebagai <strong>Operator</strong>, pada tahap berikutnya Anda akan mendapat akses ke
            pengelolaan data siswa aktif, unggah foto, mutasi, impor Dapodik, dan cetak Buku Induk.
          </p>
        )}
      </section>
    </div>
  );
}
