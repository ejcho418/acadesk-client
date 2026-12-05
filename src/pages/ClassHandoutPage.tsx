import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { booksApi } from '../services/booksApi';
import { useBooks } from '../hooks/useMaterials';
import BookPicker from '../components/BookPicker';
import StudentName from '../components/StudentName';
import StudentDialog from '../components/StudentDialog';
import { messageOf } from '../utils/errorMessage';
import { GRADES } from '../lib/student';
import type { RegularHandouts } from '../types/domain';

const KEY = ['handouts', 'regular'];

// 교재 배부 체크(일반 수업): 학생마다 받아야 할 교재를 정하고, 받았는지 체크합니다.
// 교재를 누르면 받음 ↔ 못 받음이 바뀌고, 여기서 바꾼 내용은 교재 페이지와 학생 팝업에도 그대로 나옵니다.
export default function ClassHandoutPage() {
  const qc = useQueryClient();
  const books = useBooks();
  const data = useQuery({ queryKey: KEY, queryFn: booksApi.regular });
  const [grade, setGrade] = useState('전체');
  const [q, setQ] = useState('');
  const [only, setOnly] = useState(false);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState<number | null>(null);
  const [picker, setPicker] = useState<{ el: HTMLElement; ids: number[] } | null>(null);
  const bulkRef = useRef<HTMLButtonElement>(null);

  const refresh = async () => {
    await Promise.all(['handouts', 'student-materials', 'materials', 'books'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  };
  const patch = (fn: (d: RegularHandouts) => RegularHandouts) => qc.setQueryData<RegularHandouts>(KEY, (old) => (old ? fn(old) : old));
  // 체크는 누르는 즉시 화면에 반영하고(낙관적 갱신), 서버가 거절하면 되돌립니다.
  const check = useMutation({
    mutationFn: (v: { studentIds: number[]; bookId: number; done: boolean }) => booksApi.setRegularDone(v),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: KEY });
      const ids = new Set(v.studentIds);
      patch((d) => ({ ...d, items: d.items.map((i) => (i.bookId === v.bookId && ids.has(i.studentId) ? { ...i, done: v.done } : i)) }));
    },
    onSettled: refresh,
    onError: (e) => toast.error(messageOf(e)),
  });
  const assign = useMutation({
    mutationFn: (v: { studentIds: number[] } & ({ bookId: number } | { bookName: string })) => booksApi.assignRegular(v),
    onSuccess: async (r) => { toast.success(`${r.book.name} · ${r.count}명에게 추가했어요.`); await refresh(); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const remove = useMutation({
    mutationFn: (v: { studentId: number; bookId: number }) => booksApi.removeRegular(v),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: KEY });
      patch((d) => ({ ...d, items: d.items.filter((i) => !(i.bookId === v.bookId && i.studentId === v.studentId)) }));
    },
    onSettled: refresh,
    onError: (e) => toast.error(messageOf(e)),
  });

  const d = data.data;
  const bookOf = useMemo(() => new Map((d?.books ?? []).map((b) => [b.id, b])), [d?.books]);
  const rows = useMemo(() => (d?.students ?? []).map((s) => ({
    s,
    mine: (d?.items ?? []).filter((i) => i.studentId === s.id)
      .map((i) => ({ ...i, name: bookOf.get(i.bookId)?.name ?? '' })).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })),
  })), [d, bookOf]);
  const grades = useMemo(() => GRADES.filter((g) => rows.some((r) => r.s.grade === g)), [rows]);
  const needle = q.trim();
  const show = rows.filter((r) => (grade === '전체' || r.s.grade === grade)
    && (!needle || r.s.name.includes(needle) || r.s.school.includes(needle))
    && (!only || r.mine.some((m) => !m.done)));
  // 자주 나눠 준 교재를 빠른 선택에 올립니다.
  const quick = useMemo(() => {
    const n = new Map<number, number>();
    (d?.items ?? []).forEach((i) => n.set(i.bookId, (n.get(i.bookId) ?? 0) + 1));
    return [...n].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => bookOf.get(id)?.name ?? '').filter(Boolean);
  }, [d?.items, bookOf]);

  if (data.isLoading) return <p className="empty">불러오는 중...</p>;
  if (data.isError) return <p className="empty" role="alert">{messageOf(data.error)}</p>;
  if (!rows.length) return <div className="dempty">배부를 체크할 학생이 없어요.</div>;

  const total = (d?.items ?? []).length;
  const left = (d?.items ?? []).filter((i) => !i.done).length;
  const full = rows.filter((r) => r.mine.length && r.mine.every((m) => m.done)).length;
  const toggle = (id: number) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allShown = show.length > 0 && show.every((r) => picked.has(r.s.id));
  const label = (n: string) => n;

  return <>
    <div className="ptools">
      <div className="pills" role="group" aria-label="학년">
        {['전체', ...grades].map((g) => <button key={g} type="button" className="pill" aria-pressed={g === grade} onClick={() => setGrade(g)}>{g}</button>)}</div>
      <label className="field" style={{ maxWidth: 220 }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input id="rhQ" type="search" placeholder="이름 · 학교" aria-label="학생 찾기" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <label className="only"><input type="checkbox" className="ck" id="rhOnly" checked={only} onChange={(e) => setOnly(e.target.checked)} /> 아직 못 받은 학생만</label>
    </div>
    <div className="tiles" style={{ marginBottom: 16 }}>
      <div className="tile"><small>학생</small><b>{rows.length}<em>명</em></b></div>
      <div className="tile"><small>배부 대상 교재</small><b>{total}<em>건</em></b></div>
      <div className={`tile ${left ? 'alert' : ''}`}><small>아직 못 받은 것</small><b>{left}<em>건</em></b></div>
      <div className="tile"><small>다 받은 학생</small><b>{full}<em>명</em></b></div>
    </div>
    <div className="bulkbar" role="group" aria-label="여러 학생에게 한 번에">
      <b>{picked.size ? `${picked.size}명 선택` : '학생을 고르면 한 번에 교재를 추가할 수 있어요'}</b>
      <button type="button" className="pbtn go" ref={bulkRef} disabled={!picked.size || assign.isPending} aria-haspopup="dialog"
        onClick={() => bulkRef.current && setPicker({ el: bulkRef.current, ids: [...picked] })}>선택한 학생에게 교재 추가</button>
      {picked.size > 0 && <button type="button" className="pbtn" onClick={() => setPicked(new Set())}>선택 해제</button>}
    </div>
    <div className="tablewrap"><table className="tbl ptbl" id="rhTbl">
      <thead><tr>
        <th style={{ width: 40 }}><input type="checkbox" className="ck" aria-label="보이는 학생 모두 선택" checked={allShown}
          onChange={(e) => setPicked((p) => { const n = new Set(p); show.forEach((r) => (e.target.checked ? n.add(r.s.id) : n.delete(r.s.id))); return n; })} /></th>
        <th>이름</th><th>학교</th><th>받을 교재 <small className="muted">(눌러서 받음 체크)</small></th></tr></thead>
      <tbody>
        {show.map((r) => <tr key={r.s.id} className={r.mine.length && r.mine.every((m) => m.done) ? 'done' : ''}>
          <td><input type="checkbox" className="ck" aria-label={`${r.s.name} 선택`} checked={picked.has(r.s.id)} onChange={() => toggle(r.s.id)} /></td>
          <td><button type="button" className="nmbtn" onClick={() => setOpen(r.s.id)}><StudentName name={r.s.name} level={r.s.level} /></button></td>
          <td className="small">{r.s.school} {r.s.grade.replace(/^[초중고]/, '')}</td>
          <td><div className="hchips">
            {r.mine.map((m) => <span key={m.bookId} className={`hchip ${m.done ? 'got' : ''}`}>
              <button type="button" className="hg" aria-pressed={m.done} aria-label={`${r.s.name} ${m.name} ${m.done ? '받음' : '못 받음'}`}
                onClick={() => check.mutate({ studentIds: [r.s.id], bookId: m.bookId, done: !m.done })}>{m.done ? '✓' : '○'} {label(m.name)}</button>
              <button type="button" className="rm" aria-label={`${r.s.name} ${m.name} 빼기`} onClick={() => remove.mutate({ studentId: r.s.id, bookId: m.bookId })}>✕</button>
            </span>)}
            <button type="button" className="addbtn" aria-haspopup="dialog" aria-label={`${r.s.name} 교재 추가`}
              onClick={(e) => setPicker({ el: e.currentTarget, ids: [r.s.id] })}>+ 교재</button>
          </div></td></tr>)}
        {!show.length && <tr><td colSpan={4} className="empty">{only ? '모두 받았어요.' : '맞는 학생이 없어요.'}</td></tr>}
      </tbody></table></div>
    {picker && <BookPicker anchor={picker.el} books={books.data ?? []} quick={quick} quickLabel="자주 쓰는 교재" onClose={() => setPicker(null)}
      onPick={(r) => {
        const ids = picker.ids;
        setPicker(null);
        if (!r.book) toast.info('교재 목록에 없는 이름이에요. 그대로 쓸게요.');
        assign.mutate({ studentIds: ids, ...(r.book ? { bookId: r.book.id } : { bookName: r.name }) });
      }} />}
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}
