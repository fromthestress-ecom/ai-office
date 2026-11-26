import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { describe, expect, it, beforeAll } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { coreDepartments, type IndustryTemplate, type OfficeEvent } from "@ai-office/shared";

const { Company } = await import("./company.js");
const { openDb } = await import("./db.js");

type Block = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown };
const usage = { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const turn = (content: Block[], stop: "tool_use" | "end_turn") => ({ content, stop_reason: stop, usage });
const use = (id: string, name: string, input: unknown): Block => ({ type: "tool_use", id, name, input });

/** Client giả: mỗi vai trò có kịch bản theo số lần được gọi. */
function fakeClient(script: Record<string, Array<() => ReturnType<typeof turn>>>) {
  const calls: Record<string, number> = {};
  return {
    messages: {
      create: async (p: { system: string }) => {
        const who = Object.keys(script).find((k) => p.system.includes(`Bạn là ${k} —`))!;
        const i = (calls[who] = (calls[who] ?? 0) + 1) - 1;
        return (script[who]![i] ?? (() => turn([{ type: "text", text: "ok" }], "end_turn")))();
      },
    },
  } as unknown as Anthropic;
}

let db: ReturnType<typeof openDb>;
beforeAll(() => { db = openDb(path.join(fs.mkdtempSync(path.join(os.tmpdir(), "db-")), "t.sqlite")); });

describe("Company (agent loop with fake Claude)", () => {
  it("routes CEO -> COO -> PM -> BA, writes files in sandbox, gates on CEO approval", async () => {
    const client = fakeClient({
      Linh: [() => turn([use("a", "send_message", { to: "pm", text: "Làm landing page" })], "tool_use")],
      "Hùng": [
        () => turn([use("b", "create_task", { title: "Viết PRD", assignee: "ba" })], "tool_use"),
        () => turn([use("c", "request_approval", { title: "Duyệt PRD", body: "docs/PRD.md" })], "tool_use"),
      ],
      Trang: [
        () => turn([use("d", "write_file", { path: "docs/PRD.md", contents: "# PRD" })], "tool_use"),
        () => turn([use("e", "write_file", { path: "../escape.txt", contents: "x" })], "tool_use"),
      ],
    });
    const c = new Company({ projectId: "t_" + Date.now(), brief: "landing", db, client, tokenBudget: 1_000_000 });
    const events: OfficeEvent[] = [];
    c.on("event", (e) => {
      events.push(e);
      if (e.type === "approval.requested") queueMicrotask(() => c.resolveApproval(e.id, true));
    });
    await c.start();
    await c.whenIdle();

    expect(fs.readFileSync(path.join(c.workspaceDir, "docs/PRD.md"), "utf8")).toBe("# PRD");
    expect(fs.existsSync(path.join(c.workspaceDir, "../escape.txt"))).toBe(false);
    expect(events.some((e) => e.type === "task.updated" && e.task.assignee === "ba")).toBe(true);
    expect(events.some((e) => e.type === "approval.resolved" && e.approved)).toBe(true);
    expect(events.filter((e) => e.type === "usage").length).toBeGreaterThan(3);
  });

  it("stops the project when the token budget is exceeded", async () => {
    const loop = Array.from({ length: 20 }, (_, i) => () => turn([use("x" + i, "list_tasks", {})], "tool_use"));
    const c = new Company({ projectId: "b_" + Date.now(), brief: "x", db, client: fakeClient({ Linh: loop }), tokenBudget: 400 });
    const events: OfficeEvent[] = [];
    c.on("event", (e) => events.push(e));
    await c.start();
    await c.whenIdle();
    expect(events.some((e) => e.type === "system" && /ngân sách/.test(e.text))).toBe(true);
    expect(events.filter((e) => e.type === "usage").length).toBeLessThan(6);
  });

  it("runs a custom industry template: entry role, phases and workspace options come from the template", async () => {
    const [exec] = coreDepartments();
    const tiny: IndustryTemplate = {
      id: "tiny", name: "Tiny", tagline: "", icon: "🧪", preamble: "Bạn làm ở studio nhỏ.",
      departments: [
        { id: "studio", name: "Studio", color: "#fff", roles: [
          { ...exec.roles[0]!, id: "lead", name: "Lan", title: "Lead", tools: ["send_message", "create_task", "set_phase", "request_approval", "write_file"] },
          { ...exec.roles[0]!, id: "writer", name: "Bình", title: "Writer", tools: ["send_message", "write_file", "run_command"] },
          { ...exec.roles[1]!, id: "helper", name: "Chi", title: "Helper", tools: ["send_message"] },
        ] },
      ],
      phases: [{ id: "brief", label: "Brief" }, { id: "draft", label: "Nháp", gate: "Duyệt nháp" }, { id: "done", label: "Xong" }],
      entryRole: "lead", phaseOwner: "lead",
      workspace: { git: false, commands: false, preview: false }, facilities: {}, sampleBriefs: [],
      mock: { script: [], files: {} },
    };
    const client = fakeClient({
      Lan: [
        () => turn([use("a", "set_phase", { phase: "qa" })], "tool_use"),      // phase lạ → bị từ chối
        () => turn([use("b", "set_phase", { phase: "draft" })], "tool_use"),
        () => turn([use("c", "create_task", { title: "Viết", assignee: "ba" })], "tool_use"), // vai trò lạ
        () => turn([use("d", "send_message", { to: "writer", text: "Viết bản nháp" })], "tool_use"),
      ],
      "Bình": [() => turn([use("e", "run_command", { command: "ls" })], "tool_use")],     // không có trong công ty này
    });
    const c = new Company({ projectId: "c_" + Date.now(), brief: "bài blog", db, client, tokenBudget: 1_000_000, template: tiny, officeId: "o_test" });
    const events: OfficeEvent[] = [];
    c.on("event", (e) => events.push(e));
    await c.start();
    await c.whenIdle();

    expect(events[0]).toMatchObject({ type: "project.created", officeId: "o_test", industry: "tiny" });
    expect(events.find((e) => e.type === "project.phase")).toMatchObject({ phase: "brief" });
    expect(events.find((e) => e.type === "agent.message")).toMatchObject({ from: "ceo", to: "lead" });
    expect(events.filter((e) => e.type === "project.phase").map((e) => e.type === "project.phase" && e.phase)).toEqual(["brief", "draft"]);
    expect(events.some((e) => e.type === "task.updated")).toBe(false);
    expect(events.some((e) => e.type === "agent.tool_call" && e.tool === "run_command")).toBe(false);
    expect(events.some((e) => e.type === "agent.message" && e.from === "lead" && e.to === "writer")).toBe(true);
    expect(c.phase).toBe("draft");
    expect(fs.existsSync(path.join(c.workspaceDir, ".git"))).toBe(false);
  });
});
