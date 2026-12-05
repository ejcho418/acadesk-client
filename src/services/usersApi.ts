import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { AppUser, Role } from '../types/auth';

export type StaffUser = AppUser & { lastSignInAt: string | null };

export const usersApi = {
  list: async () => (await authApi.get<ApiResponse<{ users: StaffUser[] }>>('/api/users')).data.data.users,
  create: async (input: { email: string; name: string; password: string; roles: Role[] }) =>
    (await authApi.post<ApiResponse<{ user: AppUser }>>('/api/users', input)).data.data.user,
  changeRoles: async (id: string, roles: Role[]) =>
    (await authApi.put<ApiResponse<{ user: AppUser }>>(`/api/users/${id}/roles`, { roles })).data.data.user,
  deactivate: async (id: string) => { await authApi.delete(`/api/users/${id}`); },
  leave: async () => { await authApi.delete('/api/users/me'); },
};
