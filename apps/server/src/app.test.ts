import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const base = fs.mkdtempSync(path.join(os.tmpdir(), "app-"));
process.env.AI_OFFICE_WORKSPACES = path.join(base, "workspaces");
const { buildApp } = await import("./app.js");
const { Manager } = await import("./manager.js");

const ID = "p_0a1b2c3d";
let app: Awaited<ReturnType<typeof buildApp>>;
let mgr: InstanceType<typeof Manager>;

beforeAll(async () => {
  mgr = new Manager({ forceMock: true, dbFile: path.join(base, "t.sqlite") });
  mgr.db.insertProject(ID, "brief", "intake", "o_legacy");
  const ws = path.join(process.env.AI_OFFICE_WORKSPACES!, ID);
  fs.mkdirSync(path.join(ws, "docs"), { recursive: true });
  fs.writeFileSync(path.join(ws, "docs/PRD.md"), "# PRD");
  fs.writeFileSync(path.join(ws, "index.html"), "<h1>Xin chào</h1>");
  fs.writeFileSync(path.join(ws, "app.js"), "console.log(1)");
  app = await buildApp(mgr, { logger: false });
});
afterAll(async () => { await app.close(); mgr.db.close(); });

describe("files API", () => {
  it("lists files with a preview url", async () => {
    const r = await app.inject(`/api/projects/${ID}/files`);
    expect(r.statusCode).toBe(200);
    const j = r.json();
    expect(j.previewUrl).toBe(`/preview/${ID}/`);
    expect(j.workspaceDir).toContain(ID);
    expect(j.sample).toBe(false);
    expect(j.files.map((f: { path: string }) => f.path)).toContain("docs/PRD.md");
  });
  it("rejects malformed and unknown project ids", async () => {
    expect((await app.inject("/api/projects/..%2Fetc/files")).statusCode).toBe(400);
    expect((await app.inject("/api/projects/p_ffffffff/files")).statusCode).toBe(404);
  });
  it("reads a file and refuses paths outside the workspace", async () => {
    expect((await app.inject(`/api/projects/${ID}/file?path=docs/PRD.md`)).json().text).toBe("# PRD");
    expect((await app.inject(`/api/projects/${ID}/file?path=../../t.sqlite`)).statusCode).toBe(404);
    expect((await app.inject(`/api/projects/${ID}/file?path=/etc/passwd`)).statusCode).toBe(404);
  });
});

describe("preview", () => {
  it("serves index.html sandboxed, with correct types for other files", async () => {
    const r = await app.inject(`/preview/${ID}/`);
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain("Xin chào");
    expect(r.headers["content-security-policy"]).toBe("sandbox allow-scripts allow-forms");
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
    expect(r.headers["content-type"]).toContain("text/html");
    expect((await app.inject(`/preview/${ID}/app.js`)).headers["content-type"]).toContain("javascript");
  });
  it("blocks traversal and unknown projects", async () => {
    expect((await app.inject(`/preview/${ID}/..%2F..%2Ft.sqlite`)).statusCode).toBe(404);
    expect((await app.inject(`/preview/${ID}/%2Fetc%2Fpasswd`)).statusCode).toBe(404);
    expect((await app.inject(`/preview/p_ffffffff/`)).statusCode).toBe(404);
    expect((await app.inject(`/preview/not-an-id/`)).statusCode).toBe(400);
  });
  it("reports no preview url when there is no index.html", async () => {
    mgr.db.insertProject("p_00000001", "x", "intake", "o_legacy");
    const r = await app.inject("/api/projects/p_00000001/files");
    expect(r.json().previewUrl).toBeNull();
    expect((await app.inject("/preview/p_00000001/")).statusCode).toBe(404);
  });
});

describe("sample projects", () => {
  it("flags projects whose workspace carries the sample marker", async () => {
    mgr.db.insertProject("p_00000002", "mock", "intake", "o_legacy");
    const ws = path.join(process.env.AI_OFFICE_WORKSPACES!, "p_00000002");
    fs.mkdirSync(ws, { recursive: true });
    fs.writeFileSync(path.join(ws, ".ai-office-sample"), "mock");
    fs.writeFileSync(path.join(ws, "index.html"), "<h1>mẫu</h1>");
    const j = (await app.inject("/api/projects/p_00000002/files")).json();
    expect(j.sample).toBe(true);
    expect(j.files.map((f: { path: string }) => f.path)).toEqual(["index.html"]);
  });
});

describe("offices", () => {
  it("creates offices per industry and lists them", async () => {
    const bad = await app.inject({ method: "POST", url: "/api/offices", payload: { industry: "space_mining", name: "X" } });
    expect(bad.statusCode).toBe(400);
    const r = await app.inject({ method: "POST", url: "/api/offices", payload: { industry: "software", name: "  Studio A " } });
    expect(r.statusCode).toBe(201);
    const office = r.json();
    expect(office).toMatchObject({ industry: "software", name: "Studio A" });
    expect(office.id).toMatch(/^o_[0-9a-f]{8}$/);
    const list = (await app.inject("/api/offices")).json();
    expect(list.map((o: { id: string }) => o.id)).toContain(office.id);
    expect((await app.inject(`/api/offices/${office.id}/projects`)).json()).toEqual([]);
    expect((await app.inject("/api/offices/o_nope/projects")).statusCode).toBe(404);
  });

  it("describes the available industries", async () => {
    const list = (await app.inject("/api/industries")).json();
    const sw = list.find((i: { id: string }) => i.id === "software");
    expect(sw.staff).toBe(10);
    expect(sw.phases[0]).toBe("Tiếp nhận");
  });

  it("starts a project inside the chosen office", async () => {
    const office = mgr.createOffice("software", "Studio B");
    const c = await mgr.create("trang giới thiệu", { officeId: office.id });
    expect((await app.inject(`/api/offices/${office.id}/projects`)).json()).toEqual([expect.objectContaining({ id: c.projectId, live: true })]);
    c.stop();
    expect((await app.inject(`/api/offices/${office.id}/projects`)).json()[0].live).toBe(false);
    expect(mgr.db.getProject(c.projectId)?.officeId).toBe(office.id);
    expect(mgr.db.events(c.projectId)[0]).toMatchObject({ type: "project.created", officeId: office.id, industry: "software" });
    expect(mgr.handle({ type: "project.create", brief: "x", officeId: "o_missing" }).ok).toBe(false);
  });
});
