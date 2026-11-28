import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getTemplate } from "@ai-office/shared";
import { createToolkit, type OfficeBus } from "./index";
import { resolveRoles, systemPrompt } from "../roles";

const phases = [{ id: "brief", label: "Brief" }, { id: "draft", label: "Nháp", gate: "Duyệt nháp" }, { id: "done", label: "Xong" }];
const kit = createToolkit({ roleIds: ["lead", "writer"], phases, commands: false });

function fakeBus() {
  const calls: string[] = [];
  const bus: OfficeBus = {
    workspaceDir: fs.mkdtempSync(path.join(os.tmpdir(), "kit-")),
    sendMessage: (f, t) => calls.push(`msg ${f}->${t}`),
    listTasks: () => [],
    createTask: (by, t) => { calls.push(`task ${t.assignee}`); return { id: 1, projectId: "p", title: t.title, description: "", assignee: t.assignee, status: "todo", createdBy: by }; },
    updateTask: () => undefined,
    requestApproval: async () => ({ approved: true }),
    setPhase: (_b, p) => calls.push(`phase ${p}`),
    toolCalled: () => {},
  };
  return { bus, calls };
}
const all = ["send_message", "create_task", "set_phase", "run_command", "request_approval"] as const;

describe("createToolkit", () => {
  it("builds enums for recipients, assignees and phases from the template", () => {
    const defs = kit.definitions([...all]);
    const by = Object.fromEntries(defs.map((d) => [d.name, d]));
    expect((by.send_message!.input_schema.properties as any).to.enum).toEqual(["ceo", "lead", "writer"]);
    expect((by.create_task!.input_schema.properties as any).assignee.enum).toEqual(["lead", "writer"]);
    expect((by.set_phase!.input_schema.properties as any).phase.enum).toEqual(["brief", "draft", "done"]);
    expect(by.request_approval!.description).toContain("draft: Duyệt nháp");
    expect(by.run_command).toBeUndefined(); // commands=false
  });

  it("rejects unknown assignees/phases and disabled tools as is_error", async () => {
    const { bus, calls } = fakeBus();
    const ctx = { agent: "lead", bus, allowed: [...all] };
    expect((await kit.execute("create_task", { title: "x", assignee: "ghost" }, ctx)).isError).toBe(true);
    expect((await kit.execute("set_phase", { phase: "qa" }, ctx)).isError).toBe(true);
    expect((await kit.execute("run_command", { command: "ls" }, ctx)).isError).toBe(true);
    expect((await kit.execute("create_task", { title: "x", assignee: "writer" }, ctx)).isError).toBe(false);
    expect((await kit.execute("set_phase", { phase: "draft" }, ctx)).isError).toBe(false);
    expect(calls).toEqual(["task writer", "phase draft"]);
  });
});

describe("resolveRoles / systemPrompt", () => {
  it("adds the generated workflow line to the phase owner and keeps the prompt format", () => {
    const t = getTemplate("software");
    const roles = resolveRoles(t);
    const pm = roles.find((r) => r.id === "pm")!;
    expect(pm.persona).toContain("intake (Tiếp nhận) → spec (Đặc tả)");
    expect(pm.persona).toContain("spec — Duyệt PRD");
    const prompt = systemPrompt(pm, roles, t);
    expect(prompt).toContain("Bạn là Hùng — Project Manager, phòng Delivery.");
    expect(prompt).toContain("chỉ Linh (coo), Hùng (pm) được hỏi CEO");
  });
});
