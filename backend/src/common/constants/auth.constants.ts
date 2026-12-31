export type PeranPengguna = 'Admin' | 'Operator';

export const BCRYPT_SALT_ROUNDS = 12;
export const MIN_PASSWORD_LENGTH = 8;

// PRD 6.1: sesi berakhir setelah 8 jam tidak aktif
export const SESSION_IDLE_TIMEOUT_MS = 8 * 60 * 60 * 1000;

// PRD 6.1: 5 kali gagal login berturut-turut mengunci akun 15 menit
export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const ACCOUNT_LOCK_DURATION_MS = 15 * 60 * 1000;

export const DEFAULT_JWT_COOKIE_NAME = 'buku_induk_session';
