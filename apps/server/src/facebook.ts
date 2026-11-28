import fs from "node:fs";
import path from "node:path";

/**
 * Đăng bài lên Fanpage qua Graph API (theo tài liệu Meta "Pages API › Posts" và "Page › Photos", v27.0):
 * - Mọi bài có ảnh đi một đường: tải từng ảnh lên /{page}/photos với published=false (thêm temporary=true khi hẹn giờ),
 *   rồi tạo bài ở /{page}/feed với attached_media.
 * - Hẹn giờ: published=false + scheduled_publish_time (Unix giây) + unpublished_content_type=SCHEDULED;
 *   thời điểm phải cách lúc gọi API từ 10 phút đến 30 ngày.
 * Token Page chỉ nằm trong header Authorization; không bao giờ đưa vào URL, log, prompt hay DB.
 */
export interface FacebookConfig { pageId: string; token: string; version: string }

export const MIN_SCHEDULE_MS = 10 * 60_000;
export const MAX_SCHEDULE_MS = 30 * 24 * 3600_000;

export function facebookFromEnv(env = process.env): FacebookConfig | undefined {
  const pageId = env.FB_PAGE_ID?.trim(), token = env.FB_PAGE_ACCESS_TOKEN?.trim();
  if (!pageId || !token) return undefined;
  return { pageId, token, version: env.FB_GRAPH_VERSION?.trim() || "v27.0" };
}

export interface PublishInput { message: string; images: string[]; /** epoch ms; undefined/quá gần = đăng ngay */ at?: number }
export interface PublishResult { postId: string; scheduled: boolean; at: number }

type Fetch = typeof fetch;

export class FacebookError extends Error {
  constructor(message: string, readonly code?: number) { super(message); }
}

export class FacebookPublisher {
  constructor(private cfg: FacebookConfig, private http: Fetch = fetch) {}

  private url(p: string) { return `https://graph.facebook.com/${this.cfg.version}/${p}`; }

  private async call(p: string, init: { method?: string; body?: FormData | URLSearchParams }): Promise<Record<string, unknown>> {
    const res = await this.http(this.url(p), {
      method: init.method ?? "POST", body: init.body,
      headers: { Authorization: `Bearer ${this.cfg.token}` },
      signal: AbortSignal.timeout(120_000),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string; code?: number } };
    if (!res.ok || body.error) {
      const e = body.error;
      const hint = e?.code === 190 ? " (token Page hết hạn hoặc không hợp lệ — cập nhật FB_PAGE_ACCESS_TOKEN)" : "";
      throw new FacebookError(`Facebook lỗi ${res.status}${e?.code ? ` #${e.code}` : ""}: ${(e?.message ?? "không rõ").replaceAll(this.cfg.token, "***")}${hint}`, e?.code);
    }
    return body;
  }

  async publish(input: PublishInput, now = Date.now()): Promise<PublishResult> {
    const scheduled = input.at !== undefined && input.at - now >= MIN_SCHEDULE_MS;
    if (input.at !== undefined && input.at - now > MAX_SCHEDULE_MS) throw new FacebookError("Facebook chỉ cho hẹn giờ trong vòng 30 ngày.");
    const ids: string[] = [];
    for (const file of input.images) {
      const form = new FormData();
      form.append("source", new Blob([fs.readFileSync(file)], { type: /\.png$/i.test(file) ? "image/png" : "image/jpeg" }), path.basename(file));
      form.append("published", "false");
      if (scheduled) form.append("temporary", "true");
      const r = await this.call(`${this.cfg.pageId}/photos`, { body: form });
      ids.push(String(r.id));
    }
    const body = new URLSearchParams({ message: input.message });
    ids.forEach((id, i) => body.append(`attached_media[${i}]`, JSON.stringify({ media_fbid: id })));
    if (scheduled) {
      body.append("published", "false");
      body.append("scheduled_publish_time", String(Math.floor(input.at! / 1000)));
      body.append("unpublished_content_type", "SCHEDULED");
    }
    const r = await this.call(`${this.cfg.pageId}/feed`, { body });
    return { postId: String(r.id), scheduled, at: scheduled ? input.at! : now };
  }

  /** Tương tác của một bài đã đăng (reactions, bình luận, chia sẻ). */
  async engagement(postId: string): Promise<{ reactions: number; comments: number; shares: number } | undefined> {
    try {
      const fields = "reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares";
      const r = (await this.call(`${encodeURIComponent(postId)}?fields=${encodeURIComponent(fields)}`, { method: "GET" })) as {
        reactions?: { summary?: { total_count?: number } }; comments?: { summary?: { total_count?: number } }; shares?: { count?: number };
      };
      return { reactions: r.reactions?.summary?.total_count ?? 0, comments: r.comments?.summary?.total_count ?? 0, shares: r.shares?.count ?? 0 };
    } catch {
      return undefined;
    }
  }
}
