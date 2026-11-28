import fs from "node:fs";
import path from "node:path";
import Fastify, { type FastifyReply } from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import { resolveInside } from "@ai-office/agents";
import { z } from "zod";
import { CeoCommand, ID_RE, TEMPLATES, roleList, type OfficeEvent } from "@ai-office/shared";
import { isSample, listFiles, mimeOf, previewRoot, readTextFile } from "./files.js";
import { officeDir, workspacePath } from "./db.js";
import { ASSET_NAME } from "./media.js";
import type { Manager } from "./manager.js";

const PROJECT_ID = /^p_[0-9a-f]{8}$/;
const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;
const MAX_ASSET = 8 * 1024 * 1024;
const NewAsset = z.object({ name: z.string().min(1).max(120), data: z.string().min(1) });
const Brand = z.object({ text: z.string().max(20_000) });
/** Tên file an toàn cho ảnh khách: bỏ dấu, ký tự lạ → "-". */
export function safeAssetName(raw: string): string | undefined {
  const ext = /\.(png|jpe?g|webp)$/i.exec(raw)?.[0].toLowerCase();
  if (!ext) return;
  const base = raw.slice(0, -ext.length).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
    .replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "anh";
  const name = base + ext;
  return ASSET_NAME.test(name) ? name : undefined;
}
const NewOffice = z.object({ industry: z.string().regex(ID_RE), name: z.string().trim().min(1).max(60) });

/** Tóm tắt ngành nghề cho màn chọn ngành (không gồm persona/mock). */
const INDUSTRIES = TEMPLATES.map((t) => ({
  id: t.id, name: t.name, tagline: t.tagline, icon: t.icon,
  staff: roleList(t).length,
  departments: t.departments.map((d) => ({ id: d.id, name: d.name, roles: d.roles.map((r) => r.title) })),
  phases: t.phases.map((p) => p.label),
}));

