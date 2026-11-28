import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { createCanvas, GlobalFonts, loadImage, type Image, type SKRSContext2D } from "@napi-rs/canvas";
import { resolveInside, type ComposeSpec, type MediaApi } from "@ai-office/agents";
import type { MockImage } from "@ai-office/shared";

// ---- Font tiếng Việt (Be Vietnam Pro, OFL) ----
const FONT = "BVP", FONT_BOLD = "BVP Bold";
let fontsReady = false;
function registerFonts() {
  if (fontsReady) return;
  const dir = path.join(path.dirname(createRequire(import.meta.url).resolve("@fontsource/be-vietnam-pro/package.json")), "files");
  for (const sub of ["latin", "latin-ext", "vietnamese"]) {
    GlobalFonts.registerFromPath(path.join(dir, `be-vietnam-pro-${sub}-400-normal.woff2`), FONT);
    GlobalFonts.registerFromPath(path.join(dir, `be-vietnam-pro-${sub}-700-normal.woff2`), FONT_BOLD);
  }
  fontsReady = true;
}

const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;
export const ASSET_NAME = /^[\w.-]{1,80}$/;

export interface MediaOptions {
  workspaceDir: string;
  /** Thư mục tài sản của văn phòng (BRAND.md + assets/). */
  officeDir: string;
  /** Số ảnh AI tối đa cho dự án. */
  imageBudget: number;
  openai?: { apiKey: string; model: string; quality: string };
  /** Gọi sau khi ghi một ảnh (để web làm mới danh sách file). */
  onWrite?: (rel: string) => void;
}

/** Cắt phủ (cover) ảnh nguồn vào khung w×h. */
function drawCover(g: SKRSContext2D, img: Image, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/** Chia chữ thành các dòng vừa chiều rộng (giữ xuống dòng có sẵn). */
function wrap(g: SKRSContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > maxW) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Vẽ ảnh theo đặc tả compose. Trả về PNG và tỉ lệ diện tích bị chữ phủ. */
export async function renderCompose(spec: ComposeSpec, load: (ref: string) => Promise<Image>): Promise<{ png: Buffer; textRatio: number; warnings: string[] }> {
  registerFonts();
  const { w, h } = spec;
  const c = createCanvas(w, h);
  const g = c.getContext("2d");
  const warnings: string[] = [];

  const bg = spec.background;
  if (bg.gradient) {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bg.gradient[0]);
    grad.addColorStop(1, bg.gradient[1]);
    g.fillStyle = grad;
  } else g.fillStyle = bg.color ?? "#ffffff";
  g.fillRect(0, 0, w, h);
  if (bg.image) drawCover(g, await load(bg.image), w, h);

  let textArea = 0;
  const safe = Math.round(Math.min(w, h) * 0.04);
  for (const t of spec.texts ?? []) {
    g.font = `${t.size}px "${t.weight === "bold" ? FONT_BOLD : FONT}"`;
    const boxW = (t.width ?? 0.8) * w;
    const lines = wrap(g, t.text, boxW);
    const lh = t.size * 1.25;
    const textW = Math.min(boxW, Math.max(...lines.map((l) => g.measureText(l).width)));
    const align = t.align ?? "center";
    const left = align === "left" ? t.x * w : align === "right" ? t.x * w - textW : t.x * w - textW / 2;
    const top = t.y * h;
    const pad = t.box ? t.size * 0.4 : 0;
    const blockH = lines.length * lh;
    if (left - pad < safe || top - pad < safe || left + textW + pad > w - safe || top + blockH + pad > h - safe) {
      warnings.push(`Chữ "${t.text.slice(0, 30)}" nằm ngoài vùng an toàn (cách mép < ${safe}px).`);
    }
    if (t.box) {
      g.fillStyle = t.box;
      g.beginPath();
      g.roundRect(left - pad, top - pad, textW + pad * 2, blockH + pad * 2, pad);
      g.fill();
    }
    g.fillStyle = t.color ?? "#ffffff";
    g.textBaseline = "top";
    g.textAlign = align;
    const x = align === "left" ? left : align === "right" ? left + textW : left + textW / 2;
    if (!t.box) { g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = t.size * 0.15; }
    lines.forEach((l, i) => g.fillText(l, x, top + i * lh + (lh - t.size) / 2));
    g.shadowColor = "transparent"; g.shadowBlur = 0;
    textArea += (textW + pad * 2) * (blockH + pad * 2);
  }
  if (spec.logo) {
    const img = await load(spec.logo.image);
    const lw = spec.logo.width * w, lh = (img.height / img.width) * lw;
    g.drawImage(img, spec.logo.x * w, spec.logo.y * h, lw, lh);
  }
  const textRatio = Math.min(1, textArea / (w * h));
  if (textRatio > 0.2) warnings.push(`Chữ chiếm ~${Math.round(textRatio * 100)}% diện tích (nên dưới 20%).`);
  return { png: await c.encode("png"), textRatio, warnings };
}

