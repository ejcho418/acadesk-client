import { DAYS7, GRADES, fmtPhone, PHONE_RE } from './student';
import type { Level, Partner, PayMethod, StudentInput } from '../types/domain';

// 엑셀·CSV 한 줄을 학생 한 명으로 바꾸는 규칙입니다. 화면과 시험이 같은 규칙을 씁니다.
export const IMPORT_COLS: [string, string[]][] = [
  ['이름', ['이름', '성명', '학생']], ['출생연도', ['출생', '생년', '생일']], ['학교', ['학교']], ['학년', ['학년']],
  ['학생전화', ['학생전화', '학생연락처', '학생번호']], ['학부모전화', ['학부모', '보호자', '어머니', '부모']],
  ['제휴', ['제휴']], ['결제수단', ['결제수단', '결제방법']], ['결제선생번호', ['결제선생', '비고']], ['반', ['반', '요일']], ['수준', ['수준', '레벨', 'level']],
];
export const IMPORT_TEMPLATE: string[][] = [
  IMPORT_COLS.map((c) => c[0]),
  ['김하나', '2012', '산남중', '중2', '010-0000-0000', '010-0000-0000', '없음', '결제선생', '010-0000-0000', '월/수', 'mid'],
];

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  const t = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const normGrade = (v: string) => {
  const m = v.replace(/\s/g, '').match(/^(초|중|고)[^\d]*(\d)/);
  const g = m ? `${m[1] ?? ''}${m[2] ?? ''}` : '';
  return GRADES.includes(g) ? g : '';
};
// 4자리(2012) 또는 2자리(12 → 2012)를 받습니다. 1990~2100 밖이면 읽지 못한 것으로 봅니다.
export const normBirth = (v: string): number | null => {
  const d = v.replace(/\D/g, '');
  const n = d.length === 4 ? Number(d) : d.length === 2 ? 2000 + Number(d) : NaN;
  return n >= 1990 && n <= 2100 ? n : null;
};
const normMethod = (v: string): PayMethod | '' => {
  const t = v.trim();
  return !t ? '현장결제' : /선생/.test(t) ? '결제선생' : /현장|현금|카드/.test(t) ? '현장결제' : /계좌|이체/.test(t) ? '계좌이체' : '';
};
const normPartner = (v: string): Partner => {
  const t = v.trim();
  return !t || /^(x|없음|-|무)$/i.test(t) ? '' : /형제|자매/.test(t) ? '형제자매' : '싹수학';
};
const normLevel = (v: string): Level => {
  const t = v.trim().toLowerCase();
  return /^(h|상)/.test(t) ? 'hi' : /^(m|중)/.test(t) ? 'mid' : /^(l|하)/.test(t) ? 'low' : '';
};
const dayNorm = (t: string) => DAYS7.filter((d) => t.includes(d)).join('/');

export interface ImportItem { line: number; input: StudentInput; errs: string[]; warns: string[] }
export type ImportResult = { err: string } | { items: ImportItem[] };

// existing: 이미 등록된 학생 이름
export function analyzeRows(rows: string[][], existing: Set<string>): ImportResult {
  if (rows.length < 2) return { err: '읽을 수 있는 줄이 없어요. 첫 줄은 제목, 둘째 줄부터 학생이에요.' };
  const head = (rows[0] ?? []).map((x) => String(x ?? '').replace(/\s/g, ''));
  const idx: Record<string, number> = {};
  for (const [k, al] of IMPORT_COLS) {
    const i = head.findIndex((h, at) => h && !Object.values(idx).includes(at) && al.some((a) => h.includes(a.replace(/\s/g, ''))));
    if (i >= 0) idx[k] = i;
  }
  const miss = ['이름', '학교', '학년', '학부모전화'].filter((k) => idx[k] === undefined);
  if (miss.length) return { err: `필요한 열을 찾지 못했어요: ${miss.join(', ')}. 첫 줄에 제목이 있는지 확인해 주세요.` };
  const seen = new Set<string>();
  const items = rows.slice(1).map((r, n): ImportItem => {
    const g = (k: string) => (idx[k] === undefined ? '' : String(r[idx[k]] ?? '').trim());
    const name = g('이름'), school = g('학교'), grade = normGrade(g('학년'));
    const pp = fmtPhone(g('학부모전화')), sp = g('학생전화') ? fmtPhone(g('학생전화')) : '';
    const method = normMethod(g('결제수단')), payTel = g('결제선생번호') ? fmtPhone(g('결제선생번호')) : '';
    const birth = g('출생연도') ? normBirth(g('출생연도')) : null;
    const dayRaw = g('반'), days = dayNorm(dayRaw);
    const errs: string[] = [], warns: string[] = [];
    if (!name) errs.push('이름 없음');
    else if (name.length > 10) errs.push('이름이 너무 길어요');
    else if (existing.has(name)) errs.push('이미 있는 이름');
    else if (seen.has(name)) errs.push('파일 안에서 이름 중복');
    if (name) seen.add(name);
    if (!school) errs.push('학교 없음');
    if (!grade) errs.push('학년을 읽지 못함');
    if (!PHONE_RE.test(pp)) errs.push('학부모 전화 형식');
    if (sp && !PHONE_RE.test(sp)) errs.push('학생 전화 형식');
    if (!method) errs.push('결제수단을 읽지 못함');
    if (method === '결제선생' && payTel && !PHONE_RE.test(payTel)) errs.push('결제선생 번호 형식');
    if (!g('출생연도')) warns.push('출생연도 비어 있음');
    else if (birth === null) warns.push('출생연도를 읽지 못함');
    if (dayRaw && !days) warns.push('요일을 읽지 못함(반 미정)');
    return {
      line: n + 2, errs, warns,
      input: {
        name, school, grade, ...(birth ? { birthYear: birth } : {}), studentPhone: sp, parentPhone: pp, attendDays: days,
        partner: normPartner(g('제휴')), family: [], level: normLevel(g('수준')), payMethod: (method || '현장결제') as PayMethod,
        payTel: method === '결제선생' ? payTel : '',
      },
    };
  });
  return { items };
}
