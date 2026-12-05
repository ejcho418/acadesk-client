import type { AppUser } from '../types/auth';

export const isOwner = (u: AppUser | null) => Boolean(u?.roles.includes('owner'));
// 원장·실장: 학생 입력과 수납을 다루는 관리 역할(MGMT)
export const isManager = (u: AppUser | null) => isOwner(u) || Boolean(u?.roles.includes('manager'));
export const hasAnyRole = (u: AppUser | null) => Boolean(u && u.roles.length > 0);

// 화면 오른쪽 위에 보이는 역할 칩: HT(원장) · VT(실장) · CT(선생)
export function roleChip(u: AppUser): string {
  return isOwner(u) ? 'HT' : isManager(u) ? 'VT' : u.roles.includes('teacher') ? 'CT' : '미정';
}
export function roleLabel(u: AppUser): string {
  return isOwner(u) ? '원장님' : isManager(u) ? '실장님' : u.roles.includes('teacher') ? '선생님' : 'Authority Level 미정';
}
// 인사말: "원장님"은 원장만, 나머지는 모두 "선생님"
export const greetingName = (u: AppUser) => `${u.name} ${isOwner(u) ? '원장님' : '선생님'}`;
// 대시보드 구성처럼 역할마다 따로 저장하는 값의 열쇠(가장 높은 역할)
export const roleKey = (roles: string[]) => (roles.includes('owner') ? 'owner' : roles.includes('manager') ? 'manager' : 'teacher');
