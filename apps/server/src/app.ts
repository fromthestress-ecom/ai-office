import fs from "node:fs";
import path from "node:path";
import Fastify, { type FastifyReply } from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import { resolveInside } from "@ai-office/agents";
import { CeoCommand, type OfficeEvent } from "@ai-office/shared";
import { isSample, listFiles, mimeOf, previewRoot, readTextFile } from "./files.js";
import { workspacePath } from "./db.js";
import type { Manager } from "./manager.js";

const PROJECT_ID = /^p_[0-9a-f]{8}$/;

export async function buildApp(mgr: Manager, opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger === false ? false : { level: "info" } });
  await app.register(cors, { origin: true });
  await app.register(websocket);

  /** id phải đúng định dạng VÀ có trong DB (xem được cả dự án cũ sau khi khởi động lại server). */
  const workspaceOf = (id: string, reply: FastifyReply): string | undefined => {
    if (!PROJECT_ID.test(id)) { reply.code(400).send({ error: "invalid project id" }); return; }
    if (!mgr.db.listProjects().some((p) => p.id === id)) { reply.code(404).send({ error: "project not found" }); return; }
    return workspacePath(id);
  };

  app.get("/api/health", async () => ({ ok: true, mock: mgr.mock }));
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

  /**
   * WebSocket: server -> client: { kind:"event", event } | { kind:"hello", mock, projects } | { kind:"ack", ... }
   *            client -> server: CeoCommand (JSON)
   */
  app.get("/ws", { websocket: true }, (socket) => {
    const send = (m: unknown) => socket.readyState === socket.OPEN && socket.send(JSON.stringify(m));
    send({ kind: "hello", mock: mgr.mock, projects: mgr.db.listProjects() });
    const listeners = new Map<string, (e: OfficeEvent) => void>();
    const attach = () => {
      for (const [id, c] of mgr.projects) {
        if (listeners.has(id)) continue;
        const l = (event: OfficeEvent) => send({ kind: "event", event });
        c.on("event", l);
        listeners.set(id, l);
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
      clearInterval(poll);
      for (const [id, l] of listeners) mgr.projects.get(id)?.off("event", l);
    });
  });

  return app;
}

function safeJson(s: string): unknown { try { return JSON.parse(s); } catch { return null; } }
