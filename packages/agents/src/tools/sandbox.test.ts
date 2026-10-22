import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, beforeAll } from "vitest";
import { resolveInside, runCommand, SandboxError } from "./sandbox";

let root: string;
beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "sbx-"));
  fs.mkdirSync(path.join(root, "src"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "outside-"));
  fs.symlinkSync(outside, path.join(root, "link"));
});

describe("resolveInside", () => {
  it("allows normal and not-yet-existing paths", () => {
    expect(resolveInside(root, "src/a.txt")).toBe(path.join(fs.realpathSync(root), "src/a.txt"));
  });
  it("rejects traversal, absolute paths and symlink escapes", () => {
    expect(() => resolveInside(root, "../x")).toThrow(SandboxError);
    expect(() => resolveInside(root, "/etc/passwd")).toThrow(SandboxError);
    expect(() => resolveInside(root, "link/secret.txt")).toThrow(SandboxError);
  });
});

describe("runCommand", () => {
  it("rejects non-allowlisted binaries and outside args", async () => {
    await expect(runCommand(root, "rm -rf src")).rejects.toThrow(SandboxError);
    await expect(runCommand(root, "cat ../x")).rejects.toThrow(SandboxError);
    await expect(runCommand(root, "cat /etc/passwd")).rejects.toThrow(SandboxError);
  });
  it("runs allowed commands in the workspace", async () => {
    const r = await runCommand(root, "node -e \"console.log(process.cwd())\"");
    expect(r.code).toBe(0);
    expect(fs.realpathSync(r.stdout.trim())).toBe(fs.realpathSync(root));
  });
});
