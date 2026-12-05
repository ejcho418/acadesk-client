import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { booksApi } from '../services/booksApi';
import { useBooks } from '../hooks/useMaterials';
import { BOOK_LOCATIONS, KINDS, LEVELS_SCHOOL, materialOf } from '../lib/books';
import { newSiteForm, previewName, siteInput } from '../lib/siteBook';
import type { SiteForm } from '../lib/siteBook';
import SiteBookFields from '../components/SiteBookFields';
import { messageOf } from '../utils/errorMessage';
import type { BookInput, BookKind } from '../types/domain';
import { useAcademy, useBookTypes } from '../hooks/useAcademy';

export default function BookNewPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const books = useBooks();
  const [kind, setKind] = useState<BookKind>('사이트교재');
  const [f, setF] = useState({
    name: '', src: '', ptype: '', plevel: '중등', price: '', paper: false, count: 0, pdf: true, memo: '', locations: [] as string[], locNote: '',
  });
  const [sf, setSf] = useState<SiteForm>(newSiteForm());
  const setS = <K extends keyof SiteForm>(k: K, v: SiteForm[K]) => setSf((p) => ({ ...p, [k]: v }));
  const [err, setErr] = useState('');
  const types = useBookTypes();
  const academy = useAcademy().data;
  const typeOf = (v: string) => (types.includes(v) ? v : types[0] ?? '');
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const uniq = (k: 'publisher' | 'source', kd: BookKind) => [...new Set((books.data ?? []).filter((b) => b.kind === kd).map((b) => b[k]).filter(Boolean))];
  const pubs = useMemo(() => [...new Set((books.data ?? []).filter((b) => materialOf(b) === '교과서').map((b) => b.publisher.replace(/\(.+\)$/, '')).filter(Boolean))], [books.data]);
  const sites = useMemo(() => [...new Set([...(academy?.bookSites ?? []), ...uniq('source', '사이트교재')])], [books.data, academy]); // eslint-disable-line react-hooks/exhaustive-deps
  const srcs = useMemo(() => uniq('source', '정규발행교재'), [books.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const site = kind === '사이트교재';
  const preview = site ? previewName({ ...sf, type: typeOf(sf.type) }) : '';

  const create = useMutation({
    mutationFn: (input: BookInput) => booksApi.create(input),
    onSuccess: async (b) => { await qc.invalidateQueries({ queryKey: ['books'] }); toast.success(`"${b.name}"을(를) 교재 목록에 등록했습니다.`); navigate(`/materials/stock/${b.id}`); },
    onError: (e) => setErr(messageOf(e)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const paperCount = f.paper ? Math.max(1, f.count || 0) : 0;
    const common = { paperCount, hasPdf: f.pdf, memo: f.memo.trim(), locations: f.locations, locationNote: f.locNote.trim() };
    if (site) {
      try {
        const input = siteInput({ ...sf, type: typeOf(sf.type) });
        setErr('');
        create.mutate({ ...common, kind, ...input } as BookInput);
      } catch (e2) { setErr(messageOf(e2)); }
    } else {
      if (!f.name.trim()) return setErr('교재 이름을 입력해 주세요.');
      const price = Math.round(Number(f.price) || 0);
      setErr('');
      create.mutate({ ...common, kind, name: f.name.trim(), source: f.src.trim(), type: typeOf(f.ptype), level: f.plevel as BookInput['level'], ...(price > 0 ? { price } : {}) });
    }
  };
  return <form className="form" onSubmit={submit} noValidate>
    <div className="fld"><span className="lab">구분</span><div className="seg2" role="radiogroup">
      {KINDS.map((k) => <label key={k}><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />{k}</label>)}</div></div>
    {site ? <div className="form">
      <SiteBookFields f={sf} set={setS} replace={setSf} types={types} sites={sites} pubs={pubs} id="f" />
      <div className="hint">교재 이름: {preview || '(입력하면 자동으로 만들어집니다)'}</div>
    </div> : <div className="form">
      <div className="fld"><label htmlFor="f-name">교재 이름</label><input type="text" id="f-name" maxLength={120} placeholder="예) 내신콘서트" value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
      <div className="two">
        <div className="fld"><label htmlFor="f-src">발행처 (출판사)</label><input type="text" id="f-src" list="srcList" maxLength={80} value={f.src} onChange={(e) => set('src', e.target.value)} />
          <datalist id="srcList">{srcs.map((s) => <option key={s} value={s} />)}</datalist></div>
        <div className="fld"><label htmlFor="f-ptype">유형</label><select id="f-ptype" value={typeOf(f.ptype)} onChange={(e) => set('ptype', e.target.value)}>{types.map((t) => <option key={t}>{t}</option>)}</select></div>
      </div>
      <div className="fld"><label htmlFor="f-plevel">대상</label><select id="f-plevel" value={f.plevel} onChange={(e) => set('plevel', e.target.value)}>{LEVELS_SCHOOL.map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="fld"><label htmlFor="f-price">가격 (원)</label><input type="number" id="f-price" inputMode="numeric" min={0} step={500} placeholder="예) 25000 (선택)" value={f.price} onChange={(e) => set('price', e.target.value)} /></div>
    </div>}
    <div className="fld"><span className="lab">형태 (둘 다 체크할 수 있습니다)</span>
      <div className="fmtrow"><div className="seg2"><label><input type="checkbox" id="f-paper" checked={f.paper} onChange={(e) => setF((p) => ({ ...p, paper: e.target.checked, count: e.target.checked && !p.count ? 1 : p.count }))} />종이책</label></div>
        <input type="number" id="f-count" min={0} value={f.count} aria-label="종이책 권수" disabled={!f.paper} onChange={(e) => set('count', +e.target.value)} /><span className="muted">권</span>
        <div className="seg2"><label><input type="checkbox" id="f-pdf" checked={f.pdf} onChange={(e) => set('pdf', e.target.checked)} />PDF 파일</label></div></div></div>
    <div className="fld"><span className="lab">자료 위치 (여러 곳에 있으면 모두 체크)</span>
      <div className="fmtrow"><div className="seg2">{BOOK_LOCATIONS.map((l) => <label key={l}><input type="checkbox" checked={f.locations.includes(l)}
        onChange={(e) => setF((p) => ({ ...p, locations: e.target.checked ? [...p.locations, l] : p.locations.filter((x) => x !== l) }))} />{l}</label>)}</div></div>
      <input type="text" id="f-locnote" maxLength={300} placeholder="폴더 경로 메모 (선택) 예) 영어/내신/중1" aria-label="자료 위치 메모" value={f.locNote} onChange={(e) => set('locNote', e.target.value)} /></div>
    <div className="fld"><label htmlFor="f-memo">비고</label><input type="text" id="f-memo" maxLength={500} placeholder="선택" value={f.memo} onChange={(e) => set('memo', e.target.value)} /></div>
    <div className="err" role="alert">{err}</div>
    <div className="formbtns"><button className="btn" type="submit" disabled={create.isPending}>등록</button><Link to="/materials/stock">취소</Link></div>
  </form>;
}
