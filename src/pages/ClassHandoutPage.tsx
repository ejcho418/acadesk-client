import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { booksApi } from '../services/booksApi';
import { classesApi } from '../services/classesApi';
import { useBooks } from '../hooks/useMaterials';
import BookPicker from '../components/BookPicker';
import StudentName from '../components/StudentName';
import StudentDialog from '../components/StudentDialog';
import { messageOf } from '../utils/errorMessage';
import type { ClassHandouts, ClassItem } from '../types/domain';

const classLabel = (c: ClassItem) => `${c.days} · ${c.teachers.map((t) => t.name).join(' & ') || '담당 미정'} · ${c.room || '교실 미정'}`;

// 교재 배부 체크(일반 수업): 반마다 나눠 주는 교재를 정하고, 학생별로 받았는지 체크합니다.
export default function ClassHandoutPage() {
  const qc = useQueryClient();
  const classes = useQuery({ queryKey: ['classes'], queryFn: classesApi.list });
  const books = useBooks();
  const list = useMemo(() => (classes.data ?? []).filter((c) => c.studentCount > 0 || c.mine).sort((a, b) => Number(b.mine) - Number(a.mine)), [classes.data]);
  const [pick, setPick] = useState<number | null>(null);
  const [only, setOnly] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [picker, setPicker] = useState<HTMLElement | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const classId = pick && list.some((c) => c.id === pick) ? pick : list[0]?.id ?? null;
  const cur = list.find((c) => c.id === classId);
  const data = useQuery({ queryKey: ['handouts', 'class', classId], queryFn: () => booksApi.classHandouts(classId!), enabled: classId !== null });

  const refresh = async () => { await Promise.all([qc.invalidateQueries({ queryKey: ['handouts'] }), qc.invalidateQueries({ queryKey: ['student-materials'] })]); };
  // 체크는 누르는 즉시 화면에 반영하고(낙관적 갱신), 서버가 거절하면 되돌립니다.
  const check = useMutation({
    mutationFn: (v: { bookId: number; studentIds: number[]; done: boolean }) => booksApi.setClassHandout(classId!, v.bookId, v.studentIds, v.done),
    onMutate: async (v) => {
      const key = ['handouts', 'class', classId];
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData<ClassHandouts>(key, (old) => {
        if (!old) return old;
        const ids = new Set(v.studentIds);
        const kept = old.checks.filter((c) => !(c.bookId === v.bookId && ids.has(c.studentId)));
        return { ...old, checks: v.done ? [...kept, ...v.studentIds.map((studentId) => ({ studentId, bookId: v.bookId }))] : kept };
      });
    },
    onSettled: refresh,
    onError: (e) => toast.error(messageOf(e)),
  });
  const add = useMutation({
    mutationFn: (name: { bookId: number } | { bookName: string }) => booksApi.addClassBook(classId!, name),
    onSuccess: async () => { await refresh(); await qc.invalidateQueries({ queryKey: ['books'] }); },
    onError: (e) => toast.error(messageOf(e)),
  });
  const remove = useMutation({
    mutationFn: (bookId: number) => booksApi.removeClassBook(classId!, bookId),
    onSuccess: refresh,
    onError: (e) => toast.error(messageOf(e)),
  });

  if (classes.isLoading) return <p className="empty">불러오는 중...</p>;
  if (classes.isError) return <p className="empty" role="alert">{messageOf(classes.error)}</p>;
  if (!list.length || !cur) return <div className="dempty">내가 맡은 반이 없어요.</div>;

  const d = data.data;
  const bs = d?.books ?? [];
  const got = new Set((d?.checks ?? []).map((c) => `${c.studentId}|${c.bookId}`));
  const rows = (d?.students ?? []).map((s) => ({ s, got: bs.map((b) => got.has(`${s.id}|${b.id}`)) }));
  const left = rows.reduce((n, r) => n + r.got.filter((x) => !x).length, 0);
  const full = rows.filter((r) => r.got.every(Boolean)).length;
  const show = rows.filter((r) => !only || r.got.some((x) => !x));
  const name = (b: { series: string; name: string }) => b.series || b.name;

  return <>
    <div className="ptools">
      <label className="lbl" htmlFor="rhC">반</label>
      <select className="sel" id="rhC" aria-label="반 고르기" value={cur.id} onChange={(e) => setPick(+e.target.value)}>
        {list.map((c) => <option key={c.id} value={c.id}>{c.mine ? '★ ' : ''}{classLabel(c)} ({c.studentCount}명)</option>)}</select>
      <label className="only"><input type="checkbox" className="ck" id="rhOnly" checked={only} onChange={(e) => setOnly(e.target.checked)} /> 아직 못 받은 학생만</label>
    </div>
    <div className="tiles" style={{ marginBottom: 16 }}>
      <div className="tile"><small>학생</small><b>{rows.length}<em>명</em></b><span className="sub2">{cur.teachers.map((t) => t.name).join(' & ')} · {cur.room}</span></div>
      <div className="tile"><small>나눠 주는 교재</small><b>{bs.length}<em>종</em></b></div>
      <div className={`tile ${left ? 'alert' : ''}`}><small>아직 못 받은 것</small><b>{left}<em>건</em></b><span className="sub2">{rows.length - full}명이 남았어요</span></div>
      <div className="tile"><small>다 받은 학생</small><b>{full}<em>명</em></b></div>
    </div>
    <section className="dcard" style={{ marginBottom: 16 }}><div className="dh"><h2>이 반에서 나눠 주는 교재</h2></div>
      <div className="ce" id="rhBooks">
        {bs.map((b) => <span className="c" key={b.id}>{name(b)}<button type="button" aria-label={`${name(b)} 빼기`} disabled={remove.isPending} onClick={() => remove.mutate(b.id)}>✕</button></span>)}
        <button type="button" className="addbtn" ref={addRef} aria-haspopup="dialog" onClick={() => setPicker(addRef.current)}>+ 교재 추가</button>
      </div></section>
    {data.isLoading && <p className="empty">불러오는 중...</p>}
    {data.isError && <p className="empty" role="alert">{messageOf(data.error)}</p>}
    {d && <div className="tablewrap"><table className="tbl ptbl" id="rhTbl">
      <thead><tr><th>이름</th>{bs.map((b) => <th key={b.id} className="ckc" style={{ width: 'auto', minWidth: 96, whiteSpace: 'normal' }}>{name(b)}
        <small><button type="button" className="pbtn" style={{ height: 24, fontSize: 12, marginTop: 4 }} disabled={!rows.length}
          onClick={() => { const every = rows.every((r) => got.has(`${r.s.id}|${b.id}`)); check.mutate({ bookId: b.id, studentIds: rows.map((r) => r.s.id), done: !every }); }}>전원</button></small></th>)}</tr></thead>
      <tbody>
        {show.map((r) => <tr key={r.s.id} className={r.got.every(Boolean) && bs.length ? 'done' : ''}>
          <td><button type="button" className="nmbtn" onClick={() => setOpen(r.s.id)}><StudentName name={r.s.name} level={r.s.level} /></button></td>
          {bs.map((b, i) => <td className="ckc" key={b.id}><input type="checkbox" className="ck" aria-label={`${r.s.name} ${name(b)} 받음`} checked={r.got[i]}
            onChange={(e) => check.mutate({ bookId: b.id, studentIds: [r.s.id], done: e.target.checked })} /></td>)}</tr>)}
        {!show.length && <tr><td colSpan={bs.length + 1} className="empty">{rows.length ? '모두 받았어요.' : '이 반에 학생이 없어요.'}</td></tr>}
      </tbody></table></div>}
    {picker && <BookPicker anchor={picker} books={books.data ?? []} onClose={() => { setPicker(null); addRef.current?.focus(); }}
      onPick={(r) => {
        setPicker(null);
        if (bs.some((b) => b.name === r.name || b.id === r.book?.id)) { toast.info('이미 이 반에 있는 교재예요.'); return; }
        if (!r.book) toast.info('교재 목록에 없는 이름이에요. 그대로 쓸게요.');
        add.mutate(r.book ? { bookId: r.book.id } : { bookName: r.name });
      }} />}
    {open !== null && <StudentDialog id={open} onClose={() => setOpen(null)} />}
  </>;
}
