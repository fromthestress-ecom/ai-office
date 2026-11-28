import { fbLayout, type MockPost, type NewEvent, type Post, type PostNote, type PostStatus } from "@ai-office/shared";
import type { PostsApi } from "@ai-office/agents";
import type { Db } from "./db.js";
import type { Media } from "./media.js";
import { MAX_SCHEDULE_MS, type FacebookPublisher } from "./facebook.js";

/** Giờ Việt Nam (UTC+7, không có giờ mùa hè). */
const VN_OFFSET = 7 * 3600_000;
export function parseVnTime(s: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s);
  if (!m) throw new Error(`Giờ phải dạng YYYY-MM-DD HH:mm: ${s}`);
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const t = Date.UTC(y, mo - 1, d, h, mi) - VN_OFFSET;
  const back = new Date(t + VN_OFFSET);
  if (back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || h > 23 || mi > 59) throw new Error(`Ngày giờ không tồn tại: ${s}`);
  return t;
}
export const fmtVn = (t: number) => new Date(t + VN_OFFSET).toISOString().slice(0, 16).replace("T", " ");
const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const weekdayVn = (t: number) => WEEKDAY[new Date(t + VN_OFFSET).getUTCDay()]!;

/** "+Nd HH:mm" (mock) → giờ cụ thể tính từ hôm nay theo giờ Việt Nam. */
export function relativeVn(spec: string, now = Date.now()): number {
  const m = /^\+(\d+)d (\d{2}):(\d{2})$/.exec(spec);
  if (!m) return parseVnTime(spec);
  const today = new Date(now + VN_OFFSET);
  return Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + Number(m[1]), Number(m[2]), Number(m[3])) - VN_OFFSET;
}

export interface PostBoardDeps {
  projectId: string;
  officeId: string;
  roles: { writer: string; designer: string; moderator: string };
  db: Db;
  media: Media;
  /** undefined ⇒ chế độ mô phỏng (không đăng thật). */
  publisher?: FacebookPublisher;
  emit(e: NewEvent): void;
  send(from: string, to: string, text: string): void;
  requestApproval(from: string, title: string, body: string, postId: number): Promise<{ approved: boolean; note?: string }>;
  now?: () => number;
}

/**
 * Bảng bài viết của một dự án: máy trạng thái của quy trình Writer → Kiểm duyệt → Designer → Kiểm duyệt → CEO → đăng.
 * Mọi chuyển bước kiểm tra đúng vai trò + đúng trạng thái; sai thì ném lỗi (agent nhận is_error và tự sửa).
 */
export class PostBoard implements PostsApi {
  private posts = new Map<number, Post>();
  private now: () => number;

  constructor(private d: PostBoardDeps) {
    this.now = d.now ?? Date.now;
    for (const p of d.db.posts(d.projectId)) this.posts.set(p.id, p);
  }

  list(): Post[] { return [...this.posts.values()].sort((a, b) => a.id - b.id); }
  get(id: number): Post | undefined { return this.posts.get(id); }

  private must(id: number, by: string, role: keyof PostBoardDeps["roles"], states: PostStatus[], action: string): Post {
    if (by !== this.d.roles[role]) throw new Error(`Chỉ ${this.d.roles[role]} được ${action}.`);
    const p = this.posts.get(id);
    if (!p) throw new Error(`Không có bài #${id}.`);
    if (!states.includes(p.status)) throw new Error(`Bài #${id} đang ở trạng thái ${p.status}; chỉ ${action} khi ở ${states.join("/")}.`);
    return p;
  }

  private save(p: Post, note?: Omit<PostNote, "ts">): Post {
    p.updatedAt = this.now();
    if (note) p.notes.push({ ...note, ts: p.updatedAt });
    this.posts.set(p.id, p);
    this.d.db.savePost(p);
    this.d.emit({ type: "post.updated", post: structuredClone(p) });
    return p;
  }

