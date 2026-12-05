import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { TeacherItem, Timetable } from '../types/domain';

const base = '/api/timetable';
export const timetableApi = {
  get: async () => (await authApi.get<ApiResponse<Timetable>>(base)).data.data,
  addStudent: async (cellId: number, studentId: number, tag = '') => { await authApi.post(`${base}/cells/${cellId}/students`, { studentId, tag }); },
  removeStudent: async (cellId: number, studentId: number) => { await authApi.delete(`${base}/cells/${cellId}/students/${studentId}`); },
  updateSeat: async (cellId: number, studentId: number, body: { tag?: string; toCellId?: number }) => { await authApi.put(`${base}/cells/${cellId}/students/${studentId}`, body); },
  fillCell: async (cellId: number) => { await authApi.post(`${base}/cells/${cellId}/fill`); },
  createRow: async (days: string, label: string) => { await authApi.post(`${base}/rows`, { days, label }); },
  updateRow: async (id: number, label: string) => { await authApi.put(`${base}/rows/${id}`, { label }); },
  deleteRow: async (id: number) => { await authApi.delete(`${base}/rows/${id}`); },
  updateColumn: async (classId: number, body: { room?: string; teacherIds?: number[] }) => { await authApi.put(`${base}/columns/${classId}`, body); },
  reset: async () => { await authApi.post(`${base}/reset`); },
  // 로그인 계정을 시간표의 선생님에 연결합니다(원장만). profileId가 null이면 연결을 끊습니다.
  linkTeacher: async (teacherId: number, profileId: string | null) => { await authApi.put(`/api/teachers/${teacherId}`, { profileId }); },
  createTeacher: async (name: string, title: string) => { await authApi.post('/api/teachers', { name, title }); },
  updateTeacher: async (id: number, body: { name?: string; title?: string; isActive?: boolean }) => { await authApi.put(`/api/teachers/${id}`, body); },
  teachers: async () => (await authApi.get<ApiResponse<{ teachers: TeacherItem[] }>>('/api/teachers')).data.data.teachers,
};
