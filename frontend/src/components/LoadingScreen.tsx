export function LoadingScreen({ message = 'Memuat aplikasi...' }: { message?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="flat-card px-8 py-6 text-center">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
        <p className="text-sm font-medium text-navy">{message}</p>
      </div>
    </div>
  );
}
