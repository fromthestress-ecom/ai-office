import { useState } from "react";
import { fbLayout, type Post, type PostStatus } from "@ai-office/shared";
import { imageUrl } from "../api";

export const STATUS_LABEL: Record<PostStatus, string> = {
  content_review: "Chờ duyệt nội dung",
  revise_content: "Writer đang sửa",
  design: "Đang làm ảnh",
  revise_design: "Designer đang sửa",
  final_review: "Chờ duyệt ảnh",
  ready: "Đạt, chờ chọn giờ",
  awaiting_ceo: "Chờ CEO duyệt",
  scheduled: "Đã hẹn giờ",
  published: "Đã đăng",
  failed: "Đăng lỗi",
};
export const STATUS_COLOR: Record<PostStatus, string> = {
  content_review: "#60a5fa", revise_content: "#f59e0b", design: "#a78bfa", revise_design: "#f59e0b", final_review: "#60a5fa",
  ready: "#2dd4bf", awaiting_ceo: "#fbbf24", scheduled: "#22c55e", published: "#16a34a", failed: "#ef4444",
};

export function StatusChip({ status }: { status: PostStatus }) {
  const c = STATUS_COLOR[status];
  return <span style={{ fontSize: 11, padding: "1px 7px", borderRadius: 10, border: `1px solid ${c}`, color: c, whiteSpace: "nowrap" }}>{STATUS_LABEL[status]}</span>;
}

