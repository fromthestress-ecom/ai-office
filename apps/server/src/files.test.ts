import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { SAMPLE_MARKER } from "@ai-office/shared";
import { isSample, listFiles, previewRoot, readTextFile } from "./files.js";

let root: string;
const write = (rel: string, data: string | Buffer) => {
  const f = path.join(root, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "files-"));
  write("docs/PRD.md", "# PRD");
  write("src/app.js", "console.log(1)");
  write("node_modules/x/index.js", "skip me");
  write(".git/config", "skip me");
  write("logo.bin", Buffer.from([1, 2, 0, 3]));
  write("big.txt", "a".repeat(300 * 1024));
  fs.symlinkSync(os.tmpdir(), path.join(root, "link"));
});

describe("listFiles", () => {
  it("lists files with / separators, skipping node_modules, .git and symlinks", () => {
    const paths = listFiles(root).map((f) => f.path);
    expect(paths).toContain("docs/PRD.md");
    expect(paths).toContain("src/app.js");
    expect(paths.some((p) => p.startsWith("node_modules") || p.startsWith(".git") || p.startsWith("link"))).toBe(false);
  });
  it("returns [] for a missing directory", () => {
    expect(listFiles(path.join(root, "nope"))).toEqual([]);
  });
});

describe("readTextFile", () => {
  it("reads text", () => {
    expect(readTextFile(root, "docs/PRD.md")).toMatchObject({ text: "# PRD", binary: false, truncated: false });
  });
  it("flags binary files without content", () => {
    expect(readTextFile(root, "logo.bin")).toMatchObject({ text: null, binary: true });
  });
  it("truncates large files", () => {
    const r = readTextFile(root, "big.txt");
    expect(r.truncated).toBe(true);
    expect(r.text!.length).toBe(200 * 1024);
  });
  it("rejects traversal, absolute paths and symlink escapes", () => {
    expect(() => readTextFile(root, "../etc/passwd")).toThrow();
    expect(() => readTextFile(root, "/etc/passwd")).toThrow();
    expect(() => readTextFile(root, "link/anything")).toThrow();
  });
});

describe("previewRoot", () => {
  it("is null without index.html, prefers dist over the project root", () => {
    expect(previewRoot(root)).toBeNull();
    write("index.html", "<h1>root</h1>");
    expect(previewRoot(root)).toBe(path.join(root, "."));
    write("dist/index.html", "<h1>dist</h1>");
    expect(previewRoot(root)).toBe(path.join(root, "dist"));
  });
});

describe("sample marker", () => {
  it("is detected but hidden from the file list", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sample-"));
    fs.writeFileSync(path.join(dir, "index.html"), "x");
    expect(isSample(dir)).toBe(false);
    fs.writeFileSync(path.join(dir, SAMPLE_MARKER), "mock");
    expect(isSample(dir)).toBe(true);
    expect(listFiles(dir).map((f) => f.path)).toEqual(["index.html"]);
  });
});
