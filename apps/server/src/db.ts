import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";
import type { Office, OfficeEvent, Post, ProjectRow, Task } from "@ai-office/shared";

export const ROOT = path.resolve(import.meta.dirname, "../../..");

/** Văn phòng chứa các dự án tạo trước khi có khái niệm văn phòng (đều là công ty phần mềm). */
export const LEGACY_OFFICE = "o_legacy";

const SCHEMA_VERSION = 2;

/** Nâng cấp schema theo PRAGMA user_version. Chạy lại nhiều lần không đổi gì. */
function migrate(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, brief TEXT NOT NULL, phase TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tasks (id INTEGER NOT NULL, project_id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (project_id, id));
    CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, ts INTEGER NOT NULL, json TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS events_project ON events(project_id, id);
  `);
  const version = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  if (version >= SCHEMA_VERSION) return;
  db.exec("BEGIN");
  try {
    if (version < 1) {
      // v1: văn phòng theo ngành nghề; dự án thuộc một văn phòng.
      db.exec("CREATE TABLE IF NOT EXISTS offices (id TEXT PRIMARY KEY, industry TEXT NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL)");
      const cols = db.prepare("PRAGMA table_info(projects)").all() as { name: string }[];
      if (!cols.some((c) => c.name === "office_id")) db.exec("ALTER TABLE projects ADD COLUMN office_id TEXT");
      const orphans = (db.prepare("SELECT COUNT(*) AS n FROM projects WHERE office_id IS NULL").get() as { n: number }).n;
      if (orphans > 0) {
        db.prepare("INSERT OR IGNORE INTO offices VALUES (?, 'software', 'Công ty phần mềm', ?)").run(LEGACY_OFFICE, Date.now());
        db.prepare("UPDATE projects SET office_id=? WHERE office_id IS NULL").run(LEGACY_OFFICE);
      }
    }
    if (version < 2) {
      // v2: bài đăng Fanpage (trạng thái + giờ đăng tách cột để tra lịch sử theo văn phòng).
      db.exec(`CREATE TABLE IF NOT EXISTS posts (
        project_id TEXT NOT NULL, id INTEGER NOT NULL, office_id TEXT NOT NULL, status TEXT NOT NULL,
        scheduled_at INTEGER, json TEXT NOT NULL, PRIMARY KEY (project_id, id));
        CREATE INDEX IF NOT EXISTS posts_office ON posts(office_id, scheduled_at);`);
    }
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

const PROJECT_COLS = "id, brief, phase, created_at AS createdAt, office_id AS officeId";
const OFFICE_COLS = "id, industry, name, created_at AS createdAt";

export function openDb(file = process.env.AI_OFFICE_DB ?? path.join(ROOT, "ai-office.sqlite")) {
  const db = new DatabaseSync(file);
  migrate(db);
  return {
    insertOffice: (o: Office) => db.prepare("INSERT INTO offices VALUES (?, ?, ?, ?)").run(o.id, o.industry, o.name, o.createdAt),
    listOffices: () => db.prepare(`SELECT ${OFFICE_COLS} FROM offices ORDER BY created_at DESC`).all() as unknown as Office[],
    getOffice: (id: string) => db.prepare(`SELECT ${OFFICE_COLS} FROM offices WHERE id=?`).get(id) as Office | undefined,
    insertProject: (id: string, brief: string, phase: string, officeId: string) =>
      db.prepare("INSERT INTO projects (id, brief, phase, created_at, office_id) VALUES (?, ?, ?, ?, ?)").run(id, brief, phase, Date.now(), officeId),
    setPhase: (id: string, phase: string) => db.prepare("UPDATE projects SET phase=? WHERE id=?").run(phase, id),
    listProjects: (officeId?: string) =>
      (officeId
        ? db.prepare(`SELECT ${PROJECT_COLS} FROM projects WHERE office_id=? ORDER BY created_at DESC`).all(officeId)
        : db.prepare(`SELECT ${PROJECT_COLS} FROM projects ORDER BY created_at DESC`).all()) as unknown as ProjectRow[],
    getProject: (id: string) => db.prepare(`SELECT ${PROJECT_COLS} FROM projects WHERE id=?`).get(id) as ProjectRow | undefined,
    saveTask: (t: Task) =>
      db.prepare("INSERT OR REPLACE INTO tasks VALUES (?, ?, ?)").run(t.id, t.projectId, JSON.stringify(t)),
    insertEvent: (e: OfficeEvent) =>
      db.prepare("INSERT INTO events (project_id, ts, json) VALUES (?, ?, ?)").run(e.projectId, e.ts, JSON.stringify(e)),
    events: (projectId: string, limit = 2000) =>
      (db.prepare("SELECT json FROM events WHERE project_id=? ORDER BY id DESC LIMIT ?").all(projectId, limit) as { json: string }[])
        .reverse().map((r) => JSON.parse(r.json) as OfficeEvent),
    savePost: (p: Post) =>
      db.prepare("INSERT OR REPLACE INTO posts VALUES (?, ?, ?, ?, ?, ?)").run(p.projectId, p.id, p.officeId, p.status, p.scheduledAt ?? null, JSON.stringify(p)),
    posts: (projectId: string) =>
      (db.prepare("SELECT json FROM posts WHERE project_id=? ORDER BY id").all(projectId) as { json: string }[]).map((r) => JSON.parse(r.json) as Post),
    /** Bài đã đăng/hẹn giờ của một văn phòng (mọi dự án), mới nhất trước. */
    officePosts: (officeId: string, limit = 200) =>
      (db.prepare("SELECT json FROM posts WHERE office_id=? AND status IN ('scheduled','published') ORDER BY scheduled_at DESC LIMIT ?").all(officeId, limit) as { json: string }[])
        .map((r) => JSON.parse(r.json) as Post),
    close: () => db.close(),
  };
}
export type Db = ReturnType<typeof openDb>;

export function workspacePath(projectId: string) {
  const dir = path.join(process.env.AI_OFFICE_WORKSPACES ?? path.join(ROOT, "workspaces"), projectId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Thư mục tài sản của văn phòng: BRAND.md (hồ sơ thương hiệu) + assets/ (ảnh khách gửi). */
export function officeDir(officeId: string) {
  if (!/^o_[0-9a-z_]{1,32}$/.test(officeId)) throw new Error(`invalid office id: ${officeId}`);
  const dir = path.join(process.env.AI_OFFICE_WORKSPACES ?? path.join(ROOT, "workspaces"), "_offices", officeId);
  fs.mkdirSync(path.join(dir, "assets"), { recursive: true });
  return dir;
}
