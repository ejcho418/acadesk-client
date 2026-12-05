import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { progressApi } from '../services/progressApi';
import { booksApi } from '../services/booksApi';
import { useBooks } from '../hooks/useMaterials';
import { useAuth } from '../contexts/AuthContext';
import { isManager } from '../utils/roles';
import { addDays, mdLabel, parseYmd, todayYmd, ymd } from '../lib/date';
import BookPicker from '../components/BookPicker';
import StudentName from '../components/StudentName';
import StudentDialog from '../components/StudentDialog';
import { messageOf } from '../utils/errorMessage';
import type { ProgressEntry, ProgressSession } from '../types/domain';

type Row = ProgressEntry;
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
const who = (c: ProgressSession) => c.teachers.map((t) => t.name).join(' & ') || '담당 미정';

// 진도 입력: 수업 후 학생별로 출결·교재·진도·숙제·메모를 기록합니다. 날짜를 고르면 그날 수업이 반·시간(3:30·5:00 …)별로 나뉘어 나옵니다.
export default function ProgressPage() {
  const { user } = useAuth();
  const mgmt = isManager(user);
  const [date, setDate] = useState(todayYmd);
  const [only, setOnly] = useState(true);
  const [open, setOpen] = useState<number | null>(null);
  const scope = mgmt && !only ? 'all' : 'mine';
  const q = useQuery({ queryKey: ['progress', date, scope], queryFn: () => progressApi.sessions(date, scope) });
  const weekend = [0, 6].includes(parseYmd(date).getDay());
  const move = (n: number) => setDate(ymd(addDays(parseYmd(date), n)));

  return <>
    <div className="ptools">
      <button type="button" className="pbtn" aria-label="전날" onClick={() => move(-1)}>‹</button>
      <input type="date" className="in" style={{ width: 160, height: 36 }} aria-label="수업 날짜" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      <button type="button" className="pbtn" aria-label="다음 날" onClick={() => move(1)}>›</button>
      <button type="button" className="pbtn" onClick={() => setDate(todayYmd())}>오늘</button>
      <span className="grow" />
      {mgmt && <div className="pills" role="group" aria-label="보는 범위">
        <button type="button" className="pill" aria-pressed={only} onClick={() => setOnly(true)}>내 반만</button>
        <button type="button" className="pill" aria-pressed={!only} onClick={() => setOnly(false)}>전체 반</button>
      </div>}
    </div>
    <div className="stackc">
      {q.isLoading && <p className="empty">불러오는 중...</p>}
      {q.isError && <p className="empty" role="alert">{messageOf(q.error)}</p>}
      {q.data && !q.data.length && <div className="dempty">
        {weekend ? '주말이라 수업이 없어요.' : `${mdLabel(date)}에는 ${mgmt && only ? '내가 맡은 ' : ''}수업이 없어요.`}
        {mgmt && only && !weekend && <> <button type="button" className="pbtn" onClick={() => setOnly(false)}>전체 반 보기</button></>}
      </div>}
      {q.data?.map((c) => <SessionCard key={`${date}|${c.classId}|${c.rowId}|${c.savedAt ?? ''}`} date={date} s={c} onOpen={setOpen} />)}
    </div>
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}

