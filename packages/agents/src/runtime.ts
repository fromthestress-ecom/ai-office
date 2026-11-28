import Anthropic from "@anthropic-ai/sdk";
import type { IndustryTemplate } from "@ai-office/shared";
import { systemPrompt, type RoleDef } from "./roles";
import type { OfficeBus, Toolkit } from "./tools";

export interface RuntimeHooks {
  thinking(agent: string): void;
  usage(agent: string, u: { input: number; output: number }): void;
  /** true => dừng ngay (pause/stop/hết ngân sách). */
  shouldHalt(): boolean;
}

const MAX_STEPS_PER_WAKE = 25;   // chặn vòng lặp tool vô hạn trong 1 lần được đánh thức
const MAX_HISTORY_CHARS = 400_000; // ngưỡng thô; Phase 3 sẽ thay bằng tóm tắt/compaction

/** Một nhân viên AI: giữ hội thoại riêng, mỗi lần được đánh thức xử lý hộp thư đến. */
export class AgentRuntime {
  readonly role: RoleDef;
  private history: Anthropic.MessageParam[] = [];
  private system: string;

  constructor(
    role: RoleDef,
    team: RoleDef[],
    template: IndustryTemplate,
    private toolkit: Toolkit,
    private client: Anthropic,
    private bus: OfficeBus,
    private hooks: RuntimeHooks,
  ) {
    this.role = role;
    this.system = systemPrompt(role, team.filter((r) => r.id !== role.id), template);
  }

  async wake(inbox: string[]): Promise<void> {
    this.history.push({ role: "user", content: inbox.join("\n\n") });
    const tools = this.toolkit.definitions(this.role.tools);

    for (let step = 0; step < MAX_STEPS_PER_WAKE; step++) {
      if (this.hooks.shouldHalt()) return;
      this.hooks.thinking(this.role.id);

      const res = await this.client.messages.create({
        model: this.role.model,
        max_tokens: 16000,
        cache_control: { type: "ephemeral" },
        output_config: { effort: this.role.effort },
        system: this.system,
        tools,
        messages: this.history,
      });
      this.hooks.usage(this.role.id, { input: res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0), output: res.usage.output_tokens });

      // Truyền nguyên content (kể cả thinking block) vào lịch sử.
      this.history.push({ role: "assistant", content: res.content });

      if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") {
        this.history.push({ role: "user", content: "(hệ thống: lượt trước bị dừng; hãy tiếp tục ngắn gọn hoặc báo PM nếu bị chặn)" });
        return;
      }
      if (res.stop_reason === "pause_turn") continue;

      const uses = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      if (uses.length === 0) return; // end_turn: xong lượt

      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const u of uses) {
        const r = await this.toolkit.execute(u.name, u.input, { agent: this.role.id, bus: this.bus, allowed: this.role.tools });
        results.push({ type: "tool_result", tool_use_id: u.id, content: r.content, is_error: r.isError || undefined });
      }
      this.history.push({ role: "user", content: results });
      this.dropOldImages();
      this.trimIfHuge();
    }
  }

  /** Ảnh (view_image) rất nặng: chỉ giữ ảnh trong 4 lượt gần nhất, ảnh cũ hơn thay bằng dòng chữ. */
  private dropOldImages() {
    for (const m of this.history.slice(0, -4)) {
      if (m.role !== "user" || typeof m.content === "string") continue;
      for (const b of m.content) {
        if (b.type !== "tool_result" || !Array.isArray(b.content)) continue;
        b.content = b.content.map((c) => (c.type === "image" ? { type: "text" as const, text: "[ảnh đã xem ở lượt trước]" } : c));
      }
    }
  }

  /** Bảo vệ thô: nếu lịch sử quá lớn, thu gọn tool_result cũ (giữ nguyên block thinking/tool_use). */
  private trimIfHuge() {
    const size = () => JSON.stringify(this.history).length;
    if (size() < MAX_HISTORY_CHARS) return;
    for (const m of this.history.slice(0, -6)) {
      if (m.role !== "user" || typeof m.content === "string") continue;
      for (const b of m.content) {
        if (b.type === "tool_result" && typeof b.content === "string" && b.content.length > 300) {
          b.content = b.content.slice(0, 300) + "…[đã rút gọn]";
        }
      }
    }
  }
}
