import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { booksApi } from '../services/booksApi';
import { useBookTypes } from '../hooks/useAcademy';
import { BOOK_LOCATIONS, LEVELS_SCHOOL, isSite, siteName } from '../lib/books';
import { messageOf } from '../utils/errorMessage';
import type { Book, BookLevel } from '../types/domain';

const YEARS = [2027, 2026, 2025, 2024, 2023, 2022];
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

// 교재 수정 팝업. 선생 계정은 열 수 없고(서버도 막습니다), 가격 칸은 원장·실장에게만 보입니다.
export default function BookEditDialog({ book, onClose, onDone }: { book: Book; onClose: () => void; onDone: (removed: boolean) => void }) {
  const qc = useQueryClient();
  const ref = useRef<HTMLDivElement>(null);
  const site = isSite(book);
  const hasYM = !!book.year;
  const base = useBookTypes();
  const types = base.includes(book.type) ? base : [...base, book.type];
  const [f, setF] = useState({
    name: book.name, level: (book.level || '중등') as string, grade: book.grade, publisher: book.publisher, source: book.source, type: book.type,
    range: book.range, year: book.year ?? 2026, month: book.month ?? 1, term: book.term ?? 0, price: book.price && book.price > 0 ? String(book.price) : '',
    paper: book.paperCount > 0, count: book.paperCount || 0, pdf: book.hasPdf, memo: book.memo, locations: book.locations ?? [], locNote: book.locationNote ?? '',
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const [err, setErr] = useState('');
  const [arm, setArm] = useState(false);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input,select')?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', esc);
    document.documentElement.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', esc); document.documentElement.classList.remove('modal-open'); prev?.focus(); };
  }, [onClose]);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['books'] }), qc.invalidateQueries({ queryKey: ['handouts'] })]);
  const save = useMutation({
    mutationFn: () => {
      const paperCount = f.paper ? Math.max(1, f.count || 0) : 0;
      const common = { paperCount, hasPdf: f.pdf, memo: f.memo.trim(), locations: f.locations, locationNote: f.locNote.trim() };
      if (site) {
        if (!f.publisher.trim() || !f.source.trim() || (!f.range.trim() && !hasYM)) throw new Error('출판사, 사이트, 범위를 모두 입력해 주세요.');
        return booksApi.update(book.id, {
          ...common, level: f.level as BookLevel, grade: f.grade, publisher: f.publisher.trim(), source: f.source.trim(), type: f.type, range: f.range.trim(),
          ...(hasYM ? { year: f.year, month: f.month } : {}),
        });
      }
      if (!f.name.trim()) throw new Error('교재 이름을 입력해 주세요.');
      const price = Math.round(Number(f.price) || 0);
      return booksApi.update(book.id, {
        ...common, name: f.name.trim(), source: f.source.trim(), type: f.type, level: f.level as BookLevel, grade: f.grade, term: f.term ? (f.term as 1 | 2) : null,
        ...(book.price !== undefined ? { price } : {}),
      });
    },
    onSuccess: async (next) => { await refresh(); toast.success(`"${next.name}"을(를) 수정했어요.`); onDone(false); onClose(); },
    onError: (e) => setErr(messageOf(e)),
  });
  const del = useMutation({
    mutationFn: () => booksApi.remove(book.id),
    onSuccess: async () => { await refresh(); toast.success(`"${book.name}"을(를) 교재 목록에서 삭제했어요.`); onDone(true); onClose(); },
    onError: (e) => setErr(messageOf(e)),
  });
  const preview = site ? siteName({ source: f.source, level: f.level as BookLevel, grade: f.grade, publisher: f.publisher, year: hasYM ? f.year : null, month: hasYM ? f.month : null, range: f.range }) : '';
  return <div className="backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal bkm" role="dialog" aria-modal="true" aria-labelledby="beT" tabIndex={-1} ref={ref}>
      <div className="mhead"><div className="ttl"><h2 id="beT">교재 수정</h2><p className="meta">{book.name} · {book.kind}</p></div>
        <button className="xbtn" type="button" aria-label="닫기" onClick={onClose}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>
      <div className="bd">
        {site ? <>
          <div className="two">
            <div className="fld"><label htmlFor="be-level">학교급</label><select className="in" id="be-level" value={f.level} onChange={(e) => set('level', e.target.value)}>{LEVELS_SCHOOL.map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="fld"><label htmlFor="be-grade">학년</label><select className="in" id="be-grade" value={f.grade} onChange={(e) => set('grade', +e.target.value)}>{[1, 2, 3].map((x) => <option key={x} value={x}>{x}학년</option>)}</select></div>
          </div>
          <div className="fld"><label htmlFor="be-pub">출판사</label><input className="in" id="be-pub" value={f.publisher} onChange={(e) => set('publisher', e.target.value)} /></div>
          <div className="two">
            <div className="fld"><label htmlFor="be-src">사이트</label><input className="in" id="be-src" value={f.source} onChange={(e) => set('source', e.target.value)} /></div>
            <div className="fld"><label htmlFor="be-type">종류</label><select className="in" id="be-type" value={f.type} onChange={(e) => set('type', e.target.value)}>{types.map((x) => <option key={x}>{x}</option>)}</select></div>
          </div>
          {hasYM && <div className="two">
            <div className="fld"><label htmlFor="be-year">시행 연도</label><select className="in" id="be-year" value={f.year} onChange={(e) => set('year', +e.target.value)}>{YEARS.map((x) => <option key={x} value={x}>{x}년</option>)}</select></div>
            <div className="fld"><label htmlFor="be-month">시행 월</label><select className="in" id="be-month" value={f.month} onChange={(e) => set('month', +e.target.value)}>{range(12).map((x) => <option key={x} value={x}>{x}월</option>)}</select></div>
          </div>}
          <div className="fld"><label htmlFor="be-range">범위</label><input className="in" id="be-range" value={f.range} onChange={(e) => set('range', e.target.value)} />
            <div className="hint">교재 이름: {preview || '-'}</div></div>
        </> : <>
          <div className="fld"><label htmlFor="be-name">교재 이름</label><input className="in" id="be-name" value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
          <div className="two">
            <div className="fld"><label htmlFor="be-src">발행처 (출판사)</label><input className="in" id="be-src" value={f.source} onChange={(e) => set('source', e.target.value)} /></div>
            <div className="fld"><label htmlFor="be-type">유형</label><select className="in" id="be-type" value={f.type} onChange={(e) => set('type', e.target.value)}>{types.map((x) => <option key={x}>{x}</option>)}</select></div>
          </div>
          <div className="two">
            <div className="fld"><label htmlFor="be-level">대상</label><select className="in" id="be-level" value={f.level} onChange={(e) => set('level', e.target.value)}>{LEVELS_SCHOOL.map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="fld"><label htmlFor="be-grade">학년</label><select className="in" id="be-grade" value={f.grade} onChange={(e) => set('grade', +e.target.value)}>{[0, 1, 2, 3].map((x) => <option key={x} value={x}>{x ? `${x}학년` : '전체'}</option>)}</select></div>
          </div>
          <div className="two">
            <div className="fld"><label htmlFor="be-term">학기</label><select className="in" id="be-term" value={f.term} onChange={(e) => set('term', +e.target.value)}>{[0, 1, 2].map((x) => <option key={x} value={x}>{x ? `${x}학기` : '구분 없음'}</option>)}</select></div>
            {book.price !== undefined && <div className="fld"><label htmlFor="be-price">가격 (원)</label>
              <input className="in" id="be-price" type="number" inputMode="numeric" min={0} step={500} value={f.price} placeholder="예) 25000" onChange={(e) => set('price', e.target.value)} /></div>}
          </div>
        </>}
        <div className="fld"><span className="lab">형태 (둘 다 체크할 수 있습니다)</span>
          <div className="fmtrow"><div className="seg2"><label><input type="checkbox" id="be-paper" checked={f.paper} onChange={(e) => setF((p) => ({ ...p, paper: e.target.checked, count: e.target.checked && !p.count ? 1 : p.count }))} />종이책</label></div>
            <input className="in" type="number" id="be-count" min={0} value={f.count} aria-label="종이책 권수" style={{ width: 80 }} disabled={!f.paper} onChange={(e) => set('count', +e.target.value)} /><span className="muted">권</span>
            <div className="seg2"><label><input type="checkbox" id="be-pdf" checked={f.pdf} onChange={(e) => set('pdf', e.target.checked)} />PDF 파일</label></div></div></div>
        <div className="fld"><span className="lab">자료 위치 (여러 곳에 있으면 모두 체크)</span>
          <div className="fmtrow"><div className="seg2">{BOOK_LOCATIONS.map((l) => <label key={l}><input type="checkbox" checked={f.locations.includes(l)}
            onChange={(e) => setF((p) => ({ ...p, locations: e.target.checked ? [...p.locations, l] : p.locations.filter((x) => x !== l) }))} />{l}</label>)}</div></div>
          <input className="in" id="be-locnote" maxLength={300} placeholder="폴더 경로 메모 (선택)" aria-label="자료 위치 메모" value={f.locNote} onChange={(e) => set('locNote', e.target.value)} /></div>
        <div className="fld"><label htmlFor="be-memo">비고</label><input className="in" id="be-memo" value={f.memo} placeholder="선택" maxLength={500} onChange={(e) => set('memo', e.target.value)} /></div>
      </div>
      <div className="errmsg" role="alert">{err}</div>
      <div className="ft">
        <div className="tot"><button className="lk" type="button" id="beDel" disabled={del.isPending}
          onClick={() => { if (!arm) { setArm(true); setErr('삭제하면 교재 목록에서 사라집니다. 내신 명단에 적힌 이름은 그대로 남습니다.'); return; } del.mutate(); }}>
          {arm ? '정말 삭제할까요? 한 번 더 누르세요' : '교재 삭제'}</button></div>
        <button className="btn ghost" type="button" onClick={onClose}>취소</button>
        <button className="btn" type="button" id="beOk" disabled={save.isPending} onClick={() => { setErr(''); save.mutate(); }}>저장</button>
      </div>
    </div>
  </div>;
}
