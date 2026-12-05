import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import Modal from './Modal';
import StudentName from './StudentName';
import { usePayMutation } from '../hooks/usePayments';
import { paymentsApi } from '../services/paymentsApi';
import { mLabel, won } from '../lib/billing';
import { messageOf } from '../utils/errorMessage';
import type { Bill, BookCandidates } from '../types/domain';

interface Row { label: string; bookId: number | null; note: string; on: boolean; price: string }

// 교재비 선택 팝업: 이 학생에게 배부하기로 한 교재 중 청구할 것을 고르고 가격을 정합니다. 한 번 입력한 가격은 이름으로 기억합니다.
export default function BillBookModal({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const cand = useQuery({ queryKey: ['pay', 'bookcand', bill.student.id], queryFn: () => paymentsApi.bookCandidates(bill.student.id) });
  const head = <StudentTitle bill={bill} />;
  if (!cand.data) return <Modal title={head} titleId="bkT" className="bkm" onClose={onClose}>
    <div className="bd">{cand.isError ? <p className="errmsg" role="alert">{messageOf(cand.error)}</p> : <p className="muted">불러오는 중...</p>}</div></Modal>;
  return <Form bill={bill} data={cand.data} onClose={onClose} />;
}
const StudentTitle = ({ bill }: { bill: Bill }) => <><StudentName name={bill.student.name} level={bill.student.level} /> <span className="muted" style={{ fontSize: 16, fontWeight: 500 }}>{mLabel(bill.month)} 교재비</span></>;

function Form({ bill, data, onClose }: { bill: Bill; data: BookCandidates; onClose: () => void }) {
  const known = (label: string) => data.remembered[label] ?? data.candidates.find((c) => c.label === label)?.price ?? data.suggest.find((c) => c.label === label)?.price ?? null;
  const [rows, setRows] = useState<Row[]>(() => {
    const cur = new Map(bill.book.items.map((i) => [i.label, i]));
    const names = new Set(data.candidates.map((c) => c.label));
    return [
      ...data.candidates.map((c) => ({ label: c.label, bookId: c.bookId, note: c.done ? '배부함' : '배부 예정', on: cur.has(c.label), price: String(cur.get(c.label)?.amount ?? known(c.label) ?? '') })),
      ...bill.book.items.filter((i) => !names.has(i.label)).map((i) => ({ label: i.label, bookId: i.bookId, note: '직접 추가', on: true, price: String(i.amount) })),
    ];
  });
  const [bad, setBad] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [nn, setNn] = useState(''), [np, setNp] = useState('');
  const set = (i: number, p: Partial<Row>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const picked = rows.filter((r) => r.on);
  const save = usePayMutation((items: { label: string; amount: number; bookId: number | null }[]) => paymentsApi.setBook(bill.student.id, bill.month, items), {
    success: (_b, items) => (items.length ? `${bill.student.name} 교재비 ${items.length}권을 저장했어요.` : `${bill.student.name} 교재비를 비웠어요.`),
    onDone: onClose,
  });
  const submit = () => {
    const i = rows.findIndex((r) => r.on && !(+r.price > 0));
    if (i >= 0) { setBad(i); setErr('체크한 교재는 가격을 입력해 주세요.'); document.getElementById(`bkp${i}`)?.focus(); return; }
    save.mutate(picked.map((r) => ({ label: r.label, amount: Math.round(+r.price), bookId: r.bookId })));
  };
  const add = () => {
    const label = nn.trim();
    if (!label) { document.getElementById('bkNew')?.focus(); return; }
    if (rows.some((r) => r.label === label)) { toast.info('이미 목록에 있어요.'); return; }
    const found = data.suggest.find((s) => s.label === label);
    setRows((r) => [...r, { label, bookId: found?.bookId ?? null, note: '직접 추가', on: true, price: np || String(known(label) ?? '') }]);
    setNn(''); setNp('');
    setTimeout(() => document.getElementById(`bkp${rows.length}`)?.focus(), 0);
  };
  return <Modal title={<StudentTitle bill={bill} />} titleId="bkT" className="bkm" onClose={onClose}
    footer={<>
      <div className="errmsg" role="alert">{err}</div>
      <div className="ft"><div className="tot">선택 <b>{picked.length}</b>권 · 합계 <b>{won(picked.reduce((a, r) => a + (+r.price || 0), 0))}</b></div>
        <button type="button" className="btn ghost" onClick={onClose}>취소</button>
        <button type="button" className="btn" disabled={save.isPending} onClick={submit}>저장</button></div>
    </>}>
    <div className="bd">
      {!rows.length && <p className="muted">배부하기로 한 교재가 없어요. 아래에서 직접 추가할 수 있어요.</p>}
      {rows.map((r, i) => <div className="bk" key={r.label}>
        <input type="checkbox" className="ck" id={`bk${i}`} checked={r.on} onChange={(e) => { set(i, { on: e.target.checked }); if (e.target.checked && !r.price) setTimeout(() => document.getElementById(`bkp${i}`)?.focus(), 0); }} />
        <label htmlFor={`bk${i}`}><span>{r.label}</span><small>{r.note}</small></label>
        <input id={`bkp${i}`} className={`pin${bad === i ? ' err' : ''}`} type="number" inputMode="numeric" min={0} step={500} value={r.price} placeholder="가격(원)" aria-label={`${r.label} 가격`}
          onChange={(e) => { set(i, { price: e.target.value }); setBad(null); setErr(''); }} />
      </div>)}
      <div className="addrow">
        <input id="bkNew" list="bkDl" value={nn} placeholder="다른 교재 직접 추가" aria-label="추가할 교재 이름" onChange={(e) => setNn(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <input type="number" inputMode="numeric" min={0} step={500} value={np} placeholder="가격(원)" aria-label="추가할 교재 가격" onChange={(e) => setNp(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button className="btn ghost sm" type="button" onClick={add}>추가</button>
        <datalist id="bkDl">{data.suggest.map((s) => <option key={s.bookId} value={s.label} />)}</datalist>
      </div>
    </div>
  </Modal>;
}
