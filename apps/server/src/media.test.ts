import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { Media, openAiSize, renderCompose } from "./media.js";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "media-"));

describe("compose", () => {
  it("renders exactly w×h and reports text coverage and safe-zone warnings", async () => {
    const r = await renderCompose(
      { out: "a.png", w: 1080, h: 1350, background: { gradient: ["#fbbf24", "#f97316"] },
        texts: [{ text: "Mousse xoài — vị hè mới", x: 0.5, y: 0.4, size: 80, weight: "bold" }, { text: "Sát mép", x: 0, y: 0, size: 40, align: "left" }] },
      () => Promise.reject(new Error("x")),
    );
    const img = await loadImage(r.png);
    expect([img.width, img.height]).toEqual([1080, 1350]);
    expect(r.textRatio).toBeGreaterThan(0);
    expect(r.warnings.some((w) => w.includes("vùng an toàn"))).toBe(true);
  });

  it("has real Vietnamese glyphs (not the missing-glyph box)", async () => {
    await renderCompose({ out: "x.png", w: 64, h: 64, background: {}, texts: [] }, () => Promise.reject(new Error()));
    const g = createCanvas(10, 10).getContext("2d");
    g.font = '40px "BVP"';
    const missing = g.measureText("￿").width;
    for (const ch of ["ỗ", "ữ", "Đ", "ậ"]) expect(g.measureText(ch).width, ch).not.toBe(missing);
  });

  it("maps target ratios to the nearest OpenAI size", () => {
    expect(openAiSize(1080, 1350)).toBe("1024x1536");
    expect(openAiSize(1200, 1200)).toBe("1024x1024");
    expect(openAiSize(1920, 960)).toBe("1536x1024");
  });
});

describe("Media", () => {
  it("writes inside the workspace, reads customer assets, and refuses escapes", async () => {
    const ws = tmp(), office = tmp();
    fs.mkdirSync(path.join(office, "assets"));
    const m = new Media({ workspaceDir: ws, officeDir: office, imageBudget: 1 });
    const msg = await m.compose("designer", { out: "posts/1/1.png", w: 600, h: 1200, background: { color: "#123456" }, texts: [] });
    expect(msg).toContain("600×1200");
    fs.copyFileSync(path.join(ws, "posts/1/1.png"), path.join(office, "assets", "banh.png"));
    expect(await m.dims("asset:banh.png")).toEqual({ w: 600, h: 1200 });
    expect(m.assets()).toContain("asset:banh.png");
    const v = await m.view("posts/1/1.png");
    expect(v.mediaType).toBe("image/jpeg");
    await expect(m.compose("designer", { out: "../evil.png", w: 64, h: 64, background: {}, texts: [] })).rejects.toThrow();
    await expect(m.dims("asset:../x.png")).rejects.toThrow();
    await expect(m.generate("designer", { prompt: "x", out: "a.png", w: 64, h: 64 })).rejects.toThrow(/OPENAI_API_KEY/);
  });
});
