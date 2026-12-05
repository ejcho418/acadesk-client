import type { Book, BookInput } from '../types/domain';
import { materialOf, bookTitle, ebsTitle, siteName } from './books';
import type { Material } from './books';

// 사이트교재 등록·수정 화면이 함께 쓰는 입력값과 변환
export interface SiteForm {
  material: Material;
  level: '중등' | '고등';
  grade: number;
  publisher: string;   // 교과서 출판사
  author: string;      // 교과서 저자 성
  year: number;
  month: number;
  source: string;      // 사이트
  type: string;        // 변형문제 · 분석지 · 워크북 …
  detail: string;      // 교과서 세부(예: STEP 1)
  title: string;       // EBS 부교재 이름
  name: string;        // 기타: 직접 지은 이름
  units: number[];
  unitMax: number;
}
export const DEFAULT_UNITS = 7;
export const newSiteForm = (material: Material = '모의고사'): SiteForm => ({
  material, level: material === '교과서' ? '중등' : '고등', grade: 1, publisher: '', author: '', year: 2026, month: 1, source: '', type: '', detail: '', title: '', name: '', units: [], unitMax: DEFAULT_UNITS,
});

const splitPublisher = (p: string) => { const m = /^(.*?)\((.+)\)$/.exec(p); return m ? { publisher: m[1]!.trim(), author: m[2]!.trim() } : { publisher: p, author: '' }; };
export function siteFormFromBook(b: Book): SiteForm {
  const material = materialOf(b);
  const pub = material === '교과서' ? splitPublisher(b.publisher) : { publisher: '', author: '' };
  const units = b.units ?? [];
  return {
    material, level: b.level === '중등' ? '중등' : '고등', grade: b.grade || 1, ...pub,
    year: b.year ?? 2026, month: b.month ?? 1, source: b.source, type: b.type,
    detail: material === '교과서' && b.range !== b.type ? b.range : '', title: material === 'EBS 부교재' ? ebsTitle(b) : '', name: b.name,
    units, unitMax: Math.max(DEFAULT_UNITS, ...units),
  };
}

// 화면 입력 → 서버로 보낼 값. 빠진 칸이 있으면 오류를 던집니다.
export function siteInput(f: SiteForm): Partial<BookInput> {
  const need = (v: string, msg: string) => { if (!v.trim()) throw new Error(msg); };
  const units = f.material === '교과서' || f.material === 'EBS 부교재' ? [...f.units].sort((a, b) => a - b) : [];
  if (f.material === '모의고사') {
    need(f.source, '사이트를 입력해 주세요.');
    return { level: '고등', grade: f.grade, publisher: '모의고사', year: f.year, month: f.month, source: f.source.trim(), type: f.type, range: '', units };
  }
  if (f.material === 'EBS 부교재') {
    need(f.title, '부교재 이름을 입력해 주세요.'); need(f.source, '사이트를 입력해 주세요.');
    return { level: '고등', grade: f.grade, publisher: 'EBS', year: null, month: null, source: f.source.trim(), type: f.type, range: f.title.trim(), units };
  }
  if (f.material === '교과서') {
    need(f.publisher, '교과서 출판사를 입력해 주세요.'); need(f.author, '저자 성을 입력해 주세요.'); need(f.source, '사이트를 입력해 주세요.');
    return { level: f.level, grade: f.grade, publisher: `${f.publisher.trim()}(${f.author.trim()})`, year: null, month: null, source: f.source.trim(), type: f.type, range: f.detail.trim(), units };
  }
  need(f.name, '교재 이름을 입력해 주세요.');
  return { name: f.name.trim(), level: f.level, grade: f.grade, publisher: '', year: null, month: null, source: f.source.trim(), type: f.type, range: '', units: [] };
}

// 등록 화면 미리보기
export const previewName = (f: SiteForm): string => {
  if (f.material === '기타') return f.name.trim();
  try {
    const i = siteInput(f) as BookInput;
    return siteName({ source: i.source ?? '', level: i.level ?? '', grade: i.grade ?? 0, publisher: i.publisher ?? '', year: i.year ?? null, month: i.month ?? null, range: i.range ?? '', type: i.type });
  } catch { return ''; }
};
export const titleOf = (b: Book) => bookTitle(b);
