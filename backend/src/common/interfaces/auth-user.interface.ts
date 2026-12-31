import { PeranPengguna } from '../constants/auth.constants';

export interface AuthUser {
  id: string;
  nama: string;
  username: string;
  peran: PeranPengguna;
  aktif: boolean;
  wajib_ganti_password: boolean;
  last_activity_at: Date | null;
}

export interface JwtPayload {
  sub: string;
  username: string;
  peran: PeranPengguna;
}
