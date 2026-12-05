import { useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import { dashReset, dashSave, dashState, type DashGroup } from '../lib/dash';

// 대시보드 편집 창: 보고 싶은 항목에 체크하고 화살표로 순서를 바꿉니다. 바로 화면에 반영됩니다.
export default function DashEdit({ k, role, groups, version, onChange, onDone }: {
  k: string; role: string; groups: DashGroup[]; version: number; onChange: () => void; onDone: () => void;
}) {
  const s = dashState(k, groups, role);
  const doneRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { doneRef.current?.focus(); }, []);
  const toggle = (gid: string, id: string, on: boolean) => { const g = s[gid]!; g.off = on ? g.off.filter((x) => x !== id) : [...g.off, id]; dashSave(k, role, groups, s); onChange(); };
  const move = (gid: string, id: string, d: number) => {
    const o = s[gid]!.order, i = o.indexOf(id), j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j]!, o[i]!];
    dashSave(k, role, groups, s); onChange();
    setTimeout(() => (document.querySelector<HTMLElement>(`[data-mv="${gid}|${id}|${d}"]:not(:disabled)`) ?? document.querySelector<HTMLElement>(`[data-mv="${gid}|${id}|${-d}"]`))?.focus(), 0);
  };
  return <section className="dedit" aria-label="대시보드 편집" data-v={version}>
    <div className="dh"><h2>대시보드 편집</h2><div className="acts">
      <button className="btn ghost sm" type="button" onClick={() => { dashReset(k, role); onChange(); toast.info('처음 구성으로 돌렸어요.'); }}>처음대로</button>
      <button className="btn sm" type="button" ref={doneRef} onClick={onDone}>완료</button></div></div>
    <div className="dgs">{groups.map((g) => <div key={g.id}><h3>{g.label}</h3><ul>
      {s[g.id]!.order.map((id, i, o) => {
        const it = s[g.id]!.items.find((x) => x.id === id)!, on = !s[g.id]!.off.includes(id);
        return <li key={id} className={on ? '' : 'off'}>
          <input className="ck" type="checkbox" id={`de-${g.id}-${id}`} checked={on} onChange={(e) => toggle(g.id, id, e.target.checked)} />
          <label htmlFor={`de-${g.id}-${id}`}>{it.label}</label>
          {g.reorder !== false && <>
            <button className="mv" type="button" data-mv={`${g.id}|${id}|-1`} aria-label={`${it.label} 위로`} disabled={i === 0} onClick={() => move(g.id, id, -1)}><svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6" /></svg></button>
            <button className="mv" type="button" data-mv={`${g.id}|${id}|1`} aria-label={`${it.label} 아래로`} disabled={i === o.length - 1} onClick={() => move(g.id, id, 1)}><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" /></svg></button></>}
        </li>;
      })}</ul></div>)}</div>
  </section>;
}
