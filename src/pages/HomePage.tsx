import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import DashEdit from '../components/DashEdit';
import StudentDialog from '../components/StudentDialog';
import StudentName from '../components/StudentName';
import { useAuth } from '../contexts/AuthContext';
import { usePayLines, usePaySettings } from '../hooks/usePayments';
import { useExamNow } from '../hooks/useMaterials';
import { booksApi } from '../services/booksApi';
import { progressApi } from '../services/progressApi';
import { studentsApi } from '../services/studentsApi';
import { timetableApi } from '../services/timetableApi';
import { addDays, mdLabel, parseYmd, WD_KO, ymd } from '../lib/date';
import { curM, isIssueDay, won } from '../lib/billing';
import { dashVisible, type DashGroup } from '../lib/dash';
import { HOLIDAYS } from '../lib/holidays';
import { schoolLevel } from '../lib/student';
import { greetingName, isManager, roleKey } from '../utils/roles';
import { examsApi } from '../services/examsApi';
import type { ExamSchedule, Student } from '../types/domain';

type Ev = { k: 'exam' | 'eng' | 'bill' | 'hol' | 'mine'; label: string; exam?: ExamSchedule; n?: number; total?: number; ci?: number };
type Mine = { d: string; t: string };
type Todo = { t: string; d: boolean };

// 사람마다(이 브라우저에) 따로 저장하는 일정·할 일. 저장소를 못 쓰면 이번 방문에만 남습니다.
function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => { try { const r = localStorage.getItem(key); return r ? (JSON.parse(r) as T) : init; } catch { return init; } });
  const set = useCallback((next: T) => { setV(next); try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* 저장소를 못 쓰면 이번 방문에만 적용됩니다. */ } }, [key]);
  return [v, set] as const;
}

// 달력 칸과 D-day 칸의 시험 이름: '매탄고1', 시험기간이 같은 학년이 여러 개면 '매탄고1,2,3'
const gradeNo = (g: string) => g.replace(/^[초중고]/, '');
const gradesLabel = (school: string, grades: string[]) => `${school}${[...new Set(grades.map(gradeNo))].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true })).join(',')}`;
const samePeriod = (a: ExamSchedule, b: ExamSchedule) => a.school === b.school && a.startDate === b.startDate && a.endDate === b.endDate && a.examKind === b.examKind;
const examDays = (e: ExamSchedule) => { const out: string[] = []; for (let d = parseYmd(e.startDate); ymd(d) <= e.endDate && out.length < 31; d = addDays(d, 1)) out.push(ymd(d)); return out; };
const noYoil = (s: string) => mdLabel(s).replace(/ \(.\)/, '');

const groupsOf = (mg: boolean): DashGroup[] => [
  { id: 'tiles', label: '위쪽 요약 칸', def: mg ? ['total', 'todayAll', 'unpaid', 'exam'] : ['todayMine', 'mine', 'exam', 'undone'], items: [
    { id: 'total', label: '총 학생 수' }, { id: 'todayAll', label: '오늘 수업 학생 수 (전체)' }, { id: 'todayMine', label: '오늘 내 수업 학생 수' }, { id: 'mine', label: '내 담당 학생 수' },
    { id: 'exam', label: '다가오는 시험 (D-day)' }, { id: 'unpaid', label: '이번 달 미납', roles: ['owner', 'manager'] }, { id: 'undone', label: '내신 교재 미배부 건수' }] },
  { id: 'secs', label: '아래쪽 영역', reorder: false, def: mg ? ['cal', 'today', 'unpaid'] : ['cal', 'today'], items: [
    { id: 'cal', label: '캘린더' }, { id: 'today', label: '오늘 내 일정 · 할 일' }, { id: 'unpaid', label: '미납 목록', roles: ['owner', 'manager'] }] },
];

