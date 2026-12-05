import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { examsApi } from '../services/examsApi';
import { studentsApi } from '../services/studentsApi';
import { GRADES } from '../lib/student';
import {
  KINDS, addDays, byTermDesc, currentTerm, gapDays, mdLabel, parseTerm, termKey, termLabel, termsOf, todayYmd,
} from '../lib/exam';
import { RANGE_KINDS, rangeKey } from '../lib/books';
import { messageOf } from '../utils/errorMessage';
import type { ExamKind, ExamSchedule, ExamTerm, RangeKind } from '../types/domain';

const RANGE_HINT: Record<RangeKind, string> = { 교과서: '예) 5~6과', 모의고사: '예) 2025년 9월', 부교재: '예) 올림포스 1~3강' };

const MAX_SPAN = 30;
const gradeIndex = (g: string) => GRADES.indexOf(g);

// 시험 일정은 학년도·학기·시험 종류(중간/기말)별로 쌓입니다. 지난 시험도 그대로 남아 언제든 다시 볼 수 있어요.
export default function ExamSchedulePage() {
  const qc = useQueryClient();
  const exams = useQuery({ queryKey: ['exams'], queryFn: examsApi.list });
  const students = useQuery({ queryKey: ['students'], queryFn: () => studentsApi.list() });
  const rows = useMemo(() => exams.data ?? [], [exams.data]);
  const now = useMemo(() => currentTerm(rows), [rows]);
  const [extra, setExtra] = useState<ExamTerm[]>([]);
  const [pick, setPick] = useState<string | null>(null);
  const [grade, setGrade] = useState('all');
  const [creating, setCreating] = useState(false);

  const terms = useMemo(() => {
    const all = new Map<string, ExamTerm>();
    [...termsOf(rows), now, ...extra].forEach((t) => all.set(termKey(t), t));
    return [...all.values()].sort(byTermDesc);
  }, [rows, now, extra]);
  const key = pick && terms.some((t) => termKey(t) === pick) ? pick : termKey(now);
  const term = parseTerm(key);
  const isNow = key === termKey(now);
  const inTerm = useMemo(
    () => rows.filter((r) => termKey(r) === key).sort((a, b) => gradeIndex(a.grade) - gradeIndex(b.grade) || a.school.localeCompare(b.school, 'ko')),
    [rows, key],
  );
  const shown = inTerm.filter((r) => grade === 'all' || r.grade === grade);
  const grades = [...new Set(inTerm.map((r) => r.grade))].sort((a, b) => gradeIndex(a) - gradeIndex(b));
  const schools = useMemo(() => [...new Set([...(students.data ?? []).map((s) => s.school), ...rows.map((r) => r.school)])].sort((a, b) => a.localeCompare(b, 'ko')), [students.data, rows]);
  const headcount = (r: ExamSchedule) => (students.data ?? []).filter((s) => s.school === r.school && s.grade === r.grade).length;

  const refresh = () => qc.invalidateQueries({ queryKey: ['exams'] });
  const save = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Parameters<typeof examsApi.update>[1] }) => examsApi.update(id, patch),
    onSuccess: async (next) => { await refresh(); toast.success(`${next.school} ${next.grade} 시험 일정을 저장했어요.`); },
    onError: async (e) => { await refresh(); toast.error(messageOf(e)); },
  });
  const remove = useMutation({
    mutationFn: (id: number) => examsApi.remove(id),
    onSuccess: async () => { await refresh(); toast.success('시험 일정을 지웠어요.'); },
    onError: (e) => toast.error(messageOf(e)),
  });

  if (exams.isLoading) return <p className="empty">불러오는 중...</p>;
  if (exams.isError) return <p className="empty" role="alert">{messageOf(exams.error)}</p>;

  return <>
    <div className="ptools">
      <label className="lbl" htmlFor="ex-term">시험</label>
      <select id="ex-term" className="in termsel" value={key} onChange={(e) => { setPick(e.target.value); setGrade('all'); }}>
        {terms.map((t) => <option key={termKey(t)} value={termKey(t)}>{termLabel(t)}{termKey(t) === termKey(now) ? ' (지금)' : ''}</option>)}
      </select>
      <button className="btn ghost sm" type="button" aria-expanded={creating} onClick={() => setCreating((v) => !v)}>새 시험 만들기</button>
      <span className="grow" />
      {grades.length > 1 && <div className="pills exam" role="group" aria-label="학년">
        {['all', ...grades].map((g) => <button key={g} type="button" className="pill" aria-pressed={grade === g} onClick={() => setGrade(g)}>{g === 'all' ? '전체' : g}</button>)}
      </div>}
    </div>

    {creating && <NewTerm known={terms} onCreate={(t) => { setExtra((p) => [...p, t]); setPick(termKey(t)); setGrade('all'); setCreating(false); }} />}

    <p className="termline"><b>{termLabel(term)}</b>{isNow ? <span className="pbadge now">지금</span> : <span className="pbadge dim">{byTermDesc(term, now) < 0 ? '예정' : '지난 시험'}</span>}
      <span className="muted"> · {inTerm.length ? `${inTerm.length}개 학교·학년` : '아직 입력된 일정이 없어요'}</span></p>

    {!inTerm.length && <CopyFromPrevious term={term} terms={terms} rows={rows} onDone={refresh} />}

    {inTerm.length > 0 && <div className="tablewrap"><table className="tbl ptbl" style={{ minWidth: 1040 }}>
      <thead><tr><th>학년</th><th>학교</th><th>시험 시작</th><th>시험 끝</th><th className="r">기간</th><th>영어 시험일</th><th style={{ minWidth: 260 }}>시험범위 (교과서 · 모의고사 · 부교재)</th><th className="r">학생</th><th /></tr></thead>
      <tbody>
        {shown.map((r) => <ExamRow key={`${r.id}-${r.updatedAt}`} r={r} count={headcount(r)} busy={save.isPending || remove.isPending}
          onSave={(patch) => save.mutate({ id: r.id, patch })} onDelete={() => remove.mutate(r.id)} />)}
      </tbody></table></div>}

    <AddRow term={term} schools={schools} onAdded={refresh} />
    <p className="note">학교·학년마다 날짜가 달라서 한 줄씩 적어요. 시험 시작을 바꾸면 끝날과 영어 시험일이 같은 간격으로 함께 움직이고, 시험기간은 31일 안에서 정해요. 지난 시험의 일정도 고칠 수 있지만, 새 학기가 되면 위에서 새 시험을 만들어 쌓으세요.</p>
  </>;
}

