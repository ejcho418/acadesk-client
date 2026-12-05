import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import ChipEditor from '../components/ChipEditor';
import Tip from '../components/Tip';
import { useAcademy } from '../hooks/useAcademy';
import { academyApi } from '../services/academyApi';
import { messageOf } from '../utils/errorMessage';

// 설정 > 교재 기준: 교재를 분류하고 고를 때 쓰는 사이트·출판사·종류 목록
export default function SetCatalogPage() {
  const qc = useQueryClient();
  const q = useAcademy();
  const [sites, setSites] = useState<string[]>([]);
  const [pubs, setPubs] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const a = q.data;
  useEffect(() => { if (a) { setSites(a.bookSites); setPubs(a.bookPublishers); setTypes(a.bookTypes); } }, [a]);
  const save = useMutation({
    mutationFn: () => academyApi.update({ bookSites: sites, bookPublishers: pubs, bookTypes: types }),
    onSuccess: async () => { setErr(''); await qc.invalidateQueries({ queryKey: ['academy'] }); toast.success('교재 기준을 저장했어요.'); },
    onError: (e) => setErr(messageOf(e)),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); if (!types.length) return setErr('교재 종류는 하나 이상 있어야 해요.'); setErr(''); save.mutate(); };
  if (q.isLoading) return <p className="empty">불러오는 중...</p>;
  if (q.isError) return <p className="empty" role="alert">{messageOf(q.error)}</p>;
  return <form className="stack" onSubmit={submit}>
    <section className="card"><h2>사이트<Tip label="사이트">너른터·이그잼포유 같은 문제 제공처예요.</Tip></h2><ChipEditor items={sites} onChange={setSites} placeholder="사이트 이름" max={60} /></section>
    <section className="card"><h2>출판사<Tip label="출판사">교과서 출판사, 모의고사, EBS 올림포스처럼 교재 분류의 세 번째 단계로 쓰여요.</Tip></h2><ChipEditor items={pubs} onChange={setPubs} placeholder="출판사 이름" max={100} /></section>
    <section className="card"><h2>교재 종류<Tip label="교재 종류">내신 학생 명단의 열 이름이기도 해요.</Tip></h2><ChipEditor items={types} onChange={setTypes} placeholder="종류 이름" max={60} /></section>
    <div className="savebar"><button className="btn" type="submit" disabled={save.isPending}>{save.isPending ? '저장 중...' : '변경사항 저장'}</button><span className="hintd" role="alert">{err}</span></div>
  </form>;
}
