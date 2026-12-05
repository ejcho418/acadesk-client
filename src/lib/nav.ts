import type { AppUser } from '../types/auth';
import { isManager, isOwner } from '../utils/roles';

// 접근 범위: all = 모든 계정, mgmt = 원장·실장, owner = 원장만
export type Access = 'all' | 'mgmt' | 'owner';
export interface MenuItem { id: string; name: string; icon: string; access?: Access; desc: string }
export interface Tab { id: string; name: string; access?: Access }

export const STUDENTS: MenuItem[] = [
  { id: 'list', name: '학생 목록', icon: 'list', desc: '학년별로 묶어서 보고, 이름·학교로 찾습니다.' },
  { id: 'new', name: '학생 등록', icon: 'userPlus', access: 'mgmt', desc: '한 명씩 학생 정보를 입력합니다.' },
  { id: 'history', name: '월별 기록', icon: 'db', access: 'mgmt', desc: '매달 저장해 둔 재원생 명단을 월별로 봅니다. 교육청 점검 때 그 달의 명단을 내려받을 수 있어요.' },
  { id: 'import', name: '엑셀 업로드', icon: 'upload', access: 'mgmt', desc: '기존 명단을 엑셀로 한꺼번에 등록합니다.' },
];
export const CLASSES_COMMON: MenuItem[] = [
  { id: 'timetable', name: '시간표', icon: 'calendar', desc: '요일별로 시간·선생님·교실에 따라 학생이 어느 반에 앉는지 봅니다.' },
];
export const CLASSES_MODE: Record<'regular' | 'exam', MenuItem[]> = {
  regular: [
    { id: 'progress', name: '진도 입력', icon: 'trend', desc: '반별 수업 진도를 기록합니다.' },
    { id: 'handout', name: '교재 배부 체크', icon: 'check', desc: '학생별로 교재를 나눠 줬는지 체크합니다.' },
  ],
  exam: [
    { id: 'roster', name: '학생 명단', icon: 'users', desc: '학년별로 학교·시험범위를 묶고, 학생마다 받을 내신 교재를 정하고 배부를 체크합니다.' },
    { id: 'schedule', name: '시험 일정', icon: 'calendarCheck', access: 'mgmt', desc: '학교·학년별 시험 날짜와 시험범위를 등록합니다.' },
  ],
};
export const MATERIALS: MenuItem[] = [
  { id: 'stock', name: '교재 목록', icon: 'book', desc: '교재를 분류별로 찾고 종이·PDF 보유 여부를 봅니다.' },
  { id: 'new', name: '교재 등록', icon: 'plus', access: 'mgmt', desc: '새 교재를 목록에 추가합니다.' },
  { id: 'handout', name: '배부 현황', icon: 'box', desc: '교재별로 누가 받았고 누가 못 받았는지 봅니다.' },
];
export const PAYMENTS: MenuItem[] = [
  { id: 'dashboard', name: '대시보드', icon: 'dash', access: 'mgmt', desc: '한 달 청구액·수납액·미납액을 결제수단별, 구분별로 봅니다.' },
  { id: 'invoice', name: '청구서', icon: 'receipt', access: 'mgmt', desc: '한 달치 교육비와 교재비를 전체 학생 한 화면에서 확인하고 수납을 체크합니다.' },
  { id: 'message', name: '결제선생 메시지', icon: 'chat', access: 'mgmt', desc: '결제선생을 쓰는 학생에게 보낼 청구서 문구를 자동으로 만들어 줍니다.' },
  { id: 'unpaid', name: '미납 목록', icon: 'alert', access: 'mgmt', desc: '청구가 나간 달 중 아직 안 낸 것만 모아서 보고 바로 수납 처리합니다.' },
  { id: 'history', name: '결제 내역', icon: 'card', access: 'mgmt', desc: '수납이 끝난 기록을 월·구분·학생별로 찾습니다.' },
];
export const MYPAGE: MenuItem[] = [
  { id: 'profile', name: '내 정보', icon: 'user', desc: '이름과 연락처를 확인하고 바꿉니다.' },
  { id: 'security', name: '계정·보안', icon: 'lock', desc: '비밀번호, 로그인된 기기, 탈퇴를 관리합니다.' },
  { id: 'notify', name: '알림', icon: 'bell', desc: '받을 알림과 받는 방법을 고릅니다.' },
];
export const SETTINGS: MenuItem[] = [
  { id: 'academy', name: '학원 정보', icon: 'building', access: 'owner', desc: '학원 이름, 연락처, 로고와 학년도를 정합니다.' },
  { id: 'members', name: '구성원·승인', icon: 'users', access: 'owner', desc: '계정을 만들고 Authority Level을 정합니다.' },
  { id: 'rooms', name: '교실·시간', icon: 'door', access: 'owner', desc: '시간표에 쓰는 교실, 요일 묶음, 시작 시간을 정합니다.' },
  { id: 'billing', name: '수납 설정', icon: 'card', access: 'owner', desc: '학년별 교육비, 제휴 할인, 청구 문구를 정합니다.' },
  { id: 'catalog', name: '교재 기준', icon: 'book', access: 'owner', desc: '교재 분류에 쓰는 사이트·출판사·종류 목록을 관리합니다.' },
  { id: 'data', name: '데이터 관리', icon: 'db', access: 'owner', desc: '엑셀로 내보내고 가져오고, 백업합니다.' },
];
export const TABS: Tab[] = [
  { id: 'students', name: '학생' },
  { id: 'classes', name: '클래스' },
  { id: 'materials', name: '교재' },
  { id: 'payments', name: '결제', access: 'mgmt' },
];
export const TAB_NAME: Record<string, string> = {
  students: '학생', classes: '클래스', materials: '교재', payments: '결제', mypage: '마이페이지', settings: '학원 설정',
};
export const MENUS: Record<string, MenuItem[]> = {
  students: STUDENTS, materials: MATERIALS, payments: PAYMENTS, mypage: MYPAGE, settings: SETTINGS,
};
// 지금 실제로 동작하는 화면. 나머지는 "만드는 중" 안내가 보입니다.
export const READY = new Set(['students/list', 'students/new', 'students/history', 'classes/timetable', 'classes/schedule', 'classes/handout', 'classes/roster', 'classes/progress',
  'materials/stock', 'materials/new', 'materials/handout', 'payments/dashboard', 'payments/invoice', 'payments/message', 'payments/unpaid', 'payments/history',
  'settings/billing', 'settings/academy', 'settings/members', 'settings/rooms', 'settings/catalog', 'settings/data', 'mypage/profile', 'mypage/security', 'mypage/notify', 'students/import']);

