import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { booksApi } from '../services/booksApi';
import { examsApi } from '../services/examsApi';
import { currentTerm, termKey } from '../lib/exam';
import type { Level } from '../types/domain';

export const useBooks = () => useQuery({ queryKey: ['books'], queryFn: () => booksApi.list() });
// 지금 내신대비 학기: 시험 일정에서 오늘이 속한(또는 가장 가까운) 시험입니다.
export function useExamNow() {
  const exams = useQuery({ queryKey: ['exams'], queryFn: examsApi.list });
  const now = useMemo(() => (exams.data ? termKey(currentTerm(exams.data)) : null), [exams.data]);
  return { now, exams };
}

export interface Recipient { studentId: number; name: string; school: string; level: Level; done: boolean; ctx: 'regular' | 'exam' }
// 교재마다 누가 받아야 하는지: 지금 내신 명단 + 일반 수업 배부(학생별)를 한데 모읍니다.
export function useRecipients() {
  const { now } = useExamNow();
  const exam = useQuery({ queryKey: ['handouts', 'status', now], queryFn: () => booksApi.examStatus(now ?? undefined), enabled: now !== null });
  const regular = useQuery({ queryKey: ['handouts', 'regular'], queryFn: booksApi.regular });
  return useMemo(() => {
    const ex = new Map<number, Recipient[]>();
    exam.data?.books.forEach((b) => ex.set(b.bookId, b.students.map((s) => ({ ...s, ctx: 'exam' as const }))));
    const re = new Map<number, Recipient[]>();
    const who = new Map((regular.data?.students ?? []).map((s) => [s.id, s]));
    regular.data?.items.forEach((i) => {
      const s = who.get(i.studentId);
      if (s) re.set(i.bookId, [...(re.get(i.bookId) ?? []), { studentId: s.id, name: s.name, school: s.school, level: s.level, done: i.done, ctx: 'regular' }]);
    });
    const all = new Map<number, Recipient[]>();
    for (const id of new Set([...ex.keys(), ...re.keys()])) {
      const m = new Map<number, Recipient>();
      for (const r of [...(ex.get(id) ?? []), ...(re.get(id) ?? [])]) { const o = m.get(r.studentId); m.set(r.studentId, o ? { ...o, done: o.done && r.done } : r); }
      all.set(id, [...m.values()]);
    }
    return { ex, re, all, term: exam.data?.term ?? now, loading: exam.isLoading || regular.isLoading, error: exam.error ?? regular.error };
  }, [exam.data, exam.isLoading, exam.error, regular.data, regular.isLoading, regular.error, now]);
}
