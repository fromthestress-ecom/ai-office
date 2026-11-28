import { roleList, skillText, SOCIAL_TOOLS, type IndustryTemplate, type RoleTemplate, type ToolName } from "@ai-office/shared";

export type { ToolName };

/** Vai trò đã "giải" từ template: model cụ thể + persona đầy đủ (kèm dòng quy trình/bàn giao sinh tự động). */
export interface RoleDef {
  id: string;
  name: string;          // tên nhân vật hiển thị
  title: string;         // chức danh
  department: string;
  model: string;
  effort: "low" | "medium" | "high";
  tools: ToolName[];
  persona: string;
}

// Model theo hạng vai trò. Có thể đổi bằng biến môi trường mà không sửa code.
export function modelFor(tier: RoleTemplate["tier"]): string {
  if (tier === "strong") return process.env.AI_OFFICE_MODEL_STRONG ?? "claude-opus-5-5";
  if (tier === "mid") return process.env.AI_OFFICE_MODEL_MID ?? "claude-sonnet-5-5";
  return process.env.AI_OFFICE_MODEL_LIGHT ?? "claude-haiku-5-5";
}

/** Dòng quy trình cho vai trò được chuyển giai đoạn: lấy từ template nên không bao giờ lệch dữ liệu. */
export function workflowLine(t: IndustryTemplate): string {
  const flow = t.phases.map((p) => `${p.id} (${p.label})`).join(" → ");
  const gates = t.phases.filter((p) => p.gate).map((p) => `${p.id} — ${p.gate}`).join("; ");
  return `Quy trình dự án: ${flow}.${gates ? ` Cổng cần CEO duyệt (request_approval trước khi qua): ${gates}.` : ""} Dùng set_phase với đúng id giai đoạn.`;
}

export function resolveRoles(t: IndustryTemplate): RoleDef[] {
  return roleList(t).map((r) => {
    const extra: string[] = [];
    if (r.tools.includes("set_phase")) extra.push(workflowLine(t));
    if (r.deliverables?.length) extra.push(`Bàn giao: ${r.deliverables.join(", ")}.`);
    for (const k of r.skills ?? []) extra.push(skillText(k));
    const allowed = r.tools.filter((x) => (t.workspace.commands || x !== "run_command") && (t.social || !SOCIAL_TOOLS.includes(x)));
    return {
      id: r.id, name: r.name, title: r.title, department: r.department,
      model: modelFor(r.tier), effort: r.effort,
      tools: allowed,
      persona: [r.persona, ...extra].join("\n"),
    };
  });
}

/** Quy tắc chung của mọi nhân viên; ai được hỏi CEO và ai điều phối được suy ra từ template. */
export function commonRules(t: IndustryTemplate): string {
  const roles = roleList(t);
  const askers = roles.filter((r) => r.tools.includes("request_approval")).map((r) => `${r.name} (${r.id})`);
  const owner = roles.find((r) => r.id === t.phaseOwner);
  return (
    "Công ty làm việc như người thật: giao tiếp qua send_message, theo dõi việc qua task board, bàn giao qua file trong workspace dự án. " +
    `CEO là con người; chỉ ${askers.join(", ")} được hỏi CEO (request_approval). ` +
    "Quy tắc: nhắn ngắn gọn và cụ thể; đừng nhắn lại chỉ để cảm ơn (tránh vòng lặp); mỗi lượt làm xong phần việc của mình rồi dừng; " +
    `cập nhật trạng thái task bạn được giao; nếu bị chặn, nói rõ cho ${owner ? `${owner.name} (${owner.id})` : "người điều phối"}. ` +
    "Trả lời bằng tiếng Việt trừ khi dự án yêu cầu khác."
  );
}

export function systemPrompt(role: RoleDef, team: RoleDef[], t: IndustryTemplate): string {
  const roster = team.map((r) => `- ${r.id}: ${r.name} (${r.title}, ${r.department})`).join("\n");
  return `${t.preamble} ${commonRules(t)}\n\nBạn là ${role.name} — ${role.title}, phòng ${role.department}.\n${role.persona}\n\nĐồng nghiệp:\n${roster}\n- ceo: CEO (con người)`;
}
