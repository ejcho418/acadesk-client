import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { Academy, PromotePreview } from '../types/domain';

export const academyApi = {
  get: async () => (await authApi.get<ApiResponse<Academy>>('/api/academy')).data.data,
  update: async (patch: Partial<Academy>) => (await authApi.put<ApiResponse<Academy>>('/api/academy', patch)).data.data,
  promotePreview: async () => (await authApi.get<ApiResponse<PromotePreview>>('/api/academy/promote')).data.data,
  promoteApply: async (year: number) =>
    (await authApi.post<ApiResponse<{ year: number; promoted: number; graduated: number }>>('/api/academy/promote', { year })).data.data,
};
