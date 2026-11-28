import { useEffect, useState } from "react";
import { TEMPLATES, getTemplate, roleList } from "@ai-office/shared";
import { useOffice } from "../store";
import { useOnboarding } from "../ui";
import { sendCommand } from "../net";

/** Màn chọn ngành hiện khi chưa có văn phòng nào, hoặc khi CEO chọn "Văn phòng mới". */
export function useShowOnboarding() {
  const ready = useOffice((s) => s.ready), none = useOffice((s) => s.offices.length === 0);
  const open = useOnboarding((s) => s.open);
  return (ready && none) || open;
}

const panel: React.CSSProperties = {
  position: "fixed", top: 12, left: 12, bottom: 12, width: 440, maxWidth: "calc(100vw - 24px)", boxSizing: "border-box",
  background: "#0b1020ee", color: "#e8edf5", borderRadius: 12, padding: 16, font: "13px system-ui",
  backdropFilter: "blur(8px)", display: "flex", flexDirection: "column", gap: 12, zIndex: 20,
};

/**
 * Onboarding: khách hàng (CEO) chọn ngành nghề của công ty mình → tạo văn phòng tương ứng
 * (phòng ban, nhân sự, quy trình). Toà nhà phía sau đổi theo ngành đang chọn để xem trước.
 */
export function Onboarding() {
  const show = useShowOnboarding();
  const hasOffices = useOffice((s) => s.offices.length > 0);
  const { preview, setPreview, setOpen } = useOnboarding();
  const [picked, setPicked] = useState(TEMPLATES[0]!.id);
  const [name, setName] = useState("");
  const t = getTemplate(picked);

  // Xem trước toà nhà của ngành đang chọn; trả lại văn phòng hiện tại khi đóng.
  useEffect(() => {
    if (!show) return;
    setPreview(picked);
  }, [show, picked, setPreview]);
  useEffect(() => { if (!show && preview) setPreview(undefined); }, [show, preview, setPreview]);

  if (!show) return null;
  const create = () => {
    sendCommand({ type: "office.create", industry: picked, name: name.trim() || t.name });
    setOpen(false);
    setName("");
  };

  return (
    <div className="onboarding" style={panel} role="dialog" aria-labelledby="ob-title">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div>
          <div id="ob-title" style={{ font: "700 18px system-ui" }}>Chọn ngành nghề cho công ty của bạn</div>
          <div style={{ opacity: 0.7, marginTop: 4 }}>Mỗi ngành có phòng ban, nhân sự AI và quy trình riêng. Bạn là CEO.</div>
        </div>
        {hasOffices && <button onClick={() => setOpen(false)} aria-label="Đóng" style={{ background: "transparent", color: "#cbd5e1", border: 0, fontSize: 20, cursor: "pointer" }}>×</button>}
      </div>

      <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, flex: 1, minHeight: 0 }} role="radiogroup" aria-label="Ngành nghề">
        {TEMPLATES.map((x) => {
          const on = x.id === picked;
          return (
            <button key={x.id} role="radio" aria-checked={on} aria-label={`${x.name}: ${x.tagline}`} onClick={() => setPicked(x.id)}
              style={{
                textAlign: "left", cursor: "pointer", borderRadius: 10, padding: 12, color: "inherit", font: "inherit",
                background: on ? "#1e3a8a55" : "#151b2e", border: `1px solid ${on ? "#60a5fa" : "#273046"}`,
              }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <b style={{ fontSize: 15 }}>{x.icon} {x.name}</b>
                <span style={{ opacity: 0.65, fontSize: 12 }}>{roleList(x).length} nhân sự</span>
              </div>
              <div style={{ opacity: 0.75, margin: "4px 0 8px" }}>{x.tagline}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {x.departments.map((d) => (
                  <span key={d.id} title={d.roles.map((r) => `${r.name} · ${r.title}`).join("\n")}
                    style={{ fontSize: 11, padding: "2px 7px", borderRadius: 10, background: d.core ? "#273046" : d.color + "33", border: `1px solid ${d.core ? "#334155" : d.color}`, color: d.core ? "#94a3b8" : "#e8edf5" }}>
                    {d.name} · {d.roles.length}
                  </span>
                ))}
              </div>
              {on && (
                <div style={{ marginTop: 8, fontSize: 12, opacity: 0.8 }}>
                  Quy trình: {x.phases.map((p) => (p.gate ? `${p.label} ✅` : p.label)).join(" → ")}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ opacity: 0.75 }}>Tên công ty</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={t.name} aria-label="Tên công ty"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) create(); }}
            style={{ padding: 8, borderRadius: 6, border: "1px solid #334", background: "#151b2e", color: "#fff" }} />
        </label>
        <button onClick={create} style={{ background: "#3b82f6", color: "#fff", border: 0, borderRadius: 8, padding: "10px 12px", cursor: "pointer", font: "700 14px system-ui" }}>
          Tạo văn phòng {t.icon}
        </button>
        <div style={{ opacity: 0.55, fontSize: 11 }}>✅ = cổng cần CEO duyệt. Có thể tạo thêm văn phòng ngành khác sau.</div>
      </div>
    </div>
  );
}
