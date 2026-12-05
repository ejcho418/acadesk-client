import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import Modal from '../components/Modal';
import { useAuth } from '../contexts/AuthContext';
import { usersApi, type StaffUser } from '../services/usersApi';
import type { Role } from '../types/auth';
import { messageOf } from '../utils/errorMessage';

const LEVELS: [Role, string, string][] = [['owner', '원장님', 'HT'], ['manager', '실장님', 'VT'], ['teacher', '선생님', 'CT']];
const top = (roles: Role[]): Role | '' => (roles.includes('owner') ? 'owner' : roles.includes('manager') ? 'manager' : roles.includes('teacher') ? 'teacher' : '');
const label = (r: Role) => LEVELS.find((x) => x[0] === r)![1];
const PERMS: [string, boolean, boolean, boolean][] = [
  ['학생·시간표·교재 보기', true, true, true], ['학생 수준(high·mid·low) 보기·바꾸기', true, true, true], ['학생 등록·엑셀 업로드·교재 등록', true, true, false],
  ['결제(금액·청구서·미납) 보기', true, true, false], ['구성원 승인·Authority Level 바꾸기', true, false, false], ['학원 설정', true, false, false],
];
function lastSeen(iso: string | null) {
  if (!iso) return '아직 없음';
  const d = new Date(iso), n = new Date();
  const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 864e5);
  return days <= 0 ? '오늘' : days === 1 ? '어제' : days < 7 ? `${days}일 전` : `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 설정 > 구성원·승인: 가입 승인, Authority Level 바꾸기, 계정 추가·정리
export default function SetMembersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['users'], queryFn: usersApi.list });
  const [pickRole, setPickRole] = useState<Record<string, Role>>({});
  const [adding, setAdding] = useState(false);
  const [drop, setDrop] = useState<StaffUser | null>(null);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['users'] }), qc.invalidateQueries({ queryKey: ['teachers'] })]);
  const roles = useMutation({
    mutationFn: ({ u, r }: { u: StaffUser; r: Role }) => usersApi.changeRoles(u.id, [r]),
    onSuccess: async (_x, { u, r }) => { await refresh(); toast.success(`${u.name}님의 Authority Level을 ${label(r)}으로 바꿨어요.`); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const approve = useMutation({
    mutationFn: ({ u, r }: { u: StaffUser; r: Role }) => usersApi.changeRoles(u.id, [r]),
    onSuccess: async (_x, { u, r }) => { await refresh(); toast.success(`${u.name}님을 ${label(r)}으로 승인했어요.`); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const remove = useMutation({
    mutationFn: (u: StaffUser) => usersApi.deactivate(u.id),
    onSuccess: async (_x, u) => { setDrop(null); await refresh(); toast.success(`${u.name}님의 계정을 정리했어요.`); },
    onError: (e) => { setDrop(null); toast.error(messageOf(e)); },
  });
  const all = q.data ?? [];
  const pending = all.filter((u) => u.roles.length === 0);
  const members = all.filter((u) => u.roles.length > 0);
  if (q.isLoading) return <p className="empty">불러오는 중...</p>;
  if (q.isError) return <p className="empty" role="alert">{messageOf(q.error)}</p>;
  return <div className="stack">
    <section className="card"><h2>가입 승인 대기{pending.length > 0 && <span className="pcnt">{pending.length}</span>}</h2>
      <p className="muted" style={{ margin: '0 0 12px', display: pending.length ? 'block' : 'none' }}>Authority Level을 정하고 승인하면 바로 쓸 수 있어요.</p>
      {pending.length
        ? <div className="pend">{pending.map((p) => <div className="p" key={p.id}><div className="who"><b>{p.name}</b><small>{p.email}{p.phone ? ` · ${p.phone}` : ''} · {new Date(p.createdAt).getMonth() + 1}월 {new Date(p.createdAt).getDate()}일 요청</small></div>
          <select aria-label={`${p.name} Authority Level`} value={pickRole[p.id] ?? 'teacher'} onChange={(e) => setPickRole((x) => ({ ...x, [p.id]: e.target.value as Role }))}>
            <option value="teacher">{label('teacher')}</option><option value="manager">{label('manager')}</option></select>
          <button className="btn sm" type="button" disabled={approve.isPending} onClick={() => approve.mutate({ u: p, r: pickRole[p.id] ?? 'teacher' })}>승인</button>
          <button className="btn ghost sm" type="button" disabled={remove.isPending} onClick={() => remove.mutate(p)}>거절</button></div>)}</div>
        : <p className="muted" style={{ margin: 0 }}>대기 중인 가입 요청이 없어요.</p>}</section>
    <section className="card"><div className="dh" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 }}>
      <h2 style={{ margin: 0 }}>구성원 <small className="muted" style={{ fontWeight: 400 }}>{members.length}명</small></h2>
      <button className="btn sm" type="button" onClick={() => setAdding(true)}>계정 추가</button></div>
      <div className="tablewrap" style={{ border: 0 }}><table className="tbl"><thead><tr><th>이름</th><th>이메일</th><th>Authority Level</th><th>마지막 접속</th><th /></tr></thead><tbody>
        {members.map((m) => { const me = m.id === user?.id; return <tr key={m.id}>
          <td><b>{m.name}</b>{me && <> <span className="tag">나</span></>}</td><td className="muted">{m.email}</td>
          <td><select className="rsel" aria-label={`${m.name} Authority Level`} value={top(m.roles)} disabled={me || roles.isPending}
            onChange={(e) => roles.mutate({ u: m, r: e.target.value as Role })}>{LEVELS.map(([r, t]) => <option key={r} value={r}>{t}</option>)}</select>
            {m.roles.length > 1 && <small className="muted"> 겸임 {m.roles.filter((r) => r !== top(m.roles)).map(label).join('·')}</small>}</td>
          <td className="muted">{lastSeen(m.lastSignInAt)}</td>
          <td className="r">{!me && <button className="btn ghost sm" type="button" onClick={() => setDrop(m)}>계정 삭제</button>}</td></tr>; })}
      </tbody></table></div></section>
    <section className="card"><h2>Authority Level별로 할 수 있는 일</h2>
      <table className="perm"><thead><tr><th /><th>원장님</th><th>실장님</th><th>선생님</th></tr></thead><tbody>
        {PERMS.map(([t, a, b, c]) => <tr key={t}><td>{t}</td>{[a, b, c].map((v, i) => <td key={i} className={v ? 'y' : 'n'}>{v ? '●' : '—'}</td>)}</tr>)}</tbody></table></section>
    {adding && <AddMember onClose={() => setAdding(false)} onDone={refresh} />}
    {drop && <Modal title={`${drop.name}님의 계정을 삭제할까요?`} titleId="dropT" className="narrow" onClose={() => setDrop(null)}>
      <div className="bd"><p style={{ margin: 0 }}>이 계정으로는 더 이상 로그인할 수 없어요. 그 사람이 남긴 기록(진도·수납 등)은 그대로 있어요.</p></div>
      <div className="mfoot"><button className="btn ghost" type="button" onClick={() => setDrop(null)}>취소</button>
        <button className="btn danger" type="button" disabled={remove.isPending} onClick={() => remove.mutate(drop)}>{remove.isPending ? '처리 중...' : '삭제하기'}</button></div></Modal>}
  </div>;
}

function AddMember({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<unknown> }) {
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'teacher' as Role });
  const [err, setErr] = useState('');
  const add = useMutation({
    mutationFn: () => {
      if (!f.name.trim()) throw new Error('이름을 입력해 주세요.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) throw new Error('이메일을 올바르게 적어 주세요.');
      if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) throw new Error('처음 비밀번호는 8자 이상, 영문과 숫자를 포함해 주세요.');
      return usersApi.create({ name: f.name.trim(), email: f.email.trim(), password: f.password, roles: [f.role] });
    },
    onSuccess: async (u) => { await onDone(); toast.success(`${u.name}님의 계정을 만들었어요.`); onClose(); },
    onError: (e) => setErr(messageOf(e)),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); setErr(''); add.mutate(); };
  return <Modal title="계정 추가" titleId="addT" className="narrow" onClose={onClose}>
    <form onSubmit={submit} noValidate>
      <div className="bd"><div className="fields">
        <div className="fld"><label htmlFor="m-name">이름</label><input className="in" id="m-name" maxLength={20} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="fld"><label htmlFor="m-mail">이메일</label><input className="in" id="m-mail" type="email" autoComplete="off" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="fld"><label htmlFor="m-pw">처음 비밀번호</label><input className="in" id="m-pw" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        <div className="fld"><label htmlFor="m-role">Authority Level</label>
          <select className="in" id="m-role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{LEVELS.map(([r, t]) => <option key={r} value={r}>{t}</option>)}</select></div>
      </div></div>
      <div className="mfoot"><div className="errmsg" role="alert">{err}</div>
        <button className="btn ghost" type="button" onClick={onClose}>취소</button>
        <button className="btn" type="submit" disabled={add.isPending}>{add.isPending ? '만드는 중...' : '계정 만들기'}</button></div>
    </form></Modal>;
}
