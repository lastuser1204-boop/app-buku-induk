export type PeranPengguna = 'Admin' | 'Operator';

export interface AuthUser {
  id: string;
  nama: string;
  username: string;
  peran: PeranPengguna;
  aktif: boolean;
  wajib_ganti_password: boolean;
  last_activity_at: string | null;
}

export interface SetupStatusResponse {
  admin_awal_dibuat: boolean;
}

export interface AdminAwalPayload {
  nama: string;
  username: string;
  password: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface GantiPasswordPayload {
  password_lama: string;
  password_baru: string;
  konfirmasi_password: string;
}
