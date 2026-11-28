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

describe("fanpage assets", () => {
  const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  it("stores the brand profile and customer photos with safe names", async () => {
    const office = mgr.createOffice("marketing", "Tiệm bánh Mây");
    const url = `/api/offices/${office.id}`;
    expect((await app.inject(`${url}/brand`)).json()).toEqual({ text: "" });
    expect((await app.inject({ method: "PUT", url: `${url}/brand`, payload: { text: "Giọng thân thiện" } })).statusCode).toBe(200);
    expect((await app.inject(`${url}/brand`)).json().text).toBe("Giọng thân thiện");

    const up = await app.inject({ method: "POST", url: `${url}/assets`, payload: { name: "Bánh xoài ngon!.PNG", data: `data:image/png;base64,${PNG}` } });
    expect(up.statusCode).toBe(201);
    expect(up.json().name).toBe("Banh-xoai-ngon.png");
    expect((await app.inject(`${url}/assets`)).json()).toEqual([{ name: "Banh-xoai-ngon.png", size: expect.any(Number) }]);
    const img = await app.inject(`${url}/assets/Banh-xoai-ngon.png`);
    expect(img.headers["content-type"]).toBe("image/png");

    const fake = await app.inject({ method: "POST", url: `${url}/assets`, payload: { name: "x.png", data: Buffer.from("<script>").toString("base64") } });
    expect(fake.statusCode).toBe(400);
    expect((await app.inject({ method: "POST", url: `${url}/assets`, payload: { name: "x.svg", data: PNG } })).statusCode).toBe(400);
    expect((await app.inject(`${url}/assets/..%2F..%2Ft.sqlite`)).statusCode).toBe(404);
    expect((await app.inject({ method: "DELETE", url: `${url}/assets/Banh-xoai-ngon.png` })).statusCode).toBe(200);
    expect((await app.inject("/api/offices/o_nope/brand")).statusCode).toBe(404);
  });

  it("serves only images from a project workspace", async () => {
    const ws = path.join(process.env.AI_OFFICE_WORKSPACES!, ID);
    fs.mkdirSync(path.join(ws, "posts/1"), { recursive: true });
    fs.writeFileSync(path.join(ws, "posts/1/1.png"), Buffer.from(PNG, "base64"));
    const r = await app.inject(`/api/projects/${ID}/image?path=posts/1/1.png`);
    expect(r.statusCode).toBe(200);
    expect(r.headers["content-type"]).toBe("image/png");
    expect((await app.inject(`/api/projects/${ID}/image?path=docs/PRD.md`)).statusCode).toBe(404);
    expect((await app.inject(`/api/projects/${ID}/image?path=../../t.sqlite`)).statusCode).toBe(404);
  });

  it("reports integrations without secrets", async () => {
    expect((await app.inject("/api/health")).json().integrations).toEqual({ facebook: false, openai: false });
  });
});

describe("external driver", () => {
  it("lets an outside agent read a role's inbox and act as that role", async () => {
    const extBase = fs.mkdtempSync(path.join(os.tmpdir(), "ext-"));
    const ext = new Manager({ external: true, dbFile: path.join(extBase, "e.sqlite") });
    expect(ext.mock).toBe(false);
    const extApp = await buildApp(ext, { logger: false });
    const office = ext.createOffice("marketing", "Agency X");
    const c = await ext.create("1 bài thử", { officeId: office.id });
    const url = `/api/projects/${c.projectId}`;
    expect((await extApp.inject(`${url}/driver`)).json().pending).toEqual({ coo: 1 });
    const inbox = (await extApp.inject(`${url}/agents/coo/inbox`)).json();
    expect(inbox.messages[0]).toContain("1 bài thử");
    expect((await extApp.inject(`${url}/agents/coo/inbox`)).json().messages).toEqual([]);

    const sent = await extApp.inject({ method: "POST", url: `${url}/agents/coo/act`, payload: { tool: "send_message", input: { to: "pm", text: "Lên 1 bài" } } });
    expect(sent.json()).toEqual({ done: true, content: "Đã gửi.", isError: false });
    expect((await extApp.inject(`${url}/agents/pm/inbox`)).json().messages[0]).toContain("Lên 1 bài");

    // Đúng quyền của vai trò: COO không có submit_post.
    const denied = await extApp.inject({ method: "POST", url: `${url}/agents/coo/act`, payload: { tool: "submit_post", input: {} } });
    expect(denied.json().isError).toBe(true);
    const post = await extApp.inject({ method: "POST", url: `${url}/agents/copywriter/act`, payload: { tool: "submit_post", input: { title: "T", caption: "C", layout: "single_square", image_briefs: ["a"] } } });
    expect(post.json().content).toContain("#1");
    expect((await extApp.inject(`${url}/driver`)).json().posts).toEqual([{ id: 1, title: "T", status: "content_review", layout: "single_square" }]);

    // Tool chờ CEO: trả pending, kết quả vào hộp thư sau khi CEO duyệt.
    const ask = await extApp.inject({ method: "POST", url: `${url}/agents/pm/act`, payload: { tool: "request_approval", input: { title: "Duyệt", body: "x" } } });
    expect(ask.json()).toEqual({ done: false });
    c.resolveApproval(c.pendingApprovals[0]!, true);
    await new Promise((r) => setTimeout(r, 20));
    expect((await extApp.inject(`${url}/agents/pm/inbox`)).json().messages.at(-1)).toContain("CEO đã DUYỆT");

    expect((await app.inject(`${url}/driver`)).statusCode).toBe(404); // server thường không mở API này
    await extApp.close(); ext.db.close();
  });
});
