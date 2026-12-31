import { Link } from 'react-router-dom';
import { Button } from '../components/Button';

export function AksesDitolakPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-red-200 bg-white p-6 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-red-700">Error 403</p>
        <h1 className="mt-2 text-xl font-bold text-slate-900">Akses Ditolak</h1>
        <p className="mt-2 text-sm text-slate-600">
          Anda tidak memiliki hak akses untuk membuka halaman ini. Hubungi Admin jika Anda
          memerlukan bantuan.
        </p>
        <div className="mt-5">
          <Link to="/">
            <Button variant="secondary">Kembali ke Beranda</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