export type Mode = 'regular' | 'exam';
export const MODE_KEY = 'acadesk.classMode';
export function storedMode(): Mode {
  try { return localStorage.getItem(MODE_KEY) === 'exam' ? 'exam' : 'regular'; } catch { return 'regular'; }
}
export function saveMode(mode: Mode) {
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* 저장소를 못 쓰면 기본값으로 동작합니다. */ }
}

export function canAccess(user: AppUser | null, item: { access?: Access }): boolean {
  if (!user) return false;
  if (!item.access || item.access === 'all') return true;
  return item.access === 'owner' ? isOwner(user) : isManager(user);
}
export function menuFor(user: AppUser | null, tab: string, mode: Mode) {
  const ok = (m: MenuItem) => canAccess(user, m);
  if (tab === 'classes') return { common: CLASSES_COMMON.filter(ok), modal: CLASSES_MODE[mode].filter(ok) };
  return { common: (MENUS[tab] ?? []).filter(ok), modal: [] as MenuItem[] };
}
export function defaultPath(user: AppUser | null, tab: string): string {
  if (tab === 'home') return '/home';
  if (tab === 'classes') return `/classes/${storedMode()}/timetable`;
  const first = menuFor(user, tab, 'regular').common[0];
  return first ? `/${tab}/${first.id}` : '/home';
}
