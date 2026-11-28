import { useEffect } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { displayName, fbLayout, getTemplate, type Post } from "@ai-office/shared";
import { useOffice } from "../store";
import { useUi } from "../ui";
import { imageUrl } from "../api";
import { CollapseButton } from "./Collapse";
import { FbPost, StatusChip, fmtWhen } from "./FbPost";

const box: React.CSSProperties = { background: "#0b1020e6", color: "#e8edf5", borderRadius: 10, padding: 12, font: "13px system-ui", backdropFilter: "blur(6px)" };

/** Bài đang mở ở cửa sổ xem trước (dùng chung cho panel Bài viết và thẻ duyệt của CEO). */
export const usePostView = create<{ id?: number; open(id?: number): void }>((set) => ({ open: (id) => set({ id }) }));

/** Panel "Bài viết": các bài của dự án theo quy trình Fanpage. */
export function Posts() {
  const posts = useOffice((s) => s.posts);
  const projectId = useOffice((s) => s.projectId);
  const social = useOffice((s) => !!getTemplate(s.templateId).social);
  const collapsed = useUi((u) => !!u.collapsed.posts);
  const open = usePostView((v) => v.open);
  const list = Object.values(posts).sort((a, b) => a.id - b.id);
  if (!social || !projectId) return null;
  const done = list.filter((p) => p.status === "scheduled" || p.status === "published").length;
  return (
    <div style={{ ...box, pointerEvents: "auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <b>📰 Bài viết {list.length > 0 && <span style={{ opacity: 0.6, fontWeight: 400 }}>({done}/{list.length} đã lên lịch)</span>}</b>
        <CollapseButton id="posts" label="mục Bài viết" />
      </div>
      {!collapsed && (list.length === 0
        ? <div style={{ opacity: 0.6, marginTop: 6 }}>Chưa có bài. Bài hiện ra khi Content Writer gửi bài.</div>
        : <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, maxHeight: 260, overflowY: "auto" }}>
          {list.map((p) => (
            <button key={p.id} onClick={() => open(p.id)} aria-label={`Xem bài #${p.id}: ${p.title}`}
              style={{ all: "unset", display: "flex", gap: 8, alignItems: "center", cursor: "pointer", padding: 4, borderRadius: 6 }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#1e293b")} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
              <div style={{ width: 40, height: 40, borderRadius: 6, background: "#1e293b", flexShrink: 0, overflow: "hidden", display: "grid", placeItems: "center", fontSize: 18 }}>
                {p.images[0] ? <img src={imageUrl(p.projectId, p.images[0].path, p.updatedAt)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "📝"}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><span style={{ opacity: 0.6 }}>#{p.id}</span> {p.title}</div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2 }}>
                  <StatusChip status={p.status} />
                  {p.scheduledAt && <span style={{ fontSize: 11, opacity: 0.7 }}>{fmtWhen(p.scheduledAt)}</span>}
                </div>
              </div>
            </button>
          ))}
        </div>)}
    </div>
  );
}

/** Cửa sổ xem bài: bản xem trước kiểu Facebook + bố cục, giờ đăng, lịch sử duyệt. */
export function PostModal() {
  const id = usePostView((v) => v.id), close = () => usePostView.getState().open(undefined);
  const post = useOffice((s) => (id !== undefined ? s.posts[id] : undefined));
  const office = useOffice((s) => s.offices.find((o) => o.id === s.officeId));
  const t = getTemplate(useOffice((s) => s.templateId));
  useEffect(() => {
    if (id === undefined) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [id]);
  if (!post) return null;
  return createPortal(
    <div role="dialog" aria-label={`Bài #${post.id}`} onClick={close}
      style={{ position: "fixed", inset: 0, background: "#000a", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...box, width: "min(940px, 100%)", maxHeight: "100%", overflow: "auto", display: "flex", gap: 16, flexWrap: "wrap", boxSizing: "border-box" }}>
        <div style={{ flex: "1 1 380px", maxWidth: 500 }}><FbPost post={post} pageName={office?.name ?? "Fanpage"} /></div>
        <PostDetails post={post} name={(r) => displayName(t, r)} onClose={close} />
      </div>
    </div>,
    document.body,
  );
}

function PostDetails({ post, name, onClose }: { post: Post; name: (id: string) => string; onClose: () => void }) {
  const l = fbLayout(post.layout);
  return (
    <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
        <div><div style={{ opacity: 0.6 }}>Bài #{post.id}</div><b style={{ fontSize: 15 }}>{post.title}</b></div>
        <button onClick={onClose} autoFocus style={{ background: "#475569", color: "#fff", border: 0, borderRadius: 6, padding: "6px 10px", cursor: "pointer" }}>Đóng</button>
      </div>
      <div><StatusChip status={post.status} />{post.simulated && <span style={{ marginLeft: 6, fontSize: 11, color: "#fbbf24" }}>mô phỏng, chưa đăng thật</span>}</div>
      <div>
        <div style={{ opacity: 0.6 }}>Bố cục</div>
        {l ? `${l.label}: ${l.images.map((i) => `${i.w}×${i.h}`).join(" + ")}` : post.layout}
      </div>
      {post.scheduledAt && <div>
        <div style={{ opacity: 0.6 }}>Giờ đăng (giờ Việt Nam)</div>
        {fmtWhen(post.scheduledAt)}{post.timeReason && <div style={{ opacity: 0.8, marginTop: 2 }}>{post.timeReason}</div>}
      </div>}
      {post.fbPostId && <div><div style={{ opacity: 0.6 }}>Facebook post id</div><code>{post.fbPostId}</code></div>}
      <div>
        <div style={{ opacity: 0.6, marginBottom: 4 }}>Lịch sử</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 260, overflowY: "auto" }}>
          {post.notes.length === 0 && <div style={{ opacity: 0.6 }}>Chưa có ghi chú.</div>}
          {[...post.notes].reverse().map((n, i) => {
            const c = n.kind === "reject" || n.kind === "ceo_reject" || n.kind === "error" ? "#f87171" : n.kind === "approve" || n.kind === "ceo_approve" ? "#4ade80" : "#94a3b8";
            return (
              <div key={i} style={{ borderLeft: `3px solid ${c}`, paddingLeft: 6 }}>
                <span style={{ opacity: 0.6 }}>{fmtWhen(n.ts)} · {name(n.by)}:</span> {n.text}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
