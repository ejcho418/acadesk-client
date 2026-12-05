import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { booksApi } from '../services/booksApi';
import { useBooks } from '../hooks/useMaterials';
import { BOOK_LOCATIONS, KINDS, LEVELS_SCHOOL, siteName } from '../lib/books';
import { messageOf } from '../utils/errorMessage';
import type { BookInput, BookKind } from '../types/domain';
import { useAcademy, useBookTypes } from '../hooks/useAcademy';

const YEARS = [2026, 2025, 2024, 2023, 2022];

export default function BookNewPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const books = useBooks();
  const [kind, setKind] = useState<BookKind>('사이트교재');
  const [f, setF] = useState({
    level: '중등', grade: 1, publisher: '', year: 2026, month: 1, source: '', type: '', range: '',
    name: '', src: '', ptype: '', plevel: '중등', price: '', paper: false, count: 0, pdf: true, memo: '', locations: [] as string[], locNote: '',
  });
  const [err, setErr] = useState('');
  const types = useBookTypes();
  const academy = useAcademy().data;
  const typeOf = (v: string) => (types.includes(v) ? v : types[0] ?? '');
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const uniq = (k: 'publisher' | 'source', kd: BookKind) => [...new Set((books.data ?? []).filter((b) => b.kind === kd).map((b) => b[k]).filter(Boolean))];
  const pubs = useMemo(() => [...new Set([...(academy?.bookPublishers ?? []), ...uniq('publisher', '사이트교재')])], [books.data, academy]); // eslint-disable-line react-hooks/exhaustive-deps
  const sites = useMemo(() => [...new Set([...(academy?.bookSites ?? []), ...uniq('source', '사이트교재')])], [books.data, academy]); // eslint-disable-line react-hooks/exhaustive-deps
  const srcs = useMemo(() => uniq('source', '정규발행교재'), [books.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const site = kind === '사이트교재';
  const mock = f.publisher.trim() === '모의고사';
  const preview = site ? siteName({ source: f.source.trim(), level: f.level, grade: f.grade, publisher: f.publisher.trim(), year: mock ? f.year : null, month: mock ? f.month : null, range: f.range.trim() }) : '';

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
      if (!f.publisher.trim() || !f.source.trim() || (!f.range.trim() && !mock)) return setErr('출판사, 사이트, 범위를 모두 입력해 주세요. (모의고사는 연도·월이 범위를 대신합니다)');
      setErr('');
      create.mutate({ ...common, kind, level: f.level as BookInput['level'], grade: f.grade, publisher: f.publisher.trim(), source: f.source.trim(), type: typeOf(f.type), range: f.range.trim(), ...(mock ? { year: f.year, month: f.month } : {}) });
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
      <div className="two">
        <div className="fld"><label htmlFor="f-level">학교급</label><select id="f-level" value={f.level} onChange={(e) => set('level', e.target.value)}>{LEVELS_SCHOOL.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="fld"><label htmlFor="f-grade">학년</label><select id="f-grade" value={f.grade} onChange={(e) => set('grade', +e.target.value)}>{[1, 2, 3].map((x) => <option key={x} value={x}>{x}학년</option>)}</select></div>
      </div>
      <div className="fld"><label htmlFor="f-pub">출판사</label><input type="text" id="f-pub" list="pubList" maxLength={80} placeholder="예) 동아(윤) · 천재(조) · 모의고사 · EBS 올림포스" value={f.publisher} onChange={(e) => set('publisher', e.target.value)} />
        <datalist id="pubList">{pubs.map((s) => <option key={s} value={s} />)}</datalist></div>
      {mock && <div className="two">
        <div className="fld"><label htmlFor="f-year">시행 연도</label><select id="f-year" value={f.year} onChange={(e) => set('year', +e.target.value)}>{YEARS.map((y) => <option key={y} value={y}>{y}년</option>)}</select></div>
        <div className="fld"><label htmlFor="f-month">시행 월</label><select id="f-month" value={f.month} onChange={(e) => set('month', +e.target.value)}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}월</option>)}</select></div>
      </div>}
      <div className="two">
        <div className="fld"><label htmlFor="f-site">사이트</label><input type="text" id="f-site" list="siteList" maxLength={80} placeholder="예) 너른터" value={f.source} onChange={(e) => set('source', e.target.value)} />
          <datalist id="siteList">{sites.map((s) => <option key={s} value={s} />)}</datalist></div>
        <div className="fld"><label htmlFor="f-type">종류</label><select id="f-type" value={typeOf(f.type)} onChange={(e) => set('type', e.target.value)}>{types.map((t) => <option key={t}>{t}</option>)}</select></div>
      </div>
      <div className="fld"><label htmlFor="f-range">{mock ? '범위 (선택)' : '범위'}</label><input type="text" id="f-range" maxLength={120} placeholder={mock ? '예) 변형 · 분석' : '예) 5~6과'} value={f.range} onChange={(e) => set('range', e.target.value)} />
        <div className="hint">교재 이름: {preview || '(입력하면 자동으로 만들어집니다)'}</div></div>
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