  submit(by: string, s: { id?: number; title: string; caption: string; hashtags: string[]; layout: string; imageBriefs: string[] }): Post {
    if (by !== this.d.roles.writer) throw new Error(`Chỉ ${this.d.roles.writer} được gửi bài.`);
    const layout = fbLayout(s.layout);
    if (!layout) throw new Error(`Bố cục lạ: ${s.layout}`);
    if (s.imageBriefs.length !== layout.images.length) throw new Error(`Bố cục ${layout.id} cần đúng ${layout.images.length} mô tả ảnh.`);
    let p: Post;
    if (s.id !== undefined) {
      p = this.must(s.id, by, "writer", ["revise_content"], "gửi lại bài");
      Object.assign(p, { title: s.title, caption: s.caption, hashtags: s.hashtags, imageBriefs: s.imageBriefs, status: "content_review" });
      if (p.layout !== s.layout) { p.layout = s.layout; p.images = []; }
    } else {
      const id = Math.max(0, ...this.posts.keys()) + 1;
      p = {
        id, projectId: this.d.projectId, officeId: this.d.officeId, status: "content_review",
        title: s.title, caption: s.caption, hashtags: s.hashtags, layout: s.layout, imageBriefs: s.imageBriefs,
        images: [], notes: [], updatedAt: this.now(),
      };
    }
    this.save(p, { by, kind: "submit", text: s.id !== undefined ? "Gửi lại sau khi sửa." : "Gửi bài." });
    // Gợi ý đa dạng: 3 bài liền nhau cùng bố cục.
    const recent = this.list().filter((x) => x.id !== p.id).slice(-2).map((x) => x.layout);
    const same = recent.length === 2 && recent.every((l) => l === p.layout) ? ` (Lưu ý: 3 bài liền nhau cùng bố cục ${p.layout}, cân nhắc đổi.)` : "";
    this.d.send(by, this.d.roles.moderator, `Bài #${p.id} "${p.title}" (${layout.label}) chờ duyệt nội dung. Xem bằng list_posts id=${p.id}.${same}`);
    return p;
  }

  review(by: string, r: { id: number; approved: boolean; note: string; sendBackTo?: "writer" | "designer" }): Post {
    const p = this.must(r.id, by, "moderator", ["content_review", "final_review"], "duyệt bài");
    const round = p.status === "content_review" ? 1 : 2;
    if (r.approved) {
      p.status = round === 1 ? "design" : "ready";
      this.save(p, { by, kind: "approve", text: r.note });
      if (round === 1) {
        const l = fbLayout(p.layout)!;
        const spec = l.images.map((im, i) => `${i + 1}. ${im.w}×${im.h}: ${p.imageBriefs[i] ?? ""}`).join("\n");
        this.d.send(by, this.d.roles.designer, `Bài #${p.id} "${p.title}" đã duyệt nội dung, mời làm ảnh (${l.label}), lưu trong posts/${p.id}/:\n${spec}\nGhi chú: ${r.note}`);
      }
      return p;
    }
    const back = round === 1 || r.sendBackTo === "writer" ? "writer" : "designer";
    p.status = back === "writer" ? "revise_content" : "revise_design";
    this.save(p, { by, kind: "reject", text: r.note });
    this.d.send(by, this.d.roles[back], `Bài #${p.id} "${p.title}" cần sửa${back === "writer" ? " nội dung" : " ảnh"}: ${r.note}`);
    return p;
  }

  async attach(by: string, a: { id: number; images: string[] }): Promise<Post> {
    const p = this.must(a.id, by, "designer", ["design", "revise_design"], "nộp ảnh");
    const l = fbLayout(p.layout)!;
    if (a.images.length !== l.images.length) throw new Error(`Bố cục ${l.id} cần đúng ${l.images.length} ảnh (đang ${a.images.length}).`);
    const images = [];
    for (const [i, path] of a.images.entries()) {
      if (path.startsWith("asset:")) throw new Error("Ảnh nộp phải nằm trong workspace (dựng lại bằng compose_image).");
      const dim = await this.d.media.dims(path);
      const want = l.images[i]!;
      if (dim.w !== want.w || dim.h !== want.h) throw new Error(`Ảnh ${i + 1} (${path}) là ${dim.w}×${dim.h}, bố cục ${l.id} cần ${want.w}×${want.h}.`);
      images.push({ path, w: dim.w, h: dim.h });
    }
    p.images = images;
    p.status = "final_review";
    this.save(p, { by, kind: "submit", text: `Nộp ${images.length} ảnh.` });
    this.d.send(by, this.d.roles.moderator, `Bài #${p.id} "${p.title}" đã có ảnh, chờ duyệt vòng 2 (xem từng ảnh bằng view_image).`);
    return p;
  }

