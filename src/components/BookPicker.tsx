import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import BookTree from './BookTree';
import { bookPathOf, buildTree, inPath, searchBooks, targetOf } from '../lib/books';
import type { Book } from '../types/domain';

export interface PickResult { name: string; book?: Book }
export interface PickerProps {
  anchor: HTMLElement;
  books: Book[];
  current?: string;                                   // 지금 고른 교재 이름
  hint?: { level?: string; grade?: number; type?: string };
  quick?: string[];                                   // 자주 쓰는 교재 이름
  quickLabel?: string;
  clearable?: boolean;
  onPick: (r: PickResult) => void;
  onClose: () => void;
}

// 교재 고르기 팝업: 교재 목록과 같은 트리로 좁혀 가며 고르거나, 위 검색칸으로 바로 찾습니다.
// 검색칸은 목록만 바꾸고 다시 그리지 않아서 한글 조합이 끊기지 않습니다.
export default function BookPicker({ anchor, books, current, hint, quick = [], quickLabel = '이 반', clearable, onPick, onClose }: PickerProps) {
  const tree = useMemo(() => buildTree(books, bookPathOf, true), [books]);
  const cur = books.find((b) => b.name === current);
  const first = () => {
    if (cur) return bookPathOf(cur).join('/');
    if (hint?.level && hint.grade) {
      const k = ['사이트교재', hint.level, `${hint.grade}학년`].join('/');
      if (books.some((b) => inPath(bookPathOf(b).join('/'), k))) return k;
    }
    return '정규발행교재';
  };
  const [path, setPath] = useState(first);
  const expand = (key: string, base: Set<string>) => { const next = new Set(base); key.split('/').forEach((_, i, a) => next.add(a.slice(0, i + 1).join('/'))); return next; };
  const [open, setOpen] = useState(() => expand(path, new Set(['사이트교재', '정규발행교재'])));
  const [q, setQ] = useState('');
  const [direct, setDirect] = useState('');
  const host = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number }>({ top: 0, left: 0, width: 640, height: 480 });

  const found = useMemo(() => searchBooks(books, q), [books, q]);
  const flat = q.trim() !== '';
  const list = useMemo(() => {
    if (flat) return found;
    return books.filter((b) => inPath(bookPathOf(b).join('/'), path))
      .sort((a, b) => Number(b.type === hint?.type) - Number(a.type === hint?.type) || a.name.localeCompare(b.name, 'ko', { numeric: true }));
  }, [books, found, flat, path, hint?.type]);

  useEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
      const width = Math.min(640, vw - 24), below = vh - r.bottom - 12, above = r.top - 12;
      let top: number, height: number;
      if (below >= 380) { top = r.bottom + 6; height = Math.min(480, below - 6); }
      else if (above >= 380) { height = Math.min(480, above - 6); top = r.top - 6 - height; }
      else { top = 12; height = vh - 24; }
      setBox({ top, left: Math.max(12, Math.min(r.left, vw - width - 12)), width, height });
    };
    place();
    const out = (e: MouseEvent) => { if (!host.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose(); };
    document.addEventListener('mousedown', out, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { document.removeEventListener('mousedown', out, true); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [anchor, onClose]);
  useEffect(() => { host.current?.querySelector<HTMLInputElement>('#bpq')?.focus(); }, []);
  useEffect(() => { host.current?.querySelector('.tn.sel')?.scrollIntoView({ block: 'nearest' }); }, []);

  const choose = (name: string, book?: Book) => { const v = name.trim(); if (v) onPick({ name: v, book: book ?? books.find((b) => b.name === v) }); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    const id = (e.target as HTMLElement).id;
    if (e.key === 'Enter' && id === 'bpq') { e.preventDefault(); if (flat && found[0]) choose(found[0].name, found[0]); return; }
    if (e.key === 'Enter' && id === 'bpc') { e.preventDefault(); choose(direct); return; }
    if (e.key === 'Tab') {
      e.stopPropagation();
      const f = [...(host.current?.querySelectorAll<HTMLElement>('button, input') ?? [])].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null && x.tabIndex >= 0);
      const a = f[0], z = f[f.length - 1];
      if (!a || !z) return;
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  };

  return createPortal(
    <div className="bkpick" role="dialog" aria-label="교재 고르기" ref={host} onKeyDown={onKey}
      style={{ top: box.top, left: box.left, width: box.width, height: box.height }}>
      <div className="bph">
        <label className="field" style={{ minWidth: 0 }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input id="bpq" type="search" placeholder="교재 이름으로 찾기" aria-label="교재 찾기" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button type="button" className="xbtn" aria-label="닫기" onClick={onClose}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      </div>
      {quick.length > 0 && <div className="bpquick"><b>{quickLabel}</b>{quick.map((n) => <button type="button" key={n} onClick={() => choose(n)}>{n}</button>)}</div>}
      <div className="bpb">
        <aside className="tree" aria-label="교재 분류">
          <BookTree root={tree} open={open} path={path}
            onToggle={(k) => setOpen((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; })}
            onSelect={(k) => { setQ(''); setPath(k); setOpen((p) => expand(k, p)); host.current?.querySelector('.bpl')?.scrollTo(0, 0); }} />
        </aside>
        <div className="bpl">
          {list.slice(0, 200).map((b) => <button type="button" key={b.id} className={`bpi ${b.name === current ? 'on' : ''}`} onClick={() => choose(b.name, b)}>
            <b>{b.name}</b>
            <small>{flat ? bookPathOf(b).slice(0, -1).join(' › ') : `${targetOf(b)} · ${b.type}${b.source ? ` · ${b.source}` : ''}`}</small></button>)}
          {!list.length && <div className="empty" style={{ padding: 24 }}>찾는 교재가 없습니다.</div>}
        </div>
      </div>
      <div className="bpf">
        <input id="bpc" type="text" placeholder="목록에 없으면 이름 직접 입력" aria-label="직접 입력한 교재 이름" maxLength={60} value={direct} onChange={(e) => setDirect(e.target.value)} />
        <button type="button" className="btn sm" onClick={() => (direct.trim() ? choose(direct) : host.current?.querySelector<HTMLInputElement>('#bpc')?.focus())}>넣기</button>
        {clearable && current && <button type="button" className="btn ghost sm" onClick={() => onPick({ name: '' })}>선택 지우기</button>}
      </div>
    </div>, document.body);
}
