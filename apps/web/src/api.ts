import { DEMO } from "./net";
import { demoFiles, demoImages, demoProjectId } from "./demo";

export interface FileEntry { path: string; size: number; mtime: number }
export interface FileList {
  workspaceDir: string;
  /** true: toàn bộ nội dung là dữ liệu mẫu có sẵn (mock/demo), không phải do agent tạo. */
  sample?: boolean;
  /** Đường dẫn preview do server phục vụ (null nếu chưa có index.html). */
  previewUrl: string | null;
  /** Chỉ ở chế độ demo: HTML để hiện trong iframe srcdoc. */
  previewHtml?: string;
  files: FileEntry[];
  demo?: boolean;
}
export interface FileContent { path: string; text: string | null; binary: boolean; truncated: boolean; size: number }

export async function fetchFiles(projectId: string): Promise<FileList> {
  if (DEMO) {
    const files = [...demoFiles].map(([path, f]) => ({ path, size: f.text.length, mtime: f.mtime })).sort((a, b) => a.path.localeCompare(b.path));
    return { workspaceDir: `workspaces/${demoProjectId()}/ (mô phỏng)`, sample: true, previewUrl: null, previewHtml: demoFiles.get("index.html")?.text, files, demo: true };
  }
  const r = await fetch(`/api/projects/${encodeURIComponent(projectId)}/files`);
  if (!r.ok) throw new Error(`files ${r.status}`);
  return r.json();
}

export async function fetchFile(projectId: string, path: string): Promise<FileContent> {
  if (DEMO) {
    const f = demoFiles.get(path);
    if (!f) throw new Error("not found");
    return { path, text: f.text, binary: false, truncated: false, size: f.text.length };
  }
  const r = await fetch(`/api/projects/${encodeURIComponent(projectId)}/file?path=${encodeURIComponent(path)}`);
  if (!r.ok) throw new Error(`file ${r.status}`);
  return r.json();
}

/** URL ảnh trong workspace dự án (bài đăng). v: thay đổi khi bài cập nhật để trình duyệt tải lại ảnh. */
export function imageUrl(projectId: string, path: string, v?: number): string {
  if (DEMO) return demoImages.get(path) ?? "";
  return `/api/projects/${encodeURIComponent(projectId)}/image?path=${encodeURIComponent(path)}${v ? `&v=${v}` : ""}`;
}

// ---- Hồ sơ thương hiệu + ảnh khách của văn phòng ----
export interface AssetEntry { name: string; size: number }
const office = (id: string) => `/api/offices/${encodeURIComponent(id)}`;
const json = async <T,>(r: Response): Promise<T> => {
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${r.status}`);
  return r.json() as Promise<T>;
};
export const fetchBrand = (id: string) => fetch(`${office(id)}/brand`).then((r) => json<{ text: string }>(r));
export const saveBrand = (id: string, text: string) =>
  fetch(`${office(id)}/brand`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).then((r) => json<{ ok: true }>(r));
export const fetchAssets = (id: string) => fetch(`${office(id)}/assets`).then((r) => json<AssetEntry[]>(r));
export const assetUrl = (id: string, name: string) => `${office(id)}/assets/${encodeURIComponent(name)}`;
export const deleteAsset = (id: string, name: string) => fetch(assetUrl(id, name), { method: "DELETE" }).then((r) => json<{ ok: true }>(r));
export async function uploadAsset(id: string, file: File): Promise<AssetEntry> {
  const data = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(file);
  });
  return fetch(`${office(id)}/assets`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, data }) })
    .then((r) => json<AssetEntry>(r));
}
