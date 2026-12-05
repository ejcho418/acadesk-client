import { MATERIALS, unitSuffix } from '../lib/books';
import type { Material } from '../lib/books';
import { newSiteForm } from '../lib/siteBook';
import type { SiteForm } from '../lib/siteBook';

const YEARS = [2027, 2026, 2025, 2024, 2023, 2022];
const MAX_UNITS = 40;

interface Props {
  f: SiteForm;
  set: <K extends keyof SiteForm>(k: K, v: SiteForm[K]) => void;
  replace: (next: SiteForm) => void;
  types: string[];
  sites: string[];
  pubs: string[];
  id: string;            // 입력칸 id 앞부분(f · be)
  inCls?: string;        // 입력칸 class
  lockMaterial?: boolean;
}

// 사이트교재 입력칸: 종류(모의고사·교과서·EBS 부교재)에 따라 필요한 칸만 보입니다. 등록·수정 화면이 함께 씁니다.
export default function SiteBookFields({ f, set, replace, types, sites, pubs, id, inCls = '', lockMaterial }: Props) {
  const typeVal = types.includes(f.type) ? f.type : types[0] ?? '';
  const suffix = unitSuffix(f.material);
  const toggle = (n: number) => set('units', f.units.includes(n) ? f.units.filter((x) => x !== n) : [...f.units, n]);
  const pickMaterial = (m: Material) => replace({ ...newSiteForm(m), source: f.source, type: f.type });
  const gradeOpts = (level: string) => [1, 2, 3].map((x) => <option key={x} value={x}>{level === '중등' ? '중' : '고'}{x}</option>);
  return <>
    <div className="fld"><span className="lab">종류</span>
      <div className="seg2" role="radiogroup" aria-label="사이트교재 종류">
        {MATERIALS.map((m) => <label key={m}><input type="radio" name={`${id}-material`} checked={f.material === m} disabled={lockMaterial && f.material !== m} onChange={() => pickMaterial(m)} />{m}</label>)}
        {f.material === '기타' && <label><input type="radio" name={`${id}-material`} checked readOnly />기타</label>}
      </div></div>

    {f.material === '모의고사' && <div className="two">
      <div className="fld"><label htmlFor={`${id}-grade`}>학년</label><select className={inCls} id={`${id}-grade`} value={f.grade} onChange={(e) => set('grade', +e.target.value)}>{gradeOpts('고등')}</select></div>
      <div className="fld"><span className="lab">시행</span><div className="two tight">
        <select className={inCls} id={`${id}-year`} aria-label="시행 연도" value={f.year} onChange={(e) => set('year', +e.target.value)}>{YEARS.map((y) => <option key={y} value={y}>{y}년</option>)}</select>
        <select className={inCls} id={`${id}-month`} aria-label="시행 월" value={f.month} onChange={(e) => set('month', +e.target.value)}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}월</option>)}</select></div></div>
    </div>}

    {f.material === 'EBS 부교재' && <>
      <div className="two">
        <div className="fld"><label htmlFor={`${id}-grade`}>학년</label><select className={inCls} id={`${id}-grade`} value={f.grade} onChange={(e) => set('grade', +e.target.value)}>{gradeOpts('고등')}</select></div>
        <div className="fld"><label htmlFor={`${id}-title`}>부교재 이름</label><input className={inCls} type="text" id={`${id}-title`} maxLength={100} placeholder="예) 올림포스 영어독해기본 1" value={f.title} onChange={(e) => set('title', e.target.value)} /></div>
      </div></>}

    {f.material === '교과서' && <>
      <div className="two">
        <div className="fld"><label htmlFor={`${id}-level`}>학교급</label><select className={inCls} id={`${id}-level`} value={f.level} onChange={(e) => set('level', e.target.value as '중등' | '고등')}><option>중등</option><option>고등</option></select></div>
        <div className="fld"><label htmlFor={`${id}-grade`}>학년</label><select className={inCls} id={`${id}-grade`} value={f.grade} onChange={(e) => set('grade', +e.target.value)}>{gradeOpts(f.level)}</select></div>
      </div>
      <div className="two">
        <div className="fld"><label htmlFor={`${id}-pub`}>교과서 출판사</label><input className={inCls} type="text" id={`${id}-pub`} list={`${id}-pubList`} maxLength={40} placeholder="예) 동아 · 천재 · YBM" value={f.publisher} onChange={(e) => set('publisher', e.target.value)} />
          <datalist id={`${id}-pubList`}>{pubs.map((s) => <option key={s} value={s} />)}</datalist></div>
        <div className="fld"><label htmlFor={`${id}-author`}>저자 성</label><input className={inCls} type="text" id={`${id}-author`} maxLength={10} placeholder="예) 윤" value={f.author} onChange={(e) => set('author', e.target.value)} /></div>
      </div></>}

    {f.material === '기타' && <>
      <div className="fld"><label htmlFor={`${id}-name`}>교재 이름</label><input className={inCls} type="text" id={`${id}-name`} maxLength={120} value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
      <div className="two">
        <div className="fld"><label htmlFor={`${id}-level`}>학교급</label><select className={inCls} id={`${id}-level`} value={f.level} onChange={(e) => set('level', e.target.value as '중등' | '고등')}><option>중등</option><option>고등</option></select></div>
        <div className="fld"><label htmlFor={`${id}-grade`}>학년</label><select className={inCls} id={`${id}-grade`} value={f.grade} onChange={(e) => set('grade', +e.target.value)}>{gradeOpts(f.level)}</select></div>
      </div></>}

    <div className="two">
      <div className="fld"><label htmlFor={`${id}-site`}>사이트</label><input className={inCls} type="text" id={`${id}-site`} list={`${id}-siteList`} maxLength={80} placeholder="예) 우주거미" value={f.source} onChange={(e) => set('source', e.target.value)} />
        <datalist id={`${id}-siteList`}>{sites.map((s) => <option key={s} value={s} />)}</datalist></div>
      <div className="fld"><label htmlFor={`${id}-type`}>{f.material === '교과서' ? '교재 종류' : '자료 종류'}</label><select className={inCls} id={`${id}-type`} value={typeVal} onChange={(e) => set('type', e.target.value)}>{types.map((t) => <option key={t}>{t}</option>)}</select></div>
    </div>

    {f.material === '교과서' && <div className="fld"><label htmlFor={`${id}-detail`}>세부 (선택)</label><input className={inCls} type="text" id={`${id}-detail`} maxLength={60} placeholder="예) STEP 1" value={f.detail} onChange={(e) => set('detail', e.target.value)} /></div>}

    {suffix && <div className="fld"><span className="lab">있는 {suffix} 고르기 <span className="muted">({f.units.length}개 선택)</span></span>
      <div className="uchips" role="group" aria-label={`있는 ${suffix}`}>
        {Array.from({ length: f.unitMax }, (_, i) => i + 1).map((n) => <button type="button" key={n} className="uchip" aria-pressed={f.units.includes(n)} onClick={() => toggle(n)}>{n}{suffix}</button>)}
        {f.unitMax < MAX_UNITS && <button type="button" className="uchip add" onClick={() => set('unitMax', f.unitMax + 1)}>+ 추가</button>}
        {f.units.length > 0 && <button type="button" className="uchip clear" onClick={() => set('units', [])}>모두 해제</button>}
      </div></div>}
  </>;
}
