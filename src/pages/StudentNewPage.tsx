import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { studentsApi } from '../services/studentsApi';
import { classesApi } from '../services/classesApi';
import { timetableApi } from '../services/timetableApi';
import { DAYS7, GRADES, PHONE_RE, daysLabel, fmtPhone } from '../lib/student';
import ChipEditor from '../components/ChipEditor';
import { messageOf } from '../utils/errorMessage';
import type { Level, Partner, PayMethod, StudentInput } from '../types/domain';

const LEVEL_OPTIONS: [Level, string][] = [['', '아직 정하지 않음'], ['hi', 'high'], ['mid', 'mid'], ['low', 'low']];
const METHODS: PayMethod[] = ['결제선생', '현장결제', '계좌이체'];

export default function StudentNewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const students = useQuery({ queryKey: ['students'], queryFn: () => studentsApi.list() });
  const classes = useQuery({ queryKey: ['classes'], queryFn: classesApi.list });
  const thisYear = new Date().getFullYear();

  const [f, setF] = useState({
    name: '', birthYear: String(thisYear - 13), school: '', grade: '중1', studentPhone: '', parentPhone: '',
    level: '' as Level, partner: '' as Partner, payMethod: '현장결제' as PayMethod, payTel: '',
  });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [classId, setClassId] = useState('');
  const [rowId, setRowId] = useState('');
  const tt = useQuery({ queryKey: ['timetable'], queryFn: timetableApi.get });
  const [family, setFamily] = useState<string[]>([]);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const days = daysLabel(picked);
  // 고른 반을 덮는 시간 줄(합친 칸도 포함)
  const rowsOfClass = useMemo(() => {
    const g = tt.data?.groups.find((x) => x.days === days);
    const at = g?.columns.findIndex((c) => c.classId === Number(classId)) ?? -1;
    if (!g || at < 0) return [];
    return g.rows.filter((r) => r.cells.some((c) => { const a = g.columns.findIndex((x) => x.classId === c.classId); return !c.same && a <= at && at < a + c.span; }));
  }, [tt.data, days, classId]);
  const sameDays = useMemo(() => (classes.data ?? []).filter((c) => c.days === days), [classes.data, days]);
  const schools = useMemo(() => [...new Set((students.data ?? []).map((s) => s.school))], [students.data]);

  const create = useMutation({
    mutationFn: (input: StudentInput) => studentsApi.create(input),
    onSuccess: async (student) => {
      await queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success(`${student.name} 학생을 등록했어요.`);
      navigate('/students/list');
    },
    onError: (e) => setError({ field: '', message: messageOf(e) }),
  });

  const toggleDay = (d: string) => {
    const next = new Set(picked);
    if (!next.delete(d)) next.add(d);
    setPicked(next);
    setClassId('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = f.name.trim(), school = f.school.trim();
    const bad = (field: string, message: string) => setError({ field, message });
    if (!name) return bad('n-name', '이름을 입력해 주세요.');
    if (students.data?.some((s) => s.name === name && s.school === school)) return bad('n-name', '같은 학교에 같은 이름의 학생이 이미 있어요. 구분 글자를 붙여 주세요.');
    if (!school) return bad('n-school', '학교를 입력해 주세요.');
    if (!PHONE_RE.test(f.parentPhone)) return bad('n-pp', '학부모 전화를 010-0000-0000 형식으로 입력해 주세요.');
    if (f.studentPhone && !PHONE_RE.test(f.studentPhone)) return bad('n-sp', '전화번호 형식을 확인해 주세요.');
    if (f.payMethod === '결제선생' && f.payTel && !PHONE_RE.test(f.payTel)) return bad('n-tel', '전화번호 형식을 확인해 주세요.');
    setError(null);
    create.mutate({
      name, school, grade: f.grade, birthYear: Number(f.birthYear), studentPhone: f.studentPhone, parentPhone: f.parentPhone,
      attendDays: days, partner: f.partner, family, level: f.level, payMethod: f.payMethod,
      payTel: f.payMethod === '결제선생' ? f.payTel : '', ...(classId ? { classId: Number(classId), ...(rowId ? { rowId: Number(rowId) } : {}) } : {}),
    });
  };
  const bad = (id: string) => (error?.field === id ? true : undefined);

  return <form className="stack" noValidate onSubmit={submit}>
    <section className="card"><h2>기본 정보</h2><div className="fields">
      <div className="two">
        <div className="fld"><label htmlFor="n-name">이름 <span className="req">*</span></label>
          <input className="in" id="n-name" type="text" maxLength={10} autoComplete="off" aria-invalid={bad('n-name')} value={f.name} onChange={(e) => set('name', e.target.value)} />
          <p className="hint">같은 이름이 있으면 구분 글자를 붙여 주세요. (예: 김하나B)</p></div>
        <div className="fld"><label htmlFor="n-birth">출생 연도 <span className="req">*</span></label>
          <select className="in" id="n-birth" value={f.birthYear} onChange={(e) => set('birthYear', e.target.value)}>
            {Array.from({ length: 15 }, (_, i) => thisYear - 4 - i).map((y) => <option key={y} value={y}>{y}년생</option>)}</select></div>
      </div>
      <div className="two">
        <div className="fld"><label htmlFor="n-school">학교 <span className="req">*</span></label>
          <input className="in" id="n-school" type="text" list="n-schools" maxLength={12} placeholder="예) 산남중" aria-invalid={bad('n-school')} value={f.school} onChange={(e) => set('school', e.target.value)} />
          <datalist id="n-schools">{schools.map((s) => <option key={s} value={s} />)}</datalist></div>
        <div className="fld"><label htmlFor="n-grade">학년 <span className="req">*</span></label>
          <select className="in" id="n-grade" value={f.grade} onChange={(e) => set('grade', e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select></div>
      </div>
      <div className="two">
        <div className="fld"><label htmlFor="n-sp">학생 전화</label>
          <input className="in" id="n-sp" type="text" inputMode="numeric" maxLength={13} placeholder="010-0000-0000" aria-invalid={bad('n-sp')} value={f.studentPhone} onChange={(e) => set('studentPhone', fmtPhone(e.target.value))} /></div>
        <div className="fld"><label htmlFor="n-pp">학부모 전화 <span className="req">*</span></label>
          <input className="in" id="n-pp" type="text" inputMode="numeric" maxLength={13} placeholder="010-0000-0000" aria-invalid={bad('n-pp')} value={f.parentPhone} onChange={(e) => set('parentPhone', fmtPhone(e.target.value))} /></div>
      </div>
      <div className="fld"><label htmlFor="n-lv">수준</label>
        <select className="in" id="n-lv" value={f.level} onChange={(e) => set('level', e.target.value as Level)}>{LEVEL_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <p className="hint">이름 색으로 보이고, 모든 계정에서 볼 수 있어요.</p></div>
    </div></section>

    <section className="card"><h2>반 배치</h2><p className="cd">요일을 고르면 같은 요일의 반을 고를 수 있어요. 나중에 정해도 돼요.</p><div className="fields">
      <div className="fld"><label id="n-days-l">요일</label>
        <div className="daypick" role="group" aria-labelledby="n-days-l">
          {DAYS7.map((d) => <button key={d} type="button" className="dp" aria-pressed={picked.has(d)} onClick={() => toggleDay(d)}>{d}</button>)}</div>
        <p className="hint">{!days ? '요일을 고르지 않으면 반 미정으로 등록돼요.'
          : sameDays.length ? `${days} 반 ${sameDays.length}개 중에 골라 주세요. 고르지 않으면 요일만 기록돼요.`
            : `${days} 반은 아직 시간표에 없어서, 학생 목록의 반 칸에 '${days}'만 적혀요.`}</p></div>
      {sameDays.length > 0 && <div className="fld"><label htmlFor="n-class">반</label>
        <select className="in" id="n-class" value={classId} onChange={(e) => { setClassId(e.target.value); setRowId(''); }}>
          <option value="">나중에 정할게요</option>
          {sameDays.map((c) => <option key={c.id} value={c.id}>{[c.teachers.map((t) => t.name).join(' & '), c.room].filter(Boolean).join(' · ') || c.name}</option>)}</select></div>}
      {classId && rowsOfClass.length > 0 && <div className="fld"><label htmlFor="n-row">시간</label>
        <select className="in" id="n-row" value={rowId} onChange={(e) => setRowId(e.target.value)}>
          <option value="">첫 시간 줄</option>{rowsOfClass.map((r) => <option key={r.id} value={r.id}>{r.label || '고등부 시간'}</option>)}</select></div>}
    </div></section>

    <section className="card"><h2>제휴 · 가족</h2><div className="fields">
      <div className="fld"><label htmlFor="n-partner">제휴</label>
        <select className="in" id="n-partner" value={f.partner} onChange={(e) => set('partner', e.target.value as Partner)}>
          <option value="">없음</option><option>싹수학</option><option>형제자매</option></select>
        <p className="hint">제휴(싹수학)는 초등을 빼고 교육비가 5% 빠져요.</p></div>
      <div className="fld"><label>가족 정보</label>
        <ChipEditor items={family} onChange={setFamily} placeholder="이름 관계" />
        <p className="hint">다니는 형제자매를 "이름 관계"로 적어요. (예: 김하나 동생)</p></div>
    </div></section>

    <section className="card"><h2>결제</h2><div className="fields"><div className="two">
      <div className="fld"><label htmlFor="n-method">결제수단</label>
        <select className="in" id="n-method" value={f.payMethod} onChange={(e) => set('payMethod', e.target.value as PayMethod)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
      {f.payMethod === '결제선생' && <div className="fld"><label htmlFor="n-tel">결제선생 번호</label>
        <input className="in" id="n-tel" type="text" inputMode="numeric" maxLength={13} placeholder="청구서 받는 번호" aria-invalid={bad('n-tel')} value={f.payTel} onChange={(e) => set('payTel', fmtPhone(e.target.value))} /></div>}
    </div></div></section>

    <div className="savebar">
      <button className="btn" type="submit" disabled={create.isPending}>{create.isPending ? '등록하는 중...' : '학생 등록'}</button>
      <Link className="btn ghost" to="/students/list">취소</Link>
      {error && <span className="hintd" role="alert" style={{ color: 'var(--red)' }}>{error.message}</span>}
    </div>
  </form>;
}
