export type Partner = '' | '싹수학' | '형제자매';
export type PayMethod = '결제선생' | '현장결제' | '계좌이체';
export type Level = '' | 'hi' | 'mid' | 'low';

export interface Student {
  id: number;
  name: string;
  school: string;
  grade: string;
  birthYear: number | null;
  studentPhone: string;
  parentPhone: string;
  attendDays: string;
  partner: Partner;
  family: string[];
  level: Level;
  isActive: boolean;
  leftOn: string | null;   // 퇴원일(재원 중이면 null)
  // 선생 계정에는 서버가 아예 내려보내지 않습니다.
  payMethod?: PayMethod;
  payTel?: string;
}
export interface StudentInput {
  name: string;
  school: string;
  grade: string;
  birthYear?: number | null;
  studentPhone?: string;
  parentPhone?: string;
  attendDays?: string;
  partner?: Partner;
  family?: string[];
  level?: Level;
  payMethod?: PayMethod;
  payTel?: string;
  classId?: number;
}
export interface TeacherRef { id: number; name: string; title: string }
export interface ClassItem {
  id: number;
  name: string;
  days: string;
  startTime: string;
  room: string;
  teachers: TeacherRef[];
  mine: boolean;         // 내가 맡은 반인지
  studentCount: number;  // 재원 중인 학생 수
}

export type ExamKind = '중간' | '기말';
export type RangeKind = '교과서' | '모의고사' | '부교재';
export interface ExamSchedule {
  id: number;
  school: string;
  grade: string;
  academicYear: number;
  semester: 1 | 2;
  examKind: ExamKind;
  startDate: string;
  endDate: string;
  englishDate: string | null;
  rangeText: string;   // 교과서 범위
  rangeMock: string;   // 모의고사 범위
  rangeSub: string;    // 부교재 범위
  updatedAt: string;
}
export interface ExamTerm { academicYear: number; semester: 1 | 2; examKind: ExamKind }
export interface ExamInput extends ExamTerm {
  school: string;
  grade: string;
  startDate: string;
  endDate: string;
  englishDate?: string | null;
  rangeText?: string;
  rangeMock?: string;
  rangeSub?: string;
}

export interface SnapshotSummary {
  month: string;
  takenAt: string;
  takenBy: string;
  source: 'manual' | 'auto';
  studentCount: number;
}
export interface SnapshotClass { id: number; name: string; days: string; startTime: string; room: string; teachers: string[] }
export interface SnapshotStudent {
  id: number;
  name: string;
  school: string;
  grade: string;
  birthYear: number | null;
  studentPhone: string;
  parentPhone: string;
  attendDays: string;
  partner: Partner;
  family: string[];
  level: Level;
  payMethod: PayMethod;
  payTel: string;
  classes: SnapshotClass[];
}
export interface Snapshot extends SnapshotSummary { students: SnapshotStudent[] }

// ── 교재·배부 ──
export type BookKind = '정규발행교재' | '사이트교재';
export type BookLevel = '' | '초등' | '중등' | '고등';
export interface Book {
  id: number;
  name: string;
  kind: BookKind;
  source: string;        // 사이트 이름(사이트교재) 또는 발행처(정규발행교재)
  publisher: string;     // 출판사(교과서 출판사, 모의고사, EBS 올림포스 …)
  type: string;
  level: BookLevel;
  grade: number;         // 0 = 학년 구분 없음
  range: string;
  year: number | null;
  month: number | null;
  paperCount: number;
  hasPdf: boolean;
  memo: string;
  units: number[];       // 파일이 있는 과(교과서)·강(EBS) 번호
  locations: string[];   // 자료가 있는 곳(마이박스 개인·공유·로컬 하드)
  locationNote: string;  // 폴더 경로 메모
  series: string;
  term: 1 | 2 | null;
  price?: number;        // 선생 계정에는 내려오지 않습니다.
  isActive: boolean;
  updatedAt: string;
}
export interface BookInput {
  kind: BookKind;
  name?: string;
  source?: string;
  publisher?: string;
  type?: string;
  level?: BookLevel;
  grade?: number;
  range?: string;
  year?: number | null;
  month?: number | null;
  paperCount?: number;
  hasPdf?: boolean;
  memo?: string;
  units?: number[];
  locations?: string[];
  locationNote?: string;
  series?: string;
  term?: 1 | 2 | null;
  price?: number | null;
}
export interface BookBrief { id: number; name: string; series: string; type: string; kind: BookKind; source: string; publisher: string }
export interface ClassBook extends BookBrief { position: number }
// 일반 수업 교재 배부: 학생마다 받아야 할 교재(done = 받음)
export interface RegularHandouts {
  students: { id: number; name: string; school: string; grade: string; level: Level }[];
  books: BookBrief[];
  items: { studentId: number; bookId: number; done: boolean }[];
}
export interface ExamRow {
  studentId: number;
  name: string;
  school: string;
  grade: string;
  isActive: boolean;
  level: Level;
  category: string;
  rangeKind: RangeKind;  // 교과서 · 모의고사 · 부교재 중 어느 시험범위용 교재인지
  done: boolean;
  book: BookBrief;
  label: string;         // 칸에 적는 이름(통합본이면 시리즈 이름)
}
export interface ExamRoster { term: string | null; terms: string[]; rows: ExamRow[] }
export interface ExamStatus {
  term: string | null;
  terms: string[];
  books: { bookId: number; students: { studentId: number; name: string; school: string; level: Level; done: boolean }[] }[];
}
export interface StudentMaterials {
  regular: { done: boolean; book: { id: number; name: string } }[];
  exam: { term: string; category: string; rangeKind: RangeKind; done: boolean; book: { id: number; name: string } }[];
}

