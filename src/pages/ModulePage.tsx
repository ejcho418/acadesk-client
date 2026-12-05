import { useEffect } from 'react';
import type { ComponentType } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { READY, TAB_NAME, menuFor, storedMode } from '../lib/nav';
import type { Mode } from '../lib/nav';
import StudentListPage from './StudentListPage';
import StudentNewPage from './StudentNewPage';
import TimetablePage from './TimetablePage';
import SnapshotPage from './SnapshotPage';
import ExamSchedulePage from './ExamSchedulePage';
import BookListPage from './BookListPage';
import BookNewPage from './BookNewPage';
import BookHandoutPage from './BookHandoutPage';
import ClassHandoutPage from './ClassHandoutPage';
import ExamRosterPage from './ExamRosterPage';
import ProgressPage from './ProgressPage';
import { NotifyPage, ProfilePage, SecurityPage } from './ProfilePages';
import SetAcademyPage from './SetAcademyPage';
import SetCatalogPage from './SetCatalogPage';
import SetDataPage from './SetDataPage';
import StudentImportPage from './StudentImportPage';
import SetMembersPage from './SetMembersPage';
import SetRoomsPage from './SetRoomsPage';
import PayInvoicePage from './PayInvoicePage';
import PayMessagePage from './PayMessagePage';
import PayUnpaidPage from './PayUnpaidPage';
import PayHistoryPage from './PayHistoryPage';
import PayDashPage from './PayDashPage';
import SetBillingPage from './SetBillingPage';

const VIEWS: Record<string, ComponentType> = {
  'students/list': StudentListPage,
  'students/new': StudentNewPage,
  'students/import': StudentImportPage,
  'students/history': SnapshotPage,
  'classes/timetable': TimetablePage,
  'classes/schedule': ExamSchedulePage,
  'classes/progress': ProgressPage,
  'classes/handout': ClassHandoutPage,
  'classes/roster': ExamRosterPage,
  'materials/stock': BookListPage,
  'materials/new': BookNewPage,
  'materials/handout': BookHandoutPage,
  'payments/dashboard': PayDashPage,
  'payments/invoice': PayInvoicePage,
  'payments/message': PayMessagePage,
  'payments/unpaid': PayUnpaidPage,
  'payments/history': PayHistoryPage,
  'settings/billing': SetBillingPage,
  'mypage/profile': ProfilePage,
  'mypage/security': SecurityPage,
  'mypage/notify': NotifyPage,
  'settings/academy': SetAcademyPage,
  'settings/members': SetMembersPage,
  'settings/rooms': SetRoomsPage,
  'settings/catalog': SetCatalogPage,
  'settings/data': SetDataPage,
};
// 구현된 화면과 아직 만들기 전인 화면을 같은 머리글(경로·제목·설명)로 보여 줍니다.
export default function ModulePage() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  const tab = parts[0] ?? '';
  const mode: Mode = tab === 'classes' ? (parts[1] === 'exam' ? 'exam' : 'regular') : storedMode();
  const page = (tab === 'classes' ? parts[2] : parts[1]) ?? '';
  const { common, modal } = menuFor(user, tab, mode);
  const item = [...common, ...modal].find((m) => m.id === page);
  const tabName = TAB_NAME[tab] ?? tab;
  useEffect(() => { if (item) document.title = `${item.name} · ${tabName} · 아카데스크`; }, [item, tabName]);
  if (!item) return null;
  const View = VIEWS[`${tab}/${page}`];
  return <>
    <div className="crumb">{tabName}{tab === 'classes' && <> · <span className={mode === 'exam' ? 'exam' : ''}>{mode === 'exam' ? '내신' : '일반'}</span></>} · {item.name}</div>
    <h1>{item.name}</h1>
    <div>{View && READY.has(`${tab}/${page}`) ? <View /> : <div className="placeholder"><b>아직 만들기 전 화면입니다</b>목업의 화면을 React로 옮기는 중이에요.</div>}</div>
  </>;
}
