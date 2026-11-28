import { ID_RE, SOCIAL_TOOLS, TOOL_NAMES, type IndustryTemplate } from "./types";
import { SKILLS, fbLayout } from "./skills/facebook";

export const MAX_ROLES = 10;
export const MAX_WORK_DEPARTMENTS = 5;

/** Kiểm tra tính nhất quán của template. Trả về danh sách lỗi (rỗng = hợp lệ). */
export function validateTemplate(t: IndustryTemplate): string[] {
  const err: string[] = [];
  const roles = t.departments.flatMap((d) => d.roles);
  const roleIds = new Set<string>();
  const ids = (kind: string, list: string[]) => {
    const seen = new Set<string>();
    for (const id of list) {
      if (!ID_RE.test(id)) err.push(`${kind} id không hợp lệ: ${id}`);
      if (id === "ceo") err.push(`${kind} id "ceo" được dành riêng`);
      if (seen.has(id)) err.push(`${kind} id trùng: ${id}`);
      seen.add(id);
    }
  };
  if (!ID_RE.test(t.id)) err.push(`industry id không hợp lệ: ${t.id}`);
  ids("department", t.departments.map((d) => d.id));
  ids("role", roles.map((r) => r.id));
  ids("phase", t.phases.map((p) => p.id));
  roles.forEach((r) => roleIds.add(r.id));

  if (roles.length < 3 || roles.length > MAX_ROLES) err.push(`số nhân sự phải 3..${MAX_ROLES} (đang ${roles.length})`);
  const work = t.departments.filter((d) => d.id !== "exec");
  if (work.length > MAX_WORK_DEPARTMENTS) err.push(`tối đa ${MAX_WORK_DEPARTMENTS} phòng ban làm việc ngoài Điều hành`);
  if (t.departments.some((d) => d.roles.length === 0)) err.push("phòng ban không có người");
  if (!roleIds.has(t.entryRole)) err.push(`entryRole không tồn tại: ${t.entryRole}`);
  if (!roleIds.has(t.phaseOwner)) err.push(`phaseOwner không tồn tại: ${t.phaseOwner}`);
  if (!roles.some((r) => r.tools.includes("request_approval"))) err.push("cần ít nhất 1 vai trò có request_approval");
  if (!roles.some((r) => r.tools.includes("set_phase"))) err.push("cần ít nhất 1 vai trò có set_phase");
  if (!roles.find((r) => r.id === t.phaseOwner)?.tools.includes("set_phase")) err.push("phaseOwner phải có set_phase");
  for (const r of roles) {
    for (const tool of r.tools) if (!(TOOL_NAMES as readonly string[]).includes(tool)) err.push(`${r.id}: tool lạ ${tool}`);
    if (!t.workspace.commands && r.tools.includes("run_command")) err.push(`${r.id}: run_command trong khi workspace.commands=false`);
    if (!t.social && r.tools.some((x) => SOCIAL_TOOLS.includes(x))) err.push(`${r.id}: tool bài đăng trong khi template không có social`);
    for (const k of r.skills ?? []) if (!(k in SKILLS)) err.push(`${r.id}: kỹ năng lạ ${k}`);
  }
  if (t.social) {
    const need: [string, string, string[]][] = [
      ["writer", t.social.writer, ["submit_post"]],
      ["designer", t.social.designer, ["attach_images", "compose_image"]],
      ["moderator", t.social.moderator, ["review_post", "schedule_post", "view_image"]],
    ];
    for (const [k, id, tools] of need) {
      const r = roles.find((x) => x.id === id);
      if (!r) { err.push(`social.${k} không tồn tại: ${id}`); continue; }
      for (const tool of tools) if (!r.tools.includes(tool as never)) err.push(`social.${k} (${id}) thiếu tool ${tool}`);
    }
  }
  if (t.phases.length < 2) err.push("cần ít nhất 2 giai đoạn");
  if (t.phases.at(-1)?.id !== "done") err.push('giai đoạn cuối phải là "done"');

  // Kịch bản mock phải khớp template.
  const phaseIds = new Set(t.phases.map((p) => p.id));
  const who = (id: string, allowCeo = false) => {
    if (!(roleIds.has(id) || (allowCeo && id === "ceo"))) err.push(`mock: vai trò lạ ${id}`);
  };
  const layouts = new Map<number, string>();
  for (const s of t.mock.script) {
    if ("say" in s) { who(s.say[0], true); who(s.say[1], true); }
    else if ("tool" in s) {
      who(s.tool[0]);
      if (s.tool[1] === "write_file") {
        const rel = s.tool[2].replace(/^ghi /, "");
        if (t.mock.files[rel] === undefined) err.push(`mock: ghi file không có nội dung mẫu: ${rel}`);
      }
      if (s.tool[1] === "run_command" && !t.workspace.commands) err.push("mock: run_command trong khi workspace.commands=false");
    }
    else if ("think" in s) who(s.think);
    else if ("idle" in s) who(s.idle);
    else if ("phase" in s) { if (!phaseIds.has(s.phase)) err.push(`mock: giai đoạn lạ ${s.phase}`); }
    else if ("approve" in s) who(s.approve[0]);
    else if ("post" in s) {
      if (!t.social) err.push("mock: bước post trong khi template không có social");
      who(s.post.by);
      if (s.post.layout) {
        if (!fbLayout(s.post.layout)) err.push(`mock: layout lạ ${s.post.layout}`);
        layouts.set(s.post.id, s.post.layout);
      }
      const l = fbLayout(layouts.get(s.post.id) ?? "");
      if (s.post.images && (!l || s.post.images.length !== l.images.length || s.post.images.some((im, i) => im.w !== l.images[i]!.w || im.h !== l.images[i]!.h))) {
        err.push(`mock: ảnh bài #${s.post.id} không khớp layout ${l?.id ?? "(chưa chọn)"}`);
      }
    }
  }
  if (t.workspace.preview && t.mock.files["index.html"] === undefined) err.push("preview=true nhưng mock thiếu index.html");
  return err;
}
