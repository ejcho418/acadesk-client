import { useEffect, useRef, useState } from 'react';

// 설명이 꼭 필요할 때만 쓰는 작은 "i" 버튼. 누르면 말풍선이 열리고, 바깥을 누르거나 Esc로 닫힙니다.
export default function Tip({ label, children }: { label: string; children: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc, true); };
  }, [open]);
  return <button type="button" ref={ref} className={`tipbtn${open ? ' open' : ''}`} aria-label={`${label} 설명`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>i
    {open && <span className="tipbox" role="note">{children}</span>}
  </button>;
}