// 시간표: 요일 묶음 → 세로 칸(반) · 시간 줄 → 칸(옆 반과 합칠 수 있음, 〃 위와 같음)
export interface TtStudent { id: number; name: string; school: string; grade: string; level: Level; partner: Partner; tag: string }
export interface TtCell { id: number; classId: number; span: number; same: boolean; students: TtStudent[] }
export interface TtRow { id: number; label: string; position: number; cells: TtCell[] }
export interface TtColumn { classId: number; name: string; room: string; position: number; teachers: TeacherRef[]; mine: boolean }
export interface TtGroup { days: string; columns: TtColumn[]; rows: TtRow[] }
export interface Timetable { groups: TtGroup[]; hasBaseline: boolean }
export interface TeacherItem { id: number; name: string; title: string; isActive: boolean; profileId?: string | null }

// 진도 입력
export interface ProgressEntry { att: '' | '지각' | '결석'; book: string; range: string; hw: string; memo: string }
export interface ProgressStudent { id: number; name: string; school: string; grade: string; level: Level; record: ProgressEntry; prev: { date: string; book: string; range: string } | null }
export interface ProgressSession {
  classId: number; rowId: number; days: string; room: string; teachers: TeacherRef[]; mine: boolean;
  first: string; saved: boolean; savedAt: string | null; students: ProgressStudent[];
}
export interface ProgressHistory extends ProgressEntry { date: string; classId: number; days: string; room: string }

// ── 결제 ──
export interface PayStudent {
  id: number; name: string; school: string; grade: string; level: Level; partner: Partner; isActive: boolean;
  payMethod: PayMethod; payTel: string; parentPhone: string;
}
export interface BillEdu { id: number | null; amount: number; base: number; discount: number; custom: boolean; note: string; paid: boolean; paidOn: string | null; via: string; sent: boolean }
export interface BillBookItem { id: number; label: string; amount: number; bookId: number | null }
export interface BillBook { id: number | null; items: BillBookItem[]; total: number; paid: boolean; paidOn: string | null; via: string; sent: boolean }
export interface BillExtra { id: number; label: string; amount: number; paid: boolean; paidOn: string | null }
export interface Bill { student: PayStudent; month: string; edu: BillEdu; book: BillBook; extras: BillExtra[] }
export type PayKind = 'edu' | 'book' | 'extra';
export interface PayLine {
  studentId: number; name: string; grade: string; level: Level; payMethod: PayMethod; payTel: string; parentPhone: string;
  month: string; kind: PayKind; label: string; id: number | null; amount: number; paid: boolean; paidOn: string | null;
  via: string; discount: number; custom: boolean; items: { label: string; amount: number }[];
}
export type TuitionGroup = '초등' | '중1·중2' | '중3' | '고등';
export interface PaySettings {
  tuition: Record<TuitionGroup, number>; discountRate: number; dueDays: number; payMethods: string[]; billingStart: string;
  templates: { edu: string; book: string };
  defaults: { tuition: Record<TuitionGroup, number>; templates: { edu: string; book: string } };
}
export interface BookCandidate { label: string; bookId: number; done: boolean; price: number | null }
export interface BookCandidates { candidates: BookCandidate[]; suggest: { label: string; bookId: number; price: number | null }[]; remembered: Record<string, number> }
export interface InvoiceSaveInput {
  eduAmount?: number | null; eduNote?: string; eduPaid?: boolean; eduPaidOn?: string;
  extras?: { id?: number; label: string; amount: number; paid: boolean; paidOn?: string }[];
}

// ── 학원 설정 ──
export interface Academy {
  name: string; tel: string; biz: string; addr: string; logo: string;
  academicYear: number; termMonth: 3 | 9;
  rooms: string[]; daySets: string[]; slots: string[];
  bookSites: string[]; bookPublishers: string[]; bookTypes: string[];
}
export interface PromoteRow { id: number; name: string; school: string; grade: string; to: string }
export interface PromotePreview { year: number; rows: PromoteRow[]; graduating: number }
