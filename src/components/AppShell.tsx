import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { CLASSES_COMMON, TABS, canAccess, defaultPath, menuFor, saveMode, storedMode } from '../lib/nav';
import type { Mode } from '../lib/nav';
import { hasAnyRole, isOwner, roleChip, roleLabel } from '../utils/roles';
import Icon from './Icon';

// 화면 틀: 위쪽 메뉴(탭), 왼쪽 세부 메뉴, 오른쪽 내용. 목업(acadesk-shell.html)과 같은 구조입니다.
export default function AppShell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const parts = pathname.split('/').filter(Boolean);
  const tab = parts[0] ?? 'home';
  const mode: Mode = tab === 'classes' ? (parts[1] === 'exam' ? 'exam' : 'regular') : storedMode();
  const page = tab === 'classes' ? parts[2] : parts[1];

  useEffect(() => { if (tab === 'classes') saveMode(mode); }, [tab, mode]);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (!user) return null;
  // 역할이 아직 없는 계정은 원장의 승인을 기다리는 화면만 봅니다.
  if (!hasAnyRole(user)) {
    return <div className="wait"><img src="/acadesk-logo.png" alt="아카데스크" />
      <h1>승인을 기다리고 있어요</h1>
      <p>{user.name}님의 계정은 아직 Authority Level이 정해지지 않았습니다. 원장님이 Authority Level을 정해 주면 바로 쓸 수 있어요.</p>
      <button className="btn ghost" type="button" onClick={() => void logout()}>로그아웃</button></div>;
  }

  const tabOk = tab === 'home' || tab === 'mypage' || (tab === 'settings' ? isOwner(user) : TABS.some((t) => t.id === tab && canAccess(user, t)));
  if (!tabOk) return <Navigate to={defaultPath(user, 'students')} replace />;
  const { common, modal } = menuFor(user, tab, mode);
  if (tab !== 'home' && page && ![...common, ...modal].some((m) => m.id === page)) return <Navigate to={defaultPath(user, tab)} replace />;
  if (tab !== 'home' && !page) return <Navigate to={defaultPath(user, tab)} replace />;
  const href = (id: string) => (tab === 'classes' ? `/classes/${mode}/${id}` : `/${tab}/${id}`);

  const search = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    navigate(q ? `/students/list?q=${encodeURIComponent(q)}` : '/students/list');
  };

  return <div className="app">
    <header className="topbar">
      <Link className="logo" to="/home" aria-label="아카데스크 홈"><img src="/acadesk-logo.png" alt="aca desk" /></Link>
      <form className="search" role="search" onSubmit={search}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input type="search" name="q" placeholder="학생 이름·학교 찾기" aria-label="학생 검색" />
      </form>
      <nav className="mainnav" aria-label="주 메뉴">
        {TABS.filter((t) => canAccess(user, t)).map((t) =>
          <Link key={t.id} to={defaultPath(user, t.id)} aria-current={t.id === tab ? 'page' : undefined}>{t.name}</Link>)}
      </nav>
      <div className="profile" ref={menuRef}>
        <button className="profile-btn" type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>hello, {user.name}</span><span className="role">{roleChip(user)}</span>
          <svg className="caret" viewBox="0 0 10 10" aria-hidden="true"><path d="M1 3l4 4 4-4z" /></svg>
        </button>
        <div className="menu" role="menu" hidden={!open}>
          <div className="who"><b>{user.name}</b><small>{roleChip(user)} · {roleLabel(user)}</small></div>
          <button role="menuitem" type="button" onClick={() => navigate('/mypage/profile')}>마이페이지</button>
          {isOwner(user) && <button role="menuitem" type="button" onClick={() => navigate('/settings/academy')}>학원 설정</button>}
          <button role="menuitem" type="button" onClick={() => void logout()}>로그아웃</button>
        </div>
      </div>
    </header>
    <div className={`body${tab === 'home' ? ' no-side' : ''}`}>
      {tab !== 'home' && <aside className="side" aria-label="세부 메뉴">
        {tab === 'classes' && <div className="seg" role="group" aria-label="기간 모드">
          {(['exam', 'regular'] as const).map((m) =>
            <button key={m} type="button" data-mode={m} aria-pressed={mode === m}
              onClick={() => navigate(`/classes/${m}/${CLASSES_COMMON.some((c) => c.id === page) ? page : (menuFor(user, 'classes', m).modal[0]?.id ?? 'timetable')}`)}>{m === 'exam' ? '내신' : '일반'}</button>)}
        </div>}
        {common.map((m) => <Link key={m.id} className="item" to={href(m.id)} aria-current={m.id === page ? 'page' : undefined}><Icon name={m.icon} /><span>{m.name}</span></Link>)}
        {modal.length > 0 && <div className="divider" />}
        {modal.map((m) => <Link key={m.id} className="item" to={href(m.id)} aria-current={m.id === page ? 'page' : undefined}><Icon name={m.icon} /><span>{m.name}</span></Link>)}
      </aside>}
      <main className="content"><Outlet /></main>
    </div>
  </div>;
}
