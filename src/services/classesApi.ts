import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { ClassItem } from '../types/domain';

export const classesApi = {
  list: async () => (await authApi.get<ApiResponse<{ classes: ClassItem[] }>>('/api/classes')).data.data.classes,
};
