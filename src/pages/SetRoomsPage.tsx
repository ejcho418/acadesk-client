import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import ChipEditor from '../components/ChipEditor';
import Tip from '../components/Tip';
import { useAcademy } from '../hooks/useAcademy';
import { academyApi } from '../services/academyApi';
import { messageOf } from '../utils/errorMessage';

// 설정 > 교실·시간: 시간표에서 고르는 교실, 수업 요일 묶음, 시작 시간
export default function SetRoomsPage() {
  const qc = useQueryClient();
  const q = useAcademy();
  const [rooms, setRooms] = useState<string[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const a = q.data;
  useEffect(() => { if (a) { setRooms(a.rooms); setDays(a.daySets); setSlots(a.slots); } }, [a]);
  const save = useMutation({
    mutationFn: () => academyApi.update({ rooms, daySets: days, slots }),
    onSuccess: async () => { setErr(''); await qc.invalidateQueries({ queryKey: ['academy'] }); toast.success('교실·시간을 저장했어요.'); },
    onError: (e) => setErr(messageOf(e)),
  });
  const bad = slots.find((t) => !/^\d{1,2}:\d{2}$/.test(t));
  const submit = (e: FormEvent) => { e.preventDefault(); setErr(bad ? `시작 시간은 3:30처럼 적어 주세요. (${bad})` : ''); if (!bad) save.mutate(); };
  if (q.isLoading) return <p className="empty">불러오는 중...</p>;
  if (q.isError) return <p className="empty" role="alert">{messageOf(q.error)}</p>;
  return <form className="stack" onSubmit={submit}>
    <section className="card"><h2>교실<Tip label="교실">시간표의 칸 아래에 @교실 이름으로 나와요.</Tip></h2><ChipEditor items={rooms} onChange={setRooms} placeholder="교실 이름" max={30} /></section>
    <section className="card"><h2>수업 요일<Tip label="수업 요일">학생의 반을 정할 때 고를 수 있는 요일 묶음이에요.</Tip></h2><ChipEditor items={days} onChange={setDays} placeholder="예) 수/금" max={30} /></section>
    <section className="card"><h2>시작 시간<Tip label="시작 시간">시간표의 가로줄이에요.</Tip></h2><ChipEditor items={slots} onChange={setSlots} placeholder="예) 8:00" max={40} /></section>
    <div className="savebar"><button className="btn" type="submit" disabled={save.isPending}>{save.isPending ? '저장 중...' : '변경사항 저장'}</button><span className="hintd" role="alert">{err}</span></div>
  </form>;
}
