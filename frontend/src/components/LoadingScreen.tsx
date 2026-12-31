export function LoadingScreen({ message = 'Memuat aplikasi...' }: { message?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="text-center">
        <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
        <p className="text-sm text-slate-700">{message}</p>
      </div>
    </div>
  );
}
