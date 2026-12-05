import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { studentsApi } from '../services/studentsApi';
import { GRADES, PHONE_RE, fmtPhone } from '../lib/student';
import ChipEditor from './ChipEditor';
import { messageOf } from '../utils/errorMessage';
import type { Level, Partner, PayMethod, Student } from '../types/domain';

const LEVEL_OPTIONS: [Level, string][] = [['', '아직 정하지 않음'], ['hi', 'high'], ['mid', 'mid'], ['low', 'low']];
const METHODS: PayMethod[] = ['결제선생', '현장결제', '계좌이체'];

// 학생 정보 수정(원장·실장). 반 배정은 시간표에서 다루므로 여기서는 고치지 않습니다.
export default function StudentEditForm({ s, onCancel, onSaved }: { s: Student; onCancel: () => void; onSaved: (next: Student) => void }) {
  const queryClient = useQueryClient();
  const all = useQuery({ queryKey: ['students'], queryFn: () => studentsApi.list() });
  const thisYear = new Date().getFullYear();
  const [f, setF] = useState({
    name: s.name, school: s.school, grade: s.grade, birthYear: String(s.birthYear ?? thisYear - 13),
    studentPhone: s.studentPhone, parentPhone: s.parentPhone, level: s.level, partner: s.partner,
    payMethod: (s.payMethod ?? '현장결제') as PayMethod, payTel: s.payTel ?? '',
  });
  const [family, setFamily] = useState<string[]>(s.family);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const schools = [...new Set((all.data ?? []).map((x) => x.school))];
  const bad = (id: string) => (error?.field === id ? true : undefined);

  const save = useMutation({
    mutationFn: () => studentsApi.update(s.id, {
      name: f.name.trim(), school: f.school.trim(), grade: f.grade, birthYear: Number(f.birthYear),
      studentPhone: f.studentPhone, parentPhone: f.parentPhone, level: f.level, partner: f.partner, family,
      payMethod: f.payMethod, payTel: f.payMethod === '결제선생' ? f.payTel : '',
    }),
    onSuccess: async (next) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['students'] }),
        queryClient.invalidateQueries({ queryKey: ['student', s.id] }),
      ]);
      toast.success(`${next.name} 학생 정보를 저장했어요.`);
      onSaved(next);
    },
    onError: (e) => setError({ field: '', message: messageOf(e) }),
  });

  // 퇴원 처리: 목록·시간표에서 빠지고 기록은 남습니다. '퇴원생'에서 재원 복귀로 되돌릴 수 있습니다.
  const [askLeave, setAskLeave] = useState(false);
  const [leftOn, setLeftOn] = useState(() => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10));
  const leave = useMutation({
    mutationFn: () => studentsApi.update(s.id, { isActive: false, leftOn }),
    onSuccess: async (next) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['students'] }),
        queryClient.invalidateQueries({ queryKey: ['student', s.id] }),
      ]);
      toast.success(`${next.name} 학생을 퇴원 처리했어요. 학생 목록의 '퇴원생'에서 볼 수 있어요.`);
      onSaved(next);
    },
    onError: (e) => setError({ field: '', message: messageOf(e) }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = f.name.trim(), school = f.school.trim();
    const fail = (field: string, message: string) => setError({ field, message });
    if (!name) return fail('e-name', '이름을 입력해 주세요.');
    if (all.data?.some((x) => x.id !== s.id && x.name === name && x.school === school)) return fail('e-name', '같은 학교에 같은 이름의 학생이 이미 있어요. 구분 글자를 붙여 주세요.');
    if (!school) return fail('e-school', '학교를 입력해 주세요.');
    if (!PHONE_RE.test(f.parentPhone)) return fail('e-pp', '학부모 전화를 010-0000-0000 형식으로 입력해 주세요.');
    if (f.studentPhone && !PHONE_RE.test(f.studentPhone)) return fail('e-sp', '학생 전화 형식을 확인해 주세요.');
    if (f.payMethod === '결제선생' && f.payTel && !PHONE_RE.test(f.payTel)) return fail('e-tel', '결제선생 번호 형식을 확인해 주세요.');
    setError(null);
    save.mutate();
  };

  return <form className="stuedit" noValidate onSubmit={submit}><div className="fields">
    <div className="two">
      <div className="fld"><label htmlFor="e-name">이름 <span className="req">*</span></label>
        <input className="in" id="e-name" type="text" maxLength={10} autoComplete="off" autoFocus aria-invalid={bad('e-name')} value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
      <div className="fld"><label htmlFor="e-birth">출생 연도</label>
        <select className="in" id="e-birth" value={f.birthYear} onChange={(e) => set('birthYear', e.target.value)}>
          {Array.from({ length: 15 }, (_, i) => thisYear - 4 - i).map((y) => <option key={y} value={y}>{y}년생</option>)}</select></div>
    </div>
    <div className="two">
      <div className="fld"><label htmlFor="e-school">학교 <span className="req">*</span></label>
        <input className="in" id="e-school" type="text" list="e-schools" maxLength={12} aria-invalid={bad('e-school')} value={f.school} onChange={(e) => set('school', e.target.value)} />
        <datalist id="e-schools">{schools.map((x) => <option key={x} value={x} />)}</datalist></div>
      <div className="fld"><label htmlFor="e-grade">학년</label>
        <select className="in" id="e-grade" value={f.grade} onChange={(e) => set('grade', e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select></div>
    </div>
    <div className="two">
      <div className="fld"><label htmlFor="e-sp">학생 전화</label>
        <input className="in" id="e-sp" type="text" inputMode="numeric" maxLength={13} placeholder="010-0000-0000" aria-invalid={bad('e-sp')} value={f.studentPhone} onChange={(e) => set('studentPhone', fmtPhone(e.target.value))} /></div>
      <div className="fld"><label htmlFor="e-pp">학부모 전화 <span className="req">*</span></label>
        <input className="in" id="e-pp" type="text" inputMode="numeric" maxLength={13} placeholder="010-0000-0000" aria-invalid={bad('e-pp')} value={f.parentPhone} onChange={(e) => set('parentPhone', fmtPhone(e.target.value))} /></div>
    </div>
    <div className="two">
      <div className="fld"><label htmlFor="e-lv">수준</label>
        <select className="in" id="e-lv" value={f.level} onChange={(e) => set('level', e.target.value as Level)}>{LEVEL_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
      <div className="fld"><label htmlFor="e-partner">제휴</label>
        <select className="in" id="e-partner" value={f.partner} onChange={(e) => set('partner', e.target.value as Partner)}>
          <option value="">없음</option><option>싹수학</option><option>형제자매</option></select></div>
    </div>
    <div className="fld"><label>가족 정보</label>
      <ChipEditor items={family} onChange={setFamily} placeholder="이름 관계" />
      <p className="hint">다니는 형제자매를 "이름 관계"로 적어요. (예: 김하나 동생)</p></div>
    <div className="two">
      <div className="fld"><label htmlFor="e-method">결제수단</label>
        <select className="in" id="e-method" value={f.payMethod} onChange={(e) => set('payMethod', e.target.value as PayMethod)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
      {f.payMethod === '결제선생' && <div className="fld"><label htmlFor="e-tel">결제선생 번호</label>
        <input className="in" id="e-tel" type="text" inputMode="numeric" maxLength={13} placeholder="청구서 받는 번호" aria-invalid={bad('e-tel')} value={f.payTel} onChange={(e) => set('payTel', fmtPhone(e.target.value))} /></div>}
    </div>
    <p className="note" style={{ margin: 0 }}>반(요일)은 시간표에서 옮길 수 있게 만들 예정이에요.</p>
  </div>
  <div className="savebar">
    <button className="btn" type="submit" disabled={save.isPending}>{save.isPending ? '저장하는 중...' : '저장'}</button>
    <button className="btn ghost" type="button" onClick={onCancel}>취소</button>
    {error && <span className="hintd" role="alert" style={{ color: 'var(--red)' }}>{error.message}</span>}
    <button className="btn danger sm wdbtn" type="button" aria-expanded={askLeave} aria-controls="wdBox" onClick={() => setAskLeave(true)}>퇴원 처리</button>
  </div>
  {askLeave && <div className="wdbox" id="wdBox" role="group" aria-labelledby="wd-t">
    <p id="wd-t"><b>{s.name}</b> 학생을 퇴원 처리할까요?</p>
    <p className="hint">학생 목록·시간표에서 빠지고, 앞으로 저장되는 월별 기록에도 들어가지 않아요. 이미 저장된 달의 명단과 결제 내역은 그대로 남고, 학생 목록의 '퇴원생'에서 언제든 되돌릴 수 있어요.</p>
    <div className="wdrow"><label htmlFor="wd-date">퇴원일</label>
      <input className="in" id="wd-date" type="date" value={leftOn} onChange={(e) => setLeftOn(e.target.value)} />
      <button className="btn danger" type="button" autoFocus disabled={leave.isPending || !leftOn} onClick={() => leave.mutate()}>{leave.isPending ? '처리하는 중...' : '퇴원 처리하기'}</button>
      <button className="btn ghost" type="button" onClick={() => setAskLeave(false)}>취소</button></div>
  </div>}</form>;
}
