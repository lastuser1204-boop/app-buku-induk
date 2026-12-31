import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getSekolah } from '../api/sekolah.api';
import { getTahunPelajaranList } from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { useAuth } from '../features/auth/auth.context';
import { formatWaktuIndonesia } from '../utils/date';

export function HomePage() {
  const { user } = useAuth();
  const isAdmin = user?.peran === 'Admin';

  const { data: sekolah } = useQuery({
    queryKey: ['sekolah'],
    queryFn: getSekolah,
  });

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const tahunBerjalan = tahunData?.items.find((t) => t.status === 'Berjalan') ?? null;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Selamat datang, {user?.nama}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Modul Data Master (Tahap 2) dan Data Siswa (Tahap 3) sudah aktif. Halaman ini adalah
          ringkasan sementara sebelum Dashboard angka operasional dibangun pada Tahap 4.
        </p>

        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Nama Pengguna
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              @{user?.username} ({user?.peran})
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Sekolah &amp; Tahun Berjalan
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {sekolah?.nama?.trim() ? sekolah.nama : 'Profil belum dilengkapi'}
              <span className="ml-2">
                {tahunBerjalan ? (
                  <Badge variant="success">TP {tahunBerjalan.nama}</Badge>
                ) : (
                  <Badge variant="warning">Belum ada Tahun Berjalan</Badge>
                )}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Aktivitas Terakhir
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {formatWaktuIndonesia(user?.last_activity_at)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Pengelolaan Data Siswa</h2>
        <p className="mt-1 text-sm text-slate-600">
          Kelola data induk peserta didik harian, unggah pasfoto, catat mutasi/status, dan lihat
          riwayat kronologis.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            to="/siswa"
            className="rounded-md border border-slate-200 p-4 transition-colors hover:border-slate-400 hover:bg-slate-50"
          >
            <p className="text-sm font-semibold text-slate-900">Daftar Siswa</p>
            <p className="mt-1 text-xs text-slate-600">
              Cari, filter per tahun/kelas/status/kelengkapan/arsip, serta buka detail &amp; riwayat.
            </p>
          </Link>
          <Link
            to="/siswa/tambah"
            className="rounded-md border border-slate-200 p-4 transition-colors hover:border-slate-400 hover:bg-slate-50"
          >
            <p className="text-sm font-semibold text-slate-900">Tambah Siswa Baru</p>
            <p className="mt-1 text-xs text-slate-600">
              Catat identitas, alamat, orang tua/wali, data masuk, dan penempatan kelas.
            </p>
          </Link>
        </div>
      </section>

      {isAdmin ? (
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Pengaturan Data Master (Admin)</h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola identitas sekolah, tahun pelajaran, kelas/rombel, dan akun Operator:
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              to="/profil-sekolah"
              className="rounded-md border border-slate-200 p-4 transition-colors hover:border-slate-400 hover:bg-slate-50"
            >
              <p className="text-sm font-semibold text-slate-900">Profil Sekolah</p>
              <p className="mt-1 text-xs text-slate-600">
                Identitas sekolah, kepala sekolah, dan logo untuk cetakan Buku Induk.
              </p>
            </Link>
            <Link
              to="/tahun-pelajaran"
              className="rounded-md border border-slate-200 p-4 transition-colors hover:border-slate-400 hover:bg-slate-50"
            >
              <p className="text-sm font-semibold text-slate-900">Tahun Pelajaran</p>
              <p className="mt-1 text-xs text-slate-600">
                Tetapkan satu tahun Berjalan serta kelola status Persiapan, Aktif-koreksi, dan
                Ditutup.
              </p>
            </Link>
            <Link
              to="/kelas"
              className="rounded-md border border-slate-200 p-4 transition-colors hover:border-slate-400 hover:bg-slate-50"
            >
              <p className="text-sm font-semibold text-slate-900">Kelas / Rombel</p>
              <p className="mt-1 text-xs text-slate-600">
                Buat dan kelola rombongan belajar per tahun pelajaran.
              </p>
            </Link>
            <Link
              to="/pengguna"
              className="rounded-md border border-slate-200 p-4 transition-colors hover:border-slate-400 hover:bg-slate-50"
            >
              <p className="text-sm font-semibold text-slate-900">Manajemen Pengguna</p>
              <p className="mt-1 text-xs text-slate-600">
                Tambahkan akun Operator, aktif/nonaktifkan akun, dan reset kata sandi.
              </p>
            </Link>
          </div>
        </section>
      ) : (
        <Alert variant="info">
          Anda masuk sebagai <strong>Operator</strong>. Anda dapat mengelola data siswa aktif,
          mengunggah foto, serta mencatat mutasi/status. Pengarsipan siswa dan pengelolaan data
          master hanya dapat dilakukan oleh Admin.
        </Alert>
      )}
    </div>
  );
}
