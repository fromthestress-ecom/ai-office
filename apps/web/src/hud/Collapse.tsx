import { useUi } from "../ui";

/** Nút thu gọn/mở rộng một khung HUD (trạng thái được nhớ theo id). */
export function CollapseButton({ id, label }: { id: string; label: string }) {
  const collapsed = useUi((s) => !!s.collapsed[id]);
  const toggle = useUi((s) => s.toggleCollapsed);
  return (
    <button onClick={() => toggle(id)} aria-expanded={!collapsed} aria-label={`${collapsed ? "Mở rộng" : "Thu gọn"} ${label}`} title={`${collapsed ? "Mở rộng" : "Thu gọn"} ${label}`}
      style={{ background: "#1e293b", color: "#e8edf5", border: 0, borderRadius: 6, width: 26, height: 26, cursor: "pointer", font: "700 13px system-ui", flexShrink: 0 }}>
      {collapsed ? "▸" : "▾"}
    </button>
  );
}
