import { LEVEL_NAME } from './student';
import { toCsvRows } from './csv';
import type { Book, ExamRow, Student, Timetable } from '../types/domain';

// 설정 > 데이터 관리에서 내려받는 표들. 엑셀에서 바로 열 수 있는 CSV입니다.
export const studentsCsv = (rows: Student[]) => toCsvRows([
  ['반', '이름', '출생연도', '학교', '학년', '학생 전화', '학부모 전화', '제휴', '가족', '결제수단', '결제선생 번호', '수준', '재원'],
  ...rows.map((s) => [s.attendDays, s.name, s.birthYear, s.school, s.grade, s.studentPhone, s.parentPhone, s.partner, s.family.join(' / '),
    s.payMethod ?? '', s.payTel ?? '', s.level ? LEVEL_NAME[s.level] : '', s.isActive ? '재원' : `퇴원 ${s.leftOn ?? ''}`]),
]);

export function timetableCsv(tt: Timetable) {
  const out: (string | number | null)[][] = [['요일', '시간', '선생님', '교실', '학생', '제휴', '비고']];
  for (const g of tt.groups) for (const r of g.rows) {
    let pos = 0;
    for (const c of r.cells) {
      const cols = g.columns.slice(pos, pos + (c.span || 1));
      const who = cols.map((x) => x.teachers.map((t) => t.name).join('·')).join(' & '), room = cols.map((x) => x.room).join(' / ');
      if (c.same) out.push([g.days, r.label, who, room, '〃', '', '위와 같음']);
      c.students.forEach((s) => out.push([g.days, r.label, who, room, s.name, s.partner, s.tag === 'ta' ? 'TA' : s.tag]));
      pos += c.span || 1;
    }
  }
  return toCsvRows(out);
}

export const booksCsv = (rows: Book[]) => toCsvRows([
  ['이름', '구분', '사이트·출처', '출판사', '유형', '학교급', '학년', '범위', '연도', '월', '종이(권)', 'PDF', '자료 위치', '위치 메모', '메모'],
  ...rows.map((b) => [b.name, b.kind, b.source, b.publisher, b.type, b.level, b.grade || '', b.range, b.year ?? '', b.month ?? '', b.paperCount, b.hasPdf ? 'O' : 'X', (b.locations ?? []).join('·'), b.locationNote ?? '', b.memo]),
]);

export const examRosterCsv = (rows: ExamRow[]) => toCsvRows([
  ['학교', '학년', '학생', '종류', '교재', '배부'],
  ...rows.map((r) => [r.school, r.grade, r.name, r.category, r.label, r.done ? 'O' : 'X']),
]);