/** Ảnh mẫu cho kịch bản mock: gradient + chữ giữa ảnh (không gọi API). */
export async function renderMockImage(m: MockImage): Promise<Buffer> {
  const size = Math.round(Math.min(m.w, m.h) * 0.09);
  const { png } = await renderCompose(
    { out: m.path, w: m.w, h: m.h, background: { gradient: m.bg }, texts: [{ text: m.text, x: 0.5, y: 0.42, width: 0.8, size, weight: "bold", align: "center" }] },
    () => Promise.reject(new Error("no images in mock")),
  );
  return png;
}

/** Kích thước OpenAI hỗ trợ gần nhất với tỉ lệ mong muốn. */
export function openAiSize(w: number, h: number): "1024x1024" | "1536x1024" | "1024x1536" {
  const r = w / h;
  return r > 1.2 ? "1536x1024" : r < 1 / 1.2 ? "1024x1536" : "1024x1024";
}

/** Công cụ ảnh cho một dự án: đọc/ghi trong workspace, ảnh khách qua "asset:<tên>". */
export class Media implements MediaApi {
  private generated = 0;
  constructor(private o: MediaOptions) {}

  get assetsDir() { return path.join(this.o.officeDir, "assets"); }

  /** Đường dẫn tuyệt đối của ảnh nguồn (workspace hoặc asset:). Ném lỗi nếu thoát thư mục cho phép. */
  resolve(ref: string): string {
    if (ref.startsWith("asset:")) {
      const name = ref.slice(6);
      if (!ASSET_NAME.test(name)) throw new Error(`Tên ảnh khách không hợp lệ: ${name}`);
      const p = path.join(this.assetsDir, name);
      if (!fs.existsSync(p)) throw new Error(`Không có ảnh khách ${name}. Xem list_assets.`);
      return p;
    }
    return resolveInside(this.o.workspaceDir, ref);
  }

  private async load(ref: string): Promise<Image> {
    const p = this.resolve(ref);
    if (!IMAGE_EXT.test(p)) throw new Error(`Không phải ảnh png/jpg/webp: ${ref}`);
    return loadImage(fs.readFileSync(p));
  }

