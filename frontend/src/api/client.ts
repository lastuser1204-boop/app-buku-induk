import axios, { AxiosError } from 'axios';

export interface ApiErrorBody {
  statusCode?: number;
  error?: string;
  message?: string | string[];
  kode?: string;
}

export const apiClient = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiErrorMessage(
  err: unknown,
  fallback = 'Terjadi kesalahan. Silakan coba lagi.',
): string {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<ApiErrorBody>;
    const msg = axiosErr.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) {
      return msg.join(' ');
    }
    if (typeof msg === 'string' && msg.trim()) {
      return msg;
    }
    if (axiosErr.code === 'ERR_NETWORK') {
      return 'Tidak dapat terhubung ke server backend. Pastikan server sedang berjalan.';
    }
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}

/**
 * Mengekstrak pesan error Bahasa Indonesia untuk request `responseType: 'blob'`
 * (mis. Cetak PDF dan Ekspor Excel/CSV) ketika server mengembalikan JSON error.
 */
export async function extractApiErrorMessageAsync(
  err: unknown,
  fallback = 'Terjadi kesalahan. Silakan coba lagi.',
): Promise<string> {
  if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
    try {
      const text = await err.response.data.text();
      if (text.trim()) {
        const parsed = JSON.parse(text) as ApiErrorBody;
        if (Array.isArray(parsed.message) && parsed.message.length > 0) {
          return parsed.message.join(' ');
        }
        if (typeof parsed.message === 'string' && parsed.message.trim()) {
          return parsed.message;
        }
      }
    } catch {
      // Lanjut ke fallback standar bila isi blob bukan JSON.
    }
  }
  return extractApiErrorMessage(err, fallback);
}

export function parseContentDispositionFilename(
  header: string | undefined,
  fallback: string,
): string {
  if (!header) return fallback;
  const utfMatch = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].trim());
    } catch {
      return utfMatch[1].trim();
    }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(header);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }
  return fallback;
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
