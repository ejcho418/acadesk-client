import type { TreeNode } from '../lib/books';

// 교재 분류 트리(교재 목록·교재 고르기가 같이 씁니다). 펼침 상태는 부모가 가집니다.
export default function BookTree({ root, open, path, onToggle, onSelect }: {
  root: TreeNode; open: Set<string>; path: string; onToggle: (key: string) => void; onSelect: (key: string) => void;
}) {
  const list = (n: TreeNode) => <ul>{n.kids.map((k) => <li key={k.key}>
    <div className={`tn ${path === k.key ? 'sel' : ''}`}>
      {k.kids.length
        ? <button type="button" className={`tg ${open.has(k.key) ? 'open' : ''}`} aria-expanded={open.has(k.key)} aria-label={`${k.label} 펼치기`} onClick={() => onToggle(k.key)}>
          <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1.5l4 3.5-4 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        : <button type="button" className="tg" tabIndex={-1} aria-hidden="true" style={{ visibility: 'hidden' }} />}
      <button type="button" className="tl" aria-current={path === k.key ? 'true' : undefined} onClick={() => onSelect(k.key)}>
        <span>{k.label}</span><span className="cnt">{k.count}</span></button>
    </div>
    {k.kids.length > 0 && open.has(k.key) && list(k)}
  </li>)}</ul>;
  return list(root);
}
