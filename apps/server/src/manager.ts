import { randomBytes } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import type { CeoCommand } from "@ai-office/shared";
import { Company } from "./company.js";
import { openDb, type Db } from "./db.js";
import { runMock } from "./mock.js";

/** Quản lý các dự án đang chạy và định tuyến lệnh của CEO. */
export class Manager {
  readonly db: Db;
  readonly projects = new Map<string, Company>();
  private client = process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ? new Anthropic() : undefined;
  readonly mock: boolean;

  constructor(opts: { forceMock?: boolean; dbFile?: string } = {}) {
    this.db = openDb(opts.dbFile);
    this.mock = opts.forceMock || !this.client;
  }

  async create(brief: string, onReady?: (c: Company) => void): Promise<Company> {
    const id = "p_" + randomBytes(4).toString("hex");
    const c = new Company({
      projectId: id, brief, db: this.db,
      client: this.mock ? undefined : this.client,
      tokenBudget: Number(process.env.PROJECT_TOKEN_BUDGET ?? 2_000_000),
    });
    this.projects.set(id, c);
    onReady?.(c); // cho phép gắn listener trước khi phát Event đầu tiên
    await c.start();
    if (this.mock) c.track(runMock(c, Number(process.env.MOCK_SPEED ?? 1)));
    return c;
  }

  handle(cmd: CeoCommand): { ok: boolean; projectId?: string; error?: string } {
    if (cmd.type === "project.create") {
      void this.create(cmd.brief);
      return { ok: true };
    }
    const c = this.projects.get(cmd.projectId);
    if (!c) return { ok: false, error: "project not found" };
    switch (cmd.type) {
      case "ceo.message": c.ceoMessage(cmd.text); break;
      case "approval.resolve": if (!c.resolveApproval(cmd.id, cmd.approved, cmd.note)) return { ok: false, error: "approval not found" }; break;
      case "project.pause": c.pause(); break;
      case "project.resume": c.resume(); break;
      case "project.stop": c.stop(); break;
    }
    return { ok: true, projectId: c.projectId };
  }
}
