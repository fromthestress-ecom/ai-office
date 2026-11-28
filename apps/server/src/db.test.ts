import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { LEGACY_OFFICE, openDb } from "./db.js";

describe("db migration", () => {
  it("moves pre-office projects into the legacy software office, once", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mig-")), "old.sqlite");
    // Schema cũ (trước khi có văn phòng) + 1 dự án.
    const old = new DatabaseSync(file);
    old.exec("CREATE TABLE projects (id TEXT PRIMARY KEY, brief TEXT NOT NULL, phase TEXT NOT NULL, created_at INTEGER NOT NULL)");
    old.prepare("INSERT INTO projects VALUES ('p_00000001', 'cũ', 'build', 1)").run();
    old.close();

    const db = openDb(file);
    expect(db.getProject("p_00000001")).toMatchObject({ officeId: LEGACY_OFFICE, phase: "build" });
    expect(db.listOffices()).toEqual([expect.objectContaining({ id: LEGACY_OFFICE, industry: "software" })]);
    db.close();

    const again = openDb(file); // chạy lại: không nhân đôi
    expect(again.listOffices()).toHaveLength(1);
    expect(again.listProjects(LEGACY_OFFICE)).toHaveLength(1);
    again.close();
  });

  it("fresh databases start without any office", () => {
    const db = openDb(path.join(fs.mkdtempSync(path.join(os.tmpdir(), "new-")), "n.sqlite"));
    expect(db.listOffices()).toEqual([]);
    db.close();
  });
});
