import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import Modal from '../components/Modal';
import { useAuth } from '../contexts/AuthContext';
import { authAPIService } from '../services/authApi';
import { timetableApi } from '../services/timetableApi';
import { usersApi } from '../services/usersApi';
import { fmtPhone, PHONE_RE } from '../lib/student';
import { isOwner, roleChip, roleLabel } from '../utils/roles';
import { messageOf } from '../utils/errorMessage';

const joinedOn = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };

export function ProfilePage() {
  const { user, checkAuthStatus } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [err, setErr] = useState('');
  const tt = useQuery({ queryKey: ['timetable'], queryFn: timetableApi.get });
  const mine = useMemo(() => (tt.data?.groups ?? []).flatMap((g) => g.columns.filter((c) => c.mine).map((c) => {
    const ids = new Set<number>();
    g.rows.forEach((r) => r.cells.forEach((cell) => { if (cell.classId === c.classId && !cell.same) cell.students.forEach((s) => { if (s.tag !== 'ta') ids.add(s.id); }); }));
    return { key: c.classId, days: g.days, room: c.room, who: c.teachers.map((t) => t.name).join(', '), n: ids.size };
  })), [tt.data]);
  const save = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error('이름을 입력해 주세요.');
      if (phone && !PHONE_RE.test(phone)) throw new Error('휴대폰 번호는 010-0000-0000 모양으로 적어 주세요.');
      return authAPIService.updateProfile({ name: name.trim(), phone });
    },
    onSuccess: async () => { setErr(''); await checkAuthStatus(); toast.success('내 정보를 저장했어요.'); },
    onError: (e) => setErr(messageOf(e)),
  });
  if (!user) return null;
  const submit = (e: FormEvent) => { e.preventDefault(); setErr(''); save.mutate(); };
  return <form className="stack" onSubmit={submit} noValidate>
    <section className="card"><h2>기본 정보</h2>
      <div className="who-card"><div className="avatar" aria-hidden="true">{user.name.slice(0, 1)}</div>
        <div><b>{user.name}<span className="rolechip">{roleLabel(user)}</span></b><small>가입일 {joinedOn(user.createdAt)}</small></div></div>
      <div className="fields">
        <div className="fld"><label htmlFor="p-name">이름</label><input className="in" id="p-name" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="fld"><label htmlFor="p-mail">이메일</label><input className="in" id="p-mail" value={user.email} readOnly /></div>
        <div className="fld"><label htmlFor="p-phone">휴대폰 번호</label>
          <input className="in" id="p-phone" type="text" inputMode="numeric" maxLength={13} placeholder="010-0000-0000" value={phone} onChange={(e) => setPhone(fmtPhone(e.target.value))} /></div>
        <div className="fld"><label htmlFor="p-role">Authority Level</label><input className="in" id="p-role" value={`${roleLabel(user)} (${roleChip(user)})`} readOnly /></div>
      </div></section>
    <section className="card"><h2>내가 맡은 반</h2>
      {mine.length
        ? <div>{mine.map((c) => <div className="line" key={c.key}><div className="t"><b>{c.days} · {c.room || '교실 미정'}</b><small>{c.who}</small></div><span className="tag">학생 {c.n}명</span></div>)}</div>
        : <p className="muted" style={{ margin: 0 }}>{tt.isLoading ? '불러오는 중...' : '맡은 반이 아직 없어요.'}</p>}</section>
    <div className="savebar"><button className="btn" type="submit" disabled={save.isPending}>{save.isPending ? '저장 중...' : '변경사항 저장'}</button><span className="hintd" role="alert">{err}</span></div>
  </form>;
}

const rules = (v: string) => ({ len: v.length >= 8, eng: /[A-Za-z]/.test(v), num: /\d/.test(v) });
// 접속 정보(User-Agent)에서 "Windows · Chrome" 같은 이름을 만듭니다.
const deviceName = (ua = navigator.userAgent) => {
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '기기';
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '브라우저';
  return `${os} · ${br}`;
};
const when = (iso: string) => {
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 2) return '방금 전'; if (min < 60) return `${min}분 전`;
  if (min < 1440) return `${Math.round(min / 60)}시간 전`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