  private write(out: string, png: Buffer) {
    if (!/\.png$/i.test(out)) throw new Error("out phải là file .png trong workspace (vd. posts/1/1.png).");
    const target = resolveInside(this.o.workspaceDir, out);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, png);
    this.o.onWrite?.(out);
  }

  async dims(ref: string): Promise<{ w: number; h: number }> {
    const img = await this.load(ref);
    return { w: img.width, h: img.height };
  }

  async compose(_by: string, spec: ComposeSpec): Promise<string> {
    const r = await renderCompose(spec, (ref) => this.load(ref));
    this.write(spec.out, r.png);
    return [`Đã ghi ${spec.out} (${spec.w}×${spec.h}). Chữ chiếm ~${Math.round(r.textRatio * 100)}% diện tích.`, ...r.warnings.map((x) => `⚠ ${x}`)].join("\n");
  }

  async generate(_by: string, req: { prompt: string; out: string; w: number; h: number; references?: string[] }): Promise<string> {
    const ai = this.o.openai;
    if (!ai) throw new Error("Chưa cấu hình OPENAI_API_KEY: không tạo được ảnh AI. Dùng ảnh khách (asset:<tên>) hoặc nền màu/gradient với compose_image.");
    if (this.generated >= this.o.imageBudget) throw new Error(`Đã dùng hết ngân sách ${this.o.imageBudget} ảnh AI của dự án. Dùng ảnh khách hoặc nền màu.`);
    const size = openAiSize(req.w, req.h);
    const prompt = `${req.prompt}\n\nKhông có chữ, số, logo hay watermark trong ảnh. Bố cục chừa khoảng trống để chèn chữ sau.`;
    let res: Response;
    if (req.references?.length) {
      const form = new FormData();
      form.append("model", ai.model);
      form.append("prompt", prompt);
      form.append("size", size);
      form.append("quality", ai.quality);
      for (const ref of req.references) {
        const p = this.resolve(ref);
        const type = /\.png$/i.test(p) ? "image/png" : /\.webp$/i.test(p) ? "image/webp" : "image/jpeg";
        form.append("image[]", new Blob([fs.readFileSync(p)], { type }), path.basename(p));
      }
      res = await fetch("https://api.openai.com/v1/images/edits", {
        method: "POST", headers: { Authorization: `Bearer ${ai.apiKey}` }, body: form, signal: AbortSignal.timeout(180_000),
      });
    } else {
      res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { Authorization: `Bearer ${ai.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: ai.model, prompt, size, quality: ai.quality, n: 1 }),
        signal: AbortSignal.timeout(180_000),
      });
    }
    const body = (await res.json().catch(() => ({}))) as { data?: { b64_json?: string }[]; error?: { message?: string } };
    if (!res.ok || !body.data?.[0]?.b64_json) throw new Error(`OpenAI lỗi ${res.status}: ${body.error?.message ?? "không có ảnh trả về"}`);
    this.generated++;
    const src = await loadImage(Buffer.from(body.data[0].b64_json, "base64"));
    const c = createCanvas(req.w, req.h);
    drawCover(c.getContext("2d"), src, req.w, req.h);
    this.write(req.out, await c.encode("png"));
    return `Đã tạo ${req.out} (${req.w}×${req.h}, sinh ở ${size} rồi cắt). Còn ${this.o.imageBudget - this.generated} lượt ảnh AI.`;
  }

  async view(ref: string) {
    const img = await this.load(ref);
    const s = Math.min(1, 1568 / Math.max(img.width, img.height));
    const c = createCanvas(Math.round(img.width * s), Math.round(img.height * s));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return { data: (await c.encode("jpeg", 85)).toString("base64"), mediaType: "image/jpeg" as const, w: img.width, h: img.height };
  }

  assets(): string {
    const brandFile = path.join(this.o.officeDir, "BRAND.md");
    const brand = fs.existsSync(brandFile) ? fs.readFileSync(brandFile, "utf8").trim() : "";
    const files = fs.existsSync(this.assetsDir) ? fs.readdirSync(this.assetsDir).filter((f) => IMAGE_EXT.test(f)).sort() : [];
    return [
      "## Hồ sơ thương hiệu",
      brand || "(CEO chưa nhập hồ sơ thương hiệu — dựa vào brief; không bịa thông tin cửa hàng.)",
      "## Ảnh khách gửi",
      files.length ? files.map((f) => `- asset:${f}`).join("\n") : "(chưa có ảnh nào)",
    ].join("\n");
  }
}
