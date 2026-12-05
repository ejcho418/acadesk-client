import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import BillBookModal from '../components/BillBookModal';
import InvoiceModal from '../components/InvoiceModal';
import StudentDialog from '../components/StudentDialog';
import StudentName from '../components/StudentName';
import { MethodPills, MethodTag, MonthSelect, SearchBox, type MethodFilter } from '../components/payUi';
import { useInvoices, usePayMutation } from '../hooks/usePayments';
import { billLines, defaultInvoiceMonth, mdSlash, monthChoices, sumBy, won } from '../lib/billing';
import { paymentsApi } from '../services/paymentsApi';
import { todayYmd } from '../lib/date';
import { messageOf } from '../utils/errorMessage';
import type { Bill } from '../types/domain';

// 청구서: 한 달치 교육비·교재비·기타 청구를 전 학생 한 화면에서 체크합니다.
export default function PayInvoicePage() {
  const [m, setM] = useState(defaultInvoiceMonth);
  const [method, setMethod] = useState<MethodFilter>('all');
  const [only, setOnly] = useState(false);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [bookFor, setBookFor] = useState<number | null>(null);
  const [edit, setEdit] = useState<{ id: number; extra: boolean } | null>(null);
  const [reg, setReg] = useState(false);
  const inv = useInvoices(m);
  const all = useMemo(() => inv.data ?? [], [inv.data]);
  const lines = useMemo(() => billLines(all), [all]);
  const paidL = lines.filter((l) => l.paid), unL = lines.filter((l) => !l.paid);
  const pay = all.filter((b) => b.student.payMethod === '결제선생');
  const kindSum = (k: string) => sumBy(lines.filter((l) => l.kind === k), (l) => l.amount);
  const rows = all.filter((b) => (method === 'all' || b.student.payMethod === method) && (!q.trim() || b.student.name.includes(q.trim()))
    && (!only || !b.edu.paid || (b.book.items.length > 0 && !b.book.paid) || (b.extras.length > 0 && !b.extras.every((x) => x.paid))));

  const toggle = usePayMutation((v: { b: Bill; kind: 'edu' | 'book' | 'extras'; on: boolean }) =>
    paymentsApi.setPaid(v.b.student.id, v.b.month, { kind: v.kind, paid: v.on, paidOn: v.on ? todayYmd() : undefined }), {
    month: (v) => v.b.month,
    optimistic: (r, v) => {
      if (r.student.id !== v.b.student.id) return r;
      const on = v.on, d = on ? todayYmd() : null;
      return v.kind === 'edu' ? { ...r, edu: { ...r.edu, paid: on, paidOn: d } }
        : v.kind === 'book' ? { ...r, book: { ...r.book, paid: on, paidOn: d } }
        : { ...r, extras: r.extras.map((x) => ({ ...x, paid: on, paidOn: on ? x.paidOn ?? d : null })) };
    },
  });
  const exAll = (b: Bill) => b.extras.length > 0 && b.extras.every((x) => x.paid);
  const exPart = (b: Bill) => b.extras.some((x) => x.paid) && !exAll(b);
  const dt = (d: string | null) => (d ? <small>{mdSlash(d)}</small> : null);
  const bookBill = bookFor !== null ? all.find((b) => b.student.id === bookFor) : null;

  return <>
    <div className="ptools"><label className="lbl" htmlFor="invM">청구 월</label><MonthSelect id="invM" value={m} months={monthChoices()} onChange={setM} />
      <SearchBox id="invQ" value={q} onChange={setQ} /><MethodPills value={method} onChange={setMethod} />
      <label className="only"><input type="checkbox" className="ck" id="invOnly" checked={only} onChange={(e) => setOnly(e.target.checked)} /> 안 낸 항목만</label>
      <span className="grow" /><button className="btn sm" id="invNew" type="button" onClick={() => setReg(true)}>+ 청구 등록</button></div>
    {inv.isError && <p className="errmsg" role="alert">{messageOf(inv.error)}</p>}
    <div className="tiles" style={{ marginBottom: 16 }}>
      <div className="tile"><small>청구 합계</small><b>{won(sumBy(lines, (l) => l.amount))}</b>
        <span className="sub2">교육비 {won(kindSum('edu'))} · 교재비 {won(kindSum('book'))}{lines.some((l) => l.kind === 'extra') ? ` · 기타 ${won(kindSum('extra'))}` : ''}</span></div>
      <div className="tile"><small>수납</small><b>{won(sumBy(paidL, (l) => l.amount))}</b><span className="sub2">{paidL.length} / {lines.length}건</span></div>
      <div className={`tile${unL.length ? ' alert' : ''}`}><small>아직 안 낸 금액</small><b>{won(sumBy(unL, (l) => l.amount))}</b>
        <span className="sub2">{unL.length}건 · {new Set(unL.map((l) => l.studentId)).size}명</span></div>
      <Link className="tile" to="/payments/message"><small>결제선생 자동 문구</small><b>{pay.length}<em>명</em></b>
        <span className="sub2">교육비 문구 발송 {pay.filter((b) => b.edu.sent).length}/{pay.length} →</span></Link>
    </div>
    <div className="tablewrap"><table className="tbl ptbl" style={{ minWidth: 960 }}>
      <thead><tr><th>이름</th><th>학년</th><th>결제수단</th><th className="r psep">교육비</th><th className="ckc">수납</th><th className="psep">교재비</th><th className="ckc">수납</th><th className="psep">기타</th><th className="ckc">수납</th><th /></tr></thead>
      <tbody>
        {rows.map((b) => {
          const s = b.student, hasBook = b.book.items.length > 0, exSum = sumBy(b.extras, (x) => x.amount);
          return <tr key={s.id} className={b.edu.paid && (!hasBook || b.book.paid) ? 'done' : ''}>
            <td><button className="nmbtn" type="button" onClick={() => setOpen(s.id)}><StudentName name={s.name} level={s.level} /></button></td>
            <td>{s.grade}</td><td><MethodTag m={s.payMethod} /></td>
            <td className="r psep amt">{won(b.edu.amount)}{b.edu.discount > 0 && <> <span className="tag">할인 -{b.edu.discount}%</span></>}
              {b.edu.custom && <> <span className="tag adj" title="기본 금액과 다르게 직접 입력한 금액">조정</span></>}
              {b.edu.note && <> <small className="muted" title={b.edu.note}>메모</small></>}</td>
            <td className="ckc"><input type="checkbox" className="ck" checked={b.edu.paid} aria-label={`${s.name} 교육비 수납`} 
              onChange={(e) => toggle.mutate({ b, kind: 'edu', on: e.target.checked })} />{b.edu.paid && dt(b.edu.paidOn)}</td>
            <td className="psep">{hasBook
              ? <button className="pbtn on" type="button" aria-label={`${s.name} 교재 ${b.book.items.length}권 수정`} onClick={() => setBookFor(s.id)}>{b.book.items.length}권 · {won(b.book.total)}</button>
              : <button className="pbtn" type="button" onClick={() => setBookFor(s.id)}>교재 선택</button>}</td>
            <td className="ckc">{hasBook
              ? <><input type="checkbox" className="ck" checked={b.book.paid} aria-label={`${s.name} 교재비 수납`} 
                onChange={(e) => toggle.mutate({ b, kind: 'book', on: e.target.checked })} />{b.book.paid && dt(b.book.paidOn)}</>
              : <span className="muted">—</span>}</td>
            <td className="psep"><button className={`pbtn${b.extras.length ? ' on' : ''}`} type="button"
              aria-label={`${s.name} 기타 청구 ${b.extras.length ? `${b.extras.length}건 수정` : '추가'}`} onClick={() => setEdit({ id: s.id, extra: true })}>
              {b.extras.length ? `${b.extras.length}건 · ${won(exSum)}` : '+ 추가'}</button></td>
            <td className="ckc">{b.extras.length
              ? <><input type="checkbox" className="ck" checked={exAll(b)} aria-label={`${s.name} 기타 청구 수납`} 
                ref={(el) => { if (el) el.indeterminate = exPart(b); }} onChange={(e) => toggle.mutate({ b, kind: 'extras', on: e.target.checked })} />
                {exAll(b) && dt(b.extras.map((x) => x.paidOn ?? '').sort().pop() ?? null)}</>
              : <span className="muted">—</span>}</td>
            <td><button className="pbtn" type="button" aria-label={`${s.name} ${m.slice(0, 4)}년 ${+m.slice(5)}월 청구서 수정`} onClick={() => setEdit({ id: s.id, extra: false })}>수정</button></td>
          </tr>;
        })}
        {!rows.length && <tr><td colSpan={10} className="muted" style={{ textAlign: 'center', padding: 28 }}>{inv.isLoading ? '불러오는 중...' : '조건에 맞는 학생이 없어요.'}</td></tr>}
      </tbody>
      <tfoot><tr><td colSpan={3}>보이는 {rows.length}명 합계</td><td className="r psep amt">{won(sumBy(rows, (b) => b.edu.amount))}</td>
        <td className="ckc">{rows.filter((b) => b.edu.paid).length}/{rows.length}</td><td className="psep amt">{won(sumBy(rows, (b) => b.book.total))}</td>
        <td className="ckc">{rows.filter((b) => b.book.paid).length}/{rows.filter((b) => b.book.items.length).length}</td>
        <td className="psep amt">{won(sumBy(rows, (b) => sumBy(b.extras, (x) => x.amount)))}</td>
        <td className="ckc">{rows.filter(exAll).length}/{rows.filter((b) => b.extras.length).length}</td><td /></tr></tfoot>
    </table></div>
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
    {bookBill && <BillBookModal bill={bookBill} onClose={() => setBookFor(null)} />}
    {edit && <InvoiceModal month={m} studentId={edit.id} focusExtra={edit.extra} onClose={() => setEdit(null)} />}
    {reg && <InvoiceModal month={m} register onClose={() => setReg(false)} onDone={(mm) => { if (mm !== m) setM(mm); setQ(''); setMethod('all'); setOnly(false); }} />}
  </>;
}
