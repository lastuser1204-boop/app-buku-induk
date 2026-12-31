import { apiClient } from './client';
import type {
  AdminAwalPayload,
  AuthUser,
  GantiPasswordPayload,
  LoginPayload,
  SetupStatusResponse,
} from '../features/auth/auth.types';

export async function getSetupStatus(): Promise<SetupStatusResponse> {
  const { data } = await apiClient.get<SetupStatusResponse>('/setup/status');
  return data;
}

export async function postAdminAwal(payload: AdminAwalPayload): Promise<{
  pesan: string;
  pengguna: AuthUser;
}> {
  const { data } = await apiClient.post('/setup/admin-awal', payload);
  return data;
}

export async function postLogin(payload: LoginPayload): Promise<{
  pesan: string;
  pengguna: AuthUser;
}> {
  const { data } = await apiClient.post('/auth/login', payload);
  return data;
}

export async function postLogout(): Promise<{ pesan: string }> {
  const { data } = await apiClient.post('/auth/logout');
  return data;
}

export async function getMe(): Promise<AuthUser> {
  const { data } = await apiClient.get<AuthUser>('/auth/me');
  return data;
}

export async function postGantiPassword(payload: GantiPasswordPayload): Promise<{
  pesan: string;
  wajib_ganti_password: false;
}> {
  const { data } = await apiClient.post('/auth/ganti-password', payload);
  return data;
}
