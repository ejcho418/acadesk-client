// 날짜 문자열(YYYY-MM-DD)을 다루는 작은 도구들. 한국 시간 기준 달력 날짜를 씁니다.
export const WD_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseYmd = (s: string) => { const [y = 0, m = 1, d = 1] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const todayYmd = () => ymd(new Date());
// "12월 4일 (금)"
export const mdLabel = (s: string) => { const d = parseYmd(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD_KO[d.getDay()]})`; };
export const mdShort = (s: string) => { const d = parseYmd(s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
