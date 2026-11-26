import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { getTemplate } from "@ai-office/shared";
import { useOffice } from "../store";
import { useUi } from "../ui";
import { CollapseButton } from "./Collapse";
import { fetchFile, fetchFiles, type FileContent, type FileList } from "../api";

const box: React.CSSProperties = { background: "#0b1020e6", color: "#e8edf5", borderRadius: 10, padding: 12, font: "13px system-ui", backdropFilter: "blur(6px)" };
const btn = (bg: string): React.CSSProperties => ({ background: bg, color: "#fff", border: 0, borderRadius: 6, padding: "6px 10px", cursor: "pointer", font: "600 12px system-ui", textDecoration: "none", display: "inline-block" });
const SAMPLE_NOTE = "Trang mẫu có sẵn, không phải sản phẩm do AI viết. Chạy agent thật (có ANTHROPIC_API_KEY) để tạo sản phẩm thực.";
function SampleBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div role="note" style={{ background: "#78350f", color: "#fde68a", border: "1px solid #f59e0b", borderRadius: 8, padding: compact ? "6px 10px" : "8px 10px", fontSize: 12, lineHeight: 1.4 }}>
      <b>⚠ Dữ liệu mẫu.</b> {SAMPLE_NOTE}
    </div>
  );
}
const kb = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

type View = { kind: "file"; path: string } | { kind: "preview" } | undefined;

