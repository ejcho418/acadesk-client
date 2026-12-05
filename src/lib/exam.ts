import type { ExamKind, ExamSchedule, ExamTerm } from '../types/domain';

const DAY = 86_400_000;
const WD = '일월화수목금토';
export const KINDS: ExamKind[] = ['중간', '기말'];

// "2026-12-07" 같은 날짜 문자열을 시간대와 상관없이 더하고 뺍니다.
export const addDays = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const gapDays = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
export const mdLabel = (ymd: string) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WD[d.getUTCDay()]})`;
};
export const todayYmd = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const termKey = (t: ExamTerm) => `${t.academicYear}-${t.semester}-${t.examKind}`;
export const termLabel = (t: ExamTerm) => `${t.academicYear}학년도 ${t.semester}학기 ${t.examKind}`;
export const parseTerm = (key: string): ExamTerm => {
  const [y = '', s = '', k = ''] = key.split('-');
  return { academicYear: Number(y), semester: s === '1' ? 1 : 2, examKind: k === '중간' ? '중간' : '기말' };
};
// 새 학기의 시험 순서: 학년도 → 학기 → 중간 → 기말
const order = (t: ExamTerm) => t.academicYear * 10 + t.semester * 2 + (t.examKind === '기말' ? 1 : 0);
export const byTermDesc = (a: ExamTerm, b: ExamTerm) => order(b) - order(a);

// 학년도는 3월에 시작합니다(1~2월은 전 학년도). 3~8월 = 1학기, 9~2월 = 2학기.
export function termOfMonth(today: string): ExamTerm {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
  const academicYear = m < 3 ? y - 1 : y;
  const semester = m >= 3 && m <= 8 ? 1 : 2;
  const examKind: ExamKind = [4, 5, 10, 11].includes(m) ? '중간' : '기말';
  return { academicYear, semester, examKind };
}

export function termsOf(rows: ExamSchedule[]): ExamTerm[] {
  const seen = new Map<string, ExamTerm>();
  rows.forEach((r) => seen.set(termKey(r), { academicYear: r.academicYear, semester: r.semester, examKind: r.examKind }));
  return [...seen.values()].sort(byTermDesc);
}
// 지금 시험기간(또는 가장 가까운 앞으로의 시험)에 해당하는 시험을 고릅니다. 일정이 없으면 달력으로 추정합니다.
export function currentTerm(rows: ExamSchedule[], today = todayYmd()): ExamTerm {
  const active = rows.filter((r) => r.startDate <= today && today <= r.endDate);
  const upcoming = rows.filter((r) => r.startDate > today).sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  const past = rows.filter((r) => r.endDate < today).sort((a, b) => (a.endDate < b.endDate ? 1 : -1));
  const hit = active[0] ?? upcoming[0] ?? past[0];
  return hit ? { academicYear: hit.academicYear, semester: hit.semester, examKind: hit.examKind } : termOfMonth(today);
}
export const isCurrentWindow = (r: ExamSchedule, today = todayYmd()) => r.endDate >= today;
