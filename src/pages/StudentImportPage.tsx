import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { studentsApi } from '../services/studentsApi';
import { IMPORT_COLS, IMPORT_TEMPLATE, analyzeRows, parseCsv } from '../lib/importStudents';
import type { ImportResult } from '../lib/importStudents';
import { download, toCsvRows } from '../lib/csv';
import Tip from '../components/Tip';
import { messageOf } from '../utils/errorMessage';

const MAX = 300;

async function readRows(f: File): Promise<string[][]> {
  if (/\.csv$/i.test(f.name) || f.type === 'text/csv') {
    // 엑셀에서 저장한 CSV는 UTF-8이 아닐 수 있어, 깨지면 한글(EUC-KR)로 다시 읽습니다.
    const buf = await f.arrayBuffer();
    let t = new TextDecoder('utf-8').decode(buf);
    if (t.includes('�')) t = new TextDecoder('euc-kr').decode(buf);
    return parseCsv(t);
  }
  if (/\.xls$/i.test(f.name)) throw new Error('XLS');
  const { readSheet } = await import('read-excel-file/browser');
  const data = await readSheet(f);
  return data.map((r) => r.map((c) => (c === null || c === undefined ? '' : c instanceof Date ? String(c.getFullYear()) : String(c))));
}

export default function StudentImportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [res, setRes] = useState<ImportResult | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const items = res && 'items' in res ? res.items : [];
  const ok = items.filter((x) => !x.errs.length);
  const bad = items.length - ok.length;

  const read = async (f?: File) => {
    if (!f) return;
    setName(f.name); setError(''); setBusy(true);
    try {
      const rows = await readRows(f);
      // 이미 있는 이름은 서버가 최종으로 막고, 여기서는 미리 알려 주기 위해 한 번 읽어 옵니다.
      const all = await studentsApi.list({ status: 'all' });
      const r = analyzeRows(rows, new Set(all.map((s) => s.name)));
      if ('items' in r && r.items.length > MAX) setRes({ err: `한 번에 ${MAX}명까지 올릴 수 있어요. 파일을 나눠서 올려 주세요.` });
      else setRes(r);
    } catch (e) {
      setRes({ err: (e as Error).message === 'XLS' ? '옛 형식(.xls)은 읽을 수 없어요. 엑셀에서 .xlsx 또는 CSV로 저장해서 올려 주세요.' : '파일을 읽지 못했어요. 엑셀에서 .xlsx 또는 CSV로 저장한 파일인지 확인해 주세요.' });
    } finally { setBusy(false); }
  };

  const register = useMutation({
    mutationFn: () => studentsApi.createMany(ok.map((x) => x.input)),
    onSuccess: async (n) => {
      await queryClient.invalidateQueries({ queryKey: ['students'] });
      await queryClient.invalidateQueries({ queryKey: ['classes'] });
      toast.success(`${n}명을 등록했어요.`);
      navigate('/students/list');
    },
    onError: (e) => setError(messageOf(e)),
  });

  const onDrop = (e: DragEvent) => { e.preventDefault(); setOn(false); void read(e.dataTransfer.files[0]); };

  return <div className="stack">
    <section className="card"><h2>1. 양식 받기
      <Tip label="양식 열 안내">{`열: ${IMPORT_COLS.map((c) => c[0]).join(' · ')}. 이름·학교·학년·학부모전화는 꼭 필요해요. 기존 명단 엑셀의 제목 줄이 비슷하면 그대로 올려도 돼요.`}</Tip></h2>
      <button className="btn ghost sm" type="button" onClick={() => download('학생_등록_양식.csv', toCsvRows(IMPORT_TEMPLATE))}>양식 내려받기 (CSV)</button>
    </section>

    <section className="card"><h2>2. 파일 올리기</h2>
      <label className={`drop${on ? ' on' : ''}`} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}
        onDragEnter={(e) => { e.preventDefault(); setOn(true); }} onDragOver={(e) => { e.preventDefault(); setOn(true); }}
        onDragLeave={(e) => { e.preventDefault(); setOn(false); }} onDrop={onDrop}>
        <input ref={fileRef} id="imp-file" type="file" accept=".csv,.xlsx,.xls,text/csv" hidden
          onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
        <b>파일을 여기에 놓거나 눌러서 고르기</b>
        <small>{busy ? '읽는 중...' : name || 'CSV, 엑셀(.xlsx) 파일'}</small>
      </label>
    </section>

    {res && <section className="card"><h2>3. 확인하고 등록</h2>
      {'err' in res ? <p className="psum"><span className="st-no" role="alert">{res.err}</span></p> : <>
        <p className="psum">읽은 줄 <b>{items.length}</b> · 등록할 수 있는 학생 <b className="ok">{ok.length}명</b>{bad > 0 && <> · 고쳐야 하는 줄 <b style={{ color: 'var(--red)' }}>{bad}</b></>}</p>
        <div className="tablewrap" style={{ maxHeight: 420 }}>
          <table className="tbl ptbl" style={{ minWidth: 860 }}>
            <thead><tr><th>줄</th><th>이름</th><th>학교</th><th>학년</th><th>학부모 전화</th><th>제휴</th><th>결제수단</th><th>상태</th></tr></thead>
            <tbody>{items.map((x) => <tr key={x.line}>
              <td className="muted">{x.line}</td><td>{x.input.name || '—'}</td><td>{x.input.school || '—'}</td><td>{x.input.grade || '—'}</td>
              <td>{x.input.parentPhone || '—'}</td><td>{x.input.partner || '—'}</td><td>{x.input.payMethod}</td>
              <td style={{ whiteSpace: 'normal' }}>{x.errs.length ? <><span className="pbadge no">오류</span> {x.errs.join(', ')}</>
                : x.warns.length ? <><span className="pbadge dim">확인</span> {x.warns.join(', ')}</> : <span className="st-ok">정상</span>}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="savebar">
          <button className="btn" type="button" disabled={!ok.length || register.isPending} onClick={() => { setError(''); register.mutate(); }}>
            {register.isPending ? '등록하는 중...' : ok.length ? `정상 ${ok.length}명 등록하기` : '등록할 학생이 없어요'}</button>
          {bad > 0 && <span className="hintd">오류가 있는 줄은 빼고 등록돼요. 파일을 고쳐서 다시 올릴 수도 있어요.</span>}
          {error && <span className="hintd" role="alert" style={{ color: 'var(--red)' }}>{error}</span>}
        </div>
      </>}
    </section>}
  </div>;
}
