import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import StudentDialog from '../components/StudentDialog';
import StudentName from '../components/StudentName';
import { MethodPills, MethodTag, MonthSelect, Pills, type MethodFilter } from '../components/payUi';
import { usePayLines, usePayRefresh } from '../hooks/usePayments';
import { KIND_NAME, KIND_OPTIONS, mIdx, mLabel, monthChoices, sumBy, won } from '../lib/billing';
import { todayYmd } from '../lib/date';
import { paymentsApi } from '../services/paymentsApi';
import { GRADES } from '../lib/student';
import { messageOf } from '../utils/errorMessage';
import type { PayKind, PayLine } from '../types/domain';

type KindFilter = 'all' | PayKind;

// 미납 목록: 청구가 나간 달(이번 달까지) 중 아직 안 낸 것만 모아서 보고 바로 수납 처리합니다.
export default function PayUnpaidPage() {
  const issued = useMemo(() => monthChoices().filter((m) => mIdx(m) <= 0), []);
  const [m, setM] = useState('all');
  const [kind, setKind] = useState<KindFilter>('all');
  const [method, setMethod] = useState<MethodFilter>('all');
  const [open, setOpen] = useState<number | null>(null);
  const from = issued[issued.length - 1]!, to = issued[0]!;
  const q = usePayLines(from, to);
  const refresh = usePayRefresh();
  const ls = (q.data ?? [])
    .filter((l) => !l.paid && (m === 'all' || l.month === m) && (kind === 'all' || l.kind === kind) && (method === 'all' || l.payMethod === method))
    .sort((a, b) => a.month.localeCompare(b.month) || GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade) || a.name.localeCompare(b.name, 'ko'));
  const pay = useMutation({
    mutationFn: (l: PayLine) => paymentsApi.setPaid(l.studentId, l.month, { kind: l.kind, paid: true, paidOn: todayYmd(), id: l.kind === 'extra' ? l.id ?? undefined : undefined }),
    onSuccess: async (_b, l) => { await refresh(); toast.success(`${l.name} ${mLabel(l.month)} ${KIND_NAME[l.kind]}를 수납 처리했어요.`); },
    onError: (e) => toast.error(messageOf(e)),
  });
  return <>
    <div className="ptools"><label className="lbl" htmlFor="upM">청구 월</label>
      <MonthSelect id="upM" value={m} months={issued} all={`전체 (${issued.length}개월)`} onChange={setM} />
      <Pills label="구분" value={kind} onChange={setKind} options={KIND_OPTIONS} /><MethodPills value={method} onChange={setMethod} /></div>
    <div className="psum">{ls.length
      ? <><b>{ls.length}건</b> · {new Set(ls.map((l) => l.studentId)).size}명 · 합계 <b>{won(sumBy(ls, (l) => l.amount))}</b></>
      : <span className="st-ok">{q.isLoading ? '불러오는 중...' : '안 낸 항목이 없어요.'}</span>}</div>
    <div className="tablewrap"><table className="tbl ptbl" style={{ minWidth: 820 }}>
      <thead><tr><th>이름</th><th>학년</th><th>청구 월</th><th>구분</th><th className="r">금액</th><th>결제수단</th><th>연락할 곳</th><th /></tr></thead>
      <tbody>
        {ls.map((l) => <tr key={`${l.studentId}|${l.month}|${l.kind}|${l.id ?? ''}`}>
          <td><button className="nmbtn" type="button" onClick={() => setOpen(l.studentId)}><StudentName name={l.name} level={l.level} /></button></td>
          <td>{l.grade}</td><td>{mLabel(l.month)}</td>
          <td>{KIND_NAME[l.kind]}{l.items.length > 0 && <> <small className="muted">{l.items.length}권</small></>}{l.label && <> <small className="muted">{l.label}</small></>}</td>
          <td className="r amt">{won(l.amount)}</td><td><MethodTag m={l.payMethod} /></td>
          <td className="muted">{l.payMethod === '결제선생' && l.payTel ? `결제선생 ${l.payTel}` : `학부모 ${l.parentPhone || '-'}`}</td>
          <td><button className="pbtn go" type="button" disabled={pay.isPending} aria-label={`${l.name} ${mLabel(l.month)} ${KIND_NAME[l.kind]} 수납 처리`} onClick={() => pay.mutate(l)}>수납 처리</button></td></tr>)}
        {!ls.length && <tr><td colSpan={8} className="muted" style={{ textAlign: 'center', padding: 28 }}>{q.isLoading ? '불러오는 중...' : '미납이 없어요.'}</td></tr>}
      </tbody></table></div>
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}
