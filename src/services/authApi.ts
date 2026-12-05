import { authApi } from './http';
import { requireSupabase } from '../config/supabase';
import type { ApiResponse } from '../types';
import type { AppUser, Credentials, DeviceSession } from '../types/auth';

// 계정은 원장이 만들어 주므로 화면에서의 회원가입은 없습니다.
export const authAPIService = {
  login: async ({ email, password }: Credentials) => {
    // [이론: 계정·인증] 이메일은 계정 지정, 비밀번호는 제시하는 증거입니다.
    // 해시·솔트 저장과 대조는 Supabase Auth가 담당합니다.
    const { data, error } = await requireSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    return data;
  },
  logout: async () => {
    // [이론: 로그아웃·철회] 현재 세션의 갱신 자격 철회와 브라우저 보관 상태 정리를 요청합니다.
    const { error } = await requireSupabase().auth.signOut({ scope: 'local' });
    if (error) throw error;
  },
  // 로그인된 기기 목록과, 그중 한 기기의 로그인 끊기(서버가 Supabase 세션을 읽고 지웁니다)
  sessions: async () => (await authApi.get<ApiResponse<{ sessions: DeviceSession[] }>>('/api/auth/sessions')).data.data.sessions,
  revokeSession: async (id: string) => { await authApi.delete(`/api/auth/sessions/${id}`); },
  // 이 기기를 뺀 다른 모든 기기의 로그인을 끊습니다.
  logoutOthers: async () => {
    const { error } = await requireSupabase().auth.signOut({ scope: 'others' });
    if (error) throw error;
  },
  // Axios 응답의 .data는 서버 응답 본문입니다. 본문의 data.user는 호출한 쪽에서 읽습니다.
  getCurrentUser: async () => (await authApi.get<ApiResponse<{ user: AppUser }>>('/api/auth/me')).data,
  updateProfile: async (payload: { name?: string; phone?: string; notify?: Record<string, boolean> }) =>
    (await authApi.put<ApiResponse<{ user: AppUser }>>('/api/users/profile', payload)).data,
  changePassword: async (currentPassword: string, password: string) => {
    const { error } = await requireSupabase().auth.updateUser({ current_password: currentPassword, password });
    if (error) throw error;
  },
};
