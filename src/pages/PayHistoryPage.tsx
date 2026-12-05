import { useState } from 'react';
import StudentDialog from '../components/StudentDialog';
import StudentName from '../components/StudentName';
import { MethodTag, MonthSelect, Pills, SearchBox } from '../components/payUi';
import { usePayLines } from '../hooks/usePayments';
import { KIND_NAME, KIND_OPTIONS, mLabel, monthChoices, sumBy, won } from '../lib/billing';

// 결제 내역: 수납이 끝난 기록을 월·구분·학생별로 찾습니다.
export default function PayHistoryPage() {
  const months = monthChoices();
  const [m, setM] = useState('all');
  const [kind, setKind] = useState<'all' | 'edu' | 'book' | 'extra'>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const lines = usePayLines(months[months.length - 1]!, months[0]!);
  const name = q.trim();
  const ls = (lines.data ?? [])
    .filter((l) => l.paid && (m === 'all' || l.month === m) && (kind === 'all' || l.kind === kind) && (!name || l.name.includes(name)))
    .sort((a, b) => (b.paidOn ?? '').localeCompare(a.paidOn ?? ''));
  return <>
    <div className="ptools"><label className="lbl" htmlFor="hsM">청구 월</label><MonthSelect id="hsM" value={m} months={months} all="전체" onChange={setM} />
      <Pills label="구분" value={kind} onChange={setKind} options={KIND_OPTIONS} /><SearchBox id="hsQ" value={q} onChange={setQ} /></div>
    <div className="psum"><b>{ls.length}건</b> · 합계 <b>{won(sumBy(ls, (l) => l.amount))}</b></div>
    <div className="tablewrap"><table className="tbl ptbl" style={{ minWidth: 820 }}>
      <thead><tr><th>결제일</th><th>이름</th><th>청구 월</th><th>구분</th><th className="r">금액</th><th>결제수단</th><th>내용</th></tr></thead>
      <tbody>
        {ls.slice(0, 200).map((l) => <tr key={`${l.studentId}|${l.month}|${l.kind}|${l.id ?? ''}`}>
          <td>{l.paidOn}</td><td><button className="nmbtn" type="button" onClick={() => setOpen(l.studentId)}><StudentName name={l.name} level={l.level} /></button></td>
          <td>{mLabel(l.month)}</td><td>{KIND_NAME[l.kind]}</td><td className="r amt">{won(l.amount)}</td><td><MethodTag m={l.payMethod} /></td>
          <td className="muted" style={{ whiteSpace: 'normal', minWidth: 180 }}>{[
            l.via ? <b key="v">{l.via}</b> : null, l.label || null,
            l.items.length ? l.items.map((x) => x.label).join(', ') : l.discount ? `할인 -${l.discount}%` : null,
          ].filter(Boolean).flatMap((x, i) => (i ? [' · ', x] : [x]))}</td></tr>)}
        {!ls.length && <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 28 }}>{lines.isLoading ? '불러오는 중...' : '수납된 기록이 없어요.'}</td></tr>}
      </tbody></table></div>
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}
