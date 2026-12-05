import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { booksApi } from '../services/booksApi';
import { paymentsApi } from '../services/paymentsApi';
import { progressApi } from '../services/progressApi';
import { studentsApi } from '../services/studentsApi';
import { LEVEL_NAME } from '../lib/student';
import { mdLabel, todayYmd } from '../lib/date';
import { KIND_NAME, billM, curM, issueDate, mLabel, shiftM, won } from '../lib/billing';
import { parseTerm, termLabel } from '../lib/exam';
import { useAuth } from '../contexts/AuthContext';
import { isManager } from '../utils/roles';
import Modal from './Modal';
import StudentName from './StudentName';
import StudentEditForm from './StudentEditForm';
import { messageOf } from '../utils/errorMessage';
import type { PayLine, Student, StudentMaterials } from '../types/domain';

type Tab = 'pay' | 'mat' | 'prog';
const FAMILY = /^(.+?) (동생|언니|누나|형|오빠)$/;

// 학생 상세 팝업. 결제 내역·교재 배부 내역·진도 내역을 탭으로 보여 줍니다. 결제는 원장·실장에게만 보입니다.
export default function StudentDialog({ id, onClose, tab }: { id: number; onClose: () => void; tab?: Tab }) {
  const { user } = useAuth();
  const mgmt = isManager(user);
  const [cur, setCur] = useState(id);
  const [editing, setEditing] = useState(false);
  const [tabNow, setTabNow] = useState<Tab>(tab && (mgmt || tab !== 'pay') ? tab : mgmt ? 'pay' : 'mat');
  const q = useQuery({ queryKey: ['student', cur], queryFn: () => studentsApi.get(cur) });
  const s = q.data;
  const queryClient = useQueryClient();
  const everyone = useQuery({ queryKey: ['students', 'all'], queryFn: () => studentsApi.list({ status: 'all' }), staleTime: 60_000 });
  const rejoin = useMutation({
    mutationFn: () => studentsApi.update(cur, { isActive: true }),
    onSuccess: async (next) => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['students'] }), queryClient.invalidateQueries({ queryKey: ['student', cur] })]);
      toast.success(`${next.name} 학생을 다시 재원 처리했어요.`);
    },
    onError: (e) => toast.error(messageOf(e)),
  });
  const open = (nextId: number) => { setCur(nextId); setEditing(false); };
  const tabs: [Tab, string][] = [...(mgmt ? [['pay', '결제 내역'] as [Tab, string]] : []), ['mat', '교재 배부 내역'], ['prog', '진도 내역']];
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex(([k]) => k === tabNow);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]![0];
    setTabNow(next);
    requestAnimationFrame(() => document.getElementById(`stab-${next}`)?.focus());
  };

  const actions = s && mgmt && !editing
    ? (s.isActive
      ? <button className="btn ghost sm" type="button" onClick={() => setEditing(true)}>정보 수정</button>
      : <button className="btn ghost sm" type="button" disabled={rejoin.isPending} onClick={() => rejoin.mutate()}>재원 복귀</button>)
    : null;
  const title = s ? <><StudentName name={s.name} level={s.level} />{s.level && <span className={`lvchip ${s.level}`}>{LEVEL_NAME[s.level]}</span>}</> : '학생';
  const meta = s && <p className="meta">{editing ? '정보 수정' : <>{s.school} {s.grade}{s.birthYear ? ` · ${s.birthYear}년생` : ''}{!s.isActive ? <> · <b className="wdtag">퇴원 {s.leftOn ?? ''}</b></> : s.attendDays ? ` · ${s.attendDays}` : ''}</>}</p>;

  return <Modal title={title} titleId="stuTitle" onClose={onClose} head={meta} actions={actions}>
    {q.isLoading && <p className="empty">불러오는 중...</p>}
    {q.isError && <p className="empty" role="alert">{messageOf(q.error)}</p>}
    {s && (editing
      ? <StudentEditForm s={s} onCancel={() => setEditing(false)} onSaved={(next) => (next.isActive ? setEditing(false) : onClose())} />
      : <Body s={s} mgmt={mgmt} people={everyone.data ?? []} onOpen={open} onClose={onClose} tab={tabNow} tabs={tabs} onTab={setTabNow} onTabKey={onTabKey} />)}
  </Modal>;
}