// 홈 대시보드: 요약 칸 · 시험기간·청구·휴일·내 일정이 겹쳐 보이는 캘린더 · 오늘 수업과 할 일 · 미납. 보일 항목은 역할마다 고를 수 있습니다.
export default function HomePage() {
  const { user } = useAuth();
  const mg = isManager(user);
  const role = roleKey(user?.roles ?? []);
  const today = useMemo(() => new Date(), []);
  const todayS = ymd(today);
  const [open, setOpen] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [ver, setVer] = useState(0);
  const groups = useMemo(() => groupsOf(mg), [mg]);
  const v = dashVisible('home', groups, role);

  const students = useQuery({ queryKey: ['students'], queryFn: () => studentsApi.list() });
  const exams = useQuery({ queryKey: ['exams'], queryFn: examsApi.list });
  const todayAll = useQuery({ queryKey: ['progress', todayS, 'all'], queryFn: () => progressApi.sessions(todayS, 'all') });
  const todayMine = useQuery({ queryKey: ['progress', todayS, 'mine'], queryFn: () => progressApi.sessions(todayS, 'mine') });
  const tt = useQuery({ queryKey: ['timetable'], queryFn: timetableApi.get });
  const { now } = useExamNow();
  const status = useQuery({ queryKey: ['handouts', 'status', now], queryFn: () => booksApi.examStatus(now ?? undefined), enabled: now !== null && v.tiles!.includes('undone') });
  const settings = usePaySettings(mg);
  const lines = usePayLines(curM(), curM(), undefined, mg);

  const rows = useMemo(() => students.data ?? [], [students.data]);
  const examList = useMemo(() => exams.data ?? [], [exams.data]);
  const unpaid = useMemo(() => {
    const by = new Map<number, { id: number; name: string; level: Student['level']; grade: string; method: string; amt: number; kinds: string[] }>();
    for (const l of lines.data ?? []) {
      if (l.paid) continue;
      const x = by.get(l.studentId) ?? { id: l.studentId, name: l.name, level: l.level, grade: l.grade, method: l.payMethod, amt: 0, kinds: [] };
      x.amt += l.amount;
      const k = l.kind === 'edu' ? '교육비' : l.kind === 'book' ? '교재비' : '기타';
      if (!x.kinds.includes(k)) x.kinds.push(k);
      by.set(l.studentId, x);
    }
    return [...by.values()].sort((a, b) => b.amt - a.amt || a.name.localeCompare(b.name, 'ko'));
  }, [lines.data]);
  const unpaidSum = unpaid.reduce((a, x) => a + x.amt, 0);

  const people = (ids: Set<number>) => ids.size;
  const idsOf = (ss: { students: { id: number }[] }[] | undefined) => new Set((ss ?? []).flatMap((c) => c.students.map((s) => s.id)));
  const allToday = idsOf(todayAll.data), mineToday = idsOf(todayMine.data);
  // 내 담당 학생: 내가 맡은 반(시간표의 세로 칸)에 앉은 학생(조교 칸·〃 칸은 세지 않습니다)
  const myIds = useMemo(() => {
    const mineCls = new Set<number>();
    (tt.data?.groups ?? []).forEach((g) => g.columns.forEach((c) => c.mine && mineCls.add(c.classId)));
    const out = new Set<number>();
    (tt.data?.groups ?? []).forEach((g) => g.rows.forEach((r) => r.cells.forEach((c) => {
      if (!mineCls.has(c.classId) || c.same) return;
      c.students.forEach((s) => { if (s.tag !== 'ta') out.add(s.id); });
    })));
    return out;
  }, [tt.data]);
  const nextExam = useMemo(() => [...examList].filter((e) => e.startDate >= todayS).sort((a, b) => a.startDate.localeCompare(b.startDate))[0], [examList, todayS]);
  const dday = nextExam ? Math.round((parseYmd(nextExam.startDate).getTime() - parseYmd(todayS).getTime()) / 864e5) : 0;
  const undone = (status.data?.books ?? []).reduce((n, b) => n + b.students.filter((s) => !s.done).length, 0);
  const byLv = (p: string) => rows.filter((s) => schoolLevel(s.grade) === p).length;

  // 캘린더
  const [y, setY] = useState(today.getFullYear());
  const [m, setM] = useState(today.getMonth());
  const [sel, setSel] = useState(todayS);
  const [layer, setLayer] = useState({ exam: true, bill: mg, hol: true, mine: true });
  const [grade, setGrade] = useState('all');
  const uid = user?.id ?? 'anon';
  const [custom, setCustom] = useStored<Mine[]>(`acadesk.events.${uid}`, []);
  const [todos, setTodos] = useStored<Todo[]>(`acadesk.todos.${uid}`, []);
  const dueDays = settings.data?.dueDays ?? 7;
  const examGrades = useMemo(() => [...new Set(examList.map((e) => e.grade))].sort(), [examList]);
  const eventsOn = (ds: string): Ev[] => {
    const ev: Ev[] = [];
    if (layer.exam) examList.filter((e) => grade === 'all' || e.grade === grade).forEach((e) => {
      const days = examDays(e), i = days.indexOf(ds);
      if (i >= 0) ev.push({ k: ds === e.englishDate ? 'eng' : 'exam', label: ds === e.englishDate ? `영어 ${gradesLabel(e.school, [e.grade])}` : gradesLabel(e.school, [e.grade]), exam: e, n: i + 1, total: days.length });
    });
    if (layer.bill && mg) {
      if (isIssueDay(ds)) ev.push({ k: 'bill', label: '청구서 발행' });
      if (isIssueDay(ymd(addDays(parseYmd(ds), -dueDays)))) ev.push({ k: 'bill', label: '납부 기한' });
    }
    if (layer.hol && HOLIDAYS[ds]) ev.push({ k: 'hol', label: HOLIDAYS[ds]! });
    if (layer.mine) custom.forEach((c, i) => { if (c.d === ds) ev.push({ k: 'mine', label: c.t, ci: i }); });
    return ev;
  };
  // 달력 칸에서는 같은 날 같은 학교의 시험이 시험기간(영어 시험일은 같은 날)이 같으면 한 줄로 합칩니다.
  const calEvents = (ds: string): Ev[] => {
    const ev = eventsOn(ds), out: Ev[] = [], groups = new Map<string, { ev: Ev; grades: string[] }>();
    for (const e of ev) {
      if (!e.exam) { out.push(e); continue; }
      const x = e.exam, key = [e.k, x.school, e.k === 'eng' ? ds : `${x.startDate}~${x.endDate}|${x.examKind}`].join('|');
      let g = groups.get(key);
      if (!g) { g = { ev: e, grades: [] }; groups.set(key, g); out.push(e); }
      g.grades.push(x.grade);
    }
    return out.map((e) => {
      if (!e.exam) return e;
      const key = [e.k, e.exam.school, e.k === 'eng' ? ds : `${e.exam.startDate}~${e.exam.endDate}|${e.exam.examKind}`].join('|');
      const label = gradesLabel(e.exam.school, groups.get(key)!.grades);
      return { ...e, label: e.k === 'eng' ? `영어 ${label}` : label };
    });
  };
  const first = new Date(y, m, 1), start = addDays(first, -first.getDay());
  const cells: { d: Date; ds: string }[] = [];
  for (let i = 0; i < 42; i++) { const d = addDays(start, i); if (i >= 35 && d.getMonth() !== m) break; cells.push({ d, ds: ymd(d) }); }
  const shift = (n: number) => { const d = new Date(y, m + n, 1); setY(d.getFullYear()); setM(d.getMonth()); };
  const pick = (ds: string) => { setSel(ds); const d = parseYmd(ds); if (d.getMonth() !== m || d.getFullYear() !== y) { setY(d.getFullYear()); setM(d.getMonth()); } };
  const calRef = useRef<HTMLDivElement>(null);
  const jump = (ds: string) => { pick(ds); calRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const [evText, setEvText] = useState('');
  const [tdText, setTdText] = useState('');
  const evRef = useRef<HTMLInputElement>(null);
  const tdRef = useRef<HTMLInputElement>(null);
  const addEv = (e: FormEvent) => { e.preventDefault(); const t = evText.trim(); if (!t) return evRef.current?.focus(); setCustom([...custom, { d: sel, t }]); setEvText(''); evRef.current?.focus(); };
  const addTd = (e: FormEvent) => { e.preventDefault(); const t = tdText.trim(); if (!t) return tdRef.current?.focus(); setTodos([...todos, { t, d: false }]); setTdText(''); tdRef.current?.focus(); };
  useEffect(() => { if (!mg) setLayer((l) => (l.bill ? { ...l, bill: false } : l)); }, [mg]);

  if (!user) return null;
  const examPeople = (e: ExamSchedule) => rows.filter((s) => s.school === e.school && s.grade === e.grade);
  const dayEv = eventsOn(sel);

  const T: Record<string, ReactElement> = {
    total: <Link className="tile" key="total" to="/students/list"><small>{mg ? '총 학생 수' : '내 학생 수'}</small><b>{students.isLoading ? '…' : rows.length}<em>명</em></b>
      <span className="sub2">초등 {byLv('초등')} · 중등 {byLv('중등')} · 고등 {byLv('고등')}</span></Link>,
    todayAll: <Link className="tile" key="todayAll" to="/classes/regular/timetable"><small>오늘 수업 학생</small><b>{people(allToday)}<em>명</em></b>
      <span className="sub2">{allToday.size ? `${WD_KO[today.getDay()]}요일 · 내 수업 ${mineToday.size}명` : '오늘은 수업이 없는 날이에요'}</span></Link>,
    todayMine: <Link className="tile" key="todayMine" to="/classes/regular/timetable"><small>오늘 내 수업 학생</small><b>{people(mineToday)}<em>명</em></b>
      <span className="sub2">{todayMine.data?.length ? `${todayMine.data.length}개 반` : '오늘 맡은 수업이 없어요'}</span></Link>,
    mine: <div className="tile" key="mine"><small>내 담당 학생</small><b>{myIds.size}<em>명</em></b><span className="sub2">내가 맡은 반 기준</span></div>,
    exam: nextExam
      ? <button className="tile" type="button" key="exam" onClick={() => jump(nextExam.startDate)}><small>다가오는 시험</small><b>D-{dday}</b><span className="sub2">{gradesLabel(nextExam.school, examList.filter((x) => samePeriod(x, nextExam)).map((x) => x.grade))} · {noYoil(nextExam.startDate)} 시작</span></button>
      : <div className="tile" key="exam"><small>다가오는 시험</small><b>-</b></div>,
    unpaid: <Link className={`tile${unpaid.length ? ' alert' : ''}`} key="unpaid" to="/payments/unpaid"><small>이번 달 미납</small><b>{unpaid.length}<em>명</em></b><span className="sub2">{won(unpaidSum)} · 교육비·교재비 포함</span></Link>,
    undone: <Link className="tile" key="undone" to="/materials/handout"><small>내신 교재 미배부</small><b>{undone}<em>건</em></b></Link>,
  };

  const Cal = <section className="dcard" key="cal" aria-label="캘린더" ref={calRef}>
    <div className="dh"><h2>캘린더</h2><div className="cal-nav">
      <button type="button" aria-label="이전 달" onClick={() => shift(-1)}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg></button>
      <h2 id="calhead">{y}년 {m + 1}월</h2>
      <button type="button" aria-label="다음 달" onClick={() => shift(1)}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>
      <button className="today" type="button" onClick={() => { setY(today.getFullYear()); setM(today.getMonth()); setSel(todayS); }}>오늘</button></div></div>
    <div className="cal-opts"><div className="layers" role="group" aria-label="캘린더에 보일 정보">
      <button className="lay l-exam" type="button" aria-pressed={layer.exam} onClick={() => setLayer({ ...layer, exam: !layer.exam })}><i />시험기간</button>
      {mg && <button className="lay" type="button" aria-pressed={layer.bill} onClick={() => setLayer({ ...layer, bill: !layer.bill })}><i />청구·납부</button>}
      <button className="lay" type="button" aria-pressed={layer.hol} onClick={() => setLayer({ ...layer, hol: !layer.hol })}><i />휴일</button>
      <button className="lay" type="button" aria-pressed={layer.mine} onClick={() => setLayer({ ...layer, mine: !layer.mine })}><i />내 일정</button></div>
      <select className="gsel" aria-label="학년" value={grade} onChange={(e) => setGrade(e.target.value)}>
        <option value="all">전체 학년</option>{examGrades.map((g) => <option key={g}>{g}</option>)}</select></div>
    <div className="cal" role="grid">
      {WD_KO.map((w) => <div className="wd" key={w}>{w}</div>)}
      {cells.map(({ d, ds }) => {
        const ev = calEvents(ds), shown = ev.slice(0, 3), more = ev.length - shown.length;
        return <button key={ds} type="button" data-d={ds} className={`day${d.getMonth() !== m ? ' out' : ''}${ds === todayS ? ' today' : ''}${ds === sel ? ' sel' : ''}${HOLIDAYS[ds] ? ' hol' : ''}`}
          aria-label={`${mdLabel(ds)} 일정 ${ev.length}개`} aria-current={ds === sel ? 'date' : undefined} onClick={() => pick(ds)}>
          <span className="dn">{d.getDate()}</span>
          {shown.map((e, i) => <span key={i} className={`ev ${e.k}`} title={e.label}>{e.label}</span>)}
          {more > 0 && <span className="ev more">+{more}개</span>}</button>;
      })}
    </div>
    <div className="dayinfo" aria-live="polite">
      <h3>{mdLabel(sel)}{sel === todayS && <> <span className="badge">오늘</span></>}</h3>
      {!dayEv.length && <p className="muted" style={{ margin: 0 }}>이 날은 일정이 없어요.</p>}
      {dayEv.filter((e) => e.exam).map((e, i) => {
        const x = e.exam!;
        return <div className="it" key={`x${i}`}><div><b>{x.school}</b> {x.grade} 시험 {e.n}/{e.total}일차 {e.k === 'eng' && <span className="badge red">영어 시험일</span>}
          <span className="badge soft">시험기간 {noYoil(x.startDate)}~{noYoil(x.endDate).replace(/^\d+월 /, '')}</span>
          {e.k !== 'eng' && x.englishDate && <span className="muted" style={{ fontSize: 13 }}>영어 {noYoil(x.englishDate)}</span>}</div>
          <div className="people">{examPeople(x).map((s) => <button type="button" className="nmbtn" key={s.id} onClick={() => setOpen(s.id)}><StudentName name={s.name} level={s.level} /></button>)}
            {!examPeople(x).length && <span className="muted">이 학교·학년 재원생이 없어요.</span>}</div></div>;
      })}
      {dayEv.filter((e) => !e.exam).map((e, i) => <div className="it" key={`o${i}`}><div>
        {e.k === 'mine'
          ? <><span className="badge" style={{ background: '#fff', boxShadow: 'inset 0 0 0 1px var(--blue)', color: 'var(--blue)' }}>내 일정</span> {e.label} <button className="xdel" type="button" aria-label={`${e.label} 삭제`} onClick={() => setCustom(custom.filter((_, j) => j !== e.ci))}>삭제</button></>
          : <><span className="badge">{e.k === 'bill' ? '수납' : '휴일'}</span> {e.label}</>}</div></div>)}
      <form className="addev" onSubmit={addEv}><input type="text" ref={evRef} value={evText} onChange={(e) => setEvText(e.target.value)} placeholder={`${mdLabel(sel)}에 내 일정 추가`} aria-label="내 일정 이름" maxLength={40} /><button className="btn" type="submit">추가</button></form>
    </div>
  </section>;

  const S: Record<string, ReactElement> = {
    today: <section className="dcard" key="today"><div className="dh"><h2>오늘 내 일정</h2></div>
      <div className="klass">
        {(todayMine.data ?? []).map((c) => <Link className="k" key={c.classId} to="/classes/regular/progress"><div className="tm">{c.first}</div>
          <div><b>{c.days} · {c.room}</b><small>{c.teachers.map((t) => t.name).join(', ')} · 학생 {c.students.length}명 · 진도 입력 →</small></div></Link>)}
        {!todayMine.data?.length && <p className="muted" style={{ margin: 0 }}>{today.getDay() % 6 ? (todayMine.isLoading ? '불러오는 중...' : '오늘 맡은 수업이 없어요.') : '주말이에요. 오늘은 수업이 없어요.'}</p>}</div>
      <p className="subh">할 일</p>
      <ul className="todo">
        {todos.map((t, i) => <li key={i}><input type="checkbox" id={`td${i}`} checked={t.d} onChange={(e) => setTodos(todos.map((x, j) => (j === i ? { ...x, d: e.target.checked } : x)))} />
          <label htmlFor={`td${i}`}>{t.t}</label><button className="xdel" type="button" aria-label={`${t.t} 삭제`} onClick={() => setTodos(todos.filter((_, j) => j !== i))}>삭제</button></li>)}
        {!todos.length && <li className="muted" style={{ padding: '7px 4px' }}>할 일이 없어요.</li>}</ul>
      <form className="addev" style={{ marginTop: 10 }} onSubmit={addTd}><input type="text" ref={tdRef} value={tdText} onChange={(e) => setTdText(e.target.value)} placeholder="할 일 추가" aria-label="할 일 추가" maxLength={40} /><button className="btn" type="submit">추가</button></form></section>,
    unpaid: <section className="dcard" key="unpaid"><div className="dh"><h2>미납 {unpaid.length > 0 && <span className="badge soft">{unpaid.length}명</span>}</h2><Link to="/payments/unpaid">전체 보기</Link></div>
      {unpaid.length
        ? <><div className="unpaid">{unpaid.slice(0, 5).map((u) => <div className="u" key={u.id}><div className="grow"><button className="nmbtn" type="button" onClick={() => setOpen(u.id)}><StudentName name={u.name} level={u.level} /></button> <small>{u.grade} · {u.method} · {u.kinds.join('·')}</small></div><b>{won(u.amt)}</b></div>)}</div>
          {unpaid.length > 5 && <p className="note">외 {unpaid.length - 5}명</p>}</>
        : <p className="ok" style={{ margin: 0 }}>{lines.isLoading ? '불러오는 중...' : '미납이 없어요.'}</p>}</section>,
  };
  const side = v.secs!.filter((x) => x !== 'cal'), hasCal = v.secs!.includes('cal');

  return <>
    <h1>대시보드</h1>
    <div className="dsh">
      <div className="dtop"><p className="greet"><b>{greetingName(user)}, 안녕하세요.</b><span>{today.getMonth() + 1}월 {today.getDate()}일 {WD_KO[today.getDay()]}요일</span></p>
        <button className="btn ghost sm" id="dEdit" type="button" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 15, height: 15, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>대시보드 편집</button></div>
      {editing && <DashEdit k="home" role={role} groups={groups} version={ver} onChange={() => setVer((x) => x + 1)} onDone={() => { setEditing(false); document.getElementById('dEdit')?.focus(); }} />}
      {v.tiles!.length > 0 && <div className="tiles">{v.tiles!.map((x) => T[x])}</div>}
      {v.secs!.length > 0 && <div className={`dgrid${hasCal && side.length ? '' : ' solo'}`}>{hasCal && Cal}{side.length > 0 && <div className="dcol">{side.map((x) => S[x])}</div>}</div>}
      {!v.tiles!.length && !v.secs!.length && <div className="dempty">보이는 항목이 없어요. 위의 '대시보드 편집'에서 항목을 골라 주세요.</div>}
    </div>
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}
