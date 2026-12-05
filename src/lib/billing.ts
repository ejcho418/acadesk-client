import { addDays, parseYmd, ymd } from './date';
import type { Bill, PayKind, PayLine } from '../types/domain';

// 달(YYYY-MM)을 다루는 도구와 청구 계산·문구 만들기. 서버가 금액을 계산하고, 여기서는 보여 주는 쪽만 맡습니다.
export const monthOf = (d: Date) => ymd(d).slice(0, 7);
export const shiftM = (m: string, n: number) => { const [y = 0, mo = 1] = m.split('-').map(Number); return monthOf(new Date(y, mo - 1 + n, 1)); };
export const curM = () => monthOf(new Date());
export const billM = () => shiftM(curM(), 1);                                   // 청구하는 달(다음 달)
export const monthChoices = () => [1, 0, -1, -2, -3, -4].map((n) => shiftM(curM(), n));
export const mIdx = (m: string) => { const c = curM(); return (+m.slice(0, 4) - +c.slice(0, 4)) * 12 + (+m.slice(5) - +c.slice(5)); };
export const mLabel = (m: string) => `${m.slice(0, 4)}년 ${+m.slice(5)}월`;
export const mRel = (m: string) => (m === billM() ? ' (다음 달)' : m === curM() ? ' (이번 달)' : '');
export const METHODS = ['결제선생', '현장결제', '계좌이체'] as const;
export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
export const sumBy = <T,>(arr: T[], f: (x: T) => number) => arr.reduce((a, x) => a + f(x), 0);
export const KIND_NAME: Record<PayKind, string> = { edu: '교육비', book: '교재비', extra: '기타' };

// 청구서 발행일 = 매월 마지막 월요일. 납부 기한은 발행일 + 설정한 일수.
export const lastMonday = (y: number, m0: number) => { const d = new Date(y, m0 + 1, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
export const issueDate = (ym: string) => { const [y = 0, m = 1] = ym.split('-').map(Number); return ymd(lastMonday(y, m - 1)); };
export const isIssueDay = (ds: string) => { const m = ds.slice(0, 7); return [shiftM(m, -1), m].some((x) => issueDate(x) === ds); };
export const dueOf = (issue: string, days: number) => ymd(addDays(parseYmd(issue), days));
// 발행일(마지막 월요일) 전에는 이번 달 수납을 확인하고, 그날부터는 다음 달 청구를 봅니다.
export const defaultInvoiceMonth = () => (ymd(new Date()) >= issueDate(curM()) ? billM() : curM());

// 청구서 한 달치를 줄(교육비·교재비·기타 청구 한 건씩)로 풀어 냅니다. 서버의 /lines와 같은 규칙입니다.
export function billLines(bills: Bill[]): PayLine[] {
  const out: PayLine[] = [];
  for (const b of bills) {
    const who = { studentId: b.student.id, name: b.student.name, grade: b.student.grade, level: b.student.level, payMethod: b.student.payMethod, payTel: b.student.payTel, parentPhone: b.student.parentPhone, month: b.month };
    if (b.edu.amount > 0) out.push({ ...who, kind: 'edu', label: '', id: b.edu.id, amount: b.edu.amount, paid: b.edu.paid, paidOn: b.edu.paidOn, via: b.edu.via, discount: b.edu.discount, custom: b.edu.custom, items: [] });
    if (b.book.items.length) out.push({ ...who, kind: 'book', label: '', id: b.book.id, amount: b.book.total, paid: b.book.paid, paidOn: b.book.paidOn, via: b.book.via, discount: 0, custom: false, items: b.book.items.map((i) => ({ label: i.label, amount: i.amount })) });
    for (const x of b.extras) out.push({ ...who, kind: 'extra', label: x.label, id: x.id, amount: x.amount, paid: x.paid, paidOn: x.paid ? x.paidOn : null, via: '', discount: 0, custom: false, items: [] });
  }
  return out;
}

// 결제선생 문구: @익월@ 자리에 청구하는 달이, @교재목록@ 자리에 "교재명 : 금액원" 목록이 들어갑니다.
// 교재비 문구에 @교재목록@ 가 없으면 문구 끝에 빈 줄을 두고 목록을 붙입니다.
export const BOOK_LIST_TAG = '@교재목록@';
export function messageText(template: string, month: string, items: { label: string; amount: number }[] | null) {
  const head = template.replace(/@익월@/g, `${+month.slice(5)}월`);
  if (!items) return head.split(BOOK_LIST_TAG).join('').trimEnd();
  const list = items.map((x) => `${x.label} : ${x.amount.toLocaleString('ko-KR')}원`).join('\n');
  return head.includes(BOOK_LIST_TAG) ? head.split(BOOK_LIST_TAG).join(list) : `${head}\n\n${list}`;
}

// 수납 방식 라벨용 짧은 날짜 "12/3"
export const mdSlash = (d: string | null) => (d ? `${+d.slice(5, 7)}/${+d.slice(8)}` : '');
export const KIND_OPTIONS: ['all' | PayKind, string][] = [['all', '전체'], ['edu', '교육비'], ['book', '교재비'], ['extra', '기타 청구']];
export const EXTRA_PRESETS = ['특강비', '시험대비비', '모의고사비', '등록비', '입학금', '셔틀비', '기타'];
