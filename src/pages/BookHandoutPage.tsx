import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { booksApi } from '../services/booksApi';
import { useBooks, useExamNow } from '../hooks/useMaterials';
import { termName } from '../lib/books';
import StudentName from '../components/StudentName';
import { messageOf } from '../utils/errorMessage';

// 배부 현황: 교재별로 받은 / 못 받은 학생(지금 내신대비 명단 기준)
export default function BookHandoutPage() {
  const books = useBooks();
  const { now } = useExamNow();
  const status = useQuery({ queryKey: ['handouts', 'status', now], queryFn: () => booksApi.examStatus(now ?? undefined), enabled: now !== null });
  const rows = useMemo(() => {
    const byId = new Map((books.data ?? []).map((b) => [b.id, b]));
    return (status.data?.books ?? []).flatMap((s) => { const b = byId.get(s.bookId); return b && s.students.length ? [{ b, r: s.students }] : []; })
      .sort((a, c) => c.r.filter((x) => !x.done).length - a.r.filter((x) => !x.done).length);
  }, [books.data, status.data]);
  if (books.isLoading || status.isLoading || now === null) return <p className="empty">불러오는 중...</p>;
  const err = books.error ?? status.error;
  if (err) return <p className="empty" role="alert">{messageOf(err)}</p>;
  return <>
    <p className="termline"><b>{termName(status.data?.term ?? now)}</b><span className="pbadge now">지금</span></p>
    <div className="tablewrap"><table className="tbl" style={{ minWidth: 820 }}><thead><tr><th style={{ minWidth: 130 }}>교재</th><th>출판사 · 사이트</th><th>유형</th><th>배부</th><th>아직 못 받은 학생</th></tr></thead><tbody>
      {rows.map(({ b, r }) => { const d = r.filter((x) => x.done).length; const left = r.filter((x) => !x.done);
        return <tr key={b.id}>
          <td><Link to={`/materials/stock/${b.id}`}><b>{b.series || b.name}</b></Link><span className="small">{b.kind}</span></td>
          <td>{b.kind === '사이트교재' ? `${b.publisher || '—'} · ${b.source || '—'}` : b.source || '—'}</td><td>{b.type}</td>
          <td><div className="num" style={{ fontSize: 13 }}>{d} / {r.length}명</div><div className="bar"><i style={{ width: `${Math.round((d / r.length) * 100)}%` }} /></div></td>
          <td>{left.length ? left.map((x) => <span key={x.studentId} className="chip"><StudentName name={x.name} level={x.level} /><small>{x.school}</small></span>) : <span className="muted">모두 받았습니다</span>}</td>
        </tr>; })}
      {!rows.length && <tr><td colSpan={5} className="empty">배부할 교재가 아직 없습니다.</td></tr>}
    </tbody></table></div></>;
}
