import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authConfigured } from '../config/supabase';
import '../styles/auth.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { login, loading, isAuthenticated, authError } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field: 'email' | 'pw' | ''; message: string } | null>(null);
  if (loading) return <p role="status" className="boot">로그인 상태를 확인하고 있습니다...</p>;
  if (isAuthenticated) return <Navigate to="/home" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return setErr({ field: 'email', message: '이메일 형식을 확인해 주세요.' });
    if (!pw) return setErr({ field: 'pw', message: '비밀번호를 입력해 주세요.' });
    setErr(null);
    setBusy(true);
    const result = await login({ email, password: pw });
    setBusy(false);
    if (result.success) navigate('/home', { replace: true });
    else setErr({ field: '', message: result.message });
  };
  const banner = err && !err.field ? err.message : (!authConfigured ? 'Supabase 환경변수를 설정한 뒤 다시 실행하세요.' : authError);

  return <div className="au-page">
    <aside className="au-brand">
      <a className="au-logo" href="/#/login" aria-label="아카데스크"><img src="/acadesk-logo.png" alt="aca desk" /></a>
      <div>
        <h2>학원 운영,<br /><em>한 화면</em>에서 끝내요.</h2>
        <p>학생, 클래스, 교재, 결제까지 흩어져 있던 학원 업무를 한곳에서 관리합니다.</p>
        <ul className="au-points">
          <li><i><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M16 5.5a3 3 0 010 5.6M18 14.5c1.8.7 3 2.6 3 5.5" /></svg></i>학생 · 수준 한눈에 보기</li>
          <li><i><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg></i>시간표와 진도 입력</li>
          <li><i><svg viewBox="0 0 24 24"><path d="M5 4.5h10a3 3 0 013 3V20H8a3 3 0 01-3-3V4.5z" /><path d="M8 17h10" /></svg></i>교재 보유 · 배부 현황</li>
        </ul>
      </div>
      <small>© 2026 AcaDesk</small>
    </aside>
    <main className="au-form"><div className="au-card">
      <a className="au-logo au-mlogo" href="/#/login" aria-label="아카데스크"><img src="/acadesk-logo.png" alt="aca desk" /></a>
      <h1>로그인</h1>
      <p className="au-sub">아카데스크에 오신 것을 환영해요.</p>
      {banner && <div className="au-banner" role="alert">{banner}</div>}
      <form noValidate onSubmit={submit}>
        <div className={`au-fld${err?.field === 'email' ? ' bad' : ''}`}>
          <label htmlFor="l-email">이메일</label>
          <div className="au-inp"><input id="l-email" type="email" autoComplete="username" inputMode="email" placeholder="name@example.com"
            aria-invalid={err?.field === 'email' || undefined} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {err?.field === 'email' && <p className="au-msg">{err.message}</p>}
        </div>
        <div className={`au-fld${err?.field === 'pw' ? ' bad' : ''}`}>
          <label htmlFor="l-pw">비밀번호</label>
          <div className="au-inp pw"><input id="l-pw" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="비밀번호를 입력해 주세요"
            aria-invalid={err?.field === 'pw' || undefined} value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="button" className="au-eye" aria-pressed={show} onClick={() => setShow(!show)}>{show ? '숨기기' : '보기'}</button></div>
          {err?.field === 'pw' && <p className="au-msg">{err.message}</p>}
        </div>
        <button className="au-primary" type="submit" disabled={busy || !authConfigured}>{busy ? '확인 중...' : '로그인'}</button>
      </form>
      <p className="au-note">계정이 없으면 원장님께 계정 생성을 요청해 주세요.</p>
    </div></main>
  </div>;
}
