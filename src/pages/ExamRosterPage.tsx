import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { booksApi } from '../services/booksApi';
import { studentsApi } from '../services/studentsApi';
import { useBooks, useExamNow } from '../hooks/useMaterials';
import { EXAM_CATS, EXAM_GRADES, RANGE_KINDS, RANGE_SHORT, rangeKey, termName, termOrder } from '../lib/books';
import { examsApi } from '../services/examsApi';
import { addDays, parseTerm, todayYmd } from '../lib/exam';
import { LEVEL_NAME } from '../lib/student';
import BookPicker from '../components/BookPicker';
import StudentName from '../components/StudentName';
import StudentDialog from '../components/StudentDialog';
import { messageOf } from '../utils/errorMessage';
import type { ExamRoster, ExamRow, Level, RangeKind } from '../types/domain';

interface Person { id: number; name: string; school: string; grade: string; level: Level }
const schoolLabel = (p: { school: string; grade: string }) => `${p.school}${p.grade.slice(1)}`;
const termKeyOf = (s: { academicYear: number; semester: number; examKind: string }) => `${s.academicYear}-${s.semester}-${s.examKind}`;

// 내신 학생 명단: 학년 탭 → 학교별 묶음(시험범위) → 학생 × 교재 유형. 한 칸에 교재가 여러 개 들어갈 수 있고 계속 추가됩니다.
export default function ExamRosterPage() {
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const hl = Number(params.get('hl')) || 0;
  const { now, exams } = useExamNow();
  const books = useBooks();
  const students = useQuery({ queryKey: ['students'], queryFn: () => studentsApi.list() });
  const [pickTerm, setPickTerm] = useState<string | null>(null);
  const [grade, setGrade] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  // 시험범위·배부 교재를 교과서 / 모의고사 / 부교재로 나눠 봅니다. 전체는 한꺼번에 보는 화면이에요.
  const [kind, setKind] = useState<'all' | RangeKind>('all');
  const [open, setOpen] = useState<number | null>(null);
  const [picker, setPicker] = useState<{ el: HTMLElement; person: Person; cat: string } | null>(null);
  const hlRef = useRef<HTMLTableRowElement>(null);

  const rosterNow = useQuery({ queryKey: ['handouts', 'exam', null], queryFn: () => booksApi.exam(), enabled: pickTerm === null });
  const term = pickTerm ?? now ?? rosterNow.data?.term ?? null;
  const roster = useQuery({ queryKey: ['handouts', 'exam', term], queryFn: () => booksApi.exam(term!), enabled: term !== null });
  const isNow = term !== null && term === now;
  const past = !isNow;

  const terms = useMemo(() => {
    const all = new Set<string>([...(now ? [now] : []), ...(roster.data?.terms ?? []), ...(rosterNow.data?.terms ?? [])]);
    return [...all].sort((a, b) => termOrder(b) - termOrder(a));
  }, [now, roster.data, rosterNow.data]);

  // 이 학기의 시험 일정(학교·학년마다 시험범위가 다릅니다)
  const schedule = useMemo(() => (exams.data ?? []).filter((e) => term !== null && termKeyOf(e) === term), [exams.data, term]);
  const scheduleOf = (school: string, g: string) => schedule.find((e) => e.school === school && e.grade === g);

  // 명단에 오를 학생: 이 학기에 교재 줄이 있는 학생 + (지금 학기라면) 시험 일정이 잡힌 학교·학년의 재원생
  const people = useMemo(() => {
    const m = new Map<number, Person>();
    (roster.data?.rows ?? []).forEach((r) => m.set(r.studentId, { id: r.studentId, name: r.name, school: r.school, grade: r.grade, level: r.level }));
    if (isNow) (students.data ?? []).forEach((s) => {
      if (schedule.some((e) => e.school === s.school && e.grade === s.grade)) m.set(s.id, { id: s.id, name: s.name, school: s.school, grade: s.grade, level: s.level });
    });
    return [...m.values()];
  }, [roster.data, students.data, schedule, isNow]);

  const hlPerson = people.find((p) => p.id === hl);
  const gradeNow = grade ?? (hlPerson && EXAM_GRADES.includes(hlPerson.grade) ? hlPerson.grade : '중1');
  const cats = useMemo(() => {
    const extra = [...new Set((roster.data?.rows ?? []).filter((r) => r.grade === gradeNow).map((r) => r.category))].filter((c) => !(EXAM_CATS[gradeNow] ?? []).includes(c));
    return [...(EXAM_CATS[gradeNow] ?? []), ...extra];
  }, [roster.data, gradeNow]);
  const groups = useMemo(() => {
    const inGrade = people.filter((p) => p.grade === gradeNow);
    const schools = [...new Set(inGrade.map((p) => p.school))].sort((a, b) => a.localeCompare(b, 'ko'));
    return schools.map((school) => ({ school, rows: inGrade.filter((p) => p.school === school).sort((a, b) => a.name.localeCompare(b.name, 'ko')) }));
  }, [people, gradeNow]);
  const shownKinds = kind === 'all' ? RANGE_KINDS : [kind];
  const cell = (p: Person, c: string) => (roster.data?.rows ?? []).filter((r) => r.studentId === p.id && r.category === c && (kind === 'all' || r.rangeKind === kind));

  useEffect(() => { hlRef.current?.scrollIntoView({ block: 'center' }); }, [hl, groups.length, roster.isSuccess]);

  const refresh = async () => { await Promise.all([qc.invalidateQueries({ queryKey: ['handouts'] }), qc.invalidateQueries({ queryKey: ['student-materials'] })]); };
  const toggle = useMutation({
    mutationFn: (r: ExamRow) => booksApi.setExamDone({ studentId: r.studentId, bookId: r.book.id, term: term!, done: !r.done }),
    onMutate: async (r) => {
      const key = ['handouts', 'exam', term];
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData<ExamRoster>(key, (old) => old && { ...old, rows: old.rows.map((x) => (x.studentId === r.studentId && x.book.id === r.book.id ? { ...x, done: !r.done } : x)) });
    },
    onSettled: refresh, onError: (e) => toast.error(messageOf(e)),
  });
  const rm = useMutation({
    mutationFn: (r: ExamRow) => booksApi.removeExam({ studentId: r.studentId, bookId: r.book.id, term: term! }),
    onSuccess: refresh, onError: async (e) => { await refresh(); toast.error(messageOf(e)); },
  });
  const setKindOf = useMutation({
    mutationFn: (v: { r: ExamRow; rangeKind: RangeKind }) => booksApi.setExamKind({ studentId: v.r.studentId, bookId: v.r.book.id, term: term!, rangeKind: v.rangeKind }),
    onSettled: refresh, onError: (e) => toast.error(messageOf(e)),
  });
  // 시험 날짜가 아직 없는 학교·학년은 날짜를 먼저 등록해야 시험범위를 적을 수 있어요.
  const createSchedule = useMutation({
    mutationFn: (v: { school: string; grade: string; startDate: string; endDate: string }) => examsApi.create({ ...parseTerm(term!), ...v }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['exams'] }); toast.success('시험 날짜를 등록했어요. 이제 시험범위를 적을 수 있어요.'); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const saveRange = useMutation({
    mutationFn: (v: { id: number; k: RangeKind; text: string }) => examsApi.update(v.id, { [rangeKey(v.k)]: v.text }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['exams'] }); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const add = useMutation({
    mutationFn: (v: { person: Person; cat: string; pick: { bookId: number } | { bookName: string } }) =>
      booksApi.addExam({ studentId: v.person.id, term: term!, category: v.cat, rangeKind: kind === 'all' ? '교과서' : kind, ...v.pick }),
    onSuccess: async () => { await refresh(); await qc.invalidateQueries({ queryKey: ['books'] }); },
    onError: (e) => toast.error(messageOf(e)),
  });

  if (exams.isLoading || (term === null && rosterNow.isLoading)) return <p className="empty">불러오는 중...</p>;
  const err = exams.error ?? roster.error ?? students.error ?? books.error;
  if (err) return <p className="empty" role="alert">{messageOf(err)}</p>;
  if (term === null) return <p className="empty">내신대비 학기를 찾지 못했어요. 시험 일정을 먼저 등록해 주세요.</p>;
  const g = gradeNow;
  const bookList = books.data ?? [];
  const bookLink = (r: ExamRow) => bookList.some((b) => b.id === r.book.id) ? <Link to={`/materials/stock/${r.book.id}`}>{r.label}</Link> : <span>{r.label}</span>;

  return <>
    <div className="toolbar">
      <label className="lbl" htmlFor="rsTerm">내신대비</label>
      <select className="sel" id="rsTerm" aria-label="내신대비 학기" value={term} onChange={(e) => { setPickTerm(e.target.value); setEditing(false); }}>
        {terms.map((k) => <option key={k} value={k}>{termName(k)}{k === now ? ' (지금)' : ''}</option>)}</select>
      <div className="pills exam" id="gp" role="group" aria-label="학년">
        {EXAM_GRADES.map((k) => <button key={k} type="button" className="pill" aria-pressed={k === g} onClick={() => setGrade(k)}>{k}</button>)}</div>
      <label className="lbl" style={{ marginLeft: 8 }}>범위 구분</label>
      <div className="pills exam" role="group" aria-label="시험범위 구분">
        {(['all', ...RANGE_KINDS] as const).map((k) => <button key={k} type="button" className="pill" aria-pressed={k === kind} onClick={() => setKind(k)}>{k === 'all' ? '전체' : k}</button>)}</div>
      <span className="grow" />
      {past ? <span className="editbadge past">지난 기록</span> : editing && <span className="editbadge">편집 모드</span>}
      <span className="legend" aria-label="이름 색 안내">{(['hi', 'mid', 'low'] as const).map((k) => <span key={k} className={k}><i /><b>{LEVEL_NAME[k]}</b></span>)}</span>
      {!past && <button className="btn-edit" id="editBtn" type="button" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg><span>{editing ? '편집 완료' : '편집'}</span></button>}
    </div>
    {editing && !past && <p className="kindhint">{kind === 'all' ? '전체 보기에서 추가한 교재는 교과서로 들어가요. 교재 옆 교/모/부 버튼을 누르면 구분이 바뀌어요. 모의고사·부교재만 따로 보려면 위에서 구분을 골라 주세요. 시험범위는 학교 줄의 시험범위 칸에서 바로 적어요.' : `${kind} 구분으로 보고 있어요. 여기서 추가하는 교재는 ${kind}용으로 들어가요.`}</p>}
    <div className={`tablewrap${editing ? ' editing' : ''}`} id="mxwrap">
      {roster.isLoading && <p className="empty">불러오는 중...</p>}
      {!roster.isLoading && !groups.length && <div className="empty">{g} 내신 대상 학생이 없습니다.</div>}
      {groups.length > 0 && <table className="tbl mx"><thead><tr><th>학교</th><th>시험범위</th><th>이름</th>{cats.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>
        {groups.flatMap((grp) => grp.rows.map((p, ri) => <tr key={p.id} className={p.id === hl ? 'hl' : ''} ref={p.id === hl ? hlRef : undefined}>
          {ri === 0 && <><td className="sch" rowSpan={grp.rows.length}>{schoolLabel(p)}</td><td className="rng" rowSpan={grp.rows.length}><RangeCell sch={scheduleOf(grp.school, g)} kinds={shownKinds} editing={editing && !past} busy={createSchedule.isPending} onCreate={(startDate, endDate) => createSchedule.mutate({ school: grp.school, grade: g, startDate, endDate })} onSave={(id, k, text) => saveRange.mutate({ id, k, text })} /></td></>}
          <td className="nmc"><button type="button" className="nmbtn" onClick={() => setOpen(p.id)}><StudentName name={p.name} level={p.level} /></button></td>
          {cats.map((c) => {
            const list = cell(p, c);
            if (!editing) return <td key={c}>{list.length ? <div className="cellmats">{list.map((r) =>
              <span className={`mat ${r.done ? 'done' : ''}`} key={r.book.id}>
                <button type="button" className="dot" aria-pressed={r.done} disabled={past} aria-label={`${p.name} ${r.label} 배부 완료 표시`} onClick={() => toggle.mutate(r)} />
                {bookLink(r)}{kind === 'all' && r.rangeKind !== '교과서' && <span className={`kchip k-${r.rangeKind}`} title={r.rangeKind} aria-label={r.rangeKind}>{RANGE_SHORT[r.rangeKind]}</span>}</span>)}</div> : <span className="dash">—</span>}</td>;
            return <td key={c}><div className="cellmats">{list.map((r) => <span className="mat edit" key={r.book.id}><span>{r.label}</span>
              <button type="button" className={`kchip k-${r.rangeKind}`} title={`${r.rangeKind} (누르면 구분을 바꿔요)`} aria-label={`${r.label} 구분: ${r.rangeKind}. 누르면 바꿔요`} disabled={setKindOf.isPending}
                onClick={() => setKindOf.mutate({ r, rangeKind: RANGE_KINDS[(RANGE_KINDS.indexOf(r.rangeKind) + 1) % RANGE_KINDS.length]! })}>{RANGE_SHORT[r.rangeKind]}</button>
              <button type="button" className="x" aria-label={`${r.label} 빼기`} disabled={rm.isPending} onClick={() => rm.mutate(r)}>✕</button></span>)}
              <button type="button" className="addbtn" aria-haspopup="dialog" aria-label={`${p.name} ${c} 교재 추가`} onClick={(e) => setPicker({ el: e.currentTarget, person: p, cat: c })}>+ 추가</button></div></td>;
          })}
        </tr>))}
      </tbody></table>}
    </div>
    {picker && <BookPicker anchor={picker.el} books={bookList} hint={{ level: picker.person.grade[0] === '중' ? '중등' : '고등', grade: Number(picker.person.grade[1]), type: picker.cat }}
      onClose={() => setPicker(null)}
      onPick={(r) => {
        const { person, cat, el } = picker;
        setPicker(null);
        if ((roster.data?.rows ?? []).some((x) => x.studentId === person.id && x.category === cat && (x.book.id === r.book?.id || x.label === r.name))) { toast.info('이미 이 칸에 있는 교재입니다.'); el.focus(); return; }
        if (!r.book) toast.info(`"${r.name}"을(를) 교재 목록에 새로 등록합니다. 출판사·사이트는 교재 목록에서 채워 주세요.`);
        add.mutate({ person, cat, pick: r.book ? { bookId: r.book.id } : { bookName: r.name } });
        window.setTimeout(() => el.focus(), 0);
      }} />}
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}

// 시험범위 칸: 보기 모드에서는 구분별 범위를 보여 주고, 편집 모드에서는 바로 고칠 수 있습니다.
function RangeCell({ sch, kinds, editing, busy, onCreate, onSave }: {
  sch: { id: number; rangeText: string; rangeMock: string; rangeSub: string; updatedAt: string } | undefined;
  kinds: readonly RangeKind[]; editing: boolean; busy: boolean; onCreate: (start: string, end: string) => void; onSave: (id: number, k: RangeKind, text: string) => void;
}) {
  const [d, setD] = useState({ start: todayYmd(), end: addDays(todayYmd(), 2) });
  if (!sch) {
    if (!editing) return <span className="dash">—</span>;
    return <div className="rngnew"><small>시험 날짜를 먼저 등록해 주세요.</small>
      <div className="rr"><input type="date" className="in dt" aria-label="시험 시작일" value={d.start} onChange={(e) => setD({ start: e.target.value, end: e.target.value > d.end ? addDays(e.target.value, 2) : d.end })} />
        <span>~</span><input type="date" className="in dt" aria-label="시험 마지막 날" value={d.end} min={d.start} onChange={(e) => setD({ ...d, end: e.target.value })} /></div>
      <button type="button" className="btn sm" disabled={busy || !d.start || !d.end} onClick={() => onCreate(d.start, d.end)}>{busy ? '등록하는 중...' : '날짜 등록'}</button></div>;
  }
  if (editing) return <>{kinds.map((k) => { const key = rangeKey(k); return <label key={`${k}-${sch.updatedAt}`} className="rngin"><span>{k}</span>
    <input type="text" className="in" style={{ height: 30 }} maxLength={200} defaultValue={sch[key]} aria-label={`${k} 시험범위`}
      onBlur={(e) => { const t = e.target.value.trim(); if (t !== sch[key]) onSave(sch.id, k, t); }} /></label>; })}</>;
  const lines = kinds.filter((k) => sch[rangeKey(k)]);
  if (!lines.length) return <span className="dash">—</span>;
  return <>{lines.map((k) => <span className="rl" key={k}>{kinds.length > 1 && <b>{k}</b>}{sch[rangeKey(k)]}</span>)}</>;
}
