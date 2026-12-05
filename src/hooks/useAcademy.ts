import { useQuery } from '@tanstack/react-query';
import { academyApi } from '../services/academyApi';
import { BOOK_TYPES } from '../lib/books';

export const useAcademy = (enabled = true) => useQuery({ queryKey: ['academy'], queryFn: academyApi.get, enabled, staleTime: 60_000 });
// 교재 종류 목록: 설정을 못 불러오면 기본 목록을 씁니다.
export const useBookTypes = () => useAcademy().data?.bookTypes ?? BOOK_TYPES;
