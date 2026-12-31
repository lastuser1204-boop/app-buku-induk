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

export function extractApiErrorMessage(err: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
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
