import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { timetableApi } from '../services/timetableApi';
import { studentsApi } from '../services/studentsApi';
import { LEVEL_NAME } from '../lib/student';
import { useAuth } from '../contexts/AuthContext';
import { isManager } from '../utils/roles';
import StudentName from '../components/StudentName';
import StudentDialog from '../components/StudentDialog';
import { useAcademy } from '../hooks/useAcademy';
import { messageOf } from '../utils/errorMessage';
import type { Timetable, TtCell, TtColumn, TtGroup, TtStudent } from '../types/domain';

const schoolGrade = (s: TtStudent) => `${s.school}${s.grade.slice(1)}`;
const whoOf = (c: TtColumn) => c.teachers.map((t) => t.name).join(' & ') || '담당 미정';
const rowName = (label: string) => label || '고등부 시간';
const TIME_RE = /^\d{1,2}:\d{2}$/;

// 시간표: 가로 = 선생님·교실, 세로 = 시간 (요일 묶음별). 원장·실장은 '시간표 수정'으로 학생 자리·줄·선생님·교실을 고칠 수 있어요.
export default function TimetablePage() {
  const { user } = useAuth();
  const mgmt = isManager(user);
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const hl = Number(params.get('hl')) || 0;
  const tt = useQuery({ queryKey: ['timetable'], queryFn: timetableApi.get });
  const academy = useAcademy(mgmt);
  const [pick, setPick] = useState<string | null>(null);
  const [edit, setEdit] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [seat, setSeat] = useState<{ cellId: number; student: TtStudent } | null>(null);
  const [newTime, setNewTime] = useState('');
  const [arm, setArm] = useState(false);
  const hlRef = useRef<HTMLSpanElement>(null);

  const groups = useMemo(() => tt.data?.groups ?? [], [tt.data]);
  const hlDays = hl ? groups.find((g) => g.rows.some((r) => r.cells.some((c) => c.students.some((s) => s.id === hl))))?.days : undefined;
  const day = pick && groups.some((g) => g.days === pick) ? pick : hlDays ?? groups[0]?.days ?? '';
  const group = groups.find((g) => g.days === day);
  useEffect(() => { hlRef.current?.scrollIntoView({ block: 'center' }); }, [hl, day, tt.isSuccess]);

  const people = useQuery({ queryKey: ['students', 'timetable'], queryFn: () => studentsApi.list(), enabled: edit });
  const teachers = useQuery({ queryKey: ['teachers'], queryFn: timetableApi.teachers, enabled: edit });

  const refresh = () => Promise.all(['timetable', 'classes', 'students', 'student', 'handouts'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  const run = useMutation({
    mutationFn: (job: () => Promise<unknown>) => job(),
    onSuccess: refresh,
    onError: (e) => toast.error(messageOf(e)),
  });
  const act = (job: () => Promise<unknown>, done?: string) => run.mutateAsync(job).then(() => { if (done) toast.success(done); return true; }, () => false);

  if (tt.isLoading) return <p className="empty">불러오는 중...</p>;
  if (tt.isError) return <p className="empty" role="alert">{messageOf(tt.error)}</p>;
  if (!group) return <p className="empty">볼 수 있는 시간표가 아직 없어요.</p>;

  const cols = group.columns;
  const colAt = (id: number) => Math.max(0, cols.findIndex((c) => c.classId === id));
  const allCells = (data: Timetable) => data.groups.flatMap((g) => g.rows.flatMap((r) => r.cells.map((c) => ({ g, r, c }))));
  const placeLabel = (g: TtGroup, rLabel: string, c: TtCell) => {
    const col = g.columns.find((x) => x.classId === c.classId);
    return `${g.days} · ${rowName(rLabel)} · ${col ? `${whoOf(col)} (${col.room || '교실 미정'})` : ''}`;
  };

  return <>
    <div className="toolbar">
      <div className="pills" role="group" aria-label="요일">
        {groups.map((g) => <button key={g.days} type="button" className="pill" aria-pressed={g.days === day} onClick={() => { setPick(g.days); setArm(false); }}>{g.days}</button>)}
      </div>
      <span className="grow" />
      {mgmt && <button type="button" className="pbtn" aria-pressed={edit} onClick={() => { setEdit(!edit); setArm(false); }}>{edit ? '수정 끝내기' : '시간표 수정'}</button>}
      <span className="legend" aria-label="이름 색 안내">
        {(['hi', 'mid', 'low'] as const).map((k) => <span key={k} className={k}><i /><b>{LEVEL_NAME[k]}</b></span>)}
      </span>
    </div>
    <div className={`tt ${edit ? 'editing' : ''}`} style={{ gridTemplateColumns: `${edit ? 112 : 72}px repeat(${cols.length}, minmax(${edit ? 280 : 230}px, 1fr))` }}>
      <div className="h">시간</div>
      {cols.map((c) => edit
        ? <ColumnHead key={c.classId} col={c} teachers={(teachers.data ?? []).filter((t) => t.isActive)} act={act} />
        : <div className="h" key={c.classId}>{whoOf(c)}{c.mine && !mgmt && <span className="tag" style={{ marginLeft: 6 }}>내 반</span>}<small>@{c.room || '교실 미정'}</small></div>)}
      {group.rows.map((row) => {
        const used = row.cells.some((c) => c.students.length > 0);
        return <RowFragment key={row.id}>
          <div className="t">
            {edit ? <>
              <input className="medit tin" defaultValue={row.label} key={`${row.id}:${row.label}`} placeholder="시간" aria-label={`${row.label || '이'} 줄 시간`}
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== row.label) void act(() => timetableApi.updateRow(row.id, v)); }}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
              {!used && <button type="button" className="pbtn sm" aria-label={`${rowName(row.label)} 줄 지우기`} onClick={() => void act(() => timetableApi.deleteRow(row.id), '시간 줄을 지웠어요.')}>줄 삭제</button>}
            </> : row.label}
          </div>
          {row.cells.map((cell) => <div key={cell.id} style={{ gridColumn: `${colAt(cell.classId) + 2} / span ${cell.span}` }}>
            {edit
              ? <EditCell cell={cell} hl={hl} hlRef={hlRef} people={people.data ?? []} act={act} onSeat={(s) => setSeat({ cellId: cell.id, student: s })} />
              : <div className="c">{cell.same ? <span className="muted">〃 (위와 같음)</span> : cell.students.map((s) => <Chip key={s.id} s={s} hl={s.id === hl} hlRef={hlRef} onClick={mgmt || cols.some((c) => c.classId === cell.classId && c.mine) ? () => setOpen(s.id) : undefined} />)}</div>}
          </div>)}
        </RowFragment>;
      })}
    </div>
    {edit && <><datalist id="ttRooms">{(academy.data?.rooms ?? []).map((r) => <option key={r} value={r} />)}</datalist>
      <datalist id="ttSlots">{(academy.data?.slots ?? []).map((r) => <option key={r} value={r} />)}</datalist></>}
    {edit && <datalist id="ttDl">{(people.data ?? []).map((p) => <option key={p.id} value={p.name}>{p.school}{p.grade.slice(1)}</option>)}</datalist>}
    {edit && <div className="ttbar">
      <input className="medit" value={newTime} placeholder="새 줄 시간 (예: 6:00)" aria-label="새 줄 시간" list="ttSlots" onChange={(e) => setNewTime(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('ttAddRow')?.click(); } }} />
      <button type="button" id="ttAddRow" className="pbtn" onClick={() => { const t = newTime.trim(); if (!t) return; void act(() => timetableApi.createRow(day, t)).then((ok) => ok && setNewTime('')); }}>+ 시간 줄 추가</button>
      <span className="grow" />
      {tt.data?.hasBaseline && <button type="button" className="pbtn" onClick={() => { if (!arm) return setArm(true); setArm(false); void act(() => timetableApi.reset(), '기본 시간표로 되돌렸어요.'); }}>{arm ? '정말 되돌릴까요? 한 번 더 누르세요' : '기본 시간표로 되돌리기'}</button>}
    </div>}
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
    {seat && tt.data && <SeatModal data={tt.data} group={group} cellId={seat.cellId} student={seat.student} placeLabel={placeLabel} cellsOf={allCells}
      onClose={() => setSeat(null)} act={act} />}
  </>;
}

