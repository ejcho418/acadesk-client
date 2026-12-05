import { Link } from 'react-router-dom';

export default function NotFound() {
  return <div className="wait"><img src="/acadesk-logo.png" alt="아카데스크" />
    <h1>페이지를 찾을 수 없어요</h1><p>주소를 확인하거나 처음 화면으로 돌아가 주세요.</p>
    <Link className="btn" to="/home">홈으로</Link></div>;
}
