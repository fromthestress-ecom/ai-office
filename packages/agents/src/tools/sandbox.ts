import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";

export class SandboxError extends Error {}

/**
 * Chuyển đường dẫn do model đưa ra thành đường dẫn tuyệt đối nằm TRONG root.
 * Chặn `..`, đường dẫn tuyệt đối và symlink thoát khỏi workspace.
 */
export function resolveInside(root: string, rel: string): string {
  if (typeof rel !== "string" || rel.includes("\0")) throw new SandboxError("invalid path");
  const rootReal = fs.realpathSync(root);
  const target = path.resolve(rootReal, rel);
  const within = (p: string) => p === rootReal || p.startsWith(rootReal + path.sep);
  if (!within(target)) throw new SandboxError(`path escapes workspace: ${rel}`);

  // Canonicalize phần cha gần nhất đã tồn tại để bắt symlink.
  let probe = target;
  while (!fs.existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  if (!within(fs.realpathSync(probe))) throw new SandboxError(`path escapes workspace via symlink: ${rel}`);
  return target;
}

export const ALLOWED_BINARIES = new Set(["node", "npm", "pnpm", "npx", "git", "ls", "cat", "python3", "tsc", "vite"]);

export interface RunResult { code: number | null; stdout: string; stderr: string; timedOut: boolean }

/** Tách chuỗi lệnh đơn giản (hỗ trợ dấu nháy), KHÔNG qua shell nên không có pipe/redirect/`&&`. */
export function splitCommand(cmd: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  for (let m; (m = re.exec(cmd)); ) out.push(m[1] ?? m[2] ?? m[3] ?? "");
  return out;
}

/** Chạy lệnh trong workspace: allowlist binary, không shell, timeout, giới hạn output. */
export function runCommand(root: string, cmd: string, timeoutMs = 120_000): Promise<RunResult> {
  const [bin, ...args] = splitCommand(cmd);
  if (!bin || !ALLOWED_BINARIES.has(bin)) {
    return Promise.reject(new SandboxError(`command not allowed: ${bin ?? "(empty)"}. Allowed: ${[...ALLOWED_BINARIES].join(", ")}`));
  }
  // File-argument không được trỏ ra ngoài workspace.
  for (const a of args) {
    if (a.startsWith("-")) continue;
    if (a.includes("..") || path.isAbsolute(a)) {
      return Promise.reject(new SandboxError(`argument not allowed (outside workspace?): ${a}`));
    }
  }
  return new Promise((resolve) => {
    execFile(
      bin, args,
      { cwd: root, timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024, env: { PATH: process.env.PATH ?? "", HOME: root, CI: "1" } },
      (err, stdout, stderr) => {
        const e = err as (NodeJS.ErrnoException & { killed?: boolean; code?: number | string }) | null;
        resolve({
          code: e ? (typeof e.code === "number" ? e.code : 1) : 0,
          stdout: String(stdout), stderr: String(stderr) + (e && !stderr ? e.message : ""),
          timedOut: !!e?.killed,
        });
      },
    );
  });
}

export function truncate(s: string, max = 8000): string {
  return s.length <= max ? s : s.slice(0, max) + `\n…[truncated ${s.length - max} chars]`;
}
