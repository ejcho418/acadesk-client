import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import Modal from './Modal';
import { timetableApi } from '../services/timetableApi';
import type { StaffUser } from '../services/usersApi';
import type { TeacherItem } from '../types/domain';
import { messageOf } from '../utils/errorMessage';

const TITLES = ['원장님', '실장님', '선생님'];

// 설정 > 구성원 안의 선생님 명단: 시간표에서 고르는 선생님 목록을 여기서 만들고 고칩니다.
// 로그인 계정과 잇는 곳도 여기 하나입니다. 선생님 계정은 연결된 선생님의 반만 볼 수 있어요.
export default function TeacherRoster({ users }: { users: StaffUser[] }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['teachers'], queryFn: timetableApi.teachers });
  const [edit, setEdit] = useState<TeacherItem | 'new' | null>(null);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['teachers'] }), qc.invalidateQueries({ queryKey: ['timetable'] })]);
  const link = useMutation({
    // 한 계정은 한 선생님에만 연결할 수 있어서, 이미 다른 선생님에 연결된 계정은 고를 수 없게 막아 둡니다.
    mutationFn: ({ t, profileId }: { t: TeacherItem; profileId: string | null }) => timetableApi.linkTeacher(t.id, profileId),
    onSuccess: async (_x, { t, profileId }) => { await refresh(); toast.success(profileId ? `${t.name}님을 로그인 계정과 연결했어요.` : `${t.name}님의 계정 연결을 풀었어요.`); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const active = useMutation({
    mutationFn: ({ t, on }: { t: TeacherItem; on: boolean }) => timetableApi.updateTeacher(t.id, { isActive: on }),
    onSuccess: async (_x, { t, on }) => { await refresh(); toast.success(on ? `${t.name}님을 다시 재직으로 바꿨어요.` : `${t.name}님을 그만둠으로 바꿨어요. 시간표 선생님 목록에서 빠져요.`); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const list = q.data ?? [];
  const sorted = [...list.filter((t) => t.isActive), ...list.filter((t) => !t.isActive)];
  const nameOf = (id: string | null | undefined) => users.find((u) => u.id === id)?.name;
  return <section className="card">
    <div className="dh" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 8 }}>
      <h2 style={{ margin: 0 }}>선생님 명단 <small className="muted" style={{ fontWeight: 400 }}>{list.filter((t) => t.isActive).length}명</small></h2>
      <button className="btn sm" type="button" onClick={() => setEdit('new')}>선생님 추가</button></div>
    <p className="muted" style={{ margin: '0 0 12px' }}>시간표에서 반마다 고르는 선생님 목록이에요. 로그인 계정과 연결하면 그 선생님 계정은 맡은 반만 볼 수 있어요.</p>
    {q.isLoading ? <p className="empty">불러오는 중...</p> : q.isError ? <p className="empty" role="alert">{messageOf(q.error)}</p> :
    <div className="tablewrap" style={{ border: 0 }}><table className="tbl"><thead><tr><th>이름</th><th>호칭</th><th>로그인 계정</th><th>상태</th><th /></tr></thead><tbody>
      {sorted.map((t) => <tr key={t.id} style={t.isActive ? undefined : { opacity: 0.55 }}>
        <td><b>{t.name}</b></td><td className="muted">{t.title}</td>
        <td><select className="rsel" aria-label={`${t.name} 로그인 계정`} value={t.profileId ?? ''} disabled={!t.isActive || link.isPending}
          onChange={(e) => link.mutate({ t, profileId: e.target.value || null })}>
          <option value="">연결 안 함</option>
          {users.map((u) => { const taken = list.find((o) => o.profileId === u.id && o.id !== t.id); return <option key={u.id} value={u.id} disabled={Boolean(taken)}>{u.name}{taken ? ` (${taken.name}님과 연결됨)` : ''}</option>; })}
          {t.profileId && !nameOf(t.profileId) && <option value={t.profileId}>알 수 없는 계정</option>}</select></td>
        <td>{t.isActive ? <span className="tag">재직</span> : <span className="tag off">그만둠</span>}</td>
        <td className="r"><button className="btn ghost sm" type="button" onClick={() => setEdit(t)}>수정</button>{' '}
          <button className="btn ghost sm" type="button" disabled={active.isPending} onClick={() => active.mutate({ t, on: !t.isActive })}>{t.isActive ? '그만둠 처리' : '재직으로'}</button></td></tr>)}
      {!sorted.length && <tr><td colSpan={5} className="muted">아직 선생님이 없어요. 선생님 추가를 눌러 주세요.</td></tr>}
    </tbody></table></div>}
    {edit && <TeacherForm t={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onDone={refresh} />}
  </section>;
}

function TeacherForm({ t, onClose, onDone }: { t: TeacherItem | null; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [name, setName] = useState(t?.name ?? '');
  const [title, setTitle] = useState(t?.title ?? '선생님');
  const [err, setErr] = useState('');
  const save = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error('이름을 입력해 주세요.');
      if (t) await timetableApi.updateTeacher(t.id, { name: name.trim(), title });
      else await timetableApi.createTeacher(name.trim(), title);
    },
    onSuccess: async () => { await onDone(); toast.success(t ? '선생님 정보를 고쳤어요.' : `${name.trim()}님을 선생님 명단에 추가했어요.`); onClose(); },
    onError: (e) => setErr(messageOf(e)),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); setErr(''); save.mutate(); };
  return <Modal title={t ? '선생님 수정' : '선생님 추가'} titleId="tchT" className="narrow" onClose={onClose}>
    <form onSubmit={submit} noValidate>
      <div className="bd"><div className="fields">
        <div className="fld"><label htmlFor="t-name">이름</label><input className="in" id="t-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="fld"><label htmlFor="t-title">호칭</label>
          <select className="in" id="t-title" value={title} onChange={(e) => setTitle(e.target.value)}>{TITLES.map((x) => <option key={x} value={x}>{x}</option>)}</select></div>
      </div></div>
      <div className="mfoot"><div className="errmsg" role="alert">{err}</div>
        <button className="btn ghost" type="button" onClick={onClose}>취소</button>
        <button className="btn" type="submit" disabled={save.isPending}>{save.isPending ? '저장하는 중...' : '저장'}</button></div>
    </form></Modal>;
}
