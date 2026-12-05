import { ICON } from '../styles/icons';

// 아이콘 경로는 우리가 만든 상수이므로 그대로 넣어도 안전합니다(사용자 입력이 아님).
export default function Icon({ name }: { name: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON[name] ?? '' }} />;
}
