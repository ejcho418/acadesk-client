import { useState } from 'react';

// 항목을 칩으로 쌓는 입력(가족 정보 등). 엔터나 [추가]로 넣고 ✕로 뺍니다.
export default function ChipEditor({ items, onChange, placeholder, max = 10 }: {
  items: string[]; onChange: (next: string[]) => void; placeholder: string; max?: number;
}) {
  const [text, setText] = useState('');
  const add = () => {
    const v = text.trim();
    if (!v || items.includes(v) || items.length >= max) return;
    onChange([...items, v]);
    setText('');
  };
  return <div className="ce">
    {items.map((t, i) => <span className="c" key={t}>{t}
      <button type="button" aria-label={`${t} 삭제`} onClick={() => onChange(items.filter((_, k) => k !== i))}>✕</button></span>)}
    <span className="add">
      <input value={text} placeholder={placeholder} aria-label={placeholder} maxLength={40}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
      <button type="button" onClick={add}>추가</button>
    </span>
  </div>;
}
