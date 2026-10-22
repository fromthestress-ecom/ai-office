import fs from "node:fs";
import path from "node:path";
import { resolveInside } from "@ai-office/agents";
import { SAMPLE_MARKER } from "@ai-office/shared";

export interface FileEntry { path: string; size: number; mtime: number }

const SKIP = new Set(["node_modules", ".git", SAMPLE_MARKER]);
const MAX_FILES = 500;
const MAX_TEXT = 200 * 1024;

/** Liệt kê file trong workspace (đường dẫn dùng `/`), bỏ node_modules/.git, tối đa MAX_FILES. */
export function listFiles(root: string): FileEntry[] {
  const out: FileEntry[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (out.length >= MAX_FILES) return;
      if (SKIP.has(e.name) || e.isSymbolicLink()) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile()) {
        const st = fs.statSync(full);
        out.push({ path: path.relative(root, full).split(path.sep).join("/"), size: st.size, mtime: st.mtimeMs });
      }
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}

export interface FileContent { path: string; text: string | null; binary: boolean; truncated: boolean; size: number }

/** Đọc file text an toàn (qua sandbox, giới hạn kích thước, nhận diện nhị phân). Ném lỗi nếu path thoát workspace. */
export function readTextFile(root: string, rel: string): FileContent {
  const full = resolveInside(root, rel);
  const st = fs.statSync(full);
  if (!st.isFile()) throw new Error("not a file");
  const fd = fs.openSync(full, "r");
  try {
    const buf = Buffer.alloc(Math.min(st.size, MAX_TEXT));
    fs.readSync(fd, buf, 0, buf.length, 0);
    if (buf.includes(0)) return { path: rel, text: null, binary: true, truncated: false, size: st.size };
    return { path: rel, text: buf.toString("utf8"), binary: false, truncated: st.size > MAX_TEXT, size: st.size };
  } finally {
    fs.closeSync(fd);
  }
}

/** Thư mục để phục vụ preview: dist/build/out/public có index.html, rồi gốc workspace. null nếu không có trang. */
export function previewRoot(root: string): string | null {
  for (const d of ["dist", "build", "out", "public", "."]) {
    const dir = path.join(root, d);
    if (fs.existsSync(path.join(dir, "index.html"))) return dir;
  }
  return null;
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".webp": "image/webp", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8",
  ".woff": "font/woff", ".woff2": "font/woff2", ".map": "application/json",
};
export const mimeOf = (file: string) => MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";

/** Workspace chỉ chứa sản phẩm mẫu của kịch bản mock (có file đánh dấu). */
export const isSample = (root: string) => fs.existsSync(path.join(root, SAMPLE_MARKER));
