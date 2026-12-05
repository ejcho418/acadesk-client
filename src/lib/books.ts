import type { Book, RangeKind } from '../types/domain';

export const KINDS = ['정규발행교재', '사이트교재'] as const;
export const BOOK_TYPES = ['분석지', '최다빈출', '워크북', '변형문제', '기출·예상', '문법', '수능·EBS', '최다오답', '문법공략', '최종모의고사', '수능특강', '올림포스', '리딩 파워'];
export const LEVELS_SCHOOL = ['중등', '고등'] as const;
export const EXAM_CATS: Record<string, string[]> = {
  중1: ['최다빈출', '기출·예상', '문법'],
  중2: ['기출·예상', '문법'],
  중3: ['워크북', '변형문제', '기출·예상', '문법'],
  고1: ['분석지', '워크북', '변형문제', '문법'],
  고2: ['분석지', '워크북', '변형문제'],
  고3: ['분석지'],
};
// 내신 시험범위와 배부 교재의 구분: 고등은 교과서·모의고사·부교재를 함께 내는 학교가 있어요.
export const RANGE_KINDS: RangeKind[] = ['교과서', '모의고사', '부교재'];
export const RANGE_SHORT: Record<RangeKind, string> = { 교과서: '교', 모의고사: '모', 부교재: '부' };
export const rangeKey = (k: RangeKind) => (k === '교과서' ? 'rangeText' : k === '모의고사' ? 'rangeMock' : 'rangeSub') as 'rangeText' | 'rangeMock' | 'rangeSub';
export const EXAM_GRADES = Object.keys(EXAM_CATS);

export const isSite = (b: Pick<Book, 'kind'>) => b.kind === '사이트교재';
export const gradeLabel = (b: { level: string; grade: number }) => (b.level === '중등' ? '중' : '고') + b.grade;
export const isMockBook = (b: Pick<Book, 'level' | 'publisher'>) => b.level === '고등' && b.publisher === '모의고사';
export const isEbsBook = (b: Pick<Book, 'level' | 'publisher'>) => b.level === '고등' && /^EBS/i.test(b.publisher || '');
export const mockLabel = (b: Pick<Book, 'year' | 'month'>) => (b.year && b.month ? `${b.year}년 ${b.month}월` : '');

// 사이트교재의 종류: 모의고사 · 교과서 · EBS 부교재 (출판사가 없는 것은 기타)
export type Material = '모의고사' | '교과서' | 'EBS 부교재' | '기타';
export const MATERIALS: Material[] = ['모의고사', '교과서', 'EBS 부교재'];
const MATERIAL_ORDER: string[] = ['모의고사', '교과서', 'EBS 부교재', '기타'];
export const materialOf = (b: Pick<Book, 'level' | 'publisher'>): Material =>
  b.publisher === '모의고사' ? '모의고사' : /^EBS/i.test(b.publisher || '') ? 'EBS 부교재' : b.publisher ? '교과서' : '기타';
// 교과서는 "과", EBS 부교재는 "강" 단위로 파일이 있습니다. 모의고사는 단위가 없습니다.
export const unitSuffix = (m: Material) => (m === '교과서' ? '과' : m === 'EBS 부교재' ? '강' : '');
// [1,2,3,4,5,7] → "1~5·7과"
export function unitsText(units: number[], suffix: string): string {
  const u = [...new Set(units)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < u.length;) {
    let j = i;
    while (j + 1 < u.length && u[j + 1] === u[j]! + 1) j++;
    out.push(j - i >= 2 ? `${u[i]}~${u[j]}` : u.slice(i, j + 1).join('·'));
    i = j + 1;
  }
  return out.length ? `${out.join('·')}${suffix}` : '';
}
// EBS 교재 이름: 출판사에 붙은 시리즈 + 범위 ("EBS 올림포스" + "영어독해기본 1" → "올림포스 영어독해기본 1")
export const ebsTitle = (b: Pick<Book, 'publisher' | 'range'>) => {
  const series = (b.publisher || '').replace(/^EBS\s*/i, '').trim();
  return !series || b.range.startsWith(series) ? b.range : `${series} ${b.range}`.trim();
};
// 사이트교재 표의 "교재 이름" 칸
export const bookTitle = (b: Book): string => {
  const m = materialOf(b);
  if (m === '모의고사') return [mockLabel(b), b.type].filter(Boolean).join(' ');
  if (m === 'EBS 부교재') return ebsTitle(b) || b.type || b.name;
  if (m === '교과서') return b.range && b.range !== b.type && !b.range.startsWith(b.type) ? `${b.type} ${b.range}` : b.range || b.type || b.name;
  return b.name;
};
export const gradeOf = (b: Pick<Book, 'level' | 'grade'>) => (b.grade ? gradeLabel(b) : b.level || '');

// 서버가 만드는 이름과 같은 규칙입니다(등록 화면의 미리보기용).
export const siteName = (b: { source: string; level: string; grade: number; publisher: string; year: number | null; month: number | null; range: string; type?: string }) =>
  [b.source, b.grade ? gradeLabel(b) : '', b.publisher, mockLabel(b), b.range || b.type].filter(Boolean).join(' ');