/** Mục "Sản phẩm": danh sách file của dự án, xem nội dung, và xem/mở trang đã dựng (preview). */
export function Deliverables() {
  const projectId = useOffice((s) => s.projectId);
  const tick = useOffice((s) => s.filesTick);
  const [list, setList] = useState<FileList>();
  const [error, setError] = useState<string>();
  const [view, setView] = useState<View>();
  const [copied, setCopied] = useState(false);
  const collapsed = useUi((u) => !!u.collapsed.deliverables);
  /** Ngành có sản phẩm là trang web (phần mềm, e-commerce) mới có nút xem trước. */
  const webProduct = useOffice((s) => getTemplate(s.templateId).workspace.preview);

  // Làm mới (debounce) khi agent vừa ghi file / chạy lệnh / đổi giai đoạn.
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    const t = setTimeout(() => {
      fetchFiles(projectId).then((l) => { if (live) { setList(l); setError(undefined); } }, (e) => live && setError(String(e.message ?? e)));
    }, 800);
    return () => { live = false; clearTimeout(t); };
  }, [projectId, tick]);
  useEffect(() => { setView(undefined); setList(undefined); }, [projectId]);

  const groups = useMemo(() => {
    const m = new Map<string, NonNullable<typeof list>["files"]>();
    for (const f of list?.files ?? []) {
      const dir = f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : "";
      m.set(dir, [...(m.get(dir) ?? []), f]);
    }
    return [...m].sort(([a], [b]) => a.localeCompare(b));
  }, [list]);

  if (!projectId) return null;
  const count = list?.files.length ?? 0;
  const canPreview = !!(list?.previewUrl || list?.previewHtml);
  const copy = () => {
    if (!list) return;
    navigator.clipboard?.writeText(list.workspaceDir).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {});
  };

  return (
    <div style={{ ...box, pointerEvents: "auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <b>📁 Sản phẩm {count > 0 && <span style={{ opacity: 0.6, fontWeight: 400 }}>({count})</span>}</b>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {list?.sample && <span style={{ fontSize: 11, color: "#fbbf24", fontWeight: 700 }}>MẪU</span>}
          <CollapseButton id="deliverables" label="mục Sản phẩm" />
        </span>
      </div>
      {!collapsed && error && <div style={{ color: "#f87171", marginTop: 6 }}>Không tải được danh sách file ({error}).</div>}
      {!collapsed && list?.sample && <div style={{ marginTop: 8 }}><SampleBanner compact /></div>}
      {!collapsed && list && (
        <>
          <div style={{ display: "flex", gap: 6, alignItems: "center", margin: "8px 0", fontSize: 11 }}>
            <code style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", opacity: 0.8 }} title={list.workspaceDir}>{list.workspaceDir}</code>
            {!list.demo && <button style={btn("#475569")} onClick={copy}>{copied ? "Đã chép" : "Chép"}</button>}
          </div>
          {(webProduct || canPreview) && <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
            <button style={{ ...btn(canPreview ? "#16a34a" : "#475569"), opacity: canPreview ? 1 : 0.55 }} disabled={!canPreview} onClick={() => setView({ kind: "preview" })}>▶ Xem trang</button>
            {list.previewUrl && <a style={btn("#2563eb")} href={list.previewUrl} target="_blank" rel="noopener noreferrer">Mở preview ↗</a>}
          </div>}
          {webProduct && !canPreview && <div style={{ opacity: 0.6, marginBottom: 8 }}>Chưa có index.html để xem trước.</div>}
          {count === 0 ? (
            <div style={{ opacity: 0.6 }}>Chưa có file nào. File sẽ hiện ra khi nhân viên ghi vào dự án.</div>
          ) : (
            <div style={{ maxHeight: 190, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
              {groups.map(([dir, files]) => (
                <div key={dir}>
                  {dir && <div style={{ opacity: 0.55, fontSize: 11, marginTop: 4 }}>{dir}/</div>}
                  {files.map((f) => (
                    <button key={f.path} onClick={() => setView({ kind: "file", path: f.path })}
                      style={{ all: "unset", display: "flex", justifyContent: "space-between", gap: 8, width: "100%", boxSizing: "border-box", padding: "3px 6px", borderRadius: 5, cursor: "pointer" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#1e293b")} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.path.slice(f.path.lastIndexOf("/") + 1)}</span>
                      <span style={{ opacity: 0.5, flexShrink: 0 }}>{kb(f.size)}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {view && list && <Viewer projectId={projectId} list={list} view={view} onClose={() => setView(undefined)} />}
    </div>
  );
}

function Viewer({ projectId, list, view, onClose }: { projectId: string; list: FileList; view: NonNullable<View>; onClose: () => void }) {
  const [content, setContent] = useState<FileContent>();
  const [err, setErr] = useState<string>();
  useEffect(() => {
    if (view.kind !== "file") return;
    let live = true;
    setContent(undefined); setErr(undefined);
    fetchFile(projectId, view.path).then((c) => live && setContent(c), (e) => live && setErr(String(e.message ?? e)));
    return () => { live = false; };
  }, [projectId, view]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const title = view.kind === "preview" ? "Xem trước trang" : view.path;
  // Portal ra body: thẻ cha có backdrop-filter sẽ biến position:fixed thành tương đối theo thẻ đó.
  return createPortal(
    <div role="dialog" aria-label={title} onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "#000a", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box", pointerEvents: "auto" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...box, width: "min(900px, 100%)", height: "min(80vh, 100%)", display: "flex", flexDirection: "column", gap: 8, padding: 12, boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <b style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</b>
          <button style={btn("#475569")} onClick={onClose} autoFocus>Đóng</button>
        </div>
        {list.sample && <SampleBanner />}
        {view.kind === "preview" ? (
          <iframe title="Xem trước" sandbox="allow-scripts allow-forms" {...(list.previewHtml !== undefined ? { srcDoc: list.previewHtml } : { src: list.previewUrl ?? undefined })}
            style={{ flex: 1, minHeight: 0, border: 0, borderRadius: 8, background: "#fff" }} />
        ) : err ? (
          <div style={{ color: "#f87171" }}>Không đọc được file ({err}).</div>
        ) : !content ? (
          <div style={{ opacity: 0.6 }}>Đang tải…</div>
        ) : content.binary ? (
          <div style={{ opacity: 0.7 }}>File nhị phân ({kb(content.size)}), không hiển thị nội dung.</div>
        ) : (
          <pre style={{ flex: 1, minHeight: 0, margin: 0, overflow: "auto", background: "#070b17", borderRadius: 8, padding: 12, font: "12px/1.5 ui-monospace,Menlo,monospace", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {content.text}{content.truncated ? "\n\n…(đã cắt bớt, file quá lớn)" : ""}
          </pre>
        )}
      </div>
    </div>,
    document.body,
  );
}
