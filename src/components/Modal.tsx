import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

let open = 0;
// 바깥(뒤) 화면이 스크롤되지 않게 막는 클래스는, 겹친 팝업이 모두 닫힐 때까지 유지합니다.
function lock(on: boolean) {
  open += on ? 1 : -1;
  document.documentElement.classList.toggle('modal-open', open > 0);
}
const FOCUSABLE = 'button, input, select, textarea, a[href]';

// 공용 팝업: 열면 첫 칸에 초점, Esc로 닫기, Tab이 팝업 안에서만 돌기, 닫으면 눌렀던 곳으로 초점을 돌려줍니다.
export default function Modal({ title, titleId, className = '', onClose, children, head, footer, actions }: {
  title: ReactNode; titleId: string; className?: string; onClose: () => void; children: ReactNode; head?: ReactNode; footer?: ReactNode; actions?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    lock(true);
    const root = ref.current;
    (root?.querySelector<HTMLElement>('.bd input:not([disabled]), .bd select, .bd textarea') ?? root?.querySelector<HTMLElement>('.xbtn'))?.focus();
    return () => { lock(false); if (prev && document.contains(prev)) prev.focus(); };
  }, []);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return; }
    if (e.key !== 'Tab') return;
    const f = [...(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null);
    const a = f[0], z = f[f.length - 1];
    if (!a || !z) return;
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  };
  return <div className="backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={`modal ${className}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={ref} onKeyDown={onKey}>
      <div className="mhead"><div className="ttl"><h2 id={titleId}>{title}</h2>{head}</div>
        {actions}
        <button className="xbtn" type="button" aria-label="닫기" onClick={onClose}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>
      {children}
      {footer}
    </div>
  </div>;
}
