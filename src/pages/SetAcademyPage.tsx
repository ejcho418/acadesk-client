import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import Modal from '../components/Modal';
import Tip from '../components/Tip';
import { useAcademy } from '../hooks/useAcademy';
import { academyApi } from '../services/academyApi';
import { download, toCsvRows } from '../lib/csv';
import { fmtPhone } from '../lib/student';
import { messageOf } from '../utils/errorMessage';

// 이미지를 높이 128px 이하로 줄여 PNG 글자열로 바꿉니다(서버는 400KB까지 받습니다).
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('이미지를 읽을 수 없어요.')); i.src = url; });
    const k = Math.min(1, 128 / img.height, 512 / img.width);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}

// 설정 > 학원 정보: 학원 이름·연락처·주소·로고, 학년도, 학년 올리기
export default function SetAcademyPage() {
  const qc = useQueryClient();
  const q = useAcademy();
  const [f, setF] = useState({ name: '', tel: '', biz: '', addr: '', logo: '', year: 2026, term: 3 });
  const [err, setErr] = useState('');
  const [promote, setPromote] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const a = q.data;
  useEffect(() => { if (a) setF({ name: a.name, tel: a.tel, biz: a.biz, addr: a.addr, logo: a.logo, year: a.academicYear, term: a.termMonth }); }, [a]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const save = useMutation({
    mutationFn: () => academyApi.update({ name: f.name.trim(), tel: f.tel, biz: f.biz, addr: f.addr.trim(), logo: f.logo, academicYear: f.year, termMonth: f.term as 3 | 9 }),
    onSuccess: async () => { setErr(''); await qc.invalidateQueries({ queryKey: ['academy'] }); toast.success('학원 정보를 저장했어요.'); },
    onError: (e) => setErr(messageOf(e)),
  });
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const x = e.target.files?.[0]; e.target.value = '';
    if (!x) return;
    try { set('logo', await shrink(x)); } catch (er) { setErr(messageOf(er)); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); setErr(''); save.mutate(); };
  if (q.isLoading) return <p className="empty">불러오는 중...</p>;
  if (q.isError) return <p className="empty" role="alert">{messageOf(q.error)}</p>;
  return <form className="stack" onSubmit={submit} noValidate>
    <section className="card"><h2>학원 정보<Tip label="학원 정보">학원 이름·로고는 청구서와 안내문에 쓰여요.</Tip></h2><div className="fields">
      <div className="fld"><label htmlFor="a-name">학원 이름</label><input className="in" id="a-name" maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
      <div className="two"><div className="fld"><label htmlFor="a-tel">대표 전화</label><input className="in" id="a-tel" inputMode="numeric" maxLength={13} placeholder="010-0000-0000" value={f.tel} onChange={(e) => set('tel', fmtPhone(e.target.value))} /></div>
        <div className="fld"><label htmlFor="a-biz">사업자등록번호 <span className="muted">(선택)</span></label><input className="in" id="a-biz" inputMode="numeric" maxLength={12} placeholder="000-00-00000" value={f.biz} onChange={(e) => set('biz', e.target.value.replace(/[^\d-]/g, ''))} /></div></div>
      <div className="fld"><label htmlFor="a-addr">주소</label><input className="in" id="a-addr" maxLength={200} placeholder="학원 주소를 입력해 주세요" value={f.addr} onChange={(e) => set('addr', e.target.value)} /></div>
      <div className="fld"><label>로고</label><div className="logo-prev"><img src={f.logo || '/acadesk-logo.png'} alt="현재 로고" />
        <button className="btn ghost sm" type="button" onClick={() => file.current?.click()}>바꾸기</button>
        {f.logo && <button className="btn ghost sm" type="button" onClick={() => set('logo', '')}>처음 로고로</button>}
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void pick(e)} aria-label="로고 이미지 고르기" /></div></div>
    </div></section>
    <section className="card"><h2>학년도<Tip label="학년도">새 학기가 되면 학생들의 학년을 한 번에 올릴 수 있어요.</Tip></h2><div className="fields">
      <div className="two"><div className="fld"><label htmlFor="a-year">현재 학년도</label>
        <select id="a-year" className="in" value={f.year} onChange={(e) => set('year', +e.target.value)}>{[...new Set([f.year - 1, f.year, f.year + 1])].map((y) => <option key={y} value={y}>{y}</option>)}</select></div>
        <div className="fld"><label htmlFor="a-term">학기 시작월</label>
          <select id="a-term" className="in" value={f.term} onChange={(e) => set('term', +e.target.value)}><option value={3}>3월</option><option value={9}>9월</option></select></div></div>
      <div><button className="btn ghost sm" type="button" onClick={() => setPromote(true)}>학년 올리기</button></div></div></section>
    <div className="savebar"><button className="btn" type="submit" disabled={save.isPending}>{save.isPending ? '저장 중...' : '변경사항 저장'}</button><span className="hintd" role="alert">{err}</span></div>
    {promote && a && <PromoteModal onClose={() => setPromote(false)} />}
  </form>;
}

function PromoteModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['academy', 'promote'], queryFn: academyApi.promotePreview, gcTime: 0 });
  const [sure, setSure] = useState(false);
  const d = q.data;
  const by = new Map<string, string[]>();
  (d?.rows ?? []).forEach((r) => { const k = `${r.grade} → ${r.to}`; by.set(k, [...(by.get(k) ?? []), r.name]); });
  const apply = useMutation({
    mutationFn: () => academyApi.promoteApply(d!.year),
    onSuccess: async (r) => {
      await Promise.all(['academy', 'students', 'student', 'timetable', 'progress', 'exams', 'handouts'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success(`${r.year}학년도가 시작됐어요. ${r.promoted}명의 학년을 올리고 ${r.graduated}명은 졸업 처리했어요.`);
      onClose();
    },
    onError: (e) => toast.error(messageOf(e)),
  });
  const csv = () => d && download(`학년올리기_미리보기_${d.year}.csv`, toCsvRows([['이름', '학교', '현재 학년', '다음 학년'], ...d.rows.map((r) => [r.name, r.school, r.grade, r.to])]));
  return <Modal title={d ? `${d.year}학년도 → ${d.year + 1}학년도 학년 올리기` : '학년 올리기'} titleId="prT" onClose={onClose}>
    <div className="bd">
      {q.isLoading && <p className="muted">불러오는 중...</p>}
      {q.isError && <p className="empty" role="alert">{messageOf(q.error)}</p>}
      {d && <>
        <p className="psum">재원생 <b>{d.rows.length}명</b>의 학년이 한 학년씩 올라가고, 고3 <b>{d.graduating}명</b>은 졸업(퇴원)으로 정리돼요. 퇴원한 학생은 그대로예요.</p>
        <div className="tablewrap" style={{ maxHeight: 320 }}><table className="tbl"><thead><tr><th>바뀌는 학년</th><th className="r">인원</th><th>학생</th></tr></thead><tbody>
          {[...by.entries()].map(([k, ns]) => <tr key={k}><td style={{ whiteSpace: 'nowrap' }}><b>{k}</b></td><td className="r">{ns.length}명</td><td className="muted" style={{ whiteSpace: 'normal' }}>{ns.join(', ')}</td></tr>)}
          {!by.size && <tr><td colSpan={3} className="muted">올릴 학생이 없어요.</td></tr>}</tbody></table></div>
        <p style={{ margin: '14px 0 0' }}><label className="only" style={{ display: 'inline-flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
          <input className="ck" type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />학년을 올리면 되돌릴 수 없다는 걸 확인했어요</label></p></>}
    </div>
    <div className="mfoot"><button className="btn ghost" type="button" onClick={csv} disabled={!d}>미리보기를 CSV로 받기</button>
      <button className="btn ghost" type="button" onClick={onClose}>닫기</button>
      <button className="btn danger" type="button" disabled={!d || !d.rows.length || !sure || apply.isPending} onClick={() => apply.mutate()}>{apply.isPending ? '올리는 중...' : '학년 올리기 적용'}</button></div>
  </Modal>;
}
