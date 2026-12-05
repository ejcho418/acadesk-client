import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { Bill, BookCandidates, InvoiceSaveInput, PayKind, PayLine, PaySettings } from '../types/domain';

type Inv = { invoice: Bill };
const inv = (studentId: number, month: string) => `/api/payments/invoices/${studentId}/${month}`;
export const paymentsApi = {
  settings: async () => (await authApi.get<ApiResponse<PaySettings>>('/api/payments/settings')).data.data,
  saveSettings: async (patch: { tuition?: Partial<Record<string, number>>; discountRate?: number; dueDays?: number; payMethods?: string[]; billingStart?: string }) =>
    (await authApi.put<ApiResponse<PaySettings>>('/api/payments/settings', patch)).data.data,
  saveTemplate: async (kind: 'edu' | 'book', body: string) => { await authApi.put(`/api/payments/templates/${kind}`, { body }); },
  resetTemplate: async (kind: 'edu' | 'book') =>
    (await authApi.delete<ApiResponse<{ kind: string; body: string }>>(`/api/payments/templates/${kind}`)).data.data.body,
  invoices: async (month: string) =>
    (await authApi.get<ApiResponse<{ month: string; rows: Bill[] }>>('/api/payments/invoices', { params: { month } })).data.data.rows,
  lines: async (from: string, to: string, studentId?: number) =>
    (await authApi.get<ApiResponse<{ lines: PayLine[] }>>('/api/payments/lines', { params: { from, to, studentId } })).data.data.lines,
  saveInvoice: async (studentId: number, month: string, body: InvoiceSaveInput) =>
    (await authApi.put<ApiResponse<Inv>>(inv(studentId, month), body)).data.data.invoice,
  setPaid: async (studentId: number, month: string, body: { kind: PayKind | 'extras'; paid: boolean; paidOn?: string; id?: number }) =>
    (await authApi.put<ApiResponse<Inv>>(`${inv(studentId, month)}/paid`, body)).data.data.invoice,
  setSent: async (studentId: number, month: string, kind: 'edu' | 'book', sent: boolean) =>
    (await authApi.put<ApiResponse<Inv>>(`${inv(studentId, month)}/sent`, { kind, sent })).data.data.invoice,
  setBook: async (studentId: number, month: string, items: { label: string; amount: number; bookId?: number | null }[]) =>
    (await authApi.put<ApiResponse<Inv>>(`${inv(studentId, month)}/book`, { items })).data.data.invoice,
  bookCandidates: async (studentId: number) =>
    (await authApi.get<ApiResponse<BookCandidates>>(`/api/payments/students/${studentId}/books`)).data.data,
};
