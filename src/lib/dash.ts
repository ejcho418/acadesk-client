// 대시보드 편집: 화면에 보일 항목과 순서를 사람(역할)마다 따로 저장합니다. 저장소를 못 쓰면 처음 구성으로 보입니다.
export interface DashItem { id: string; label: string; roles?: string[] }
export interface DashGroup { id: string; label: string; def: string[]; items: DashItem[]; reorder?: boolean }
export interface DashGroupState { order: string[]; off: string[]; items: DashItem[] }
export type DashState = Record<string, DashGroupState>;

const key = (k: string, role: string) => `acadesk.dash.${k}.${role}`;
function read(k: string, role: string): Record<string, { order?: string[]; off?: string[] }> {
  try { return JSON.parse(localStorage.getItem(key(k, role)) ?? '{}') as Record<string, { order?: string[]; off?: string[] }>; } catch { return {}; }
}
export function dashState(k: string, groups: DashGroup[], role: string): DashState {
  const p = read(k, role);
  const out: DashState = {};
  for (const g of groups) {
    const items = g.items.filter((i) => !i.roles || i.roles.includes(role));
    const ids = items.map((i) => i.id), def = g.def.filter((x) => ids.includes(x)), q = p[g.id] ?? {};
    const base = [...def, ...ids.filter((x) => !def.includes(x))], saved = (q.order ?? []).filter((x) => ids.includes(x));
    out[g.id] = { order: [...saved, ...base.filter((x) => !saved.includes(x))], off: q.off ?? ids.filter((x) => !def.includes(x)), items };
  }
  return out;
}
export const dashVisible = (k: string, groups: DashGroup[], role: string): Record<string, string[]> => {
  const s = dashState(k, groups, role);
  return Object.fromEntries(groups.map((g) => [g.id, s[g.id]!.order.filter((x) => !s[g.id]!.off.includes(x))]));
};
export function dashSave(k: string, role: string, groups: DashGroup[], s: DashState) {
  try { localStorage.setItem(key(k, role), JSON.stringify(Object.fromEntries(groups.map((g) => [g.id, { order: s[g.id]!.order, off: s[g.id]!.off }])))); } catch { /* 저장소를 못 쓰면 이번 방문에만 적용됩니다. */ }
}
export function dashReset(k: string, role: string) {
  try { localStorage.removeItem(key(k, role)); } catch { /* 무시 */ }
}
