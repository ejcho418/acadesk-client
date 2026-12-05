import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { studentsApi } from '../services/studentsApi';
import { useAuth } from '../contexts/AuthContext';
import { isManager } from '../utils/roles';
import { byGrade, schoolLevel, LEVEL_NAME } from '../lib/student';
import StudentName from '../components/StudentName';
import StudentDialog from '../components/StudentDialog';
import { messageOf } from '../utils/errorMessage';
import type { Level, Student } from '../types/domain';

const LEVELS: [string, string][] = [['all', '전체'], ['초등', '초등'], ['중등', '중등'], ['고등', '고등']];
const LVS: [string, string][] = [['all', '수준 전체'], ['hi', 'high'], ['mid', 'mid'], ['low', 'low']];

export default function StudentListPage() {
  const { user } = useAuth();
  const mgmt = isManager(user);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [level, setLevel] = useState('all');
  const [lv, setLv] = useState('all');
  const [open, setOpen] = useState<number | null>(null);
  const [left, setLeft] = useState(false);   // 퇴원생 보기(원장·실장)
  const list = useQuery({ queryKey: ['students', left ? 'left' : 'active'], queryFn: () => studentsApi.list(left ? { status: 'all' } : {}) });
  const leftCount = useQuery({ queryKey: ['students', 'left'], queryFn: () => studentsApi.list({ status: 'all' }), enabled: mgmt });
  const leftN = (leftCount.data ?? []).filter((r) => !r.isActive).length;

  const rows = useMemo(() => (list.data ?? []).filter((r) => (left ? !r.isActive : r.isActive) &&
    (level === 'all' || schoolLevel(r.grade) === level) && (lv === 'all' || r.level === lv)
    && (!q.trim() || r.name.includes(q.trim()) || r.school.includes(q.trim()))), [list.data, left, level, lv, q]);
  const cols = mgmt ? 9 : 7;

  return <>
    <div className={`toolbar${mgmt ? ' tight' : ''}`}>
      <label className="field"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input type="search" value={q} placeholder="이름·학교로 찾기" aria-label="학생 찾기"
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} /></label>
      <div className="pills" role="group" aria-label="학교급">
        {LEVELS.map(([v, t]) => <button key={v} type="button" className="pill" aria-pressed={level === v} onClick={() => setLevel(v)}>{t}</button>)}
      </div>
      <div className="pills" role="group" aria-label="수준">
        {LVS.map(([v, t]) => <button key={v} type="button" className="pill" aria-pressed={lv === v} onClick={() => setLv(v)}>{t}</button>)}
      </div>
      <span className="grow" />
      <span className="legend" aria-label="이름 색 안내">{(['hi', 'mid', 'low'] as const).map((k) => <span key={k} className={k}><i /><b>{LEVEL_NAME[k]}</b></span>)}</span>
      {mgmt && <button type="button" className="pill" aria-pressed={left} onClick={() => setLeft((v) => !v)}>퇴원생 {leftN}</button>}
      {mgmt && <Link className="btn" to="/students/new"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>학생 등록</Link>}
    </div>
    {list.isLoading && <p className="empty">학생 목록을 불러오는 중...</p>}
    {list.isError && <p className="empty" role="alert">{messageOf(list.error)}</p>}
    {list.data && <div className="tablewrap"><table className="tbl fixed" style={{ minWidth: mgmt ? 1124 : 954 }}>
      <colgroup>{(mgmt ? [76, 150, 100, 76, 160, 160, 72, 110] : [76, 150, 100, 76, 160, 160, 72]).map((w, i) => <col key={i} style={{ width: w }} />)}<col /></colgroup>
      <thead><tr><th>{left ? '퇴원일' : '반'}</th><th>이름</th><th>학교</th><th>학년</th><th>학생 전화</th><th>학부모 전화</th><th>제휴</th>{mgmt && <><th>결제수단</th><th>비고</th></>}</tr></thead>
      <tbody>
        {byGrade(rows).map(({ grade, rows: part }) => <GradeRows key={grade} grade={grade} rows={part} mgmt={mgmt} cols={cols} left={left} onOpen={setOpen} />)}
        {!rows.length && <tr><td colSpan={cols} className="empty">{left ? '퇴원한 학생이 없습니다.' : list.data.length ? '찾는 학생이 없습니다.' : '등록된 학생이 없습니다.'}</td></tr>}
      </tbody></table></div>}
    <p className="note">{mgmt ? '학년별로 묶어서 보여 주고, 이름 색은 학생 수준(high·mid·low)입니다. 수준은 모든 계정에서 볼 수 있습니다.' : '내 담당 반 학생만 보입니다. 수납 정보는 보이지 않습니다.'}</p>
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}

function GradeRows({ grade, rows, mgmt, cols, left, onOpen }: {
  grade: string; rows: Student[]; mgmt: boolean; cols: number; left: boolean; onOpen: (id: number) => void;
}) {
  return <>
    <tr className="grp"><td colSpan={cols}>{grade}<small>{rows.length}명</small></td></tr>
    {rows.map((r) => <tr key={r.id} className="clk" onClick={() => onOpen(r.id)}>
      <td>{left ? <small className="muted">{r.leftOn?.slice(2).replace(/-/g, '.') ?? '-'}</small> : r.attendDays || '-'}</td>
      <td><button className="nmbtn" type="button" aria-haspopup="dialog" onClick={(e) => { e.stopPropagation(); onOpen(r.id); }}><StudentName name={r.name} level={r.level as Level} /></button>{r.birthYear ? <> <span className="muted">{r.birthYear}년생</span></> : null}</td>
      <td title={r.school}>{r.school}</td><td>{r.grade.slice(1)}학년</td>
      <td className="num muted">{r.studentPhone}</td><td className="num muted">{r.parentPhone}</td>
      <td><span className={`ox ${r.partner ? '' : 'off'}`}>{r.partner ? 'O' : 'X'}</span></td>
      {mgmt && <><td className="mth">{r.payMethod}</td><td className="num muted">{r.payTel}</td></>}
    </tr>)}
  </>;
}
