import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { ProgressEntry, ProgressHistory, ProgressSession } from '../types/domain';

export const progressApi = {
  sessions: async (date: string, scope: 'mine' | 'all') =>
    (await authApi.get<ApiResponse<{ sessions: ProgressSession[] }>>('/api/progress', { params: { date, scope } })).data.data.sessions,
  save: async (classId: number, date: string, students: ({ studentId: number } & ProgressEntry)[]) => {
    await authApi.put('/api/progress', { classId, date, students });
  },
  ofStudent: async (id: number, limit = 30) =>
    (await authApi.get<ApiResponse<{ progress: ProgressHistory[] }>>(`/api/students/${id}/progress`, { params: { limit } })).data.data.progress,
};
