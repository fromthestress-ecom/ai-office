import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FacebookPublisher, facebookFromEnv } from "./facebook.js";

const TOKEN = "SECRET_TOKEN_123";
function fakeFetch(fail?: { status: number; body: unknown }) {
  const calls: { url: string; method: string; auth: string; body: FormData | URLSearchParams | undefined }[] = [];
  let n = 0;
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method ?? "GET", auth: (init.headers as Record<string, string>).Authorization!, body: init.body as never });
    if (fail) return new Response(JSON.stringify(fail.body), { status: fail.status });
    return new Response(JSON.stringify({ id: url.endsWith("/feed") ? "PAGE_POST" : `PHOTO${++n}` }), { status: 200 });
  }) as unknown as typeof fetch;
  return { f, calls };
}
const img = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "fb-")); const p = path.join(d, "a.png"); fs.writeFileSync(p, Buffer.from([0x89, 0x50, 0x4e, 0x47])); return p; };
const cfg = { pageId: "PAGE", token: TOKEN, version: "v27.0" };

describe("FacebookPublisher", () => {
  it("schedules a multi-photo post: temporary unpublished photos, then a scheduled feed post", async () => {
    const { f, calls } = fakeFetch();
    const now = Date.UTC(2026, 10, 28, 3, 0);
    const at = now + 24 * 3600_000;
    const r = await new FacebookPublisher(cfg, f).publish({ message: "Xin chào", images: [img(), img()], at }, now);
    expect(r).toEqual({ postId: "PAGE_POST", scheduled: true, at });
    expect(calls.map((c) => c.url)).toEqual([
      "https://graph.facebook.com/v27.0/PAGE/photos", "https://graph.facebook.com/v27.0/PAGE/photos", "https://graph.facebook.com/v27.0/PAGE/feed"]);
    const photo = calls[0]!.body as FormData;
    expect(photo.get("published")).toBe("false");
    expect(photo.get("temporary")).toBe("true");
    const feed = calls[2]!.body as URLSearchParams;
    expect(feed.get("attached_media[0]")).toBe('{"media_fbid":"PHOTO1"}');
    expect(feed.get("attached_media[1]")).toBe('{"media_fbid":"PHOTO2"}');
    expect(feed.get("published")).toBe("false");
    expect(feed.get("scheduled_publish_time")).toBe(String(at / 1000));
    expect(feed.get("unpublished_content_type")).toBe("SCHEDULED");
    for (const c of calls) { expect(c.url).not.toContain(TOKEN); expect(c.auth).toBe(`Bearer ${TOKEN}`); }
  });

  it("publishes immediately when the time is closer than 10 minutes", async () => {
    const { f, calls } = fakeFetch();
    const now = 1_800_000_000_000;
    const r = await new FacebookPublisher(cfg, f).publish({ message: "Ngay", images: [img()], at: now + 60_000 }, now);
    expect(r.scheduled).toBe(false);
    expect((calls[0]!.body as FormData).get("temporary")).toBeNull();
    expect((calls[1]!.body as URLSearchParams).get("published")).toBeNull();
  });

  it("rejects schedules beyond 30 days and never leaks the token in errors", async () => {
    const now = 1_800_000_000_000;
    await expect(new FacebookPublisher(cfg, fakeFetch().f).publish({ message: "x", images: [], at: now + 31 * 24 * 3600_000 }, now)).rejects.toThrow(/30 ngày/);
    const { f } = fakeFetch({ status: 400, body: { error: { message: `Invalid token ${TOKEN}`, code: 190 } } });
    const err = await new FacebookPublisher(cfg, f).publish({ message: "x", images: [] }, now).catch((e: Error) => e);
    expect(String(err)).toContain("#190");
    expect(String(err)).not.toContain(TOKEN);
  });

  it("is configured only with both page id and token", () => {
    expect(facebookFromEnv({ FB_PAGE_ID: "1" })).toBeUndefined();
    expect(facebookFromEnv({ FB_PAGE_ID: "1", FB_PAGE_ACCESS_TOKEN: "t" })).toEqual({ pageId: "1", token: "t", version: "v27.0" });
  });
});