function Body({ s, mgmt, people, onOpen, onClose, tab, tabs, onTab, onTabKey }: {
  s: Student; mgmt: boolean; people: Student[]; onOpen: (id: number) => void; onClose: () => void;
  tab: Tab; tabs: [Tab, string][]; onTab: (t: Tab) => void; onTabKey: (e: KeyboardEvent<HTMLDivElement>) => void;
}) {
  const navigate = useNavigate();
  const mats = useQuery({ queryKey: ['materials', s.id], queryFn: () => booksApi.studentMaterials(s.id) });
  const dl = (k: string, v: ReactNode) => <div><dt>{k}</dt><dd>{v}</dd></div>;
  const go = (to: string) => { onClose(); navigate(to); };
  const rel = s.family.map((f, i) => {
    const m = FAMILY.exec(f);
    const hit = m ? people.find((p) => p.name === m[1] && p.id !== s.id) : undefined;
    return <span key={f}>{i > 0 && ', '}{hit && m ? <><button type="button" className="lnk" onClick={() => onOpen(hit.id)}>{hit.name}</button> {m[2]}</> : f}</span>;
  });
  const hasExam = (mats.data?.exam.length ?? 0) > 0;
  return <>
    <dl className="minfo">
      {dl('학교', s.school)}{dl('학년', `${s.grade.slice(1)}학년${s.birthYear ? ` (${s.birthYear}년생)` : ''}`)}
      {dl('등원 요일', s.attendDays || '-')}{dl('수준', s.level ? <span className={`lvchip ${s.level}`}>{LEVEL_NAME[s.level]}</span> : '-')}
      {dl('학생 전화', s.studentPhone || '-')}{dl('학부모 전화', s.parentPhone || '-')}
      {dl('제휴', s.partner || '-')}{dl('가족정보', s.family.length ? rel : '-')}
      {mgmt && <>{dl('결제수단', s.payMethod || '-')}{dl('결제선생 번호', s.payTel || '-')}</>}
    </dl>
    <div className="mlinks">
      <a href={`#/classes/regular/timetable?hl=${s.id}`} onClick={(e) => { e.preventDefault(); go(`/classes/regular/timetable?hl=${s.id}`); }}>
        {s.attendDays ? `시간표에서 보기 (${s.attendDays})` : '시간표에서 보기'} →</a>
      {hasExam && <a href={`#/classes/exam/roster?hl=${s.id}`} onClick={(e) => { e.preventDefault(); go(`/classes/exam/roster?hl=${s.id}`); }}>내신 학생 명단에서 보기 →</a>}
    </div>
    <div className="mdiv" />
    <div className="mtabs" role="tablist" aria-label="상세 내역" onKeyDown={onTabKey}>
      {tabs.map(([k, t]) => <button key={k} id={`stab-${k}`} type="button" role="tab" aria-selected={tab === k} aria-controls="stuPanel" tabIndex={tab === k ? 0 : -1} onClick={() => onTab(k)}>{t}</button>)}
    </div>
    <div className="mpanel" role="tabpanel" id="stuPanel" aria-labelledby={`stab-${tab}`}>
      {tab === 'pay' && mgmt && <PayPanel s={s} />}
      {tab === 'mat' && <MatPanel q={mats} go={go} />}
      {tab === 'prog' && <ProgPanel s={s} />}
    </div>
  </>;
}

// 청구 전: 아직 발행일이 오지 않은 달의 청구
const isUpcoming = (l: PayLine) => !l.paid && l.month > curM() && (l.month > billM() || todayYmd() < issueDate(curM()));

function PayPanel({ s }: { s: Student }) {
  const from = shiftM(billM(), -11);
  const q = useQuery({ queryKey: ['pay', 'lines', from, billM(), s.id], queryFn: () => paymentsApi.lines(from, billM(), s.id) });
  const rows = useMemo(() => [...(q.data ?? [])].sort((a, b) => b.month.localeCompare(a.month) || a.kind.localeCompare(b.kind)), [q.data]);
  if (q.isLoading) return <p className="muted">불러오는 중...</p>;
  if (q.isError) return <p className="empty" role="alert">{messageOf(q.error)}</p>;
  if (!rows.length) return <p className="muted" style={{ margin: 0 }}>아직 청구된 내역이 없어요.</p>;
  return <div className="tablewrap"><table className="tbl"><thead><tr><th>청구월</th><th>구분</th><th>청구액</th><th>결제수단</th><th>상태</th><th>결제일</th></tr></thead><tbody>
    {rows.map((l) => {
      const up = isUpcoming(l);
      return <tr key={`${l.month}-${l.kind}-${l.id ?? l.label}`}>
        <td>{mLabel(l.month)}</td>
        <td>{KIND_NAME[l.kind]}{l.kind === 'book' && l.items.length > 0 && <> <small className="muted">{l.items.length}권</small></>}{l.kind === 'extra' && l.label && <> <small className="muted">{l.label}</small></>}</td>
        <td>{won(l.amount)}{l.discount > 0 && <> <span className="tag">할인 -{l.discount}%</span></>}</td>
        <td className="mth">{l.via || l.payMethod || '-'}</td>
        <td><span className={l.paid ? 'st-ok' : up ? 'muted' : 'st-no'}>{l.paid ? '납부' : up ? '청구 전' : '미납'}</span></td>
        <td className="muted">{l.paidOn ?? '—'}</td>
      </tr>;
    })}</tbody></table></div>;
}

