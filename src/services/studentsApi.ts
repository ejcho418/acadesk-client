import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { Student, StudentInput } from '../types/domain';

export const studentsApi = {
  list: async (params: { q?: string; classId?: number; status?: 'all' } = {}) =>
    (await authApi.get<ApiResponse<{ students: Student[] }>>('/api/students', { params })).data.data.students,
  get: async (id: number) =>
    (await authApi.get<ApiResponse<{ student: Student }>>(`/api/students/${id}`)).data.data.student,
  create: async (input: StudentInput) =>
    (await authApi.post<ApiResponse<{ student: Student }>>('/api/students', input)).data.data.student,
  createMany: async (students: StudentInput[]) =>
    (await authApi.post<ApiResponse<{ created: number }>>('/api/students/bulk', { students })).data.data.created,
  update: async (id: number, input: Partial<StudentInput> & { isActive?: boolean; leftOn?: string }) =>
    (await authApi.put<ApiResponse<{ student: Student }>>(`/api/students/${id}`, input)).data.data.student,
};