export function SecurityPage() {
  const { user, logout } = useAuth();
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState('');
  const [leaving, setLeaving] = useState(false);
  const r = rules(pw);
  const change = useMutation({
    mutationFn: () => authAPIService.changePassword(cur, pw),
    onSuccess: () => { setCur(''); setPw(''); setPw2(''); toast.success('비밀번호를 바꿨어요.'); },
    onError: (e) => setMsg(messageOf(e)),
  });
  const qc = useQueryClient();
  const devices = useQuery({ queryKey: ['sessions'], queryFn: authAPIService.sessions });
  const others = useMutation({
    mutationFn: authAPIService.logoutOthers,
    onSuccess: async () => { toast.success('다른 기기를 모두 로그아웃했어요.'); await qc.invalidateQueries({ queryKey: ['sessions'] }); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const revoke = useMutation({
    mutationFn: authAPIService.revokeSession,
    onSuccess: async () => { toast.success('해당 기기를 로그아웃시켰어요.'); await qc.invalidateQueries({ queryKey: ['sessions'] }); },
    onError: async (e) => { toast.error(messageOf(e)); await qc.invalidateQueries({ queryKey: ['sessions'] }); },
  });
  const leave = useMutation({
    mutationFn: usersApi.leave,
    onSuccess: async () => { toast.success('탈퇴 처리했어요.'); await logout(); },
    onError: (e) => { setLeaving(false); toast.error(messageOf(e)); },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const m = !cur ? '현재 비밀번호를 입력해 주세요.' : !(r.len && r.eng && r.num) ? '새 비밀번호는 8자 이상, 영문과 숫자를 모두 포함해야 해요.' : pw !== pw2 ? '새 비밀번호가 서로 달라요.' : '';
    setMsg(m);
    if (!m) change.mutate();
  };
  return <div className="stack">
    <section className="card"><h2>비밀번호 변경</h2>
      <form className="fields" onSubmit={submit} noValidate>
        <div className="fld"><label htmlFor="pw0">현재 비밀번호</label><input className="in" id="pw0" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
        <div className="fld"><label htmlFor="pw1">새 비밀번호</label><input className="in" id="pw1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <div className="rules2" aria-live="polite"><span className={r.len ? 'ok' : ''}>8자 이상</span><span className={r.eng ? 'ok' : ''}>영문</span><span className={r.num ? 'ok' : ''}>숫자</span></div></div>
        <div className="fld"><label htmlFor="pw2">새 비밀번호 확인</label><input className="in" id="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          <p className="hint" role="alert" style={{ color: 'var(--red)' }}>{msg}</p></div>
        <div><button className="btn" type="submit" disabled={change.isPending}>{change.isPending ? '바꾸는 중...' : '비밀번호 변경'}</button></div>
      </form></section>
    <section className="card"><h2>로그인된 기기</h2>
      {devices.isLoading && <p className="muted" style={{ margin: 0 }}>불러오는 중...</p>}
      {devices.isError && <p className="hint" role="alert" style={{ color: 'var(--red)', margin: 0 }}>기기 목록을 불러오지 못했어요. {messageOf(devices.error)}</p>}
      {devices.data?.length === 0 && <p className="muted" style={{ margin: 0 }}>로그인된 기기가 없어요.</p>}
      {devices.data?.map((d) => <div className="line" key={d.id}><div className="t"><span className="dev"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg><span><b>{deviceName(d.userAgent)}</b></span></span>
        <small>{d.current ? '지금 쓰는 기기' : `마지막 사용 ${when(d.lastActiveAt)}`}{d.ip ? ` · 접속 위치(IP) ${d.ip}` : ''}</small></div>
        {d.current ? <span className="tag">현재 기기</span>
          : <button className="btn ghost sm" type="button" disabled={revoke.isPending} aria-label={`${deviceName(d.userAgent)} 기기 로그아웃`} onClick={() => revoke.mutate(d.id)}>로그아웃</button>}</div>)}
      <div style={{ marginTop: 16 }}><button className="btn ghost sm" type="button" disabled={others.isPending} onClick={() => others.mutate()}>다른 기기 모두 로그아웃</button></div></section>
    <section className="card"><h2>계정 탈퇴</h2>
      <button className="btn danger sm" type="button" onClick={() => setLeaving(true)}>탈퇴 요청</button>
      {user && isOwner(user) && <p className="hint" style={{ marginTop: 10 }}>원장님 계정은 다른 구성원에게 원장님 Authority Level을 넘긴 뒤에만 탈퇴할 수 있어요.</p>}</section>
    {leaving && <Modal title="계정을 탈퇴할까요?" titleId="leaveT" className="narrow" onClose={() => setLeaving(false)}>
      <div className="bd"><p style={{ margin: 0 }}>탈퇴하면 이 계정으로 로그인할 수 없어요. 학원 데이터(학생·시간표 등)는 그대로 남습니다.</p></div>
      <div className="mfoot"><button className="btn ghost" type="button" onClick={() => setLeaving(false)}>취소</button>
        <button className="btn danger" type="button" disabled={leave.isPending} onClick={() => leave.mutate()}>{leave.isPending ? '처리 중...' : '탈퇴하기'}</button></div></Modal>}
  </div>;
}

const SWITCHES: { id: string; title: string; sub: string; def: boolean; mgmt?: boolean }[] = [
  { id: 'n2', title: '미납 발생', sub: '청구서 납부 기한이 지나면 알려줘요.', def: true, mgmt: true },
  { id: 'n3', title: '시험 일정', sub: '내신 시험 7일 전에 알려줘요.', def: true },
  { id: 'n4', title: '교재 배부', sub: '시험 전에 아직 못 받은 학생이 있으면 알려줘요.', def: true },
  { id: 'n5', title: '진도 입력', sub: '수업 후 진도를 아직 안 적었으면 알려줘요.', def: false },
];

export function NotifyPage() {
  const { user, checkAuthStatus } = useAuth();
  const mg = Boolean(user?.roles.includes('owner') || user?.roles.includes('manager'));
  const [on, setOn] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const all = [...SWITCHES.map((s) => [s.id, s.def] as const), ['m1', true] as const, ['m2', true] as const];
    setOn(Object.fromEntries(all.map(([k, d]) => [k, user?.notify[k] ?? d])));
  }, [user]);
  const save = useMutation({
    mutationFn: () => authAPIService.updateProfile({ notify: on }),
    onSuccess: async () => { await checkAuthStatus(); toast.success('알림 설정을 저장했어요.'); },
    onError: (e) => toast.error(messageOf(e)),
  });
  if (!user) return null;
  const sw = (id: string, label: string) => <label className="sw"><input type="checkbox" checked={Boolean(on[id])} aria-label={label} onChange={(e) => setOn((x) => ({ ...x, [id]: e.target.checked }))} /></label>;
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
    <section className="card"><h2>알림 받기</h2>
      <div>{SWITCHES.filter((s) => !s.mgmt || mg).map((s) => <div className="line" key={s.id}><div className="t"><b>{s.title}</b><small>{s.sub}</small></div>{sw(s.id, s.title)}</div>)}</div></section>
    <section className="card"><h2>받는 방법</h2>
      <div><div className="line"><div className="t"><b>이메일</b><small>{user.email}</small></div>{sw('m1', '이메일로 받기')}</div>
        <div className="line"><div className="t"><b>앱 안 알림</b><small>화면 위 종 아이콘에 모아서 보여줘요.</small></div>{sw('m2', '앱 안 알림으로 받기')}</div></div></section>
    <div className="savebar"><button className="btn" type="submit" disabled={save.isPending}>{save.isPending ? '저장 중...' : '변경사항 저장'}</button></div>
  </form>;
}
