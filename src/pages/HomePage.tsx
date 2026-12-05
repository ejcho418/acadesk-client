import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { studentsApi } from '../services/studentsApi';
import { greetingName, isManager } from '../utils/roles';
import { schoolLevel } from '../lib/student';

// 홈 대시보드: 지금은 총 학생 수와 바로가기만 있습니다. 미납·캘린더·오늘 일정은 서버 API가 생기면 붙입니다.
export default function HomePage() {
  const { user } = useAuth();
  const students = useQuery({ queryKey: ['students'], queryFn: () => studentsApi.list() });
  if (!user) return null;
  const rows = students.data ?? [];
  const n = (lv: string) => rows.filter((s) => schoolLevel(s.grade) === lv).length;
  return <>
    <h1>대시보드</h1>
    <div className="dsh">
      <p className="greet"><b>{greetingName(user)}, 안녕하세요.</b></p>
      <div className="tiles">
        <Link className="tile" to="/students/list"><small>{isManager(user) ? '총 학생 수' : '내 학생 수'}</small>
          <b>{students.isLoading ? '…' : rows.length}<em>명</em></b>
          <span className="sub2">초등 {n('초등')} · 중등 {n('중등')} · 고등 {n('고등')}</span></Link>
      </div>
      <p className="note">미납·시험 캘린더·오늘 일정은 서버 연결을 마치면 이곳에 나타납니다.</p>
    </div>
  </>;
}