function MatPanel({ q, go }: { q: { data?: StudentMaterials; isLoading: boolean; isError: boolean; error: unknown }; go: (to: string) => void }) {
  if (q.isLoading) return <p className="muted">불러오는 중...</p>;
  if (q.isError) return <p className="empty" role="alert">{messageOf(q.error)}</p>;
  const reg = (q.data?.regular ?? []).filter((c) => c.books.length);
  const exam = q.data?.exam ?? [];
  if (!reg.length && !exam.length) return <p className="muted" style={{ margin: 0 }}>배부할 교재가 아직 정해지지 않았어요.</p>;
  const terms = [...new Set(exam.map((e) => e.term))];
  const book = (b: { id: number; name: string }, done: boolean) => <span className={`mat ${done ? 'done' : ''}`} key={`${b.id}-${b.name}`}>
    <span className="dot" aria-hidden="true" />
    <a href={`#/materials/stock/${b.id}`} onClick={(e) => { e.preventDefault(); go(`/materials/stock/${b.id}`); }}>{b.name}</a></span>;
  return <div className="mat-list">
    {terms.map((t) => {
      const list = exam.filter((e) => e.term === t);
      const multi = list.some((e) => e.rangeKind !== '교과서');   // 모의고사·부교재가 있으면 구분을 앞에 붙여요
      const cats = [...new Set(list.map((e) => `${e.rangeKind}|${e.category}`))];
      const done = list.filter((e) => e.done).length;
      return <section key={t}><h4>{termLabel(parseTerm(t))} 내신</h4>
        <div className="prog" role="img" aria-label={`배부 ${done}/${list.length}`}><i style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} /></div>
        {cats.map((c) => { const [kind = '', cat = ''] = c.split('|'); return <div className="cat" key={c}><b>{multi ? `${kind} · ${cat}` : cat}</b><div className="cellmats">{list.filter((e) => `${e.rangeKind}|${e.category}` === c).map((e) => book(e.book, e.done))}</div></div>; })}
        <p className="note">{done}/{list.length}권 받았어요.</p></section>;
    })}
    {reg.map((c) => {
      const done = c.books.filter((b) => b.done).length;
      return <section key={c.classId}><h4>일반 수업 · {c.className} <small>{done}/{c.books.length}권 받았어요</small></h4>
        <div className="cat"><div className="cellmats">{c.books.map((b) => book(b, b.done))}</div></div>
        <p className="note"><a href="#/classes/regular/handout" onClick={(e) => { e.preventDefault(); go('/classes/regular/handout'); }}>교재 배부 체크에서 바꾸기 →</a></p></section>;
    })}
  </div>;
}

function ProgPanel({ s }: { s: Student }) {
  const q = useQuery({ queryKey: ['progress', 'student', s.id], queryFn: () => progressApi.ofStudent(s.id, 30) });
  if (q.isLoading) return <p className="muted">불러오는 중...</p>;
  if (q.isError) return <p className="empty" role="alert">{messageOf(q.error)}</p>;
  const rows = q.data ?? [];
  if (!rows.length) return <p className="muted" style={{ margin: 0 }}>아직 기록된 진도가 없어요. 클래스 &gt; 진도 입력에서 수업 후에 적을 수 있어요.</p>;
  return <div className="tablewrap"><table className="tbl"><thead><tr><th>날짜</th><th>반</th><th>출결</th><th>교재</th><th>진도</th><th>숙제</th><th>메모</th></tr></thead><tbody>
    {rows.map((r) => <tr key={`${r.date}-${r.classId}`}>
      <td>{mdLabel(r.date).replace(/ \(.\)/, '')}</td><td className="muted">{r.days}{r.room ? ` · ${r.room}` : ''}</td>
      <td>{r.att ? <span className={r.att === '결석' ? 'st-no' : 'muted'}>{r.att}</span> : '출석'}</td>
      <td>{r.book || '—'}</td><td>{r.range || '—'}</td><td>{r.hw || '—'}</td><td className="muted" style={{ whiteSpace: 'normal' }}>{r.memo}</td>
    </tr>)}</tbody></table></div>;
}
