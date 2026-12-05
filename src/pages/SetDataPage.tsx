import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../contexts/AuthContext';
import { academyApi } from '../services/academyApi';
import { booksApi } from '../services/booksApi';
import { classesApi } from '../services/classesApi';
import { examsApi } from '../services/examsApi';
import { paymentsApi } from '../services/paymentsApi';
import { studentsApi } from '../services/studentsApi';
import { timetableApi } from '../services/timetableApi';
import { download } from '../lib/csv';
import { booksCsv, examRosterCsv, studentsCsv, timetableCsv } from '../lib/exports';
import { monthChoices } from '../lib/billing';
import { todayYmd } from '../lib/date';
import { messageOf } from '../utils/errorMessage';

const EXPORTS: { key: string; title: string; sub: string }[] = [
  { key: '학생 명단', title: '학생 명단', sub: '이름·학교·학년·반·결제수단·수준 (퇴원생 포함)' },
  { key: '시간표', title: '시간표', sub: '요일별 시간·선생님·교실·학생' },
  { key: '교재 목록', title: '교재 목록', sub: '교재 분류·보유 형태' },
  { key: '내신 학생 명단', title: '내신 학생 명단', sub: '학생별 교재·배부 상태 (지금 학기)' },
];

// 설정 > 데이터 관리: 엑셀(CSV)로 내보내기, 한 번에 백업(JSON)
export default function SetDataPage() {
  const { user } = useAuth();
  const key = `acadesk.lastBackup.${user?.id ?? ''}`;
  const [last, setLast] = useState(() => { try { return localStorage.getItem(key); } catch { return null; } });
  const [busy, setBusy] = useState('');
  const run = async (name: string, f: () => Promise<void>) => {
    setBusy(name);
    try { await f(); } catch (e) { toast.error(messageOf(e)); } finally { setBusy(''); }
  };
  const day = todayYmd();
  const out = (k: string) => run(k, async () => {
    const csv = k === '학생 명단' ? studentsCsv(await studentsApi.list({ status: 'all' }))
      : k === '시간표' ? timetableCsv(await timetableApi.get())
      : k === '교재 목록' ? booksCsv(await booksApi.list())
      : examRosterCsv((await booksApi.exam()).rows);
    download(`${k.replace(/ /g, '_')}_${day}.csv`, csv);
    toast.success(`${k} 파일을 받았어요. (엑셀로 열 수 있는 CSV)`);
  });
  const backup = () => run('백업', async () => {
    const months = monthChoices();
    const [students, classes, timetable, books, exams, roster, academy, pay, lines] = await Promise.all([
      studentsApi.list({ status: 'all' }), classesApi.list(), timetableApi.get(), booksApi.list(), examsApi.list(), booksApi.exam(), academyApi.get(),
      paymentsApi.settings(), paymentsApi.lines(months[months.length - 1]!, months[0]!),
    ]);
    const at = new Date();
    download(`acadesk-backup-${day}.json`, JSON.stringify({ app: 'acadesk', at: at.toISOString(), academy, students, classes, timetable, books, exams, examRoster: roster, payments: { settings: pay, lines } }, null, 1), 'application/json');
    const t = `${day} ${at.toTimeString().slice(0, 5)}`;
    try { localStorage.setItem(key, t); } catch { /* 저장소를 못 쓰면 표시만 생략됩니다. */ }
    setLast(t);
    toast.success('백업 파일을 받았어요.');
  });
  return <div className="stack">
    <section className="card"><h2>내보내기</h2>
      <div>{EXPORTS.map((x) => <div className="line" key={x.key}><div className="t"><b>{x.title}</b><small>{x.sub}</small></div>
        <button className="btn ghost sm" type="button" disabled={busy !== ''} onClick={() => void out(x.key)}>{busy === x.key ? '만드는 중...' : '엑셀로 받기'}</button></div>)}</div></section>
    <section className="card"><h2>가져오기</h2>
      <Link className="btn ghost sm" to="/students/import" style={{ display: 'inline-flex' }}>엑셀 업로드로 가기</Link></section>
    <section className="card"><h2>백업</h2>
      <div className="line"><div className="t"><b>마지막 백업</b><small>{last ? `마지막 백업: ${last}` : '아직 백업한 적이 없어요.'}</small></div>
        <button className="btn ghost sm" type="button" disabled={busy !== ''} onClick={() => void backup()}>{busy === '백업' ? '만드는 중...' : '지금 백업(JSON)'}</button></div></section>
  </div>;
}
