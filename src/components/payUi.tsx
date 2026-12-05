import { mLabel, mRel, METHODS } from '../lib/billing';
import type { PayMethod } from '../types/domain';

// 결제 화면들이 함께 쓰는 작은 부품: 청구 월 고르기, 결제수단 알약, 이름 검색, 결제수단 표시.
export function MonthSelect({ id, value, months, onChange, all }: { id: string; value: string; months: string[]; onChange: (m: string) => void; all?: string }) {
  return <select className="sel" id={id} aria-label="청구 월" value={value} onChange={(e) => onChange(e.target.value)}>
    {all && <option value="all">{all}</option>}
    {months.map((m) => <option key={m} value={m}>{mLabel(m)}{mRel(m)}</option>)}
  </select>;
}
export function Pills<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="pills" role="group" aria-label={label}>
    {options.map(([v, t]) => <button key={v} type="button" className="pill" aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}
  </div>;
}
export type MethodFilter = 'all' | PayMethod;
export function MethodPills({ value, onChange }: { value: MethodFilter; onChange: (v: MethodFilter) => void }) {
  return <Pills label="결제수단" value={value} onChange={onChange} options={[['all', '전체'], ...METHODS.map((x): [MethodFilter, string] => [x, x])]} />;
}
export function SearchBox({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return <label className="field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
    <input id={id} type="search" placeholder="이름으로 찾기" aria-label="학생 이름으로 찾기" value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}
export const MethodTag = ({ m }: { m: string }) => <span className={`mtag ${m === '결제선생' ? 'pay' : ''}`}>{m}</span>;
