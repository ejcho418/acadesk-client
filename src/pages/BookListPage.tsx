import { Fragment, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { booksApi } from '../services/booksApi';
import { useAuth } from '../contexts/AuthContext';
import { useBooks, useRecipients } from '../hooks/useMaterials';
import { isManager } from '../utils/roles';
import BookTree from '../components/BookTree';
import BookEditDialog from '../components/BookEditDialog';
import StudentName from '../components/StudentName';
import { useBookTypes } from '../hooks/useAcademy';
import { BOOK_LOCATIONS, bookTitle, buildTree, formatOf, gradeOf, inPath, isSite, materialOf, pathOf, priceOf, targetOf, unitSuffix, unitsText } from '../lib/books';
import { messageOf } from '../utils/errorMessage';
import type { Book } from '../types/domain';

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
type KindFilter = '사이트교재' | '정규발행교재' | 'all';

// 교재 목록
// · 사이트교재: 왼쪽 트리로 좁혀 가며 파일을 찾습니다. 중등 = 학년 → 교과서 → 사이트·종류 / 고등 = 모의고사(연도→월→사이트)·1~3학년·EBS 교재.
// · 정규발행교재 / 전체: 표 하나에 필터로 찾습니다.
// · 주소 끝에 교재 번호가 있으면(#/materials/stock/12) 그 교재의 상세를 위에 보여 줍니다.
export default function BookListPage() {
  const { user } = useAuth();
  const mgmt = isManager(user);
  const params = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const books = useBooks();
  const baseTypes = useBookTypes();
  const typeList = useMemo(() => [...new Set([...baseTypes, ...(books.data ?? []).map((b) => b.type).filter(Boolean)])], [baseTypes, books.data]);
  const { all: recipients } = useRecipients();
  const pickId = Number(params.bookId) || 0;
  const all = useMemo(() => books.data ?? [], [books.data]);
  const pick = all.find((b) => b.id === pickId);

  const [q, setQ] = useState('');
  const [kind, setKind] = useState<KindFilter | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [source, setSource] = useState('all');
  const [type, setType] = useState('all');
  const [fmt, setFmt] = useState('all');
  const [loc, setLoc] = useState('all');
  const [open, setOpen] = useState<Set<string>>(new Set(['중등', '고등']));
  const [editing, setEditing] = useState<Book | null>(null);

  const curKind: KindFilter = kind ?? pick?.kind ?? '사이트교재';
  const curPath = path ?? (pick && isSite(pick) && kind === null ? pathOf(pick).join('/') : '');
  const site = curKind === '사이트교재';
  const siteBooks = useMemo(() => all.filter(isSite), [all]);
  const tree = useMemo(() => buildTree(siteBooks, pathOf), [siteBooks]);
  const shownOpen = useMemo(() => {
    const next = new Set(open);
    curPath.split('/').filter(Boolean).forEach((_, i, a) => next.add(a.slice(0, i + 1).join('/')));
    return next;
  }, [open, curPath]);


  const matches = (b: Book) => {
    if (curKind !== 'all' && b.kind !== curKind) return false;
    if (site && curPath && !inPath(pathOf(b).join('/'), curPath)) return false;
    if (!site) {
      if (source !== 'all' && b.source !== source) return false;
      if (type !== 'all' && b.type !== type) return false;
    }
    if (fmt !== 'all' && formatOf(b) !== fmt) return false;
    if (loc === 'none' ? (b.locations ?? []).length > 0 : loc !== 'all' && !(b.locations ?? []).includes(loc)) return false;
    const t = q.trim();
    return !t || b.name.includes(t) || b.source.includes(t) || b.publisher.includes(t);
  };
  const list = useMemo(() => {
    const rows = all.filter(matches);
    const ko = (x: string, y: string) => x.localeCompare(y, 'ko', { numeric: true });
    if (rows.length && rows.every((b) => b.year)) rows.sort((a, b) => (b.year! - a.year!) || (b.month! - a.month!) || (a.grade - b.grade) || ko(a.source, b.source) || ko(a.type, b.type));   // 모의고사는 최신 시행순
    else if (site) rows.sort((a, b) => ko(a.source, b.source) || ko(a.publisher, b.publisher) || (a.grade - b.grade) || ko(bookTitle(a), bookTitle(b)));
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, curKind, curPath, source, type, fmt, loc, q]);
  const sources = useMemo(() => [...new Set(all.filter((b) => curKind === 'all' || b.kind === curKind).map((b) => b.source).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko')), [all, curKind]);

  const [openLocs, setOpenLocs] = useState<Set<number>>(new Set());
  const [openUnits, setOpenUnits] = useState<Set<number>>(new Set());
  const savePrice = useMutation({
    mutationFn: ({ b, price }: { b: Book; price: number }) => booksApi.update(b.id, { price }),
    onSuccess: async (next) => { await qc.invalidateQueries({ queryKey: ['books'] }); toast.success((next.price ?? 0) > 0 ? `${next.name} 가격을 ${won(next.price!)}으로 저장했어요. 결제의 교재비에도 쓰입니다.` : `${next.name} 가격을 비웠어요.`); },
    onError: async (e) => { await qc.invalidateQueries({ queryKey: ['books'] }); toast.error(messageOf(e)); },
  });

  if (books.isLoading) return <p className="empty">불러오는 중...</p>;
  if (books.isError) return <p className="empty" role="alert">{messageOf(books.error)}</p>;

  const showPrice = mgmt && !site;
  const metaOf = (b: Book) => isSite(b)
    ? `${materialOf(b)} · ${gradeOf(b)}${b.source ? ` · ${b.source}` : ''}${b.publisher && materialOf(b) !== '모의고사' ? ` · ${b.publisher}` : ''}${b.type ? ` · ${b.type}` : ''}`
    : `정규발행교재 · ${b.source || '발행처 미정'} · ${b.type} · ${targetOf(b)}`;
  const unitLine = (b: Book) => {
    const m = materialOf(b), sfx = unitSuffix(m), u = b.units ?? [];
    if (!sfx) return '';
    if (!u.length) return `있는 ${sfx}: 아직 적지 않았어요`;
    const max = Math.max(...u), none = Array.from({ length: max }, (_, i) => i + 1).filter((n) => !u.includes(n));
    return `있는 ${sfx}: ${unitsText(u, sfx)}${none.length ? ` · 없는 ${sfx}: ${unitsText(none, sfx)}` : ''}`;
  };
  const toggle = (k: string) => setOpen((p) => { const n = new Set(shownOpen); if (p.has(k) || n.has(k)) n.delete(k); else n.add(k); return n; });
  const changeKind = (k: KindFilter) => { setKind(k); setPath(''); setSource('all'); setType('all'); };

  const toggleLoc = (id: number) => setOpenLocs((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const hasLoc = (b: Book) => (b.locations ?? []).length > 0 || !!b.locationNote;
  const shapeCells = (b: Book) => <>
    <td>{b.paperCount > 0 && <span className="tag">종이 {b.paperCount}권</span>}{b.hasPdf && <span className="tag pdf">PDF</span>}{b.paperCount <= 0 && !b.hasPdf && <span className="muted">—</span>}</td>
    <td className="lcell">{hasLoc(b) ? <button type="button" className="locbtn" aria-expanded={openLocs.has(b.id)} onClick={() => toggleLoc(b.id)}>{(b.locations ?? []).length || 1}곳 <i>{openLocs.has(b.id) ? '▴' : '▾'}</i></button> : <span className="muted">—</span>}</td>
    {mgmt && <td className="ecell"><button className="btn ghost xs" type="button" aria-label={`${b.name} 수정`} onClick={() => setEditing(b)}>수정</button></td>}
  </>;
  const locRow = (b: Book, cols: number) => openLocs.has(b.id) && hasLoc(b) ? <tr key={`${b.id}-loc`} className="subrow"><td colSpan={cols}>
    <span className="sublab">자료 위치</span>{(b.locations ?? []).map((l) => <span className="tag" key={l}>{l}</span>)}{b.locationNote && <span className="small inl">{b.locationNote}</span>}</td></tr> : null;
  const row = (b: Book) => {
    if (site) {
      const m = materialOf(b);
      const sfx = unitSuffix(m), u = b.units ?? [], isOpen = openUnits.has(b.id);
      return <Fragment key={b.id}><tr id={`book-${b.id}`} className={b.id === pickId ? 'pick' : ''}>
        <td className="nw">{b.source || <span className="muted">—</span>}</td>
        <td className="nw">{m === '교과서' || m === 'EBS 부교재' ? b.publisher : <span className="muted">—</span>}</td>
        <td className="ttl"><Link to={`/materials/stock/${b.id}`}><b>{bookTitle(b)}</b></Link>{b.memo && <span className="small">{b.memo}</span>}</td>
        <td className="ucell">{!sfx ? <span className="muted">—</span> : u.length ? <>
          <button type="button" className="unitchip" aria-expanded={isOpen} title={unitLine(b)} onClick={() => setOpenUnits((x) => { const n = new Set(x); if (n.has(b.id)) n.delete(b.id); else n.add(b.id); return n; })}>{unitsText(u, sfx)} <i>{isOpen ? '▴' : '▾'}</i></button>
          {isOpen && <div className="ugrid" aria-label={`${bookTitle(b)} ${sfx} 목록`}>{Array.from({ length: Math.max(...u) }, (_, i) => i + 1).map((n) => <span key={n} className={u.includes(n) ? 'on' : 'off'}>{n}</span>)}</div>}
        </> : mgmt ? <button type="button" className="unitadd" onClick={() => setEditing(b)}>＋ {sfx} 입력</button> : <span className="muted">—</span>}</td>
        <td className="nw">{gradeOf(b)} · {m}</td>
        {shapeCells(b)}
      </tr>{locRow(b, mgmt ? 9 : 8)}</Fragment>;
    }
    return <Fragment key={b.id}><tr id={`book-${b.id}`} className={b.id === pickId ? 'pick' : ''}>
      <td><Link to={`/materials/stock/${b.id}`}><b>{b.name}</b></Link>{b.memo && <span className="small">{b.memo}</span>}</td>
      <td><span className="tag">{b.kind}</span></td><td>{b.source || '—'}</td><td>{b.type}</td><td>{targetOf(b)}</td>
      {showPrice && (isSite(b) ? <td className="muted">—</td> : <td className="pcell"><input className="rp" type="number" inputMode="numeric" min={0} step={500} defaultValue={priceOf(b) ?? ''} placeholder="가격"
        aria-label={`${b.name} 가격(원)`} key={`${b.id}-${b.price}`}
        onBlur={(e) => { const v = Math.max(0, Math.round(Number(e.target.value) || 0)); if (v !== (b.price ?? 0)) savePrice.mutate({ b, price: v }); }} /></td>)}
      {shapeCells(b)}
    </tr>{locRow(b, 6 + (showPrice ? 1 : 0) + (mgmt ? 1 : 0) + 2)}</Fragment>;
  };
  const head = site
    ? <tr><th>사이트</th><th>출판사</th><th>교재 이름</th><th>과 · 강</th><th>학년 · 종류</th><th>형태</th><th>자료 위치</th>{mgmt && <th />}</tr>
    : <tr><th>교재</th><th>구분</th><th>발행처</th><th>유형</th><th>대상</th>{showPrice && <th>가격</th>}<th>형태</th><th>자료 위치</th>{mgmt && <th />}</tr>;
  const parts = curPath ? curPath.split('/') : [];
  const table = <div className="tablewrap"><table className="tbl" style={{ minWidth: site ? 700 : 880 }}><thead>{head}</thead>
    <tbody>{list.map(row)}{!list.length && <tr><td colSpan={10} className="empty">찾는 교재가 없습니다.</td></tr>}</tbody></table></div>;

  return <>
    {pick && <div className="detail"><Link className="close" to="/materials/stock">닫기</Link>
      <h3>{pick.name}{mgmt && <> <button className="btn ghost" type="button" style={{ height: 32, padding: '0 12px', fontSize: 13, marginLeft: 8 }} onClick={() => setEditing(pick)}>수정</button></>}</h3>
      <div className="meta">{metaOf(pick)} · {formatOf(pick)}{pick.paperCount ? ` (종이 ${pick.paperCount}권)` : ''}{mgmt && priceOf(pick) != null ? ` · ${won(priceOf(pick)!)}` : ''}{pick.memo ? ` · ${pick.memo}` : ''}</div>
      {unitLine(pick) && <div className="meta" id="unit-detail">{unitLine(pick)}</div>}
      <div className="meta" id="bloc-detail">자료 위치: {(pick.locations ?? []).length ? (pick.locations ?? []).join(' · ') : '아직 적지 않았어요'}{pick.locationNote ? ` · ${pick.locationNote}` : ''}</div>
      <div className="who">{(recipients.get(pick.id) ?? []).map((r) => <span className="chip" key={r.studentId}><StudentName name={r.name} level={r.level} /><small>{r.school} · {r.ctx === 'regular' ? '일반' : '내신'}</small>{r.done && <em>배부 완료</em>}</span>)}
        {!(recipients.get(pick.id) ?? []).length && <span className="muted">배부할 학생이 아직 없습니다.</span>}</div></div>}
    {pickId > 0 && !pick && <p className="empty" role="alert">찾는 교재가 없어요. <Link to="/materials/stock">교재 목록으로</Link></p>}
    <div className="toolbar">
      <label className="field"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input id="bq" type="search" placeholder="교재 이름으로 찾기" aria-label="교재 찾기" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="pills" id="bkind" role="group" aria-label="구분">
        {([['사이트교재', '사이트교재'], ['정규발행교재', '정규발행교재'], ['all', '전체']] as const).map(([v, t]) =>
          <button key={v} type="button" className="pill" aria-pressed={v === curKind} onClick={() => changeKind(v)}>{t}</button>)}</div>
      <span className="grow" />
      {mgmt && <button className="btn" id="addBook" type="button" onClick={() => navigate('/materials/new')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>교재 등록</button>}
    </div>
    <div className="toolbar">
      {!site && <>
        <select className="sel" id="bsrc" aria-label="발행처" value={source} onChange={(e) => setSource(e.target.value)}><option value="all">발행처 전체</option>{sources.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="sel" id="btype" aria-label="유형" value={type} onChange={(e) => setType(e.target.value)}><option value="all">유형 전체</option>{typeList.map((s) => <option key={s}>{s}</option>)}</select></>}
      <select className="sel" id="bfmt" aria-label="형태" value={fmt} onChange={(e) => setFmt(e.target.value)}><option value="all">형태 전체</option>{['종이만', 'PDF만', '둘 다'].map((s) => <option key={s}>{s}</option>)}</select>
      <select className="sel" id="bloc" aria-label="자료 위치" value={loc} onChange={(e) => setLoc(e.target.value)}><option value="all">위치 전체</option>{BOOK_LOCATIONS.map((s) => <option key={s}>{s}</option>)}<option value="none">위치 미정</option></select>
    </div>
    {site ? <div className="split">
      <aside className="tree" id="tree" aria-label="사이트교재 분류"><BookTree root={tree} open={shownOpen} path={curPath} onToggle={toggle} onSelect={(k) => setPath(k)} /></aside>
      <div>
        <nav className="crumbs" aria-label="트리 경로"><button type="button" onClick={() => setPath('')}>사이트교재</button>
          {parts.map((p, i) => <span key={parts.slice(0, i + 1).join('/')}><span>›</span><button type="button" onClick={() => setPath(parts.slice(0, i + 1).join('/'))}>{p}</button></span>)}</nav>
        {table}
      </div>
    </div> : table}
    {editing && <BookEditDialog book={editing} onClose={() => setEditing(null)} onDone={(removed) => { if (removed && editing.id === pickId) navigate('/materials/stock'); }} />}
  </>;
}