function ExamRow({ r, count, busy, onSave, onDelete }: {
  r: ExamSchedule; count: number; busy: boolean;
  onSave: (patch: { startDate?: string; endDate?: string; englishDate?: string | null; rangeText?: string; rangeMock?: string; rangeSub?: string }) => void; onDelete: () => void;
}) {
  const [v, setV] = useState({ start: r.startDate, end: r.endDate, eng: r.englishDate ?? '' });
  const [confirm, setConfirm] = useState(false);
  const reject = (msg: string) => { toast.error(msg); setV({ start: r.startDate, end: r.endDate, eng: r.englishDate ?? '' }); };
  const commit = (n: { start: string; end: string; eng: string }) => {
    if (n.end < n.start) return reject('시험 끝은 시작보다 빠를 수 없어요.');
    if (gapDays(n.start, n.end) > MAX_SPAN) return reject('시험기간은 31일 안으로만 넣을 수 있어요.');
    const eng = n.eng && (n.eng < n.start || n.eng > n.end) ? n.end : n.eng;
    setV({ ...n, eng });
    onSave({ startDate: n.start, endDate: n.end, englishDate: eng || null });
  };
  // 시작일을 옮기면 끝날·영어 시험일도 같은 간격으로 함께 옮겨서, 날짜를 하나씩 다시 고르지 않아도 됩니다.
  const changeStart = (start: string) => {
    if (!start || start === v.start) return;
    const d = gapDays(v.start, start);
    commit({ start, end: addDays(v.end, d), eng: v.eng ? addDays(v.eng, d) : '' });
  };
  const changeEnd = (end: string) => { if (end && end !== v.end) commit({ ...v, end }); };
  const days = gapDays(v.start, v.end) + 1;
  const options = Array.from({ length: Math.max(0, Math.min(days, MAX_SPAN + 1)) }, (_, i) => addDays(v.start, i));
  const label = `${r.school} ${r.grade}`;
  return <tr>
    <td>{r.grade}</td><td><b>{r.school}</b></td>
    <td><input type="date" className="in dt" aria-label={`${label} 시험 시작일`} value={v.start} onChange={(e) => changeStart(e.target.value)} /></td>
    <td><input type="date" className="in dt" aria-label={`${label} 시험 마지막 날`} value={v.end} min={v.start} max={addDays(v.start, MAX_SPAN)} onChange={(e) => changeEnd(e.target.value)} /></td>
    <td className="r"><span className={`pbadge ${days >= 3 && days <= 4 ? 'dim' : 'no'}`}>{days}일</span></td>
    <td><select className="in dt" aria-label={`${label} 영어 시험일`} value={v.eng} onChange={(e) => commit({ ...v, eng: e.target.value })}>
      <option value="">정하지 않음</option>{options.map((d) => <option key={d} value={d}>{mdLabel(d)}</option>)}</select></td>
    <td><div className="rngs">{RANGE_KINDS.map((k) => { const key = rangeKey(k); return <label key={k} className="rngin"><span>{k}</span>
      <input type="text" className="in" style={{ height: 32 }} maxLength={200} defaultValue={r[key]} placeholder={RANGE_HINT[k]} aria-label={`${label} ${k} 시험범위`}
        onBlur={(e) => { const t = e.target.value.trim(); if (t !== r[key]) onSave({ [key]: t }); }} /></label>; })}</div></td>
    <td className="r">{count}명</td>
    <td className="r">{confirm
      ? <span className="inl"><button className="btn danger sm" type="button" disabled={busy} onClick={onDelete}>지우기</button><button className="btn ghost sm" type="button" onClick={() => setConfirm(false)}>취소</button></span>
      : <button className="btn ghost sm" type="button" aria-label={`${label} 일정 삭제`} onClick={() => setConfirm(true)}>삭제</button>}</td>
  </tr>;
}

