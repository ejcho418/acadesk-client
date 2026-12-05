import { useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '../contexts/AuthContext';
import { authAPIService } from '../services/authApi';
import { roleChip, roleLabel } from '../utils/roles';
import { messageOf } from '../utils/errorMessage';

export function ProfilePage() {
  const { user, checkAuthStatus } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return void toast.error('이름을 입력해 주세요.');
    setBusy(true);
    try { await authAPIService.updateProfile({ name: name.trim() }); await checkAuthStatus(); toast.success('저장했어요.'); }
    catch (err) { toast.error(messageOf(err)); } finally { setBusy(false); }
  };
  return <form className="stack" onSubmit={save}><section className="card"><h2>내 정보</h2><div className="fields">
    <div className="fld"><label htmlFor="p-name">이름</label><input className="in" id="p-name" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} /></div>
    <div className="fld"><label htmlFor="p-mail">이메일</label><input className="in" id="p-mail" value={user.email} readOnly /></div>
    <div className="fld"><label htmlFor="p-role">Authority Level</label><input className="in" id="p-role" value={`${roleChip(user)} · ${roleLabel(user)}`} readOnly />
      <p className="hint">Authority Level은 원장님만 바꿀 수 있어요.</p></div>
  </div></section>
  <div className="savebar"><button className="btn" type="submit" disabled={busy}>{busy ? '저장 중...' : '변경사항 저장'}</button></div></form>;
}

export function SecurityPage() {
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return void toast.error('새 비밀번호는 8자 이상, 영문과 숫자를 포함해야 해요.');
    if (pw !== pw2) return void toast.error('새 비밀번호가 서로 달라요.');
    setBusy(true);
    try { await authAPIService.changePassword(cur, pw); setCur(''); setPw(''); setPw2(''); toast.success('비밀번호를 바꿨어요.'); }
    catch (err) { toast.error(messageOf(err)); } finally { setBusy(false); }
  };
  return <form className="stack" onSubmit={save}><section className="card"><h2>비밀번호 바꾸기</h2><div className="fields">
    <div className="fld"><label htmlFor="s-cur">현재 비밀번호</label><input className="in" id="s-cur" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
    <div className="fld"><label htmlFor="s-new">새 비밀번호</label><input className="in" id="s-new" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /><p className="hint">8자 이상, 영문과 숫자를 포함해 주세요.</p></div>
    <div className="fld"><label htmlFor="s-new2">새 비밀번호 확인</label><input className="in" id="s-new2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
  </div></section>
  <div className="savebar"><button className="btn" type="submit" disabled={busy || !cur || !pw}>{busy ? '바꾸는 중...' : '비밀번호 바꾸기'}</button></div></form>;
}