const RowFragment = ({ children }: { children: React.ReactNode }) => <>{children}</>;

function Chip({ s, hl, hlRef, onClick }: { s: TtStudent; hl: boolean; hlRef: React.RefObject<HTMLSpanElement | null>; onClick?: () => void }) {
  const only = s.tag && s.tag !== 'ta';
  const body = <>
    <StudentName name={s.name} level={s.level} />{` (${schoolGrade(s)})`}
    {s.partner === '싹수학' && <em>제휴</em>}{only && <small>{s.tag}</small>}
  </>;
  return <span ref={hl ? hlRef : undefined} className={`chip ${s.tag === 'ta' ? 'ta' : ''} ${hl ? 'hl' : ''}`}>
    {onClick ? <button type="button" className="chipbtn" style={{ padding: 0, background: 'none' }} onClick={onClick}>{body}</button> : body}
  </span>;
}

function EditCell({ cell, hl, hlRef, people, act, onSeat }: {
  cell: TtCell; hl: number; hlRef: React.RefObject<HTMLSpanElement | null>;
  people: { id: number; name: string; school: string; grade: string }[];
  act: (job: () => Promise<unknown>, done?: string) => Promise<boolean>;
  onSeat: (s: TtStudent) => void;
}) {
  const [name, setName] = useState('');
  const input = useRef<HTMLInputElement>(null);
  if (cell.same) return <div className="c ed"><span className="muted">〃 (위와 같음)</span>
    <button type="button" className="pbtn sm" onClick={() => void act(() => timetableApi.fillCell(cell.id))}>직접 채우기</button></div>;
  const add = async () => {
    const q = name.trim();
    if (!q) return input.current?.focus();
    const found = people.filter((p) => p.name === q);
    if (!found.length) { toast.info('재원 중인 학생 이름을 골라 주세요. (새 학생은 학생 등록에서)'); return input.current?.focus(); }
    if (found.length > 1) { toast.info('같은 이름의 학생이 둘 이상이에요. 학생 목록에서 확인해 주세요.'); return; }
    if (await act(() => timetableApi.addStudent(cell.id, found[0]!.id))) { setName(''); input.current?.focus(); }
  };
  return <div className="c ed">
    {cell.students.map((s) => <span key={s.id} ref={s.id === hl ? hlRef : undefined} className={`chip ed ${s.id === hl ? 'hl' : ''}`}>
      <button type="button" className="chipbtn" onClick={() => onSeat(s)} aria-label={`${s.name} 반 옮기기·한정 설정`}>
        <StudentName name={s.name} level={s.level} />{` (${schoolGrade(s)})`}
        {s.partner === '싹수학' && <em>제휴</em>}{s.tag && s.tag !== 'ta' && <small>{s.tag}</small>}
      </button>
      <button type="button" className="x" aria-label={`${s.name} 이 칸에서 빼기`} onClick={() => void act(() => timetableApi.removeStudent(cell.id, s.id), `${s.name} 학생을 이 칸에서 뺐어요.`)}>
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </span>)}
    <span className="addrow">
      <input ref={input} className="medit" list="ttDl" value={name} placeholder="+ 학생 이름" aria-label="이 칸에 학생 추가" onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void add(); } }} />
      <button type="button" className="pbtn sm" onClick={() => void add()}>추가</button>
    </span>
  </div>;
}