  async schedule(by: string, s: { id: number; time: string; reason: string }): Promise<string> {
    const p = this.must(s.id, by, "moderator", ["ready", "failed"], "hẹn giờ đăng");
    const at = parseVnTime(s.time);
    if (at < this.now() - 60_000) throw new Error(`${s.time} đã qua. Chọn giờ trong tương lai (giờ Việt Nam, hiện tại ${fmtVn(this.now())}).`);
    if (at - this.now() > MAX_SCHEDULE_MS) throw new Error("Facebook chỉ cho hẹn giờ trong vòng 30 ngày.");
    p.scheduledAt = at;
    p.timeReason = s.reason;
    p.status = "awaiting_ceo";
    this.save(p, { by, kind: "info", text: `Đề xuất đăng ${weekdayVn(at)} ${fmtVn(at)}: ${s.reason}` });
    return this.askCeoAndPublish(by, p, this.d.publisher);
  }

  private async askCeoAndPublish(by: string, p: Post, publisher: FacebookPublisher | undefined): Promise<string> {
    const at = p.scheduledAt!;
    const body = [
      `Giờ đăng: ${weekdayVn(at)} ${fmtVn(at)} (giờ Việt Nam) — ${p.timeReason ?? ""}`,
      `Bố cục: ${fbLayout(p.layout)?.label ?? p.layout}, ${p.images.length} ảnh.`,
      "", p.caption, p.hashtags.join(" "),
      publisher ? "" : "\n(Chưa cấu hình Facebook: duyệt sẽ chỉ hẹn giờ mô phỏng.)",
    ].join("\n").trim();
    const r = await this.d.requestApproval(by, `Duyệt bài #${p.id}: ${p.title}`, body, p.id);
    if (!r.approved) {
      p.status = "final_review";
      this.save(p, { by: "ceo", kind: "ceo_reject", text: r.note || "CEO từ chối." });
      return `CEO TỪ CHỐI bài #${p.id}.${r.note ? " Ghi chú: " + r.note : ""} Bài quay về final_review: duyệt lại để chọn giờ khác, hoặc trả về writer/designer (review_post approved=false).`;
    }
    this.save(p, { by: "ceo", kind: "ceo_approve", text: r.note || "CEO duyệt." });
    const message = [p.caption, p.hashtags.join(" ")].filter(Boolean).join("\n\n");
    if (!publisher) {
      p.simulated = true;
      p.status = at - this.now() >= 10 * 60_000 ? "scheduled" : "published";
      this.save(p, { by, kind: "info", text: `Mô phỏng: ${p.status === "scheduled" ? "đã hẹn giờ" : "đã đăng"} (chưa cấu hình Facebook).` });
      return `CEO đã DUYỆT. Bài #${p.id} ${p.status === "scheduled" ? `hẹn giờ ${fmtVn(at)}` : "đăng ngay"} (mô phỏng — chưa cấu hình Facebook).`;
    }
    try {
      const res = await publisher.publish({ message, images: p.images.map((im) => this.d.media.resolve(im.path)), at }, this.now());
      p.fbPostId = res.postId;
      p.scheduledAt = res.at;
      p.simulated = false;
      p.status = res.scheduled ? "scheduled" : "published";
      this.save(p, { by, kind: "info", text: res.scheduled ? `Đã hẹn giờ trên Facebook (${fmtVn(res.at)}).` : "Đã đăng lên Facebook." });
      return `CEO đã DUYỆT. Bài #${p.id} ${res.scheduled ? `đã hẹn giờ ${fmtVn(res.at)}` : "đã đăng"} trên Facebook (id ${res.postId}).`;
    } catch (e) {
      p.status = "failed";
      const msg = e instanceof Error ? e.message : String(e);
      this.save(p, { by, kind: "error", text: msg });
      return `Đăng thất bại: ${msg}. Bài ở trạng thái failed; báo Account Manager nếu cần CEO xử lý, hoặc schedule_post lại.`;
    }
  }

