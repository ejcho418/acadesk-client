// 서버 응답의 JSON 본문은 data 안에 실제 결과를 담습니다.
export interface ApiResponse<T> {
  success?: boolean;
  data: T;
}
