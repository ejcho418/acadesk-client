import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import StudentDialog from '../components/StudentDialog';
import StudentName from '../components/StudentName';
import { MonthSelect, Pills, SearchBox } from '../components/payUi';
import { useInvoices, usePayMutation, usePaySettings } from '../hooks/usePayments';
import { BOOK_LIST_TAG, billM, messageText, monthChoices, won } from '../lib/billing';
import { paymentsApi } from '../services/paymentsApi';
import { messageOf } from '../utils/errorMessage';

type Kind = 'edu' | 'book';
async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); toast.success('복사했어요.'); }
  catch {
    const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select();
    try { document.execCommand('copy'); toast.success('복사했어요.'); } catch { toast.error('복사하지 못했어요. 직접 선택해서 복사해 주세요.'); }
    a.remove();
  }
}

// 결제선생 메시지: 결제선생을 쓰는 학생에게만 청구서 문구를 자동으로 만들어 줍니다.
export default function PayMessagePage() {
  const qc = useQueryClient();
  const [m, setM] = useState(billM);
  const [kind, setKind] = useState<Kind>('edu');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const settings = usePaySettings();
  const inv = useInvoices(m);
  const tpl = settings.data?.templates[kind] ?? '';
  const [draft, setDraft] = useState('');
  const [hint, setHint] = useState('');
  const taRef = useRef<HTMLTextAreaElement>(null);
  const insertTag = (tag: string) => {
    const el = taRef.current, at = el?.selectionStart ?? draft.length, to = el?.selectionEnd ?? at;
    setDraft(draft.slice(0, at) + tag + draft.slice(to)); setHint('');
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + tag.length, at + tag.length); });
  };
  useEffect(() => { setDraft(tpl); }, [tpl]);
  useEffect(() => { setHint(''); }, [kind]);

  const saveTpl = useMutation({
    mutationFn: () => paymentsApi.saveTemplate(kind, draft),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['pay', 'settings'] }); setHint('저장했어요.'); },
    onError: (e) => setHint(messageOf(e)),
  });
  const resetTpl = useMutation({
    mutationFn: () => paymentsApi.resetTemplate(kind),
    onSuccess: async (body) => { await qc.invalidateQueries({ queryKey: ['pay', 'settings'] }); setDraft(body); setHint('처음 문구로 돌렸어요.'); },
    onError: (e) => setHint(messageOf(e)),
  });
  const sent = usePayMutation((v: { id: number; on: boolean }) => paymentsApi.setSent(v.id, m, kind, v.on), {
    month: () => m,
    optimistic: (r, v) => (r.student.id !== v.id ? r : kind === 'edu' ? { ...r, edu: { ...r.edu, sent: v.on } } : { ...r, book: { ...r.book, sent: v.on } }),
  });

  const all = (inv.data ?? []).filter((b) => b.student.payMethod === '결제선생' && (kind === 'edu' || b.book.items.length > 0));
  const rows = all.filter((b) => !q.trim() || b.student.name.includes(q.trim()));
  const KN = kind === 'edu' ? '교육비' : '교재비';
  const textOf = (b: (typeof all)[number]) => messageText(tpl, m, kind === 'book' ? b.book.items : null);
  const isSent = (b: (typeof all)[number]) => (kind === 'edu' ? b.edu.sent : b.book.sent);

  return <>
    <div className="ptools"><label className="lbl" htmlFor="msM">청구 월</label><MonthSelect id="msM" value={m} months={monthChoices()} onChange={setM} />
      <Pills label="청구서 종류" value={kind} onChange={setKind} options={[['edu', '교육비'], ['book', '교재비']]} /><SearchBox id="msQ" value={q} onChange={setQ} /></div>
    <section className="card tmpl" style={{ marginBottom: 18 }}><h2>문구 틀</h2>
      <label className="lbl" htmlFor="tplT" style={{ fontSize: 14, color: 'var(--ink-soft)' }}>{KN} 청구서 문구</label>
      <textarea id="tplT" ref={taRef} rows={kind === 'book' ? 5 : 3} value={draft} maxLength={2000} onChange={(e) => { setDraft(e.target.value); setHint(''); }} />
      <div className="tagrow"><span className="muted">누르면 커서 자리에 넣어요</span>
        <button type="button" className="tagbtn" id="tagMonth" onClick={() => insertTag('@익월@')}>@익월@ <small>청구 월</small></button>
        {kind === 'book' && <button type="button" className="tagbtn" id="tagBooks" onClick={() => insertTag(BOOK_LIST_TAG)}>@교재목록@ <small>교재명 : 금액원</small></button>}</div>
      {kind === 'book' && <p className="hintd" style={{ margin: '4px 0 10px' }}>{draft.includes(BOOK_LIST_TAG) ? '@교재목록@ 자리에 학생마다 받을 교재가 한 줄씩 들어갑니다.' : '@교재목록@ 를 넣지 않으면 문구 맨 끝에 교재 목록(교재명 : 금액원)이 자동으로 붙습니다.'}</p>}
      <div className="row"><button className="btn sm" id="tplSave" type="button" disabled={!draft.trim() || saveTpl.isPending} onClick={() => saveTpl.mutate()}>문구 저장</button>
        <button className="btn ghost sm" id="tplReset" type="button" disabled={resetTpl.isPending} onClick={() => resetTpl.mutate()}>처음 문구로</button>
        <span className="hintd" role="status">{hint}</span></div></section>
    <div className="psum"><b>{m.slice(0, 4)}년 {+m.slice(5)}월 {KN}</b> · 결제선생 학생 {all.length}명 중 <b>{all.filter(isSent).length}명</b>에게 보냈어요.</div>
    <div className="tablewrap"><table className="tbl ptbl" style={{ minWidth: 760 }}>
      <thead><tr><th>이름</th><th>학년</th><th className="r">금액</th><th>보낼 문구</th><th className="ckc">복사</th><th className="ckc">보냄</th></tr></thead>
      <tbody>
        {rows.map((b) => <tr key={b.student.id} className={isSent(b) ? 'done' : ''}>
          <td className="top"><button className="nmbtn" type="button" onClick={() => setOpen(b.student.id)}><StudentName name={b.student.name} level={b.student.level} /></button></td>
          <td className="top">{b.student.grade}</td><td className="r amt top">{won(kind === 'edu' ? b.edu.amount : b.book.total)}</td>
          <td><pre className="msgpre">{textOf(b)}</pre></td>
          <td className="ckc top"><button className="pbtn go" type="button" aria-label={`${b.student.name} 문구 복사`} onClick={() => void copyText(textOf(b))}>복사</button></td>
          <td className="ckc top"><input type="checkbox" className="ck" checked={isSent(b)} aria-label={`${b.student.name} 문구 보냄`}
            onChange={(e) => sent.mutate({ id: b.student.id, on: e.target.checked })} /></td></tr>)}
        {!rows.length && <tr><td colSpan={6} className="muted" style={{ textAlign: 'center', padding: 28 }}>{inv.isLoading ? '불러오는 중...' : all.length ? '조건에 맞는 학생이 없어요.' : '보낼 학생이 없어요.'}</td></tr>}
      </tbody></table></div>
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}
