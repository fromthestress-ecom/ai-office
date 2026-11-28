/**
 * Ghi FB_PAGE_ID + FB_PAGE_ACCESS_TOKEN vào .env từ một User access token (dài hạn) mà bạn dán vào.
 * Token không bao giờ được in ra: nhập ẩn, chỉ in tên page và hạn token.
 *
 *   pnpm fb:setup [page_id]
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./db.js";

const VERSION = process.env.FB_GRAPH_VERSION?.trim() || "v27.0";
const pageArg = process.argv[2]?.trim();

function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin;
    let buf = "";
    if (!stdin.isTTY) {
      stdin.setEncoding("utf8");
      stdin.on("data", (d) => (buf += d));
      stdin.on("end", () => resolve(buf.trim()));
      return;
    }
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch: string) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode(false); stdin.pause(); stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(buf.trim());
        }
        if (c === "\u0003") process.exit(1);
        if (c === "\u007f") buf = buf.slice(0, -1);
        else buf += c;
      }
    };
    stdin.on("data", onData);
  });
}

async function graph<T>(p: string, token: string): Promise<T> {
  const res = await fetch(`https://graph.facebook.com/${VERSION}/${p}`, { headers: { Authorization: `Bearer ${token}` } });
  const body = (await res.json()) as T & { error?: { message?: string; code?: number } };
  if (!res.ok || body.error) throw new Error(`Facebook lỗi${body.error?.code ? ` #${body.error.code}` : ""}: ${(body.error?.message ?? res.status).toString().replaceAll(token, "***")}`);
  return body;
}

/** Cập nhật/thêm các dòng KEY=value trong .env, giữ nguyên phần còn lại. */
function upsertEnv(file: string, vals: Record<string, string>) {
  const lines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n") : [];
  for (const [k, v] of Object.entries(vals)) {
    const i = lines.findIndex((l) => l.startsWith(`${k}=`));
    if (i >= 0) lines[i] = `${k}=${v}`; else lines.push(`${k}=${v}`);
  }
  fs.writeFileSync(file, lines.join("\n").replace(/\n*$/, "\n"), { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}

const userToken = await readHidden("Dán User access token (dài hạn) rồi Enter — sẽ không hiện ra màn hình: ");
if (!/^EAA[\w-]{20,}$/.test(userToken)) { console.error("Không giống access token của Facebook (bắt đầu bằng EAA)."); process.exit(1); }

type Page = { id: string; name: string; access_token?: string; tasks?: string[] };
const pages = (await graph<{ data: Page[] }>("me/accounts?fields=id,name,access_token,tasks&limit=100", userToken)).data;
const page = pageArg ? pages.find((p) => p.id === pageArg) : pages.length === 1 ? pages[0] : undefined;
if (!page?.access_token) {
  console.error(pageArg ? `Token này không quản lý page ${pageArg}.` : "Chọn page bằng: pnpm fb:setup <page_id>");
  for (const p of pages) console.error(`  ${p.id}  ${p.name}`);
  process.exit(1);
}
if (!page.tasks?.includes("CREATE_CONTENT")) console.warn("⚠ Tài khoản không có quyền CREATE_CONTENT trên page này: đăng bài sẽ bị từ chối.");

// Xác nhận token page hoạt động + xem hạn (không in token).
const me = await graph<{ id: string; name: string }>("me?fields=id,name", page.access_token);
const dbg = await graph<{ data: { expires_at?: number; data_access_expires_at?: number; scopes?: string[] } }>(
  `debug_token?input_token=${encodeURIComponent(page.access_token)}`, page.access_token,
).catch(() => undefined);
const envFile = path.join(ROOT, ".env");
upsertEnv(envFile, { FB_PAGE_ID: page.id, FB_PAGE_ACCESS_TOKEN: page.access_token });

const exp = dbg?.data.expires_at;
console.log(`✓ Đã ghi FB_PAGE_ID=${page.id} và FB_PAGE_ACCESS_TOKEN vào ${envFile} (quyền file 600).`);
console.log(`  Page: ${me.name} (${me.id})`);
console.log(`  Hạn token: ${exp === undefined ? "không rõ" : exp === 0 ? "không hết hạn" : new Date(exp * 1000).toLocaleString("vi-VN")}`);
if (dbg?.data.scopes) {
  const need = ["pages_manage_posts", "pages_read_engagement"];
  const miss = need.filter((s) => !dbg.data.scopes!.includes(s));
  console.log(miss.length ? `  ⚠ Thiếu quyền: ${miss.join(", ")}` : "  Quyền đăng bài + đọc tương tác: có");
}
console.log("Khởi động lại server để dùng cấu hình mới.");
