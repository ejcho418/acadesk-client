import { useState, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import DashEdit from '../components/DashEdit';
import { MonthSelect } from '../components/payUi';
import { useAuth } from '../contexts/AuthContext';
import { usePayLines, useInvoices } from '../hooks/usePayments';
import { curM, METHODS, mIdx, mLabel, monthChoices, sumBy, won } from '../lib/billing';
import { dashVisible, type DashGroup } from '../lib/dash';
import { roleKey } from '../utils/roles';
import type { PayLine } from '../types/domain';

const GROUPS: DashGroup[] = [
  { id: 'tiles', label: '위쪽 요약 칸', def: ['bill', 'paid', 'unpaid', 'go'], items: [{ id: 'bill', label: '청구액' }, { id: 'paid', label: '수납액 · 수납률' }, { id: 'unpaid', label: '미납액' }, { id: 'msg', label: '결제선생 문구 발송 현황' }, { id: 'go', label: '청구서 체크하러 가기' }] },
  { id: 'cards', label: '아래쪽 영역', def: ['method', 'kind', 'trend'], items: [{ id: 'method', label: '결제수단별' }, { id: 'kind', label: '구분별 (교육비·교재비)' }, { id: 'trend', label: '최근 6개월 흐름' }] },
];

// 결제 대시보드: 한 달 청구·수납·미납, 결제수단별, 구분별, 최근 6개월 흐름
export default function PayDashPage() {
  const { user } = useAuth();
  const role = roleKey(user?.roles ?? []);
  const [m, setM] = useState(curM);
  const [editing, setEditing] = useState(false);
  const [ver, setVer] = useState(0);
  const months = monthChoices();
  const six = usePayLines(months[months.length - 1]!, months[0]!);
  const inv = useInvoices(m);
  const all = six.data ?? [];
  const ls = all.filter((l) => l.month === m);
  const paid = ls.filter((l) => l.paid), un = ls.filter((l) => !l.paid);
  const tot = sumBy(ls, (l) => l.amount), pct = tot ? Math.round((sumBy(paid, (l) => l.amount) / tot) * 100) : 0;
  const bills = inv.data ?? [];
  const pay = bills.filter((b) => b.student.payMethod === '결제선생');
  const v = dashVisible('pay', GROUPS, role);
  const grp = (keys: string[], f: (l: PayLine) => string) => keys.map((k) => {
    const a = ls.filter((l) => f(l) === k);
    return { k, n: a.length, tot: sumBy(a, (l) => l.amount), paid: sumBy(a.filter((l) => l.paid), (l) => l.amount) };
  });
  const table = (rows: ReturnType<typeof grp>, head: string) => <div className="tablewrap"><table className="tbl ptbl">
    <thead><tr><th>{head}</th><th className="r">건수</th><th className="r">청구</th><th className="r">수납</th><th className="r">미납</th></tr></thead>
    <tbody>{rows.map((r) => <tr key={r.k}><td>{r.k}</td><td className="r">{r.n}</td><td className="r amt">{won(r.tot)}</td><td className="r amt">{won(r.paid)}</td>
      <td className="r amt" style={r.tot - r.paid ? { color: 'var(--red)' } : undefined}>{won(r.tot - r.paid)}</td></tr>)}</tbody></table></div>;
  const monthLines = (x: string) => all.filter((l) => l.month === x);
  const maxT = Math.max(...months.map((x) => sumBy(monthLines(x), (l) => l.amount)), 1);
  const T: Record<string, ReactElement> = {
    bill: <div className="tile" key="bill"><small>청구액</small><b>{won(tot)}</b><span className="sub2">{ls.length}건 · {new Set(ls.map((l) => l.studentId)).size}명</span></div>,
    paid: <div className="tile" key="paid"><small>수납액</small><b>{won(sumBy(paid, (l) => l.amount))}</b><span className="sub2">수납률 {pct}%</span></div>,
    unpaid: <Link className={`tile${un.length ? ' alert' : ''}`} key="unpaid" to="/payments/unpaid"><small>미납액</small><b>{won(sumBy(un, (l) => l.amount))}</b>
      <span className="sub2">{un.length}건 · {new Set(un.map((l) => l.studentId)).size}명 {mIdx(m) <= 0 ? '→' : ''}</span></Link>,
    msg: <Link className="tile" key="msg" to="/payments/message"><small>결제선생 교육비 문구</small><b>{pay.filter((b) => b.edu.sent).length}<em>/ {pay.length}명 발송</em></b><span className="sub2">{mLabel(m)}분 →</span></Link>,
    go: <Link className="tile" key="go" to="/payments/invoice"><small>청구서 체크하러 가기</small><b>→</b><span className="sub2">{mLabel(m)}분 체크리스트</span></Link>,
  };
  const C: Record<string, ReactElement> = {
    method: <section className="dcard" key="method"><div className="dh"><h2>결제수단별</h2></div>{table(grp([...METHODS], (l) => l.payMethod), '결제수단')}</section>,
    kind: <section className="dcard" key="kind"><div className="dh"><h2>구분별</h2></div>{table(grp(['교육비', '교재비', ...(ls.some((l) => l.kind === 'extra') ? ['기타'] : [])], (l) => (l.kind === 'edu' ? '교육비' : l.kind === 'book' ? '교재비' : '기타')), '구분')}</section>,
    trend: <section className="dcard" key="trend"><div className="dh"><h2>최근 6개월</h2></div>
      <div className="lgd"><span><i style={{ background: 'var(--blue)' }} />수납</span><span><i style={{ background: '#F2B6B6' }} />미납</span></div>
      <div className="bars">{[...months].reverse().map((x) => {
        const a = monthLines(x), t = sumBy(a, (l) => l.amount), p = sumBy(a.filter((l) => l.paid), (l) => l.amount);
        return <div className="b" key={x}><span>{+x.slice(5)}월{mIdx(x) > 0 && <> <small className="muted">예정</small></>}</span>
          <div className="track" role="img" aria-label={`${+x.slice(5)}월 청구 ${won(t)} 중 수납 ${won(p)}`}><i className="p" style={{ width: `${(p / maxT) * 100}%` }} /><i className="u" style={{ width: `${((t - p) / maxT) * 100}%` }} /></div>
          <span className="v">{won(p)} / {won(t)}</span></div>;
      })}</div></section>,
  };
  return <>
    <div className="ptools"><label className="lbl" htmlFor="pdM">청구 월</label><MonthSelect id="pdM" value={m} months={months} onChange={setM} /><span className="grow" />
      <button className="btn ghost sm" id="pdEdit" type="button" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 15, height: 15, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>대시보드 편집</button></div>
    {editing && <DashEdit k="pay" role={role} groups={GROUPS} version={ver} onChange={() => setVer((x) => x + 1)} onDone={() => { setEditing(false); document.getElementById('pdEdit')?.focus(); }} />}
    {v.tiles!.length > 0 && <div className="tiles" style={{ marginBottom: 18 }}>{v.tiles!.map((x) => T[x])}</div>}
    <div className="pgrid">{v.cards!.map((x) => C[x])}</div>
    {!v.tiles!.length && !v.cards!.length && <div className="dempty">보이는 항목이 없어요. 위의 '대시보드 편집'에서 항목을 골라 주세요.</div>}
  </>;
}
