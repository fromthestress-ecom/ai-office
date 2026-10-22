import Fastify from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import { CeoCommand, type OfficeEvent } from "@ai-office/shared";
import { Manager } from "./manager.js";

const app = Fastify({ logger: { level: "info" } });
const mgr = new Manager({ forceMock: process.argv.includes("--mock") });
await app.register(cors, { origin: true });
await app.register(websocket);

app.get("/api/health", async () => ({ ok: true, mock: mgr.mock }));
app.get("/api/projects", async () => mgr.db.listProjects());
app.get<{ Params: { id: string } }>("/api/projects/:id/events", async (req) => mgr.db.events(req.params.id));

/**
 * WebSocket: server -> client: { kind:"event", event } | { kind:"hello", mock, projects } | { kind:"ack", ... }
 *            client -> server: CeoCommand (JSON)
 * Mỗi client nhận Event của mọi dự án đang chạy; web lọc theo projectId.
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
  const poll = setInterval(attach, 500); // nhận dự án mới tạo sau khi client đã kết nối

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

function safeJson(s: string): unknown { try { return JSON.parse(s); } catch { return null; } }

const port = Number(process.env.PORT ?? 8787);
await app.listen({ port, host: "127.0.0.1" });
app.log.info(`AI Office server on :${port} (${mgr.mock ? "MOCK mode" : "live Claude"})`);
