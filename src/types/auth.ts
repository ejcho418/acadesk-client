// owner = 원장(HT), manager = 실장(VT), teacher = 선생(CT). 한 계정이 여러 역할을 가질 수 있습니다.
export type Role = 'owner' | 'manager' | 'teacher';
// 로그인된 기기(Supabase 세션) 한 줄
export interface DeviceSession { id: string; userAgent: string; ip: string; createdAt: string; lastActiveAt: string; current: boolean }
export interface AppUser {
  id: string;
  email: string;
  name: string;
  roles: Role[];
  phone: string;
  notify: Record<string, boolean>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface Credentials { email: string; password: string }
export interface AuthResult { success: boolean; message: string }
