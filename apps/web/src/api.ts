import { DEMO } from "./net";
import { demoFiles, demoProjectId } from "./demo";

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
