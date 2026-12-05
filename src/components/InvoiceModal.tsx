import { useState } from 'react';
import { toast } from 'react-toastify';
import Modal from './Modal';
import Tip from './Tip';
import StudentName from './StudentName';
import BillBookModal from './BillBookModal';
import { MonthSelect } from './payUi';
import { useInvoices, usePayMutation } from '../hooks/usePayments';
import { paymentsApi } from '../services/paymentsApi';
import { EXTRA_PRESETS, mLabel, monthChoices, won } from '../lib/billing';
import { todayYmd } from '../lib/date';
import type { Bill } from '../types/domain';

interface XRow { key: number; id?: number; label: string; amount: string; paid: boolean; date: string }
interface Form { edu: string; note: string; paid: boolean; date: string; extras: XRow[] }
let keySeq = 1;
const init = (b: Bill): Form => ({
  edu: String(b.edu.amount), note: b.edu.note, paid: b.edu.paid, date: b.edu.paid ? b.edu.paidOn ?? '' : '',
  extras: b.extras.map((x) => ({ key: keySeq++, id: x.id, label: x.label, amount: String(x.amount), paid: x.paid, date: x.paid ? x.paidOn ?? '' : '' })),
});

// 청구서 수정·등록 팝업: 한 학생의 한 달 청구서(교육비·교재비·기타 청구)를 한 번에 고칩니다.
export default function InvoiceModal({ month, studentId, register, focusExtra, onClose, onDone }: {
  month: string; studentId?: number; register?: boolean; focusExtra?: boolean; onClose: () => void; onDone?: (month: string, studentId: number) => void;
}) {
  const [m, setM] = useState(month);
  const [typed, setTyped] = useState('');
  const rows = useInvoices(m);
  const sid = register ? rows.data?.find((r) => r.student.name === typed.trim())?.student.id : studentId;
  const bill = rows.data?.find((r) => r.student.id === sid);
  const key = bill ? `${m}|${bill.student.id}` : '';
  const [fk, setFk] = useState('');
  const [f, setF] = useState<Form>({ edu: '', note: '', paid: false, date: '', extras: [] });
  if (key !== fk) {                                  // 학생·달이 바뀌면 입력칸을 새 청구서로 채웁니다.
    setFk(key);
    if (bill) {
      const next = init(bill);
      if (focusExtra && !next.extras.length) next.extras.push({ key: keySeq++, label: '', amount: '', paid: false, date: '' });
      setF(next);
    }
  }
  const [err, setErr] = useState('');
  const [bad, setBad] = useState('');
  const [bookFor, setBookFor] = useState<Bill | null>(null);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const setX = (key: number, p: Partial<XRow>) => setF((x) => ({ ...x, extras: x.extras.map((r) => (r.key === key ? { ...r, ...p } : r)) }));
  const fail = (msg: string, id: string) => { setErr(msg); setBad(id); setTimeout(() => document.getElementById(id)?.focus(), 0); };

  const save = usePayMutation((body: Parameters<typeof paymentsApi.saveInvoice>[2]) => paymentsApi.saveInvoice(bill!.student.id, m, body), {
    success: (b) => (register ? `${b.student.name} ${mLabel(m)} 청구를 등록했어요.` : `${b.student.name} ${mLabel(m)} 청구서를 저장했어요.`),
    onDone: (b) => { onClose(); onDone?.(m, b.student.id); },
  });
  const submit = () => {
    setErr(''); setBad('');
    if (!bill) return fail('학생을 골라 주세요.', 'ivStu');
    const amt = f.edu === '' ? NaN : Math.round(+f.edu);
    if (!(amt >= 0)) return fail('교육비 금액을 0원 이상으로 입력해 주세요.', 'ivEdu');
    const extras: { id?: number; label: string; amount: number; paid: boolean; paidOn?: string }[] = [];
    for (const [i, r] of f.extras.entries()) {
      if (!r.label.trim() && !r.amount) continue;                               // 완전히 빈 줄은 무시
      if (!r.label.trim()) return fail('기타 청구는 항목 이름을 입력해 주세요.', `ivxl${i}`);
      if (!(+r.amount > 0)) return fail('기타 청구는 금액을 1원 이상으로 입력해 주세요.', `ivxa${i}`);
      if (r.paid && !r.date) return fail('수납일을 입력해 주세요.', `ivxd${i}`);
      extras.push({ id: r.id, label: r.label.trim(), amount: Math.round(+r.amount), paid: r.paid, paidOn: r.paid ? r.date : undefined });
    }
    if (f.paid && !f.date) return fail('수납일을 입력해 주세요.', 'ivEduDate');
    save.mutate({ eduAmount: amt, eduNote: f.note.trim(), eduPaid: f.paid, eduPaidOn: f.paid ? f.date : undefined, extras });
  };
  const exSum = f.extras.reduce((a, r) => a + (+r.amount || 0), 0);
  const total = bill ? (+f.edu || 0) + bill.book.total + exSum : 0;
  const cls = (id: string) => `in${bad === id ? ' err' : ''}`;
  const live = bill && bookFor ? rows.data?.find((r) => r.student.id === bill.student.id) ?? bill : null;

  const title = register ? '청구 등록' : bill ? <><StudentName name={bill.student.name} level={bill.student.level} /> <span className="muted" style={{ fontSize: 16, fontWeight: 500 }}>{mLabel(m)} 청구서</span></> : '청구서';
  return <>
    <Modal title={title} titleId="ivT" className="bkm ivm" onClose={onClose}
      footer={<>
        <div className="errmsg" role="alert">{err}</div>
        <div className="ft"><div className="tot">{bill && <>이번 청구 합계 <b>{won(total)}</b></>}</div>
          <button type="button" className="btn ghost" onClick={onClose}>취소</button>
          <button type="button" className="btn" disabled={!bill || save.isPending} onClick={submit}>저장</button></div>
      </>}>
      {register && <div className="bd ivpick">
        <div className="fld"><label htmlFor="ivStu">학생</label>
          <input className={cls('ivStu')} id="ivStu" list="ivStuDl" placeholder="이름으로 찾기" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <datalist id="ivStuDl">{rows.data?.map((r) => <option key={r.student.id} value={r.student.name}>{r.student.grade}</option>)}</datalist></div>
        <div className="fld"><label htmlFor="ivMon">청구 월</label><MonthSelect id="ivMon" value={m} months={monthChoices()} onChange={(v) => { setM(v); }} /></div>
      </div>}
      <div className="bd">
        {!bill && <p className="muted" style={{ margin: '6px 0 0' }}>{register ? (typed.trim() && rows.data ? '이 달에 청구되는 학생이 아니에요. 다른 학생을 골라 주세요.' : '학생을 고르면 입력칸이 나와요.') : '불러오는 중...'}</p>}
        {bill && <>
          <section className="ivs"><h3>교육비</h3>
            <div className="ivg">
              <div className="fld"><label htmlFor="ivEdu">청구 금액(원)</label>
                <input className={cls('ivEdu')} id="ivEdu" type="number" inputMode="numeric" min={0} step={1000} value={f.edu} onChange={(e) => set({ edu: e.target.value })} />
                <p className="hint">기본 {won(bill.edu.base)}{bill.edu.discount ? ` (할인 -${bill.edu.discount}% 반영)` : ''}.{' '}
                  {+f.edu !== bill.edu.base && <button className="lk" type="button" onClick={() => set({ edu: String(bill.edu.base) })}>기본 금액으로 되돌리기</button>}</p></div>
              <div className="fld"><label htmlFor="ivEduNote">메모 <small className="muted">(선택)</small></label>
                <input className="in" id="ivEduNote" type="text" maxLength={60} value={f.note} placeholder="예: 형제 할인, 결석 정산" onChange={(e) => set({ note: e.target.value })} /></div>
            </div>
            <div className="ivp"><label className="xp"><input type="checkbox" className="ck" id="ivEduPaid" checked={f.paid}
              onChange={(e) => set({ paid: e.target.checked, date: e.target.checked ? f.date || todayYmd() : '' })} /> 수납함</label>
              <label className="lbl" htmlFor="ivEduDate">수납일</label>
              <input className={`${cls('ivEduDate')} xd`} id="ivEduDate" type="date" value={f.date} disabled={!f.paid} onChange={(e) => set({ date: e.target.value })} />
              {bill.edu.via && <span className="muted">{bill.edu.via}</span>}</div>
          </section>
          <section className="ivs"><h3>교재비</h3>
            <div className="ivp"><span>{bill.book.items.length ? `${bill.book.items.length}권 · ${won(bill.book.total)}${bill.book.paid ? ' · 수납' : ' · 미수납'}` : '없음'}</span>
              <button className="pbtn" type="button" onClick={() => setBookFor(bill)}>교재 선택</button></div>
          </section>
          <section className="ivs"><h3>기타 청구<Tip label="기타 청구">특강비·시험대비비처럼 교육비·교재비 말고 따로 받는 돈이에요.</Tip></h3>
            <div>{f.extras.map((r, i) => <div className="ivx" key={r.key}>
              <input className={`${cls(`ivxl${i}`)} xl`} id={`ivxl${i}`} list="ivDl" value={r.label} placeholder="항목 이름 (예: 특강비)" aria-label={`기타 청구 ${i + 1} 항목 이름`} autoFocus={focusExtra && !r.id && i === 0}
                onChange={(e) => setX(r.key, { label: e.target.value })} />
              <input className={`${cls(`ivxa${i}`)} xa pin`} id={`ivxa${i}`} type="number" inputMode="numeric" min={0} step={1000} value={r.amount} placeholder="금액(원)" aria-label={`기타 청구 ${i + 1} 금액`}
                onChange={(e) => setX(r.key, { amount: e.target.value })} />
              <label className="xp"><input type="checkbox" className="ck xpd" checked={r.paid} aria-label={`기타 청구 ${i + 1} 수납`}
                onChange={(e) => setX(r.key, { paid: e.target.checked, date: e.target.checked ? r.date || todayYmd() : '' })} /> 수납</label>
              <input className={`${cls(`ivxd${i}`)} xd`} id={`ivxd${i}`} type="date" value={r.date} disabled={!r.paid} aria-label={`기타 청구 ${i + 1} 수납일`} onChange={(e) => setX(r.key, { date: e.target.value })} />
              <button className="xbtn xrm" type="button" aria-label={`기타 청구 ${i + 1} 삭제`} onClick={() => setF((x) => ({ ...x, extras: x.extras.filter((q) => q.key !== r.key) }))}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
            </div>)}</div>
            <div><button className="pbtn" type="button" onClick={() => { if (f.extras.length >= 30) { toast.info('기타 청구는 30개까지 넣을 수 있어요.'); return; } set({ extras: [...f.extras, { key: keySeq++, label: '', amount: '', paid: false, date: '' }] }); setTimeout(() => document.getElementById(`ivxl${f.extras.length}`)?.focus(), 0); }}>+ 항목 추가</button></div>
            <datalist id="ivDl">{EXTRA_PRESETS.map((x) => <option key={x} value={x} />)}</datalist>
          </section>
        </>}
      </div>
    </Modal>
    {live && <BillBookModal bill={live} onClose={() => setBookFor(null)} />}
  </>;
}
