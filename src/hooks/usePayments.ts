import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { paymentsApi } from '../services/paymentsApi';
import { messageOf } from '../utils/errorMessage';
import type { Bill } from '../types/domain';

export const usePaySettings = (enabled = true) => useQuery({ queryKey: ['pay', 'settings'], queryFn: paymentsApi.settings, enabled });
export const useInvoices = (month: string) => useQuery({ queryKey: ['pay', 'invoices', month], queryFn: () => paymentsApi.invoices(month) });
export const usePayLines = (from: string, to: string, studentId?: number, enabled = true) =>
  useQuery({ queryKey: ['pay', 'lines', from, to, studentId ?? 0], queryFn: () => paymentsApi.lines(from, to, studentId), enabled });

// 결제 데이터를 바꾼 뒤에는 결제 화면 전체(청구서·줄 목록·학생 팝업)를 다시 불러옵니다.
export function usePayRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['pay'] });
}
// 청구서 한 줄이 서버에서 바뀌어 돌아오면 캐시의 그 줄만 바로 갈아 끼웁니다(체크 칸이 깜빡이지 않게).
export function usePayMutation<V>(fn: (v: V) => Promise<Bill>, opts: { success?: (b: Bill, v: V) => string | null; onDone?: (b: Bill) => void; optimistic?: (b: Bill, v: V) => Bill; month?: (v: V) => string } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    // 체크 칸은 서버 답을 기다리지 않고 먼저 바꿔 보여 주고, 실패하면 되돌립니다.
    onMutate: (v) => {
      if (!opts.optimistic || !opts.month) return undefined;
      const key = ['pay', 'invoices', opts.month(v)];
      const prev = qc.getQueryData<Bill[]>(key);
      qc.setQueryData<Bill[]>(key, (rows) => rows?.map((r) => opts.optimistic!(r, v)));
      return { key, prev };
    },
    onSuccess: (bill, v) => {
      qc.setQueryData<Bill[]>(['pay', 'invoices', bill.month], (rows) => rows?.map((r) => (r.student.id === bill.student.id ? bill : r)));
      void qc.invalidateQueries({ queryKey: ['pay'] });
      const msg = opts.success?.(bill, v);
      if (msg) toast.success(msg);
      opts.onDone?.(bill);
    },
    onError: (e, _v, ctx) => { const c = ctx as { key: string[]; prev?: Bill[] } | undefined; if (c?.prev) qc.setQueryData(c.key, c.prev); toast.error(messageOf(e)); },
  });
}
