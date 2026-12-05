import { LEVEL_NAME } from './student';
import type { SnapshotClass, SnapshotStudent } from '../types/domain';

const BOM = String.fromCharCode(0xfeff);
const classText = (c: SnapshotClass) => [c.days, c.startTime, c.room].filter(Boolean).join(' ') + (c.teachers.length ? ` (${c.teachers.join('·')})` : '');
export { classText };

// 엑셀에서 열 수 있게 BOM을 붙이고, 수식으로 읽힐 수 있는 값(=,+,-,@로 시작)은 앞에 '를 붙입니다.
const csvCell = (v: string | number | null) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s) && !/^010-/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
export function toCsv(rows: SnapshotStudent[]): string {
  const head = ['이름', '학교', '학년', '출생연도', '반', '등원 요일', '학생 전화', '학부모 전화', '제휴', '가족', '결제수단', '결제선생 번호', '수준'];
  const body = rows.map((s) => [s.name, s.school, s.grade, s.birthYear, s.classes.map(classText).join(' / '), s.attendDays, s.studentPhone, s.parentPhone,
    s.partner, s.family.join(', '), s.payMethod, s.payTel, s.level ? LEVEL_NAME[s.level] : ''].map(csvCell).join(','));
  return `${BOM}${[head.map(csvCell).join(','), ...body].join('\r\n')}\r\n`;
}
// 임의의 표(첫 줄은 머리글)를 엑셀에서 열 수 있는 CSV로 만듭니다.
export const toCsvRows = (rows: (string | number | null)[][]) => `${BOM}${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
export function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

