import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBooks, useRecipients } from '../hooks/useMaterials';
import { termName } from '../lib/books';
import StudentName from '../components/StudentName';
import { messageOf } from '../utils/errorMessage';

type Mode = 'regular' | 'exam';

// 배부 현황: 교재별로 받은 / 못 받은 학생. 일반 수업(학생별 배부)과 지금 내신대비 명단을 따로 봅니다.
export default function BookHandoutPage() {
  const books = useBooks();
  const rec = useRecipients();
  const [mode, setMode] = useState<Mode>('regular');
  const src = mode === 'regular' ? rec.re : rec.ex;
  const rows = useMemo(() => {
    const byId = new Map((books.data ?? []).map((b) => [b.id, b]));
    return [...src].flatMap(([id, r]) => { const b = byId.get(id); return b && r.length ? [{ b, r }] : []; })
      .sort((a, c) => c.r.filter((x) => !x.done).length - a.r.filter((x) => !x.done).length || a.b.name.localeCompare(c.b.name, 'ko', { numeric: true }));
  }, [books.data, src]);
  if (books.isLoading || rec.loading) return <p className="empty">불러오는 중...</p>;
  const err = books.error ?? rec.error;
  if (err) return <p className="empty" role="alert">{messageOf(err)}</p>;
  return <>
    <div className="ptools">
      <div className="pills" role="group" aria-label="구분">
        <button type="button" className="pill" aria-pressed={mode === 'regular'} onClick={() => setMode('regular')}>일반 수업</button>
        <button type="button" className="pill" aria-pressed={mode === 'exam'} onClick={() => setMode('exam')}>내신대비</button></div>
      {mode === 'exam' && rec.term && <p className="termline" style={{ margin: 0 }}><b>{termName(rec.term)}</b><span className="pbadge now">지금</span></p>}
      {mode === 'regular' && <Link className="pbtn" to="/classes/regular/handout">교재 배부 체크 →</Link>}
    </div>
    <div className="tablewrap"><table className="tbl" style={{ minWidth: 820 }}><thead><tr><th style={{ minWidth: 130 }}>교재</th><th>출판사 · 사이트</th><th>유형</th><th>배부</th><th>아직 못 받은 학생</th></tr></thead><tbody>
      {rows.map(({ b, r }) => { const d = r.filter((x) => x.done).length; const left = r.filter((x) => !x.done);
        return <tr key={b.id}>
          <td><Link to={`/materials/stock/${b.id}`}><b>{b.series || b.name}</b></Link><span className="small">{b.kind}</span></td>
          <td>{b.kind === '사이트교재' ? `${b.publisher || '—'} · ${b.source || '—'}` : b.source || '—'}</td><td>{b.type}</td>
          <td><div className="num" style={{ fontSize: 13 }}>{d} / {r.length}명</div><div className="bar"><i style={{ width: `${Math.round((d / r.length) * 100)}%` }} /></div></td>
          <td>{left.length ? left.map((x) => <span key={x.studentId} className="chip"><StudentName name={x.name} level={x.level} /><small>{x.school}</small></span>) : <span className="muted">모두 받았습니다</span>}</td>
        </tr>; })}
      {!rows.length && <tr><td colSpan={5} className="empty">{mode === 'regular' ? '일반 수업에서 배부할 교재가 아직 없습니다.' : '배부할 교재가 아직 없습니다.'}</td></tr>}
    </tbody></table></div></>;
}
