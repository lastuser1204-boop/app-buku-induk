import { BookOpen } from 'lucide-react';
import type { ReactNode } from 'react';

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-sm border border-slate-200 bg-white shadow-md">
        <div className="bg-brand px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-white/15">
              <BookOpen className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="font-display text-2xl leading-none tracking-wider">
                BUKU INDUK DIGITAL
              </p>
              <p className="mt-0.5 text-xs text-white/80">
                Sistem Administrasi Peserta Didik
              </p>
            </div>
          </div>
        </div>
        <div className="bg-navy px-6 py-3 text-white">
          <h1 className="font-display text-xl tracking-wide">{title}</h1>
          <p className="text-xs text-white/80">{subtitle}</p>
        </div>
        <div className="p-6 sm:p-7">{children}</div>
      </div>
    </div>
  );
}
