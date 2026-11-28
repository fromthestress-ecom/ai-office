import { randomBytes } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { DEFAULT_INDUSTRY, getTemplate, hasTemplate, type CeoCommand, type Office } from "@ai-office/shared";
import { Company } from "./company.js";
import { openDb, type Db } from "./db.js";
import { runMock } from "./mock.js";
import { FacebookPublisher, facebookFromEnv } from "./facebook.js";

export type CommandResult = { ok: boolean; projectId?: string; officeId?: string; error?: string };

/** Quản lý văn phòng, các dự án đang chạy và định tuyến lệnh của CEO. */
export class Manager {
  readonly db: Db;
  readonly projects = new Map<string, Company>();
  private client = process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ? new Anthropic() : undefined;
  readonly mock: boolean;
  /** Điều khiển ngoài: vai trò do agent bên ngoài (Claude Code) điều khiển qua HTTP, không gọi Claude API. */
  readonly external: boolean;
  /** Gọi khi danh sách văn phòng thay đổi (để WebSocket phát cho mọi client). */
  onOfficesChanged?: () => void;

  /** Kết nối đội Fanpage, đọc từ .env (không bao giờ gửi token ra client). */
  readonly integrations = {
    facebook: facebookFromEnv(),
    openai: process.env.OPENAI_API_KEY
      ? { apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1", quality: process.env.OPENAI_IMAGE_QUALITY || "medium" }
      : undefined,
  };

  constructor(opts: { forceMock?: boolean; external?: boolean; dbFile?: string } = {}) {
    this.db = openDb(opts.dbFile);
    this.external = !!opts.external && !opts.forceMock;
    if (this.external) this.client = undefined;
    this.mock = !this.external && (opts.forceMock || !this.client);
  }

  /** Trạng thái kết nối để hiển thị (không chứa bí mật). */
  integrationStatus() {
    return { facebook: !!this.integrations.facebook && !this.mock, openai: !!this.integrations.openai && !this.mock };
  }

  createOffice(industry: string, name: string): Office {
    if (!hasTemplate(industry)) throw new Error(`Ngành nghề không tồn tại: ${industry}`);
    const office: Office = { id: "o_" + randomBytes(4).toString("hex"), industry, name: name.trim(), createdAt: Date.now() };
    this.db.insertOffice(office);
    this.onOfficesChanged?.();
    return office;
  }

  /** Văn phòng mặc định cho client cũ/CLI: mới nhất (theo ngành nếu chỉ định), không có thì tạo. */
  defaultOffice(industry?: string): Office {
    const offices = this.db.listOffices().filter((o) => !industry || o.industry === industry);
    return offices[0] ?? this.createOffice(industry ?? DEFAULT_INDUSTRY, getTemplate(industry).name);
  }

  async create(brief: string, opts: { officeId?: string; onReady?: (c: Company) => void } = {}): Promise<Company> {
    const office = opts.officeId ? this.db.getOffice(opts.officeId) : this.defaultOffice();
    if (!office) throw new Error(`Không có văn phòng ${opts.officeId}`);
    const id = "p_" + randomBytes(4).toString("hex");
    const c = new Company({
      projectId: id, brief, db: this.db,
      client: this.mock || this.external ? undefined : this.client,
      external: this.external,
      tokenBudget: Number(process.env.PROJECT_TOKEN_BUDGET ?? 2_000_000),
      template: getTemplate(office.industry),
      officeId: office.id,
      // Chế độ mock không bao giờ đăng thật hay gọi OpenAI.
      social: this.mock ? undefined : {
        publisher: this.integrations.facebook && new FacebookPublisher(this.integrations.facebook),
        openai: this.integrations.openai,
        imageBudget: Number(process.env.PROJECT_IMAGE_BUDGET ?? 20),
      },
    });
    this.projects.set(id, c);
    opts.onReady?.(c); // cho phép gắn listener trước khi phát Event đầu tiên
    // Nhường một nhịp để WebSocket gắn listener cho dự án mới (lệnh tạo được xử lý đồng bộ) trước khi phát Event.
    await new Promise((r) => setImmediate(r));
    await c.start();
    if (this.mock) c.track(runMock(c, Number(process.env.MOCK_SPEED ?? 1)));
    return c;
  }

  handle(cmd: CeoCommand): CommandResult {
    if (cmd.type === "office.create") {
      try {
        return { ok: true, officeId: this.createOffice(cmd.industry, cmd.name).id };
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    }
    if (cmd.type === "project.create") {
      if (cmd.officeId && !this.db.getOffice(cmd.officeId)) return { ok: false, error: "office not found" };
      void this.create(cmd.brief, { officeId: cmd.officeId });
      return { ok: true, officeId: cmd.officeId };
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
