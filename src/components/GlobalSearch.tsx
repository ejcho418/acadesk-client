import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { studentsApi } from '../services/studentsApi';
import { booksApi } from '../services/booksApi';
import { useAuth } from '../contexts/AuthContext';
import { SETTINGS, TABS, canAccess, menuFor } from '../lib/nav';
import { isOwner } from '../utils/roles';
import StudentName from './StudentName';
import StudentDialog from './StudentDialog';

type Hit = { key: string; head?: undefined; label: React.ReactNode; sub?: string; text: string; run: () => void };
type Row = Hit | { head: string; key: string };

// 머리글 통합 검색: 학생·교재·메뉴를 한 목록에서 찾습니다. 학생은 담당 반 학생만 나옵니다(서버가 걸러서 줍니다).
export default function GlobalSearch() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [openList, setOpenList] = useState(false);
  const [sel, setSel] = useState(0);
  const [student, setStudent] = useState<number | null>(null);
  const wrap = useRef<HTMLFormElement>(null);
  const on = text.trim().length > 0;
  const students = useQuery({ queryKey: ['students'], queryFn: () => studentsApi.list(), enabled: on, staleTime: 30_000 });
  const books = useQuery({ queryKey: ['books'], queryFn: () => booksApi.list(), enabled: on, staleTime: 30_000 });

  const menus = useMemo(() => {
    const out: { label: string; text: string; href: string }[] = [];
    TABS.filter((t) => canAccess(user, t)).forEach((t) => {
      const modes = t.id === 'classes' ? (['regular', 'exam'] as const) : ([null] as const);
      modes.forEach((m) => {
        const { common, modal } = menuFor(user, t.id, m ?? 'regular');
        [...common, ...(m ? modal : [])].forEach((x) => out.push({
          label: m ? `${t.name} · ${m === 'exam' ? '내신' : '일반'} · ${x.name}` : `${t.name} · ${x.name}`, text: `${t.name} ${x.name} ${x.desc}`,
          href: t.id === 'classes' ? `/classes/${m}/${x.id}` : `/${t.id}/${x.id}`,
        }));
      });
    });
    if (user && isOwner(user)) SETTINGS.forEach((x) => out.push({ label: `학원 설정 · ${x.name}`, text: `학원 설정 ${x.name} ${x.desc}`, href: `/settings/${x.id}` }));
    return out;
  }, [user]);

  const rows = useMemo<Row[]>(() => {
    const t = text.trim().toLowerCase();
    if (!t) return [];
    const out: Row[] = [];
    const stu = (students.data ?? []).filter((s) => s.name.toLowerCase().includes(t) || s.school.toLowerCase().includes(t) || s.grade.includes(t)).slice(0, 6);
    if (stu.length) {
      out.push({ head: '학생', key: 'h-s' });
      stu.forEach((s) => out.push({ key: `s${s.id}`, label: <><StudentName name={s.name} level={s.level} /> <small>{s.school} {s.grade} · {s.attendDays || '반 미정'}</small></>, text: s.name, run: () => setStudent(s.id) }));
    }
    const bk = (books.data ?? []).filter((b) => `${b.name} ${b.source} ${b.publisher}`.toLowerCase().includes(t)).slice(0, 5);
    if (bk.length) {
      out.push({ head: '교재', key: 'h-b' });
      bk.forEach((b) => out.push({ key: `b${b.id}`, label: <>{b.name} <small>{b.kind}{b.publisher ? ` · ${b.publisher}` : ''}</small></>, text: b.name, run: () => navigate(`/materials/stock/${b.id}`) }));
    }
    const mn = menus.filter((m) => m.text.toLowerCase().includes(t)).slice(0, 5);
    if (mn.length) {
      out.push({ head: '메뉴', key: 'h-m' });
      mn.forEach((m) => out.push({ key: `m${m.href}`, label: m.label, text: m.label, run: () => navigate(m.href) }));
    }
    return out;
  }, [text, students.data, books.data, menus, navigate]);
  const hits = rows.filter((r): r is Hit => !('head' in r && r.head));
  const at = Math.min(sel, Math.max(0, hits.length - 1));

  useEffect(() => {
    if (!openList) return;
    const away = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpenList(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [openList]);

  const go = (h?: Hit) => { if (!h) return; setOpenList(false); setText(''); h.run(); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (hits.length) return go(hits[at]);
    const q = text.trim();
    setOpenList(false);
    navigate(q ? `/students/list?q=${encodeURIComponent(q)}` : '/students/list');
  };
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!hits.length) return;
      e.preventDefault(); setOpenList(true); setSel((at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length);
    } else if (e.key === 'Escape') setOpenList(false);
  };
  const loading = on && (students.isLoading || books.isLoading);
  let i = -1;
  return <>
    <form className="search" role="search" ref={wrap} onSubmit={submit}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <input type="search" name="q" autoComplete="off" placeholder="학생 이름·학교 찾기" aria-label="통합 검색" role="combobox" aria-expanded={openList && on} aria-controls="sres" aria-autocomplete="list"
        aria-activedescendant={openList && hits.length ? `so${at}` : undefined} value={text}
        onChange={(e) => { setText(e.target.value); setOpenList(true); setSel(0); }} onFocus={() => setOpenList(true)} onKeyDown={key} />
      <div className="sres" id="sres" role="listbox" hidden={!(openList && on)}>
        {rows.map((r) => 'head' in r && r.head
          ? <div className="sgrp" key={r.key}>{r.head}</div>
          : (() => { const h = r as Hit; i += 1; const n = i; return <div className="sit" role="option" id={`so${n}`} key={h.key} aria-selected={n === at} onMouseDown={(e) => e.preventDefault()} onClick={() => go(h)}>{h.label}</div>; })())}
        {!rows.length && <div className="sempty">{loading ? '찾는 중...' : `'${text.trim()}'에 맞는 결과가 없어요.`}</div>}
      </div>
    </form>
    {student !== null && <StudentDialog id={student} onClose={() => setStudent(null)} />}
  </>;
}
