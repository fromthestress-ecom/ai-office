import { create } from "zustand";

/** Tuỳ chọn giao diện của CEO: bật/tắt nhãn 3D và thu gọn các khung HUD. Lưu trong localStorage nếu dùng được. */
export type TagKey = "names" | "bubbles" | "zones";
interface UiState {
  tags: Record<TagKey, boolean>;
  collapsed: Record<string, boolean>;
  toggleTag(k: TagKey): void;
  /** def: trạng thái mặc định khi chưa từng bấm (vd. khung mặc định thu gọn). */
  toggleCollapsed(id: string, def?: boolean): void;
}

const KEY = "ai-office-ui-v1";
const DEFAULTS = { tags: { names: true, bubbles: true, zones: true } as Record<TagKey, boolean>, collapsed: {} as Record<string, boolean> };

function load(): typeof DEFAULTS {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const j = JSON.parse(raw);
    return { tags: { ...DEFAULTS.tags, ...(j.tags ?? {}) }, collapsed: { ...(j.collapsed ?? {}) } };
  } catch { return DEFAULTS; }
}
function save(s: Pick<UiState, "tags" | "collapsed">) {
  try { localStorage.setItem(KEY, JSON.stringify({ tags: s.tags, collapsed: s.collapsed })); } catch { /* bỏ qua: vẫn chạy bình thường không lưu */ }
}

export const useUi = create<UiState>((set, get) => ({
  ...load(),
  toggleTag: (k) => { set((s) => ({ tags: { ...s.tags, [k]: !s.tags[k] } })); save(get()); },
  toggleCollapsed: (id, def = false) => { set((s) => ({ collapsed: { ...s.collapsed, [id]: !(s.collapsed[id] ?? def) } })); save(get()); },
}));

/** Trạng thái màn chọn ngành: đang mở (tạo văn phòng mới) và ngành đang xem trước phía sau. */
interface OnboardingState { open: boolean; preview?: string; setOpen(open: boolean): void; setPreview(id?: string): void }
export const useOnboarding = create<OnboardingState>((set) => ({
  open: false,
  setOpen: (open) => set({ open, preview: undefined }),
  setPreview: (preview) => set({ preview }),
}));
