import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import ChipEditor from '../components/ChipEditor';
import Tip from '../components/Tip';
import { usePaySettings } from '../hooks/usePayments';
import { curM } from '../lib/billing';
import { paymentsApi } from '../services/paymentsApi';
import { messageOf } from '../utils/errorMessage';
import type { TuitionGroup } from '../types/domain';

const GROUPS: [TuitionGroup, string, string][] = [['초등', '초등', 't-e'], ['중1·중2', '중1 · 중2', 't-m'], ['중3', '중3', 't-m3'], ['고등', '고등', 't-h']];
const DUE = [5, 7, 10, 14];

// 설정 > 수납 설정: 학년별 교육비, 제휴·형제 할인율, 납부 기한, 결제 방법
export default function SetBillingPage() {
  const qc = useQueryClient();
  const q = usePaySettings();
  const [tu, setTu] = useState<Record<string, string>>({});
  const [rate, setRate] = useState('5');
  const [due, setDue] = useState(7);
  const [start, setStart] = useState(curM());
  const [pays, setPays] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const s = q.data;
  useEffect(() => {
    if (!s) return;
    setTu(Object.fromEntries(GROUPS.map(([g]) => [g, String(s.tuition[g])])));
    setRate(String(s.discountRate)); setDue(s.dueDays); setStart(s.billingStart); setPays(s.payMethods);
  }, [s]);
  const save = useMutation({
    mutationFn: () => {
      const tuition: Record<string, number> = {};
      for (const [g, label] of GROUPS) {
        const n = Number(tu[g]);
        if (!Number.isInteger(n) || n < 0) throw new Error(`${label} 교육비를 0원 이상의 숫자로 입력해 주세요.`);
        tuition[g] = n;
      }
      const r = Number(rate);
      if (!Number.isInteger(r) || r < 0 || r > 100) throw new Error('할인율은 0~100 사이의 숫자로 입력해 주세요.');
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)) throw new Error('청구 시작 월을 골라 주세요.');
      return paymentsApi.saveSettings({ tuition, discountRate: r, dueDays: due, payMethods: pays, billingStart: start });
    },
    onSuccess: async () => { setErr(''); await qc.invalidateQueries({ queryKey: ['pay'] }); toast.success('수납 설정을 저장했어요.'); },
    onError: (e) => setErr(messageOf(e)),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); setErr(''); save.mutate(); };
  if (q.isLoading) return <p className="empty">불러오는 중...</p>;
  if (q.isError) return <p className="empty" role="alert">{messageOf(q.error)}</p>;
  return <form className="stack" onSubmit={submit} noValidate>
    <section className="card"><h2>수업료<Tip label="수업료">학년별 한 달 교육비예요. 청구서의 교육비 금액이 이 값으로 계산돼요.</Tip></h2>
      <div className="fields"><div className="two">
        {GROUPS.map(([g, label, id]) => <div className="fld" key={g}><label htmlFor={id}>{label}</label>
          <span className="unit"><input className="in sm" id={id} type="number" min={0} step={1000} value={tu[g] ?? ''} onChange={(e) => setTu((x) => ({ ...x, [g]: e.target.value }))} /><span>원</span></span></div>)}
      </div></div></section>
    <section className="card"><h2>제휴·형제 할인<Tip label="제휴·형제 할인">제휴(싹수학) 학생과 형제자매 학생의 청구서를 만들 때 자동으로 빼요. 할인율은 모두 같아요.</Tip></h2>
      <div className="fields"><div className="fld"><label htmlFor="b-rate">할인율</label>
        <span className="unit"><input className="in sm" id="b-rate" type="number" min={0} max={100} value={rate} onChange={(e) => setRate(e.target.value)} /><span>%</span></span></div></div></section>
    <section className="card"><h2>청구서</h2>
      <div className="fields"><div className="two">
        <div className="fld"><label>청구서 발행일</label><div style={{ padding: '9px 0', color: 'var(--ink)' }}>매월 마지막 월요일의 다음 날</div></div>
        <div className="fld"><label htmlFor="b-due">납부 기한</label>
          <select className="in" id="b-due" value={due} onChange={(e) => setDue(+e.target.value)}>{DUE.map((d) => <option key={d} value={d}>청구 후 {d}일</option>)}</select></div>
        <div className="fld"><label htmlFor="b-start">청구 시작 월<Tip label="청구 시작 월">이 달부터 청구서가 만들어져요. 그 전 달은 미납으로 잡히지 않아요.</Tip></label>
          <input className="in" id="b-start" type="month" value={start} onChange={(e) => setStart(e.target.value)} /></div>
      </div></div></section>
    <section className="card"><h2>결제 방법<Tip label="결제 방법">학생별로 고를 수 있는 결제 방법이에요.</Tip></h2>
      <ChipEditor items={pays} onChange={setPays} placeholder="결제 방법" max={12} /></section>
    <section className="card"><h2>결제선생 연동<Tip label="결제선생 연동">연동하면 결제선생에서 결제된 내역이 결제 내역에 자동으로 들어와요.</Tip></h2>
      <div className="line"><div className="t"><b>연동 상태</b><small>아직 연결되지 않았어요.</small></div>
        <button className="btn ghost sm" type="button" onClick={() => toast.info('결제선생 연동은 아직 준비 중이에요.')}>연동하기</button></div></section>
    <div className="savebar"><button className="btn" type="submit" disabled={save.isPending}>{save.isPending ? '저장 중...' : '변경사항 저장'}</button>
      <span className="hintd" role="alert">{err}</span></div>
  </form>;
}
