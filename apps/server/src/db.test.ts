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

describe("db migration v2", () => {
  it("adds the posts table to a v1 database", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mig2-")), "v1.sqlite");
    const v1 = new DatabaseSync(file);
    v1.exec("CREATE TABLE projects (id TEXT PRIMARY KEY, brief TEXT NOT NULL, phase TEXT NOT NULL, created_at INTEGER NOT NULL, office_id TEXT)");
    v1.exec("CREATE TABLE offices (id TEXT PRIMARY KEY, industry TEXT NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL)");
    v1.exec("PRAGMA user_version = 1");
    v1.close();
    const db = openDb(file);
    const post = { id: 1, projectId: "p_1", officeId: "o_a", status: "scheduled" as const, title: "t", caption: "c", hashtags: [], layout: "single_square", imageBriefs: ["x"], images: [], notes: [], updatedAt: 1, scheduledAt: 5 };
    db.savePost(post);
    expect(db.posts("p_1")).toEqual([post]);
    expect(db.officePosts("o_a")).toHaveLength(1);
    db.close();
  });
});
