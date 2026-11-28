import { consulting } from "./consulting";
import { ecommerce } from "./ecommerce";
import { marketing } from "./marketing";
import { media } from "./media";
import { software } from "./software";
import type { IndustryTemplate, RoleInfo } from "./types";

export * from "./types";
export * from "./skills/facebook";
export { coreDepartments, MSG, FILES, SPECIALIST } from "./core";
export { validateTemplate, MAX_ROLES, MAX_WORK_DEPARTMENTS } from "./validate";

/** Danh mục ngành nghề. Thêm ngành mới: tạo file template và thêm vào đây. */
export const TEMPLATES: readonly IndustryTemplate[] = [software, marketing, ecommerce, consulting, media];
export const DEFAULT_INDUSTRY = "software";

const byId = new Map(TEMPLATES.map((t) => [t.id, t]));
export const hasTemplate = (id: string) => byId.has(id);
/** Template theo id; id lạ (vd. dữ liệu cũ) rơi về ngành mặc định. */
export function getTemplate(id: string | undefined): IndustryTemplate {
  return (id && byId.get(id)) || byId.get(DEFAULT_INDUSTRY)!;
}

const flat = new WeakMap<IndustryTemplate, RoleInfo[]>();
/** Danh sách vai trò phẳng (theo thứ tự phòng ban), có kèm phòng ban. */
export function roleList(t: IndustryTemplate): RoleInfo[] {
  let r = flat.get(t);
  if (!r) {
    r = t.departments.flatMap((d) => d.roles.map((x) => ({ ...x, deptId: d.id, department: d.name })));
    flat.set(t, r);
  }
  return r;
}
export const roleOf = (t: IndustryTemplate, id: string): RoleInfo | undefined => roleList(t).find((r) => r.id === id);
export const roleIds = (t: IndustryTemplate) => roleList(t).map((r) => r.id);
export const phaseIds = (t: IndustryTemplate) => t.phases.map((p) => p.id);
export const phaseLabel = (t: IndustryTemplate, id: string) => t.phases.find((p) => p.id === id)?.label ?? id;
/** Tên hiển thị của người gửi/nhận ("ceo" → "CEO"). */
export const displayName = (t: IndustryTemplate, id: string) => (id === "ceo" ? "CEO" : roleOf(t, id)?.name ?? id);
