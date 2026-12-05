import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { booksApi } from '../services/booksApi';
import { examsApi } from '../services/examsApi';
import { currentTerm, termKey } from '../lib/exam';

export const useBooks = () => useQuery({ queryKey: ['books'], queryFn: () => booksApi.list() });
// 지금 내신대비 학기: 시험 일정에서 오늘이 속한(또는 가장 가까운) 시험입니다.
export function useExamNow() {
  const exams = useQuery({ queryKey: ['exams'], queryFn: examsApi.list });
  const now = useMemo(() => (exams.data ? termKey(currentTerm(exams.data)) : null), [exams.data]);
  return { now, exams };
}