export async function buildApp(mgr: Manager, opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger === false ? false : { level: "info" } });
  await app.register(cors, { origin: true });
  await app.register(websocket);

  /** id phải đúng định dạng VÀ có trong DB (xem được cả dự án cũ sau khi khởi động lại server). */
  const workspaceOf = (id: string, reply: FastifyReply): string | undefined => {
    if (!PROJECT_ID.test(id)) { reply.code(400).send({ error: "invalid project id" }); return; }
    if (!mgr.db.getProject(id)) { reply.code(404).send({ error: "project not found" }); return; }
    return workspacePath(id);
  };

  app.get("/api/health", async () => ({ ok: true, mock: mgr.mock, integrations: mgr.integrationStatus() }));
  app.get("/api/industries", async () => INDUSTRIES);
  app.get("/api/offices", async () => mgr.db.listOffices());
  app.post("/api/offices", async (req, reply) => {
    const body = NewOffice.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "invalid office" });
    const r = mgr.handle({ type: "office.create", ...body.data });
    if (!r.ok) return reply.code(400).send({ error: r.error });
    return reply.code(201).send(mgr.db.getOffice(r.officeId!));
  });
  app.get<{ Params: { id: string } }>("/api/offices/:id/projects", async (req, reply) => {
    if (!mgr.db.getOffice(req.params.id)) return reply.code(404).send({ error: "office not found" });
    // live: dự án đang chạy trong tiến trình server này (còn nhận lệnh/duyệt được).
    return mgr.db.listProjects(req.params.id).map((p) => {
      const c = mgr.projects.get(p.id);
      return { ...p, live: !!c && !c.isStopped && c.phase !== c.template.phases.at(-1)!.id };
    });
  });
  // ---- Tài sản văn phòng (Fanpage): hồ sơ thương hiệu + ảnh khách gửi ----
  const officeOf = (id: string, reply: FastifyReply): string | undefined => {
    if (!mgr.db.getOffice(id)) { reply.code(404).send({ error: "office not found" }); return; }
    return officeDir(id);
  };
  app.get<{ Params: { id: string } }>("/api/offices/:id/brand", async (req, reply) => {
    const dir = officeOf(req.params.id, reply);
    if (!dir) return;
    const f = path.join(dir, "BRAND.md");
    return { text: fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "" };
  });
  app.put<{ Params: { id: string } }>("/api/offices/:id/brand", async (req, reply) => {
    const dir = officeOf(req.params.id, reply);
    if (!dir) return;
    const body = Brand.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "invalid brand" });
    fs.writeFileSync(path.join(dir, "BRAND.md"), body.data.text);
    return { ok: true };
  });
  const listAssets = (dir: string) => fs.readdirSync(path.join(dir, "assets")).filter((f) => IMAGE_EXT.test(f)).sort()
    .map((name) => ({ name, size: fs.statSync(path.join(dir, "assets", name)).size }));
  app.get<{ Params: { id: string } }>("/api/offices/:id/assets", async (req, reply) => {
    const dir = officeOf(req.params.id, reply);
    if (dir) return listAssets(dir);
  });
  app.post<{ Params: { id: string } }>("/api/offices/:id/assets", { bodyLimit: Math.ceil(MAX_ASSET * 1.4) + 4096 }, async (req, reply) => {
    const dir = officeOf(req.params.id, reply);
    if (!dir) return;
    const body = NewAsset.safeParse(req.body);
    const name = body.success ? safeAssetName(body.data.name) : undefined;
    if (!body.success || !name) return reply.code(400).send({ error: "cần ảnh png/jpg/webp" });
    const buf = Buffer.from(body.data.data.replace(/^data:[^,]*,/, ""), "base64");
    if (buf.length === 0 || buf.length > MAX_ASSET) return reply.code(400).send({ error: "ảnh tối đa 8 MB" });
    const sig = buf.subarray(0, 12).toString("hex");
    const okSig = sig.startsWith("89504e47") || sig.startsWith("ffd8ff") || (sig.startsWith("52494646") && sig.endsWith("57454250"));
    if (!okSig) return reply.code(400).send({ error: "file không phải ảnh png/jpg/webp" });
    fs.writeFileSync(path.join(dir, "assets", name), buf);
    return reply.code(201).send({ name, size: buf.length });
  });
  const assetFile = (dir: string, name: string) => (ASSET_NAME.test(name) && IMAGE_EXT.test(name) ? path.join(dir, "assets", name) : undefined);
  app.get<{ Params: { id: string; name: string } }>("/api/offices/:id/assets/:name", async (req, reply) => {
    const dir = officeOf(req.params.id, reply);
    if (!dir) return;
    const f = assetFile(dir, req.params.name);
    if (!f || !fs.existsSync(f)) return reply.code(404).send({ error: "not found" });
    return reply.header("Content-Type", mimeOf(f)).header("X-Content-Type-Options", "nosniff").send(fs.readFileSync(f));
  });
  app.delete<{ Params: { id: string; name: string } }>("/api/offices/:id/assets/:name", async (req, reply) => {
    const dir = officeOf(req.params.id, reply);
    if (!dir) return;
    const f = assetFile(dir, req.params.name);
    if (!f || !fs.existsSync(f)) return reply.code(404).send({ error: "not found" });
    fs.unlinkSync(f);
    return { ok: true };
  });

  // ---- Điều khiển ngoài: agent bên ngoài đọc hộp thư và hành động thay vai trò (chỉ khi server chạy --external) ----
  const externalProject = (id: string, reply: FastifyReply) => {
    if (!mgr.external) { reply.code(404).send({ error: "server không chạy --external" }); return; }
    const c = mgr.projects.get(id);
    if (!c) { reply.code(404).send({ error: "project not live" }); return; }
    return c;
  };
  app.get<{ Params: { id: string } }>("/api/projects/:id/driver", async (req, reply) => {
    const c = externalProject(req.params.id, reply);
    if (!c) return;
    return { phase: c.phase, pending: c.pendingInbox(), approvals: c.pendingApprovals, posts: c.posts?.list().map(({ id, title, status, layout }) => ({ id, title, status, layout })) ?? [] };
  });
  app.get<{ Params: { id: string; agent: string } }>("/api/projects/:id/agents/:agent/inbox", async (req, reply) => {
    const c = externalProject(req.params.id, reply);
    if (!c) return;
    try { return { messages: c.takeInbox(req.params.agent) }; } catch (e) { return reply.code(400).send({ error: (e as Error).message }); }
  });
  app.post<{ Params: { id: string; agent: string } }>("/api/projects/:id/agents/:agent/act", async (req, reply) => {
    const c = externalProject(req.params.id, reply);
    if (!c) return;
    const body = z.object({ tool: z.string(), input: z.unknown().default({}) }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "cần {tool, input}" });
    try { return await c.act(req.params.agent, body.data.tool, body.data.input); } catch (e) { return reply.code(400).send({ error: (e as Error).message }); }
  });

  app.get("/api/projects", async () => mgr.db.listProjects());
  app.get<{ Params: { id: string } }>("/api/projects/:id/events", async (req) => mgr.db.events(req.params.id));

  app.get<{ Params: { id: string } }>("/api/projects/:id/files", async (req, reply) => {
    const dir = workspaceOf(req.params.id, reply);
    if (!dir) return;
    return { workspaceDir: dir, sample: isSample(dir), previewUrl: previewRoot(dir) ? `/preview/${req.params.id}/` : null, files: listFiles(dir) };
  });

  app.get<{ Params: { id: string }; Querystring: { path?: string } }>("/api/projects/:id/file", async (req, reply) => {
    const dir = workspaceOf(req.params.id, reply);
    if (!dir) return;
    try {
      return readTextFile(dir, req.query.path ?? "");
    } catch {
      return reply.code(404).send({ error: "file not found" });
    }
  });

  // Ảnh trong workspace (bài đăng): chỉ png/jpg/webp, không đoán kiểu nội dung.
  app.get<{ Params: { id: string }; Querystring: { path?: string } }>("/api/projects/:id/image", async (req, reply) => {
    const dir = workspaceOf(req.params.id, reply);
    if (!dir) return;
    let file: string;
    try { file = resolveInside(dir, req.query.path ?? ""); } catch { return reply.code(404).send({ error: "not found" }); }
    if (!IMAGE_EXT.test(file) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return reply.code(404).send({ error: "not found" });
    return reply.header("Content-Type", mimeOf(file)).header("X-Content-Type-Options", "nosniff").header("Cache-Control", "no-cache").send(fs.readFileSync(file));
  });

  // Preview: mã do agent sinh nên cách ly bằng CSP sandbox (origin mờ → không đọc được API cùng origin).
  const preview = (req: { params: { id: string; "*"?: string } }, reply: FastifyReply) => {
    const dir = workspaceOf(req.params.id, reply);
    if (!dir) return;
    const root = previewRoot(dir);
    if (!root) return reply.code(404).send({ error: "no index.html to preview yet" });
    let file: string;
    try {
      file = resolveInside(root, decodeURIComponent(req.params["*"] || "index.html"));
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    } catch {
      return reply.code(404).send({ error: "not found" });
    }
    if (!fs.existsSync(file)) return reply.code(404).send({ error: "not found" });
    return reply
      .header("Content-Type", mimeOf(file))
      .header("Content-Security-Policy", "sandbox allow-scripts allow-forms")
      .header("X-Content-Type-Options", "nosniff")
      .header("Cache-Control", "no-store")
      .send(fs.readFileSync(file));
  };
  app.get<{ Params: { id: string; "*": string } }>("/preview/:id/*", preview);
  app.get<{ Params: { id: string } }>("/preview/:id", (req, reply) => reply.redirect(`/preview/${req.params.id}/`));

  // Mọi socket đang mở: để phát danh sách văn phòng mới cho tất cả client.
  const sockets = new Set<(m: unknown) => void>();
  mgr.onOfficesChanged = () => { const offices = mgr.db.listOffices(); for (const s of sockets) s({ kind: "offices", offices }); };

  /**
   * WebSocket: server -> client: { kind:"event", event } | { kind:"hello", mock, offices, projects, industries }
   *                              | { kind:"offices", offices } | { kind:"ack", ok, officeId?, projectId?, error? }
   *            client -> server: CeoCommand (JSON)
   */
  app.get("/ws", { websocket: true }, (socket) => {
    const send = (m: unknown) => socket.readyState === socket.OPEN && socket.send(JSON.stringify(m));
    sockets.add(send);
    send({ kind: "hello", mock: mgr.mock, external: mgr.external, integrations: mgr.integrationStatus(), offices: mgr.db.listOffices(), projects: mgr.db.listProjects(), industries: TEMPLATES.map((t) => t.id) });
    const listeners = new Map<string, (e: OfficeEvent) => void>();
    const attach = () => {
      for (const [id, c] of mgr.projects) {
        if (listeners.has(id)) continue;
        const l = (event: OfficeEvent) => send({ kind: "event", event });
        c.on("event", l);
        listeners.set(id, l);
        if (c.createdEvent) l(c.createdEvent); // client gắn muộn vẫn biết dự án thuộc văn phòng nào
      }
    };
    attach();
    const poll = setInterval(attach, 500);
    socket.on("message", (raw: Buffer) => {
      const parsed = CeoCommand.safeParse(safeJson(raw.toString()));
      if (!parsed.success) return send({ kind: "ack", ok: false, error: "invalid command" });
      send({ kind: "ack", ...mgr.handle(parsed.data) });
      attach();
    });
    socket.on("close", () => {
      sockets.delete(send);
      clearInterval(poll);
      for (const [id, l] of listeners) mgr.projects.get(id)?.off("event", l);
    });
  });

  return app;
}

function safeJson(s: string): unknown { try { return JSON.parse(s); } catch { return null; } }
