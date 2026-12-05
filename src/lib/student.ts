import type { Level } from '../types/domain';

export const LEVEL_NAME: Record<Exclude<Level, ''>, string> = { hi: 'high', mid: 'mid', low: 'low' };
export const GRADES = ['초1', '초2', '초3', '초4', '초5', '초6', '중1', '중2', '중3', '고1', '고2', '고3'];
export const DAYS7 = ['월', '화', '수', '목', '금', '토', '일'] as const;
export const schoolLevel = (grade: string) => (grade[0] === '초' ? '초등' : grade[0] === '중' ? '중등' : '고등');

// 010-0000-0000 모양으로 자동 정리합니다.
export function fmtPhone(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11);
  return d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}
export const PHONE_RE = /^010-\d{3,4}-\d{4}$/;
export const daysLabel = (picked: Iterable<string>) => {
  const set = new Set(picked);
  return DAYS7.filter((d) => set.has(d)).join('/');
};
export const byGrade = <T extends { grade: string }>(rows: T[]) =>
  GRADES.map((g) => ({ grade: g, rows: rows.filter((r) => r.grade === g) })).filter((g) => g.rows.length);
