import { useEffect, useRef, useState } from "react";
import { getTemplate } from "@ai-office/shared";
import { useOffice } from "../store";
import { useUi } from "../ui";
import { DEMO } from "../net";
import { assetUrl, deleteAsset, fetchAssets, fetchBrand, saveBrand, uploadAsset, type AssetEntry } from "../api";
import { CollapseButton } from "./Collapse";

const box: React.CSSProperties = { background: "#0b1020e6", color: "#e8edf5", borderRadius: 10, padding: 12, font: "13px system-ui", backdropFilter: "blur(6px)" };
const btn = (bg: string): React.CSSProperties => ({ background: bg, color: "#fff", border: 0, borderRadius: 6, padding: "6px 10px", cursor: "pointer", font: "600 12px system-ui" });
const PLACEHOLDER = "Tên thương hiệu, sản phẩm & giá, giọng văn (thân thiện/sang trọng…), khách hàng mục tiêu, địa chỉ/hotline, điều KHÔNG được nói…";

/** Hồ sơ thương hiệu + ảnh khách gửi của văn phòng (đội Fanpage dùng qua list_assets / asset:<tên>). */
export function Brand() {
  const officeId = useOffice((s) => s.officeId);
  const social = useOffice((s) => !!getTemplate(s.templateId).social);
  const integrations = useOffice((s) => s.integrations), mock = useOffice((s) => s.mock);
  const collapsed = useUi((u) => u.collapsed.brand ?? true);
  const [text, setText] = useState(""), [saved, setSaved] = useState(""), [assets, setAssets] = useState<AssetEntry[]>([]);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!officeId || !social || DEMO) return;
    let live = true;
    fetchBrand(officeId).then((b) => { if (live) { setText(b.text); setSaved(b.text); } }, () => {});
    fetchAssets(officeId).then((a) => live && setAssets(a), () => {});
    return () => { live = false; };
  }, [officeId, social]);

  if (!officeId || !social) return null;
  const save = async () => { setErr(undefined); try { await saveBrand(officeId, text); setSaved(text); } catch (e) { setErr(String((e as Error).message)); } };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true); setErr(undefined);
    try {
      for (const f of [...files]) await uploadAsset(officeId, f);
      setAssets(await fetchAssets(officeId));
    } catch (e) { setErr(String((e as Error).message)); }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  };
  const remove = async (name: string) => { try { await deleteAsset(officeId, name); setAssets(await fetchAssets(officeId)); } catch (e) { setErr(String((e as Error).message)); } };

  return (
    <div style={{ ...box, pointerEvents: "auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <b>🏷 Thương hiệu & ảnh khách</b>
        <CollapseButton id="brand" label="mục Thương hiệu" defaultCollapsed />
      </div>
      {!collapsed && (DEMO ? (
        <div style={{ opacity: 0.7, marginTop: 6 }}>Bản demo không có server nên không lưu được hồ sơ và ảnh khách.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          <div style={{ fontSize: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <span style={{ color: integrations.facebook ? "#4ade80" : "#fbbf24" }}>● Facebook: {integrations.facebook ? "đã kết nối" : mock ? "mock (mô phỏng)" : "chưa cấu hình → mô phỏng"}</span>
            <span style={{ color: integrations.openai ? "#4ade80" : "#fbbf24" }}>● Ảnh AI: {integrations.openai ? "OpenAI" : "chưa cấu hình"}</span>
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder={PLACEHOLDER} aria-label="Hồ sơ thương hiệu" maxLength={20000}
            style={{ resize: "vertical", padding: 8, borderRadius: 6, border: "1px solid #334", background: "#151b2e", color: "#fff", font: "12px/1.4 system-ui" }} />
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button style={{ ...btn("#3b82f6"), opacity: text === saved ? 0.5 : 1 }} disabled={text === saved} onClick={save}>Lưu hồ sơ</button>
            <button style={btn("#475569")} disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? "Đang tải…" : "＋ Ảnh sản phẩm"}</button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => void upload(e.target.files)} />
          </div>
          {err && <div style={{ color: "#f87171" }}>{err}</div>}
          {assets.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
              {assets.map((a) => (
                <div key={a.name} title={`asset:${a.name}`} style={{ position: "relative", aspectRatio: "1", borderRadius: 6, overflow: "hidden", background: "#1e293b" }}>
                  <img src={assetUrl(officeId, a.name)} alt={a.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  <button onClick={() => void remove(a.name)} aria-label={`Xoá ${a.name}`}
                    style={{ position: "absolute", top: 2, right: 2, background: "#000a", color: "#fff", border: 0, borderRadius: 4, cursor: "pointer", fontSize: 11, padding: "0 4px" }}>×</button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
