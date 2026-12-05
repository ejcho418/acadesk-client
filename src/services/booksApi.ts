import { authApi } from './http';
import type { ApiResponse } from '../types';
import type {
  Book, BookInput, ClassBook, RangeKind, RegularHandouts, ExamRoster, ExamStatus, ExamRow, StudentMaterials,
} from '../types/domain';

type ClassBooks = ApiResponse<{ books: ClassBook[] }>;
export const booksApi = {
  list: async (params: { kind?: string; q?: string } = {}) =>
    (await authApi.get<ApiResponse<{ books: Book[] }>>('/api/books', { params })).data.data.books,
  create: async (input: BookInput) =>
    (await authApi.post<ApiResponse<{ book: Book }>>('/api/books', input)).data.data.book,
  update: async (id: number, input: Partial<BookInput>) =>
    (await authApi.put<ApiResponse<{ book: Book }>>(`/api/books/${id}`, input)).data.data.book,
  remove: async (id: number) => { await authApi.delete(`/api/books/${id}`); },

  // 반 학생들이 받는 일반 교재(진도 입력 빠른 선택용)
  classBooks: async (classId: number) =>
    (await authApi.get<ClassBooks>(`/api/classes/${classId}/books`)).data.data.books,

  // 일반 수업 교재 배부(학생 개인별)
  regular: async () => (await authApi.get<ApiResponse<RegularHandouts>>('/api/handouts/regular')).data.data,
  assignRegular: async (input: { studentIds: number[] } & ({ bookId: number } | { bookName: string })) =>
    (await authApi.post<ApiResponse<{ book: { id: number; name: string }; count: number }>>('/api/handouts/regular', input)).data.data,
  setRegularDone: async (input: { studentIds: number[]; bookId: number; done: boolean }) => {
    await authApi.put('/api/handouts/regular', input);
  },
  removeRegular: async (params: { studentId: number; bookId: number }) => {
    await authApi.delete('/api/handouts/regular', { params });
  },

  // 내신 명단
  exam: async (term?: string) =>
    (await authApi.get<ApiResponse<ExamRoster>>('/api/handouts/exam', { params: term ? { term } : {} })).data.data,
  examStatus: async (term?: string) =>
    (await authApi.get<ApiResponse<ExamStatus>>('/api/handouts/status', { params: term ? { term } : {} })).data.data,
  addExam: async (input: { studentId: number; term: string; category: string; rangeKind?: RangeKind } & ({ bookId: number } | { bookName: string })) =>
    (await authApi.post<ApiResponse<{ item: Pick<ExamRow, 'category' | 'done' | 'book' | 'label'> }>>('/api/handouts/exam', input)).data.data.item,
  setExamDone: async (input: { studentId: number; bookId: number; term: string; done: boolean }) => {
    await authApi.put('/api/handouts/exam', input);
  },
  // 이 교재가 교과서 · 모의고사 · 부교재 중 어느 시험범위용인지 바꿉니다.
  setExamKind: async (input: { studentId: number; bookId: number; term: string; rangeKind: RangeKind }) => {
    await authApi.put('/api/handouts/exam', input);
  },
  removeExam: async (params: { studentId: number; bookId: number; term: string }) => {
    await authApi.delete('/api/handouts/exam', { params });
  },
  studentMaterials: async (studentId: number) =>
    (await authApi.get<ApiResponse<StudentMaterials>>(`/api/students/${studentId}/materials`)).data.data,
};
