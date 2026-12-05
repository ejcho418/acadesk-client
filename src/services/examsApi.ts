import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { ExamInput, ExamSchedule, ExamTerm } from '../types/domain';

export const examsApi = {
  list: async () => (await authApi.get<ApiResponse<{ exams: ExamSchedule[] }>>('/api/exams')).data.data.exams,
  create: async (input: ExamInput) =>
    (await authApi.post<ApiResponse<{ exam: ExamSchedule }>>('/api/exams', input)).data.data.exam,
  update: async (id: number, input: Partial<ExamInput>) =>
    (await authApi.put<ApiResponse<{ exam: ExamSchedule }>>(`/api/exams/${id}`, input)).data.data.exam,
  remove: async (id: number) => { await authApi.delete(`/api/exams/${id}`); },
  copy: async (from: ExamTerm, to: ExamTerm, shiftDays: number) =>
    (await authApi.post<ApiResponse<{ copied: number; skipped: number }>>('/api/exams/copy', { from, to, shiftDays })).data.data,
};
