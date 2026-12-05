import type { Level } from '../types/domain';
import { LEVEL_NAME } from '../lib/student';

// 이름 색은 학생 수준(high·mid·low)입니다. 색만으로 구분하지 않도록 읽기 전용 텍스트도 함께 둡니다.
export default function StudentName({ name, level }: { name: string; level: Level }) {
  if (!level) return <b>{name}</b>;
  return <span className={`lv ${level}`} title={`수준 ${LEVEL_NAME[level]}`}>{name}<span className="sr"> (수준 {LEVEL_NAME[level]})</span></span>;
}