function AddRow({ term, schools, onAdded }: { term: ExamTerm; schools: string[]; onAdded: () => unknown }) {
  const [f, setF] = useState({ school: '', grade: '중1', start: todayYmd(), end: addDays(todayYmd(), 2) });
  const [err, setErr] = useState('');
  const add = useMutation({
    mutationFn: () => examsApi.create({ ...term, school: f.school.trim(), grade: f.grade, startDate: f.start, endDate: f.end }),
    onSuccess: async (next) => { setErr(''); setF((p) => ({ ...p, school: '' })); await onAdded(); toast.success(`${next.school} ${next.grade} 시험 일정을 추가했어요.`); },
    onError: (e) => setErr(messageOf(e)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!f.school.trim()) return setErr('학교를 입력해 주세요.');
    if (!f.start || !f.end) return setErr('시험 날짜를 골라 주세요.');
    if (f.end < f.start) return setErr('시험 끝은 시작보다 빠를 수 없어요.');
    if (gapDays(f.start, f.end) > MAX_SPAN) return setErr('시험기간은 31일 안으로만 넣을 수 있어요.');
    setErr('');
    add.mutate();
  };
  const setStart = (start: string) => setF((p) => (start ? { ...p, start, end: p.start && p.end >= p.start ? addDays(start, gapDays(p.start, p.end)) : start } : p));
  return <form className="addexam" noValidate onSubmit={submit} aria-label="시험 일정 추가">
    <b>{termLabel(term)}에 학교 추가</b>
    <input className="in" list="ex-schools" placeholder="학교 (예: 별빛중)" maxLength={30} aria-label="학교" value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} />
    <datalist id="ex-schools">{schools.map((s) => <option key={s} value={s} />)}</datalist>
    <select className="in" aria-label="학년" value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select>
    <input type="date" className="in" aria-label="시험 시작일" value={f.start} onChange={(e) => setStart(e.target.value)} />
    <input type="date" className="in" aria-label="시험 마지막 날" value={f.end} min={f.start} onChange={(e) => e.target.value && setF({ ...f, end: e.target.value })} />
    <button className="btn sm" type="submit" disabled={add.isPending}>{add.isPending ? '추가하는 중...' : '추가'}</button>
    {err && <span className="hintd" role="alert" style={{ color: 'var(--red)' }}>{err}</span>}
  </form>;
}