function SessionCard({ date, s, onOpen }: { date: string; s: ProgressSession; onOpen: (id: number) => void }) {
  const qc = useQueryClient();
  const books = useBooks();
  const classBooks = useQuery({ queryKey: ['handouts', 'books', s.classId], queryFn: () => booksApi.classBooks(s.classId) });
  const quick = (classBooks.data ?? []).map((b) => b.series || b.name);
  // 저장한 적이 없으면 지난 수업의 교재를 미리 채워 둡니다(범위 칸에는 지난번 범위가 흐리게 보입니다).
  const [rows, setRows] = useState<Record<number, Row>>(() => Object.fromEntries(s.students.map((p) => [p.id, { ...p.record, book: s.saved ? p.record.book : p.prev?.book ?? '' }])));
  const [all, setAll] = useState({ book: '', range: '', hw: '' });
  const [picker, setPicker] = useState<{ anchor: HTMLElement; apply: (name: string) => void; current: string } | null>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const set = (id: number, k: keyof Row, v: string) => setRows((p) => ({ ...p, [id]: { ...p[id]!, [k]: v } as Row }));

  const save = useMutation({
    mutationFn: () => progressApi.save(s.classId, date, s.students.map((p) => ({ studentId: p.id, ...rows[p.id]! }))),
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ['progress'] }), qc.invalidateQueries({ queryKey: ['student-progress'] })]);
      toast.success('학생별 진도를 저장했어요.');
      saveRef.current?.focus();
    },
    onError: (e) => toast.error(messageOf(e)),
  });
  const fill = () => {
    const v = Object.entries(all).filter(([, x]) => x.trim());
    if (!v.length) { toast.info('위 칸에 교재나 진도를 먼저 적어 주세요.'); return; }
    const targets = s.students.filter((p) => rows[p.id]?.att !== '결석');
    setRows((prev) => {
      const next = { ...prev };
      for (const p of targets) next[p.id] = { ...prev[p.id]!, ...Object.fromEntries(v.map(([k, x]) => [k, x.trim()])) } as Row;
      return next;
    });
    toast.success(`${targets.length}명에게 적용했어요. 다른 학생만 고쳐 주세요.`);
  };
  const openPicker = (anchor: HTMLElement, current: string, apply: (n: string) => void) => setPicker({ anchor, current, apply });
  const bookInput = (value: string, label: string, apply: (n: string) => void, extra: Record<string, string> = {}) => <input className="in bkin" readOnly value={value} placeholder="교재 고르기" aria-haspopup="dialog" aria-label={`${label} (눌러서 고르기)`} {...extra}
    onClick={(e) => openPicker(e.currentTarget, value, apply)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(e.currentTarget, value, apply); } }} />;

  return <section className="dcard pgc">
    <div className="dh"><h2>{[s.first, s.days, s.room].filter(Boolean).join(' · ')}</h2><span className="muted">{who(s)} · 학생 {s.students.length}명</span>
      {s.savedAt && <span className="badge soft" style={{ background: '#E6F4EC', color: '#1d6b43' }}>저장됨 {timeOf(s.savedAt)}</span>}</div>
    <div className="pgfill"><b>한 번에 채우기</b>
      {bookInput(all.book, '반 전체 교재', (n) => setAll((p) => ({ ...p, book: n })), { 'data-all': 'book' })}
      <input className="in" placeholder="진도 범위" aria-label="반 전체 진도 범위" value={all.range} onChange={(e) => setAll((p) => ({ ...p, range: e.target.value }))} />
      <input className="in" placeholder="숙제" aria-label="반 전체 숙제" value={all.hw} onChange={(e) => setAll((p) => ({ ...p, hw: e.target.value }))} />
      <button type="button" className="pbtn" onClick={fill}>결석 아닌 학생에게 적용</button></div>
    <div className="tablewrap"><table className="tbl pgtbl"><thead><tr><th>이름</th><th>출결</th><th>교재</th><th>진도</th><th>숙제</th><th>메모</th></tr></thead><tbody>
      {s.students.map((p) => { const v = rows[p.id]!; return <tr key={p.id} className={v.att === '결석' ? 'absent-row' : ''}>
        <td className="pn"><button type="button" className="nmbtn" title="진도 내역 보기" onClick={() => onOpen(p.id)}><StudentName name={p.name} level={p.level} /></button></td>
        <td><select className="in pa" aria-label={`${p.name} 출결`} value={v.att} onChange={(e) => set(p.id, 'att', e.target.value)}><option value="">출석</option><option>지각</option><option>결석</option></select></td>
        <td>{bookInput(v.book, `${p.name} 교재`, (n) => set(p.id, 'book', n))}</td>
        <td><input className="in" value={v.range} placeholder={p.prev?.range ? `지난번 ${p.prev.range}` : '예) 5과 ~ p.78'} aria-label={`${p.name} 진도 범위`} onChange={(e) => set(p.id, 'range', e.target.value)} /></td>
        <td><input className="in" value={v.hw} placeholder="숙제" aria-label={`${p.name} 숙제`} onChange={(e) => set(p.id, 'hw', e.target.value)} /></td>
        <td><input className="in" value={v.memo} placeholder="메모" aria-label={`${p.name} 메모`} onChange={(e) => set(p.id, 'memo', e.target.value)} /></td></tr>; })}
    </tbody></table></div>
    <div className="savebar" style={{ marginTop: 14 }}><button type="button" className="btn sm" ref={saveRef} disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? '저장 중...' : '저장'}</button></div>
    {picker && <BookPicker anchor={picker.anchor} books={books.data ?? []} current={picker.current} quick={quick} clearable
      onPick={(r) => { picker.apply(r.name); const a = picker.anchor; setPicker(null); a.focus(); }} onClose={() => { const a = picker.anchor; setPicker(null); a.focus(); }} />}
  </section>;
}
