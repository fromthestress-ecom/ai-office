import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";
import type { OfficeEvent, Task } from "@ai-office/shared";

export const ROOT = path.resolve(import.meta.dirname, "../../..");

export function openDb(file = path.join(ROOT, "ai-office.sqlite")) {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, brief TEXT NOT NULL, phase TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tasks (id INTEGER NOT NULL, project_id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (project_id, id));
    CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, ts INTEGER NOT NULL, json TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS events_project ON events(project_id, id);
  `);
  return {
    insertProject: (id: string, brief: string) =>
      db.prepare("INSERT INTO projects VALUES (?, ?, 'intake', ?)").run(id, brief, Date.now()),
    setPhase: (id: string, phase: string) => db.prepare("UPDATE projects SET phase=? WHERE id=?").run(phase, id),
    listProjects: () =>
      db.prepare("SELECT id, brief, phase, created_at AS createdAt FROM projects ORDER BY created_at DESC").all() as
        { id: string; brief: string; phase: string; createdAt: number }[],
    saveTask: (t: Task) =>
      db.prepare("INSERT OR REPLACE INTO tasks VALUES (?, ?, ?)").run(t.id, t.projectId, JSON.stringify(t)),
    insertEvent: (e: OfficeEvent) =>
      db.prepare("INSERT INTO events (project_id, ts, json) VALUES (?, ?, ?)").run(e.projectId, e.ts, JSON.stringify(e)),
    events: (projectId: string, limit = 2000) =>
      (db.prepare("SELECT json FROM events WHERE project_id=? ORDER BY id DESC LIMIT ?").all(projectId, limit) as { json: string }[])
        .reverse().map((r) => JSON.parse(r.json) as OfficeEvent),
    close: () => db.close(),
  };
}
export type Db = ReturnType<typeof openDb>;

export function workspacePath(projectId: string) {
  const dir = path.join(process.env.AI_OFFICE_WORKSPACES ?? path.join(ROOT, "workspaces"), projectId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
