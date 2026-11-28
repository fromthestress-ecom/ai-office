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

describe("fanpage tools", () => {
  const social = createToolkit({ roleIds: ["copywriter", "designer", "social"], phases, commands: false, social: true });
  const names = ["submit_post", "view_image", "compose_image", "schedule_post"] as const;

  it("exist only when the industry has a social team", () => {
    expect(kit.definitions([...names])).toEqual([]);
    const defs = social.definitions([...names]);
    expect(defs.map((d) => d.name)).toEqual([...names]);
    expect((defs[0]!.input_schema.properties as any).layout.enum).toContain("single_portrait");
  });

  it("checks image brief count against the layout and returns images as blocks", async () => {
    const { bus } = fakeBus();
    const submitted: unknown[] = [];
    bus.posts = { submit: (_b: string, p: unknown) => { submitted.push(p); return { id: 7 } as never; } } as never;
    bus.media = { view: async () => ({ data: "AAAA", mediaType: "image/jpeg", w: 1080, h: 1350 }) } as never;
    const ctx = { agent: "copywriter", bus, allowed: [...names] as any };
    const bad = await social.execute("submit_post", { title: "t", caption: "c", layout: "four_square", image_briefs: ["a"] }, ctx);
    expect(bad).toMatchObject({ isError: true });
    expect(String(bad.content)).toContain("đúng 4");
    const ok = await social.execute("submit_post", { title: "t", caption: "c", layout: "single_portrait", image_briefs: ["a"] }, ctx);
    expect(ok).toEqual({ content: "Đã gửi bài #7 cho kiểm duyệt.", isError: false });
    expect(submitted[0]).toMatchObject({ layout: "single_portrait", imageBriefs: ["a"], hashtags: [] });
    const v = await social.execute("view_image", { path: "posts/1/1.png" }, ctx);
    expect(v.content).toEqual([
      { type: "text", text: "posts/1/1.png: 1080×1350px" },
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAAA" } },
    ]);
  });

  it("puts skills into the prompts of the fanpage roles", () => {
    const t = getTemplate("marketing");
    const roles = resolveRoles(t);
    const chi = roles.find((r) => r.id === "social")!;
    expect(chi.persona).toContain("1080×1350");
    expect(chi.persona).toContain("Asia/Ho_Chi_Minh");
    expect(roles.find((r) => r.id === "copywriter")!.persona).not.toContain("Asia/Ho_Chi_Minh");
    expect(chi.tools).toContain("schedule_post");
    // Ngành không có social: tool bài đăng bị lọc khỏi vai trò.
    expect(resolveRoles(getTemplate("software")).every((r) => !r.tools.includes("submit_post"))).toBe(true);
  });
});