export const targetOf = (b: Book) => !isSite(b)
  ? (b.grade ? `${b.level} ${b.grade}학년${b.term ? ` · ${b.term}학기` : ''}` : b.level)
  : gradeOf(b);
export const formatOf = (b: Book) => (b.paperCount > 0 && b.hasPdf ? '둘 다' : b.paperCount > 0 ? '종이만' : b.hasPdf ? 'PDF만' : '없음');
export const priceOf = (b: Book) => (b.kind === '정규발행교재' && (b.price ?? 0) > 0 ? b.price! : null);

/* 사이트교재의 트리 경로 (마이박스 폴더와 같은 순서)
   모의고사 → 연도 → 월 → 학년 → 사이트
   교과서 → 학교급 → 학년 → 출판사 → 사이트
   EBS 부교재 → 학년 → 교재(올림포스 등) → 사이트
   기타 → 학교급 → 학년 → 사이트 */
export const pathOf = (b: Book): string[] => {
  const site = b.source || '사이트 미정';
  const level = b.level || '분류 없음';
  const grade = b.grade ? gradeLabel(b) : '학년 미정';
  const m = materialOf(b);
  if (m === '모의고사') return ['모의고사', b.year ? `${b.year}년` : '연도 미정', b.month ? `${b.month}월` : '월 미정', grade, site];
  if (m === 'EBS 부교재') return ['EBS 부교재', grade, b.type || '교재 미정', site];
  if (m === '교과서') return ['교과서', level, grade, b.publisher, site];
  return ['기타', level, grade, site];
};
// 교재 고르기 팝업의 트리: 사이트교재는 위 경로 앞에 "사이트교재", 정규발행교재는 발행처 → 유형
export const bookPathOf = (b: Book): string[] => (isSite(b) ? ['사이트교재', ...pathOf(b)] : ['정규발행교재', b.source || '발행처 미정', b.type || '유형 미정']);

export interface TreeNode { label: string; key: string; count: number; kids: TreeNode[] }
const ko = (a: TreeNode, b: TreeNode) => a.label.localeCompare(b.label, 'ko', { numeric: true });
// 트리 정렬: 종류(모의고사·교과서·EBS·기타) → 중등·고등 순, 연도·월은 최신순, 나머지는 가나다·숫자순.
function makeOrder(picker: boolean) {
  const lv = (x: string) => (LEVELS_SCHOOL as readonly string[]).indexOf(x);
  return (parent: TreeNode, a: TreeNode, b: TreeNode) => {
    if (picker && parent.key === '') return ['사이트교재', '정규발행교재'].indexOf(a.label) - ['사이트교재', '정규발행교재'].indexOf(b.label);
    const ma = MATERIAL_ORDER.indexOf(a.label), mb = MATERIAL_ORDER.indexOf(b.label);
    if (ma >= 0 && mb >= 0) return ma - mb;
    if (lv(a.label) >= 0 && lv(b.label) >= 0) return lv(a.label) - lv(b.label);
    if (/^\d+[년월]$/.test(a.label) && /^\d+[년월]$/.test(b.label)) return parseInt(b.label) - parseInt(a.label);
    return ko(a, b);
  };
}
export function buildTree(books: Book[], pathFn: (b: Book) => string[], picker = false): TreeNode {
  const top: TreeNode = { label: '', key: '', count: 0, kids: [] };
  for (const b of books) {
    let n = top;
    n.count++;
    pathFn(b).forEach((label, i, arr) => {
      const key = arr.slice(0, i + 1).join('/');
      let k = n.kids.find((x) => x.key === key);
      if (!k) { k = { label, key, count: 0, kids: [] }; n.kids.push(k); }
      k.count++;
      n = k;
    });
  }
  const order = makeOrder(picker);
  const sortAll = (n: TreeNode) => { n.kids.sort((a, b) => order(n, a, b)); n.kids.forEach(sortAll); };
  sortAll(top);
  return top;
}
export const inPath = (key: string, path: string) => !path || key === path || key.startsWith(`${path}/`);

// 이름·사이트·출판사 등으로 찾기(공백으로 나눈 낱말이 모두 들어 있어야 합니다)
export function searchBooks(books: Book[], q: string): Book[] {
  const ts = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!ts.length) return books;
  return books.filter((b) => {
    const hay = `${b.name} ${b.source} ${b.publisher} ${b.type} ${targetOf(b)}`.toLowerCase();
    return ts.every((t) => hay.includes(t));
  });
}

// 내신 시험 키 "2026-2-기말"
export const termName = (k: string) => { const [y, s, kd] = k.split('-'); return `${y}학년도 ${s}학기 ${kd}`; };
export const termOrder = (k: string) => { const [y = '0', s = '0', kd = ''] = k.split('-'); return +y * 10 + +s * 2 + (kd === '기말' ? 1 : 0); };

// 자료 파일이 있는 곳. 한 교재가 여러 곳에 있을 수 있습니다.
export const BOOK_LOCATIONS = ['마이박스 개인', '마이박스 공유', '로컬 하드'] as const;
export const LOCATION_SHORT: Record<string, string> = { '마이박스 개인': '개인박스', '마이박스 공유': '공유박스', '로컬 하드': '하드' };
