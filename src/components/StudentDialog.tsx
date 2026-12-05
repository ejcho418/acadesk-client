import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { classesApi } from '../services/classesApi';
import { studentsApi } from '../services/studentsApi';
import { LEVEL_NAME } from '../lib/student';
import { useAuth } from '../contexts/AuthContext';
import { isManager } from '../utils/roles';
import StudentName from './StudentName';
import StudentEditForm from './StudentEditForm';
import { messageOf } from '../utils/errorMessage';

// 학생 상세 팝업. 결제수단·청구 번호는 서버가 선생 계정에는 내려보내지 않으므로 값이 있을 때만 보입니다.
export default function StudentDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const { user } = useAuth();
  const ref = useRef<HTMLDivElement>(null);
  const q = useQuery({ queryKey: ['student', id], queryFn: () => studentsApi.get(id) });
  const classes = useQuery({ queryKey: ['classes'], queryFn: classesApi.list });
  const s = q.data;
  const queryClient = useQueryClient();
  const rejoin = useMutation({
    mutationFn: () => studentsApi.update(id, { isActive: true }),
    onSuccess: async (next) => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['students'] }), queryClient.invalidateQueries({ queryKey: ['student', id] })]);
      toast.success(`${next.name} 학생을 다시 재원 처리했어요.`);
    },
    onError: (e) => toast.error(messageOf(e)),
  });
  const [editing, setEditing] = useState(false);
  const mgmt = isManager(user);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    document.documentElement.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', esc); document.documentElement.classList.remove('modal-open'); prev?.focus(); };
  }, [onClose]);
  const dl = (k: string, v: React.ReactNode) => <div><dt>{k}</dt><dd>{v}</dd></div>;
  return <div className="backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="stuTitle" tabIndex={-1} ref={ref}>
      {q.isLoading && <p className="empty">불러오는 중...</p>}
      {q.isError && <p className="empty" role="alert">{messageOf(q.error)}</p>}
      {s && <>
        <div className="mhead"><div className="ttl">
          <h2 id="stuTitle"><StudentName name={s.name} level={s.level} />{s.level && <span className={`lvchip ${s.level}`}>{LEVEL_NAME[s.level]}</span>}</h2>
          <p className="meta">{editing ? '정보 수정' : <>{s.school} {s.grade}{s.birthYear ? ` · ${s.birthYear}년생` : ''}{!s.isActive ? <> · <b className="wdtag">퇴원 {s.leftOn ?? ''}</b></> : s.attendDays ? ` · ${s.attendDays}` : ''}</>}</p></div>
          {mgmt && !editing && (s.isActive
            ? <button className="btn ghost sm" type="button" onClick={() => setEditing(true)}>정보 수정</button>
            : <button className="btn ghost sm" type="button" disabled={rejoin.isPending} onClick={() => rejoin.mutate()}>재원 복귀</button>)}
          <button className="xbtn" type="button" aria-label="닫기" onClick={onClose}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>
        {editing ? <StudentEditForm s={s} onCancel={() => setEditing(false)} onSaved={(next) => (next.isActive ? setEditing(false) : onClose())} /> : <>
        <dl className="minfo">
          {dl('학교', s.school)}{dl('학년', `${s.grade.slice(1)}학년${s.birthYear ? ` (${s.birthYear}년생)` : ''}`)}
          {dl('등원 요일', s.attendDays || '-')}{dl('수준', s.level ? <span className={`lvchip ${s.level}`}>{LEVEL_NAME[s.level]}</span> : '-')}
          {dl('학생 전화', s.studentPhone || '-')}{dl('학부모 전화', s.parentPhone || '-')}
          {dl('제휴', s.partner || '-')}{dl('가족정보', s.family.length ? s.family.join(', ') : '-')}
          {mgmt && s.payMethod && <>{dl('결제수단', s.payMethod)}{dl('결제선생 번호', s.payTel || '-')}</>}
        </dl>
        {classes.data && <p className="note" style={{ padding: '0 28px 22px', margin: 0 }}>반 배정은 클래스 → 시간표에서 확인합니다. (전체 {classes.data.length}개 반)</p>}
        </>}
      </>}
    </div>
  </div>;
}
