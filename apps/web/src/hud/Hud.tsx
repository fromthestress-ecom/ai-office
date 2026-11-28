import { useState } from "react";
import { displayName, getTemplate, roleOf } from "@ai-office/shared";
import { useOffice, type Approval } from "../store";
import type { Post } from "@ai-office/shared";
import { sendCommand } from "../net";
import { Deliverables } from "./Deliverables";
import { Posts, PostModal, usePostView } from "./Posts";
import { Brand } from "./Brand";
import { FbPost, fmtWhen } from "./FbPost";
import { CollapseButton } from "./Collapse";
import { useOnboarding, useUi, type TagKey } from "../ui";
import { useTime, type TimeMode } from "../scene/env";

const box: React.CSSProperties = { background: "#0b1020e6", color: "#e8edf5", borderRadius: 10, padding: 12, font: "13px system-ui", backdropFilter: "blur(6px)" };
const btn = (bg: string): React.CSSProperties => ({ background: bg, color: "#fff", border: 0, borderRadius: 6, padding: "6px 12px", cursor: "pointer", font: "600 12px system-ui" });

export function Hud() {
  const { connected, mock, projectId, approvals, feed, tasks, totalTokens, offices, officeId, templateId, posts } = useOffice();
  const template = getTemplate(templateId);
  const office = offices.find((o) => o.id === officeId);
  const nm = (r: string) => displayName(template, r);
  const entry = roleOf(template, template.entryRole);
  const [text, setText] = useState("");
  const send = (t: string) => {
    if (!t || !officeId) return;
    sendCommand(projectId ? { type: "ceo.message", projectId, text: t } : { type: "project.create", brief: t, officeId });
    setText("");
  };
  const submit = () => send(text.trim());
  const list = Object.values(tasks);
  const mainCollapsed = useUi((u) => !!u.collapsed.main), tasksCollapsed = useUi((u) => !!u.collapsed.tasks);

  return (
    <div className="hud" style={{ position: "fixed", inset: 0, pointerEvents: "none", display: "flex", justifyContent: "space-between", padding: 12, gap: 12 }}>
      <div className="hud-left" style={{ ...box, pointerEvents: "auto", alignSelf: "flex-start", width: 340, display: "flex", flexDirection: "column", gap: 8, maxHeight: "calc(100vh - 24px)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <b>{template.icon} AI Office</b>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ color: connected ? "#6ee7a8" : "#f87171" }}>● {connected ? (mock ? "mock" : "live") : "mất kết nối"}</span>
            <CollapseButton id="main" label="bảng điều khiển" />
          </span>
        </div>
        {!mainCollapsed && <>
        <OfficeSwitcher />
        <div style={{ display: "flex", gap: 6 }}>
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) submit(); }}
            placeholder={projectId ? `Nhắn ${entry?.name ?? "điều hành"}…` : `Giao dự án mới cho ${office?.name ?? "công ty"}…`}
            style={{ flex: 1, padding: 8, borderRadius: 6, border: "1px solid #334", background: "#151b2e", color: "#fff" }} />
          <button style={btn("#3b82f6")} onClick={submit}>Gửi</button>
        </div>
        {!projectId && officeId && (
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }} aria-label="Gợi ý dự án">
            {template.sampleBriefs.map((b) => (
              <button key={b} onClick={() => send(b)}
                style={{ background: "#1e293b", color: "#cbd5e1", border: "1px solid #334155", borderRadius: 14, padding: "3px 9px", cursor: "pointer", font: "12px system-ui" }}>{b}</button>
            ))}
          </div>
        )}
        {projectId && (
          <div style={{ display: "flex", gap: 6 }}>
            <button style={btn("#64748b")} onClick={() => sendCommand({ type: "project.pause", projectId })}>⏸ Tạm dừng</button>
            <button style={btn("#64748b")} onClick={() => sendCommand({ type: "project.resume", projectId })}>▶ Tiếp</button>
            <button style={btn("#b91c1c")} onClick={() => sendCommand({ type: "project.stop", projectId })}>⏹ Dừng</button>
          </div>
        )}
        <TimeToggle />
        <TagToggles />
        <div style={{ opacity: 0.7 }}>Tokens: {totalTokens.toLocaleString()}</div>
        <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
          {[...feed].reverse().map((f) => (
            <div key={f.key} style={{ opacity: f.kind === "tool" ? 0.6 : 1, borderLeft: `3px solid ${f.kind === "msg" ? "#60a5fa" : f.kind === "phase" ? "#fbbf24" : f.kind === "sys" ? "#f87171" : "#475569"}`, paddingLeft: 6 }}>
              {f.kind === "tool"
                ? f.text.replace(/^(\w+):/, (_, a) => nm(a) + ":")
                : f.text.replace(/^(\w+) →/, (_, a) => nm(a) + " →").replace(/→ (\w+):/, (_, b) => "→ " + nm(b) + ":")}
            </div>
          ))}
        </div>
        </>}
      </div>

      <div className="hud-right" style={{ display: "flex", flexDirection: "column", gap: 12, width: 340, pointerEvents: "none", alignSelf: "flex-start", maxHeight: "calc(100vh - 24px)", overflowY: "auto" }}>
        {approvals.map((a) => <ApprovalCard key={a.id} a={a} name={nm} post={a.postId !== undefined ? posts[a.postId] : undefined} pageName={office?.name ?? "Fanpage"} />)}
        <Posts />
        <Brand />
        <Deliverables />
        <PostModal />
        {list.length > 0 && (
          <div style={{ ...box, pointerEvents: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b>📋 Task board <span style={{ opacity: 0.6, fontWeight: 400 }}>({list.length})</span></b>
              <CollapseButton id="tasks" label="task board" />
            </div>
            {!tasksCollapsed && list.map((t) => (
              <div key={t.id} style={{ marginTop: 4 }}>
                <span style={{ opacity: 0.6 }}>#{t.id}</span> {t.title} <span style={{ opacity: 0.6 }}>({nm(t.assignee)})</span>
                <span style={{ float: "right", color: t.status === "done" ? "#6ee7a8" : "#93c5fd" }}>{t.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Thẻ duyệt của CEO; duyệt bài đăng thì kèm bản xem trước kiểu Facebook và ô ghi chú. */
function ApprovalCard({ a, name, post, pageName }: { a: Approval; name: (id: string) => string; post?: Post; pageName: string }) {
  const [note, setNote] = useState("");
  const open = usePostView((v) => v.open);
  const resolve = (approved: boolean) => sendCommand({ type: "approval.resolve", projectId: a.projectId, id: a.id, approved, ...(note.trim() ? { note: note.trim() } : {}) });
  return (
    <div style={{ ...box, pointerEvents: "auto", border: "1px solid #fbbf24" }}>
      <div style={{ color: "#fbbf24", fontWeight: 700 }}>✅ Cần CEO duyệt — {name(a.from)}</div>
      <div style={{ fontWeight: 600, margin: "4px 0" }}>{a.title}</div>
      {post ? (
        <>
          {post.scheduledAt && <div style={{ marginBottom: 6 }}>🕒 <b>{fmtWhen(post.scheduledAt)}</b> <span style={{ opacity: 0.8 }}>{post.timeReason}</span></div>}
          <div style={{ maxHeight: 360, overflowY: "auto", borderRadius: 8, marginBottom: 6 }}><FbPost post={post} pageName={pageName} compact /></div>
          <button onClick={() => open(post.id)} style={{ ...btn("#334155"), marginBottom: 6 }}>Phóng to bài</button>
        </>
      ) : <div style={{ whiteSpace: "pre-wrap", opacity: 0.85, marginBottom: 8, maxHeight: 200, overflowY: "auto" }}>{a.body}</div>}
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú (tuỳ chọn, vd. lý do từ chối)" aria-label="Ghi chú duyệt"
        style={{ width: "100%", boxSizing: "border-box", padding: 6, borderRadius: 6, border: "1px solid #334", background: "#151b2e", color: "#fff", marginBottom: 6 }} />
      <div style={{ display: "flex", gap: 6 }}>
        <button style={btn("#16a34a")} onClick={() => resolve(true)}>{post ? "Duyệt & đăng" : "Duyệt"}</button>
        <button style={btn("#dc2626")} onClick={() => resolve(false)}>Từ chối</button>
      </div>
    </div>
  );
}

const TIME_OPTS: [TimeMode, string][] = [["auto", "Tự động"], ["day", "☀ Ngày"], ["night", "🌙 Đêm"]];
function TimeToggle() {
  const { mode, setMode } = useTime();
  return (
    <div style={{ display: "flex", gap: 4 }} role="group" aria-label="Thời gian trong ngày">
      {TIME_OPTS.map(([m, label]) => (
        <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
          style={{ ...btn(mode === m ? "#3b82f6" : "#334155"), flex: 1 }}>{label}</button>
      ))}
    </div>
  );
}

const TAG_OPTS: [TagKey, string][] = [["names", "Tên"], ["bubbles", "Thoại"], ["zones", "Khu vực"]];
/** Bật/tắt các nhãn thông tin trong cảnh 3D (tên nhân viên, bong bóng thoại, tên khu vực + giai đoạn). */
function TagToggles() {
  const tags = useUi((u) => u.tags), toggle = useUi((u) => u.toggleTag);
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "center" }} role="group" aria-label="Nhãn thông tin trong cảnh 3D">
      <span style={{ opacity: 0.7, fontSize: 12, marginRight: 2 }}>Nhãn</span>
      {TAG_OPTS.map(([k, label]) => (
        <button key={k} onClick={() => toggle(k)} aria-pressed={tags[k]} title={`${tags[k] ? "Ẩn" : "Hiện"} nhãn ${label.toLowerCase()}`}
          style={{ ...btn(tags[k] ? "#3b82f6" : "#334155"), flex: 1, opacity: tags[k] ? 1 : 0.75 }}>{tags[k] ? "● " : "○ "}{label}</button>
      ))}
    </div>
  );
}

/** Chọn văn phòng đang xem, hoặc mở màn chọn ngành để tạo văn phòng mới. */
function OfficeSwitcher() {
  const offices = useOffice((s) => s.offices), officeId = useOffice((s) => s.officeId);
  const selectOffice = useOffice((s) => s.selectOffice), openOnboarding = useOnboarding((s) => s.setOpen);
  if (!offices.length) return null;
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <select aria-label="Văn phòng" value={officeId ?? ""} onChange={(e) => (e.target.value === "+" ? openOnboarding(true) : selectOffice(e.target.value))}
        style={{ flex: 1, minWidth: 0, padding: 6, borderRadius: 6, border: "1px solid #334", background: "#151b2e", color: "#fff", font: "13px system-ui" }}>
        {offices.map((o) => <option key={o.id} value={o.id}>{getTemplate(o.industry).icon} {o.name} · {getTemplate(o.industry).name}</option>)}
        <option value="+">＋ Văn phòng mới…</option>
      </select>
    </div>
  );
}