const VN = 7 * 3600_000;
const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
/** "T3 01/12 16:30" theo giờ Việt Nam. */
export function fmtWhen(t: number) {
  const d = new Date(t + VN);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${DOW[d.getUTCDay()]} ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/**
 * Cách Facebook xếp ảnh theo bố cục: lưới CSS (cột, hàng, vị trí từng ảnh) + tỉ lệ khung.
 * Ảnh đơn giữ đúng tỉ lệ; bài nhiều ảnh hiển thị trong khung gần vuông như trên bảng tin.
 */
function grid(layout: string, n: number): { cols: string; rows: string; areas: string[]; aspect: string } {
  const one = (r: string) => ({ cols: "1fr", rows: "1fr", areas: ["1 / 1 / 2 / 2"], aspect: r });
  switch (layout) {
    case "two_landscape": return { cols: "1fr", rows: "1fr 1fr", areas: ["1 / 1 / 2 / 2", "2 / 1 / 3 / 2"], aspect: "1 / 1" };
    case "two_portrait": return { cols: "1fr 1fr", rows: "1fr", areas: ["1 / 1 / 2 / 2", "1 / 2 / 2 / 3"], aspect: "1 / 1" };
    case "three_main_landscape": return { cols: "1fr 1fr", rows: "2fr 1fr", areas: ["1 / 1 / 2 / 3", "2 / 1 / 3 / 2", "2 / 2 / 3 / 3"], aspect: "1 / 1" };
    case "three_main_portrait": return { cols: "2fr 1fr", rows: "1fr 1fr", areas: ["1 / 1 / 3 / 2", "1 / 2 / 2 / 3", "2 / 2 / 3 / 3"], aspect: "1 / 1" };
    case "four_square": return { cols: "1fr 1fr", rows: "1fr 1fr", areas: ["1 / 1 / 2 / 2", "1 / 2 / 2 / 3", "2 / 1 / 3 / 2", "2 / 2 / 3 / 3"], aspect: "1 / 1" };
    case "four_main_landscape": return { cols: "1fr 1fr 1fr", rows: "2fr 1fr", areas: ["1 / 1 / 2 / 4", "2 / 1 / 3 / 2", "2 / 2 / 3 / 3", "2 / 3 / 3 / 4"], aspect: "1 / 1" };
    case "four_main_portrait": return { cols: "2fr 1fr", rows: "1fr 1fr 1fr", areas: ["1 / 1 / 4 / 2", "1 / 2 / 2 / 3", "2 / 2 / 3 / 3", "3 / 2 / 4 / 3"], aspect: "1 / 1" };
    case "five_square": return { cols: "repeat(6, 1fr)", rows: "3fr 2fr", areas: ["1 / 1 / 2 / 4", "1 / 4 / 2 / 7", "2 / 1 / 3 / 3", "2 / 3 / 3 / 5", "2 / 5 / 3 / 7"], aspect: "1 / 1" };
    case "five_portrait": return { cols: "1fr 1fr", rows: "repeat(6, 1fr)", areas: ["1 / 1 / 4 / 2", "4 / 1 / 7 / 2", "1 / 2 / 3 / 3", "3 / 2 / 5 / 3", "5 / 2 / 7 / 3"], aspect: "1 / 1" };
    default: {
      const l = fbLayout(layout)?.images[0];
      return n <= 1 && l ? one(`${l.w} / ${l.h}`) : one("4 / 5");
    }
  }
}

/** Bản xem trước bài đăng giống bảng tin Facebook (caption + lưới ảnh theo bố cục). */
export function FbPost({ post, pageName, compact = false }: { post: Post; pageName: string; compact?: boolean }) {
  const [more, setMore] = useState(false);
  const g = grid(post.layout, post.images.length);
  const long = post.caption.length > (compact ? 140 : 320);
  const caption = long && !more ? post.caption.slice(0, compact ? 140 : 320).trimEnd() + "…" : post.caption;
  const initials = pageName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div style={{ background: "#fff", color: "#050505", borderRadius: 8, overflow: "hidden", font: `${compact ? 12 : 14}px/1.35 system-ui, -apple-system, "Segoe UI", sans-serif` }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", padding: compact ? "8px 10px" : "12px 14px" }}>
        <div style={{ width: compact ? 28 : 40, height: compact ? 28 : 40, borderRadius: "50%", background: "#1877f2", color: "#fff", display: "grid", placeItems: "center", fontWeight: 700, flexShrink: 0 }}>{initials || "P"}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pageName}</div>
          <div style={{ color: "#65676b", fontSize: compact ? 11 : 12 }}>
            {post.scheduledAt ? `${post.status === "published" ? "Đã đăng" : "Hẹn giờ"} ${fmtWhen(post.scheduledAt)}` : "Bản nháp"} · 🌐{post.simulated ? " · mô phỏng" : ""}
          </div>
        </div>
      </div>
      <div style={{ padding: compact ? "0 10px 8px" : "0 14px 10px", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
        {caption}
        {long && <button onClick={() => setMore(!more)} style={{ all: "unset", cursor: "pointer", fontWeight: 600, color: "#65676b", marginLeft: 4 }}>{more ? "Thu gọn" : "Xem thêm"}</button>}
        {post.hashtags.length > 0 && <div style={{ color: "#1877f2", marginTop: 4 }}>{post.hashtags.join(" ")}</div>}
      </div>
      {post.images.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: g.cols, gridTemplateRows: g.rows, gap: 2, aspectRatio: g.aspect, background: "#e4e6eb" }}>
          {post.images.map((im, i) => (
            <img key={im.path} src={imageUrl(post.projectId, im.path, post.updatedAt)} alt={`Ảnh ${i + 1} (${im.w}×${im.h})`} title={`${im.path} · ${im.w}×${im.h}`}
              style={{ gridArea: g.areas[i] ?? "auto", width: "100%", height: "100%", objectFit: "cover", display: "block", minHeight: 0 }} />
          ))}
        </div>
      ) : (
        <div style={{ margin: compact ? "0 10px 10px" : "0 14px 12px", padding: 12, border: "1px dashed #ccd0d5", borderRadius: 6, color: "#65676b", fontSize: 12 }}>
          {fbLayout(post.layout)?.label ?? post.layout} — chưa có ảnh.
          {post.imageBriefs.map((b, i) => <div key={i}>{i + 1}. {b}</div>)}
        </div>
      )}
      {!compact && <div style={{ display: "flex", justifyContent: "space-around", borderTop: "1px solid #ced0d4", margin: "0 14px", padding: "6px 0", color: "#65676b", fontWeight: 600, fontSize: 13 }}>
        <span>👍 Thích</span><span>💬 Bình luận</span><span>↗ Chia sẻ</span>
      </div>}
    </div>
  );
}
