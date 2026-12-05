import { authApi } from './http';
import type { ApiResponse } from '../types';
import type { Snapshot, SnapshotSummary } from '../types/domain';

export const snapshotsApi = {
  list: async () => (await authApi.get<ApiResponse<{ snapshots: SnapshotSummary[] }>>('/api/snapshots')).data.data.snapshots,
  get: async (month: string) => (await authApi.get<ApiResponse<{ snapshot: Snapshot }>>(`/api/snapshots/${month}`)).data.data.snapshot,
  take: async () => (await authApi.post<ApiResponse<{ snapshot: SnapshotSummary }>>('/api/snapshots')).data.data.snapshot,
};