function ColumnHead({ col, teachers, act }: {
  col: TtColumn; teachers: { id: number; name: string }[];
  act: (job: () => Promise<unknown>, done?: string) => Promise<boolean>;
}) {
  const ids = col.teachers.map((t) => t.id);
  const left = teachers.filter((t) => !ids.includes(t.id));
  return <div className="h">
    <div className="c" style={{ marginBottom: 6 }}>
      {col.teachers.map((t) => <span key={t.id} className="chip ed"><span className="chipbtn" style={{ cursor: 'default' }}>{t.name}</span>
        <button type="button" className="x" aria-label={`${t.name} 담당에서 빼기`} onClick={() => void act(() => timetableApi.updateColumn(col.classId, { teacherIds: ids.filter((i) => i !== t.id) }))}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></span>)}
      {col.teachers.length === 0 && <span className="muted">담당 미정</span>}
    </div>
    <select className="medit" value="" aria-label={`${col.room || '이 반'} 담당 선생님 추가`} onChange={(e) => { const v = Number(e.target.value); if (v) void act(() => timetableApi.updateColumn(col.classId, { teacherIds: [...ids, v] })); }}>
      <option value="">+ 선생님 추가</option>{left.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
    <input className="medit" defaultValue={col.room} key={`${col.classId}:${col.room}`} aria-label={`${whoOf(col)} 교실`} placeholder="교실" list="ttRooms"
      onBlur={(e) => { const v = e.target.value.trim(); if (v !== col.room) void act(() => timetableApi.updateColumn(col.classId, { room: v })); }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  </div>;
}

// 학생 칩을 눌렀을 때: 다른 반으로 옮기기 · 요일 한정 · 시작 시각
function SeatModal({ data, group, cellId, student, placeLabel, cellsOf, onClose, act }: {
  data: Timetable; group: TtGroup; cellId: number; student: TtStudent;
  placeLabel: (g: TtGroup, rowLabel: string, c: TtCell) => string;
  cellsOf: (d: Timetable) => { g: TtGroup; r: { id: number; label: string }; c: TtCell }[];
  onClose: () => void; act: (job: () => Promise<unknown>, done?: string) => Promise<boolean>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const days = group.days.split('/');
  const only = /만$/.test(student.tag) ? student.tag : '';
  const [to, setTo] = useState(cellId);
  const [lim, setLim] = useState(only);
  const [start, setStart] = useState(only || student.tag === 'ta' ? '' : student.tag);
  const [err, setErr] = useState('');
  const targets = cellsOf(data);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('select')?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', esc);
    document.documentElement.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', esc); document.documentElement.classList.remove('modal-open'); prev?.focus(); };
  }, [onClose]);
  const save = async () => {
    const st = start.trim();
    if (st && !TIME_RE.test(st)) { setErr('시작 시각은 4:30 처럼 적어 주세요.'); return; }
    const tag = lim || st;
    const body: { tag: string; toCellId?: number } = { tag };
    if (to !== cellId) body.toCellId = to;
    try { await timetableApi.updateSeat(cellId, student.id, body); } catch (e) { setErr(messageOf(e)); return; }
    await act(async () => undefined, to !== cellId ? `${student.name} 학생을 옮겼어요.` : `${student.name} 학생 설정을 저장했어요.`);
    onClose();
  };
  return <div className="backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal bkm ttm" role="dialog" aria-modal="true" aria-labelledby="ttT" tabIndex={-1} ref={ref}
      onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).id === 'ttStart') { e.preventDefault(); void save(); } }}>
      <div className="mhead"><div className="ttl"><h2 id="ttT">{student.name} <span className="muted" style={{ fontSize: 16, fontWeight: 500 }}>반 설정</span></h2>
        <p className="meta">지금: {group.days} · {schoolGrade(student)}</p></div>
        <button type="button" className="xbtn" aria-label="닫기" onClick={onClose}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>
      <div className="bd">
        <div className="fld"><label htmlFor="ttTo">옮길 반</label>
          <select className="in" id="ttTo" value={to} onChange={(e) => setTo(Number(e.target.value))}>
            {targets.map(({ g, r, c }) => <option key={c.id} value={c.id} disabled={c.same}>{placeLabel(g, r.label, c)}{c.same ? ' (〃 위와 같음)' : ''}</option>)}
          </select></div>
        <div className="two" style={{ marginTop: 14 }}>
          <div className="fld"><label htmlFor="ttOnly">요일 한정</label>
            <select className="in" id="ttOnly" value={lim} onChange={(e) => setLim(e.target.value)}>
              <option value="">{group.days} 모두</option>{days.map((w) => <option key={w} value={`${w}만`}>{w}요일만</option>)}
            </select></div>
          <div className="fld"><label htmlFor="ttStart">시작 시각 <small className="muted">(선택)</small></label>
            <input className="in" id="ttStart" value={start} placeholder="예) 4:30" maxLength={8} onChange={(e) => setStart(e.target.value)} /></div>
        </div>
      </div>
      <div className="errmsg" role="alert">{err}</div>
      <div className="ft"><div className="tot"><button type="button" className="lk" onClick={async () => { if (await act(() => timetableApi.removeStudent(cellId, student.id), `${student.name} 학생을 이 칸에서 뺐어요.`)) onClose(); }}>이 칸에서 빼기</button></div>
        <button type="button" className="btn ghost" onClick={onClose}>취소</button><button type="button" className="btn" onClick={() => void save()}>저장</button></div>
    </div>
  </div>;
}