function NewTerm({ known, onCreate }: { known: ExamTerm[]; onCreate: (t: ExamTerm) => void }) {
  const base = known[0];
  const thisYear = base?.academicYear ?? new Date().getFullYear();
  const [t, setT] = useState<ExamTerm>({ academicYear: thisYear, semester: 1, examKind: '중간' });
  const exists = known.some((x) => termKey(x) === termKey(t));
  return <div className="newterm">
    <select className="in" aria-label="학년도" value={t.academicYear} onChange={(e) => setT({ ...t, academicYear: Number(e.target.value) })}>
      {[thisYear - 1, thisYear, thisYear + 1].map((y) => <option key={y} value={y}>{y}학년도</option>)}</select>
    <select className="in" aria-label="학기" value={t.semester} onChange={(e) => setT({ ...t, semester: e.target.value === '1' ? 1 : 2 })}>
      <option value={1}>1학기</option><option value={2}>2학기</option></select>
    <select className="in" aria-label="시험 종류" value={t.examKind} onChange={(e) => setT({ ...t, examKind: e.target.value as ExamKind })}>
      {KINDS.map((k) => <option key={k}>{k}</option>)}</select>
    <button className="btn sm" type="button" onClick={() => onCreate(t)}>{exists ? '이 시험 열기' : '만들기'}</button>
    <span className="hint">만든 뒤 학교를 추가하거나 지난 시험에서 복사하면 목록에 남아요.</span>
  </div>;
}

function CopyFromPrevious({ term, terms, rows, onDone }: { term: ExamTerm; terms: ExamTerm[]; rows: ExamSchedule[]; onDone: () => unknown }) {
  const sources = terms.filter((t) => termKey(t) !== termKey(term) && rows.some((r) => termKey(r) === termKey(t)));
  const [src, setSrc] = useState('');
  const [shift, setShift] = useState('0');
  const pickKey = src && sources.some((t) => termKey(t) === src) ? src : sources[0] ? termKey(sources[0]) : '';
  const copy = useMutation({
    mutationFn: () => examsApi.copy(parseTerm(pickKey), term, Number(shift) || 0),
    onSuccess: async (res) => { await onDone(); toast.success(`${res.copied}개 학교·학년을 복사했어요.`); },
    onError: (e) => toast.error(messageOf(e)),
  });
  if (!sources.length) return <p className="empty">학교를 추가해서 이 시험의 일정을 시작하세요.</p>;
  return <div className="copybox">
    <b>지난 시험에서 복사</b>
    <select className="in" aria-label="복사할 시험" value={pickKey} onChange={(e) => setSrc(e.target.value)}>
      {sources.map((t) => <option key={termKey(t)} value={termKey(t)}>{termLabel(t)}</option>)}</select>
    <label className="inl">날짜를 <input className="in sm" type="number" min={-400} max={400} aria-label="날짜 이동(일)" value={shift} onChange={(e) => setShift(e.target.value)} />일 뒤로 옮김</label>
    <button className="btn sm" type="button" disabled={copy.isPending} onClick={() => copy.mutate()}>{copy.isPending ? '복사하는 중...' : '복사하기'}</button>
    <span className="hint">학교·학년과 날짜를 가져오고, 시험범위는 비워 둡니다. 날짜는 복사한 뒤 한 줄씩 고치세요.</span>
  </div>;
}