  async history(): Promise<string> {
    const all = this.d.db.officePosts(this.d.officeId).filter((p) => p.scheduledAt !== undefined);
    if (!all.length) return "Page chưa có bài nào được đăng/hẹn giờ qua hệ thống. Dùng kinh nghiệm chung (kỹ năng chọn giờ).";
    const now = this.now();
    const rows: string[] = [];
    const buckets = new Map<string, { n: number; score: number }>();
    for (const p of all.slice(0, 30)) {
      const live = !p.simulated && p.fbPostId && p.scheduledAt! <= now;
      const eng = live ? await this.d.publisher?.engagement(p.fbPostId!) : undefined;
      const when = `${weekdayVn(p.scheduledAt!)} ${fmtVn(p.scheduledAt!)}`;
      rows.push(`- #${p.id} ${when} · ${p.layout} · ${p.title}: ${eng ? `${eng.reactions} cảm xúc, ${eng.comments} bình luận, ${eng.shares} chia sẻ` : p.simulated ? "mô phỏng (không có số liệu)" : p.scheduledAt! > now ? "chưa tới giờ đăng" : "không lấy được số liệu"}`);
      if (eng) {
        const h = new Date(p.scheduledAt! + VN_OFFSET).getUTCHours();
        const key = `${String(h - (h % 2)).padStart(2, "0")}–${String(h - (h % 2) + 2).padStart(2, "0")}h`;
        const b = buckets.get(key) ?? { n: 0, score: 0 };
        b.n++; b.score += eng.reactions + eng.comments * 2 + eng.shares * 3;
        buckets.set(key, b);
      }
    }
    const withData = [...buckets.values()].reduce((s, b) => s + b.n, 0);
    const summary = [...buckets].sort((a, b) => b[1].score / b[1].n - a[1].score / a[1].n)
      .map(([k, b]) => `${k}: điểm tương tác TB ${(b.score / b.n).toFixed(1)} (${b.n} bài)`);
    return [
      `Bài gần đây (${all.length} bài, ${withData} bài có số liệu; điểm = cảm xúc + 2×bình luận + 3×chia sẻ):`, ...rows,
      summary.length ? `\nTheo khung giờ:\n${summary.join("\n")}` : "",
      withData < 10 ? "\nChưa đủ ~10 bài có số liệu: vẫn ưu tiên kinh nghiệm chung, ghi nhận để học dần." : "",
    ].join("\n").trim();
  }

  /** Kịch bản mock: gộp bước vào bài (ảnh đã được vẽ sẵn), luôn mô phỏng việc đăng. */
  async mockStep(m: MockPost): Promise<void> {
    const cur = this.posts.get(m.id);
    const p: Post = cur ?? {
      id: m.id, projectId: this.d.projectId, officeId: this.d.officeId, status: "content_review",
      title: "", caption: "", hashtags: [], layout: "single_portrait", imageBriefs: [], images: [], notes: [], updatedAt: this.now(),
    };
    for (const k of ["title", "caption", "hashtags", "layout", "imageBriefs", "timeReason"] as const) if (m[k] !== undefined) (p as Record<string, unknown>)[k] = m[k];
    if (m.images) p.images = m.images.map(({ path, w, h }) => ({ path, w, h }));
    if (m.scheduledAt) p.scheduledAt = relativeVn(m.scheduledAt, this.now());
    p.status = m.status as PostStatus;
    const kind: PostNote["kind"] = m.status === "revise_content" || m.status === "revise_design" ? "reject" : m.by === this.d.roles.moderator ? "approve" : "submit";
    this.save(p, m.note ? { by: m.by, kind, text: m.note } : undefined);
    if (m.status === "awaiting_ceo") void this.askCeoAndPublish(m.by, p, undefined);
  }
}
