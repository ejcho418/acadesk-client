import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { snapshotsApi } from '../services/snapshotsApi';
import { byGrade } from '../lib/student';
import { classText, download, toCsv } from '../lib/csv';
import StudentName from '../components/StudentName';
import { messageOf } from '../utils/errorMessage';
import type { SnapshotStudent } from '../types/domain';

const monthLabel = (m: string) => `${m.slice(0, 4)}년 ${Number(m.slice(5, 7))}월`;
const seoulMonth = () => new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 7);
const stamp = (iso: string) => new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });

// 월별 학생 명단: 매달 그 시점의 재원생 전체(전화번호·수납 정보 포함)를 저장해 두는 기록입니다. 원장·실장만 볼 수 있어요.
export default function SnapshotPage() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['snapshots'], queryFn: snapshotsApi.list });
  const [pick, setPick] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [confirm, setConfirm] = useState(false);
  const months = useMemo(() => list.data ?? [], [list.data]);
  const month = pick && months.some((m) => m.month === pick) ? pick : months[0]?.month ?? '';
  const summary = months.find((m) => m.month === month);
  const detail = useQuery({ queryKey: ['snapshot', month, summary?.takenAt], queryFn: () => snapshotsApi.get(month), enabled: Boolean(month) });
  const current = month === seoulMonth();

  const take = useMutation({
    mutationFn: snapshotsApi.take,
    onSuccess: async (s) => {
      setConfirm(false);
      await Promise.all([qc.invalidateQueries({ queryKey: ['snapshots'] }), qc.invalidateQueries({ queryKey: ['snapshot'] })]);
      toast.success(`${monthLabel(s.month)} 명단을 저장했어요. (${s.studentCount}명)`);
    },
    onError: (e) => toast.error(messageOf(e)),
  });

  const rows = useMemo(() => (detail.data?.students ?? []).filter((s) => !q.trim() || s.name.includes(q.trim()) || s.school.includes(q.trim())), [detail.data, q]);

  if (list.isLoading) return <p className="empty">불러오는 중...</p>;
  if (list.isError) return <p className="empty" role="alert">{messageOf(list.error)}</p>;

  return <>
    <div className="toolbar">
      <div className="pills" role="group" aria-label="월">
        {months.map((m) => <button key={m.month} type="button" className="pill" aria-pressed={m.month === month} onClick={() => { setPick(m.month); setConfirm(false); }}>{monthLabel(m.month)}</button>)}
      </div>
    </div>
    {summary && <div className="snapbar">
      <div><b>{monthLabel(summary.month)} 명단</b><span className="muted"> · 재원생 {summary.studentCount}명 · {stamp(summary.takenAt)} 저장{summary.takenBy ? ` · ${summary.takenBy}` : ''} · {summary.source === 'auto' ? '자동 저장' : '직접 저장'}</span></div>
      <span className="grow" />
      <label className="field"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input type="search" value={q} placeholder="이름·학교로 찾기" aria-label="기록에서 학생 찾기" onChange={(e) => setQ(e.target.value)} /></label>
      <button className="btn ghost sm" type="button" disabled={!detail.data}
        onClick={() => detail.data && download(`acadesk-students-${month}.csv`, toCsv(detail.data.students))}>엑셀(CSV)로 내보내기</button>
      {current && (confirm
        ? <span className="inl"><span className="hintd">지금 명단으로 덮어쓸까요?</span>
          <button className="btn sm" type="button" disabled={take.isPending} onClick={() => take.mutate()}>{take.isPending ? '저장하는 중...' : '덮어쓰기'}</button>
          <button className="btn ghost sm" type="button" onClick={() => setConfirm(false)}>취소</button></span>
        : <button className="btn sm" type="button" onClick={() => setConfirm(true)}>이번 달 다시 저장</button>)}
    </div>}
    {detail.isLoading && <p className="empty">명단을 불러오는 중...</p>}
    {detail.isError && <p className="empty" role="alert">{messageOf(detail.error)}</p>}
    {detail.data && <div className="tablewrap"><table className="tbl fixed" style={{ minWidth: 1500 }}>
      <colgroup>{[110, 100, 64, 76, 250, 128, 128, 80, 150, 96, 128].map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
      <thead><tr><th>이름</th><th>학교</th><th>학년</th><th>출생연도</th><th>반</th><th>학생 전화</th><th>학부모 전화</th><th>제휴</th><th>가족</th><th>결제수단</th><th>결제선생 번호</th></tr></thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={11} className="empty">{detail.data.students.length ? '찾는 학생이 없습니다.' : '이 달에 저장된 학생이 없습니다.'}</td></tr>}
        {byGrade(rows).map(({ grade, rows: part }) => <GradeBlock key={grade} grade={grade} rows={part} />)}
      </tbody></table></div>}
    <p className="note">{current
      ? '이번 달 명단은 지금 학생 정보로 다시 저장해 덮어쓸 수 있어요. 달이 바뀌면 그 달의 기록은 고정되어 수정·삭제할 수 없고, 이 화면을 열 때 새 달의 기록이 아직 없으면 자동으로 하나 저장돼요.'
      : '지난 달 기록은 수정·삭제할 수 없는 증빙 자료예요. 그 당시 재원생과 연락처, 반 배정이 그대로 남아 있어요.'} 재원 중인 학생만 기록됩니다.</p>
  </>;
}

function GradeBlock({ grade, rows }: { grade: string; rows: SnapshotStudent[] }) {
  return <>
    <tr className="grp"><td colSpan={11}>{grade}<small>{rows.length}명</small></td></tr>
    {rows.map((s) => <tr key={s.id}>
      <td><StudentName name={s.name} level={s.level} /></td><td>{s.school}</td><td>{s.grade}</td><td className="num">{s.birthYear ?? '-'}</td>
      <td title={s.classes.map(classText).join(' / ')}>{s.classes.length ? s.classes.map(classText).join(' / ') : <span className="muted">{s.attendDays || '반 미정'}</span>}</td>
      <td className="num">{s.studentPhone || '-'}</td><td className="num">{s.parentPhone || '-'}</td>
      <td>{s.partner || '-'}</td><td title={s.family.join(', ')}>{s.family.join(', ') || '-'}</td>
      <td>{s.payMethod}</td><td className="num">{s.payTel || '-'}</td>
    </tr>)}
  </>;
}
