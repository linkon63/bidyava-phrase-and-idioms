/** Admin: CRUD, CSV import, question generation, 409 on in-use deletes, roles. */
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, db, expectEnvelope, signIn, signInAdmin, signUp, type Json, type Session } from "./helpers";

let admin: Session;
let learner: Session;
const tag = () => `${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;

beforeAll(async () => {
  admin = await signInAdmin();
  learner = await signUp({}, "admin-learner");
});
afterAll(closeDb);

describe("admin: categories + items", () => {
  it("category CRUD; delete while items use it → 409", async () => {
    const t = tag();
    const c = await admin.post("/api/v1/admin/categories", { slug: `t-cat-${t}`, nameEn: "Test cat", nameBn: "টেস্ট", icon: "star" });
    expect(c.status).toBe(201);
    const p = await admin.patch(`/api/v1/admin/categories/${c.body.id}`, { nameEn: "Renamed" });
    expect(p.status).toBe(200);
    expect(p.body.nameEn).toBe("Renamed");
    expect((await admin.post("/api/v1/admin/categories", { slug: "Bad Slug", nameEn: "x", nameBn: "y" })).status).toBe(422);

    const it1 = await admin.post("/api/v1/admin/items", { type: "IDIOM", lang: "EN", text: `Test idiom ${t}`, meaningEn: "a test", meaningBn: "পরীক্ষা", categoryId: c.body.id });
    expect(it1.status).toBe(201);
    const del = await admin.del(`/api/v1/admin/categories/${c.body.id}`);
    expect(del.status).toBe(409);
    expectEnvelope(del.body);
    expect((await admin.del(`/api/v1/admin/items/${it1.body.id}`)).status).toBe(200);
    expect((await admin.del(`/api/v1/admin/categories/${c.body.id}`)).status).toBe(200);
  });

  it("item CRUD with examples; DRAFT is hidden from learners until PUBLISHED", async () => {
    const t = tag();
    const c = await admin.post("/api/v1/admin/items", {
      type: "IDIOM",
      lang: "EN",
      text: `Hidden idiom ${t}`,
      meaningEn: "a test",
      meaningBn: "পরীক্ষা",
      status: "DRAFT",
      examples: [{ sentence: `This is a hidden idiom ${t}.` }],
    });
    expect(c.status).toBe(201);
    expect(c.body.examples).toHaveLength(1);
    expect(c.body.slug).toMatch(/^[a-z0-9-]+$/);
    expect((await learner.get(`/api/v1/items/${c.body.slug}`)).status).toBe(404);

    const pub = await admin.patch(`/api/v1/admin/items/${c.body.id}`, { status: "PUBLISHED", explanation: "edited" });
    expect(pub.status).toBe(200);
    expect(pub.body.explanation).toBe("edited");
    const seen = await learner.get(`/api/v1/items/${c.body.slug}`);
    expect(seen.status).toBe(200);

    expect((await admin.get(`/api/v1/admin/items/${c.body.id}`)).status).toBe(200);
    expect((await admin.del(`/api/v1/admin/items/${c.body.id}`)).status).toBe(200);
    expect((await admin.get(`/api/v1/admin/items/${c.body.id}`)).status).toBe(404);
  });
});

describe("admin: CSV import", () => {
  const header = "idiom,lang,meaning_en,meaning_bn,type,difficulty,example";

  it("dry run counts but writes nothing; real import inserts; SYNC_EXISTING updates while preserving slug; SKIP_EXISTING skips", async () => {
    const t = tag();
    const idiom = `CSV idiom ${t}`;
    const csv = `${header}\n${idiom},EN,csv meaning,সিএসভি,IDIOM,BEGINNER,"An example, with a comma, for ${idiom}."\n`;
    const dry = await admin.post("/api/v1/admin/items/import", { csv, dryRun: true, mode: "SKIP_EXISTING" });
    expect(dry.status).toBe(200);
    expect(dry.body).toMatchObject({ total: 1, inserted: 1, created: 1, updated: 0, skipped: 0, failed: 0, dryRun: true, mode: "SKIP_EXISTING", errors: [] });
    const p = await db();
    expect(await p.item.count({ where: { text: idiom } })).toBe(0);

    const real = await admin.post("/api/v1/admin/items/import", { csv, publish: true, mode: "SKIP_EXISTING" });
    expect(real.status).toBe(200);
    expect(real.body).toMatchObject({ total: 1, inserted: 1, created: 1, updated: 0, skipped: 0, failed: 0, dryRun: false, mode: "SKIP_EXISTING" });
    const row = await p.item.findFirstOrThrow({ where: { text: idiom }, include: { examples: true } });
    expect(row.status).toBe("PUBLISHED");
    expect(row.examples[0].sentence).toBe(`An example, with a comma, for ${idiom}.`);

    // SKIP_EXISTING matches by idiom (case-insensitive) and skips existing records, while inserting new ones
    const newIdiom = `CSV new ${t}`;
    const skipCsv = `${header}\n${idiom.toLowerCase()},EN,changed meaning,পরিবর্তিত,IDIOM,BEGINNER,\n${newIdiom},EN,brand new,নতুন,IDIOM,BEGINNER,\n`;
    const skipRes = await admin.post("/api/v1/admin/items/import", { csv: skipCsv, mode: "SKIP_EXISTING" });
    expect(skipRes.status).toBe(200);
    expect(skipRes.body).toMatchObject({ total: 2, inserted: 1, updated: 0, skipped: 1, failed: 0, mode: "SKIP_EXISTING" });
    const unchanged = await p.item.findUniqueOrThrow({ where: { id: row.id } });
    expect(unchanged.meaningEn).toBe("csv meaning");

    // SYNC_EXISTING updates existing idioms by idiom key without altering slug
    const syncCsv = `${header}\n  ${idiom.toUpperCase()} ,EN,updated meaning,হালনাগাদ,IDIOM,INTERMEDIATE,\n${idiom},EN,final meaning,চূড়ান্ত,IDIOM,ADVANCED,\n`;
    const syncRes = await admin.post("/api/v1/admin/items/import", { csv: syncCsv, mode: "SYNC_EXISTING" });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body).toMatchObject({ total: 2, inserted: 0, updated: 2, skipped: 0, failed: 0, mode: "SYNC_EXISTING" });
    const updated = await p.item.findUniqueOrThrow({ where: { id: row.id } });
    expect(updated.slug).toBe(row.slug);
    expect(updated.meaningEn).toBe("final meaning");

    const newRow = await p.item.findFirstOrThrow({ where: { text: newIdiom } });
    await admin.del(`/api/v1/admin/items/${row.id}`);
    await admin.del(`/api/v1/admin/items/${newRow.id}`);
  });

  it("bad rows are reported as failed with row numbers; a missing column fails the file", async () => {
    const t = tag();
    const legacyHeader = "lang,text,meaning_en,meaning_bn,type,difficulty,example";
    const csv = `${legacyHeader}\nXX,Bad lang ${t},m,ম,IDIOM,,\nEN,,m,ম,IDIOM,,\nEN,Good ${t},m,ম,BLAH,,\n`;
    const r = await admin.post("/api/v1/admin/items/import", { csv, dryRun: true });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ total: 3, inserted: 0, updated: 0, skipped: 0, failed: 3 });
    expect(r.body.errors.map((e: Json) => e.row)).toEqual([2, 3, 4]);

    const miss = await admin.post("/api/v1/admin/items/import", { csv: "lang,text\nEN,x\n", dryRun: true });
    expect(miss.body.created).toBe(0);
    expect(miss.body.errors.some((e: Json) => /meaning_en/.test(e.message))).toBe(true);
    expect((await admin.post("/api/v1/admin/items/import", { csv: "" })).status).toBe(422);
  });
});

describe("admin: questions + exams", () => {
  it("generate → DRAFT questions; a question used in an exam can't be deleted (409); exam CRUD", async () => {
    const t = tag();
    const items = await admin.get("/api/v1/admin/items?lang=EN&status=PUBLISHED&limit=8");
    const item = await admin.post("/api/v1/admin/items", {
      type: "IDIOM",
      lang: "EN",
      text: `Generated idiom ${t}`,
      meaningEn: "generated meaning",
      meaningBn: "তৈরি অর্থ",
      status: "PUBLISHED",
      categoryId: items.body.items[0].category?.id ?? null,
      examples: [{ sentence: `We used the generated idiom ${t} in a sentence.` }],
    });
    expect(item.status).toBe(201);

    const gen = await admin.post("/api/v1/admin/questions/generate", { itemIds: [item.body.id] });
    expect(gen.status).toBe(201);
    expect(gen.body.created).toBeGreaterThan(0);
    expect(gen.body.questions.every((q: Json) => q.status === "DRAFT")).toBe(true);
    // skipExisting (default) → nothing new the second time
    const gen2 = await admin.post("/api/v1/admin/questions/generate", { itemIds: [item.body.id] });
    expect(gen2.body.created).toBe(0);

    const list = await admin.get(`/api/v1/admin/questions?itemId=${item.body.id}`);
    expect(list.body.items.length).toBe(gen.body.created);
    const q = list.body.items[0];
    const pq = await admin.patch(`/api/v1/admin/questions/${q.id}`, { status: "PUBLISHED" });
    expect(pq.status).toBe(200);

    const ex = await admin.post("/api/v1/admin/exams", {
      slug: `t-exam-${t}`,
      titleEn: "Test exam",
      titleBn: "টেস্ট পরীক্ষা",
      track: "ENGLISH",
      durationMin: 5,
      passPercent: 50,
      status: "DRAFT",
      questions: [{ questionId: q.id, marks: 2 }],
    });
    expect(ex.status).toBe(201);
    const pe = await admin.patch(`/api/v1/admin/exams/${ex.body.id}`, { passPercent: 70 });
    expect(pe.status).toBe(200);
    expect(pe.body.passPercent).toBe(70);
    // DRAFT exams are not visible to learners
    expect((await learner.get(`/api/v1/exams/t-exam-${t}`)).status).toBe(404);

    const dq = await admin.del(`/api/v1/admin/questions/${q.id}`);
    expect(dq.status).toBe(409);
    expectEnvelope(dq.body);

    expect((await admin.del(`/api/v1/admin/exams/${ex.body.id}`)).status).toBe(200);
    expect((await admin.del(`/api/v1/admin/questions/${q.id}`)).status).toBe(200);
    expect((await admin.del(`/api/v1/admin/items/${item.body.id}`)).status).toBe(200);
  });

  it("an exam with attempts can't be deleted (409)", async () => {
    const s = await signUp({}, "admin-exam");
    await s.post("/api/v1/exams/bagdhara-basics/attempts");
    const exams = await admin.get("/api/v1/admin/exams");
    const e = exams.body.items.find((x: Json) => x.slug === "bagdhara-basics");
    const r = await admin.del(`/api/v1/admin/exams/${e.id}`);
    expect(r.status).toBe(409);
    expectEnvelope(r.body);
  });
});

describe("admin: missions + badges", () => {
  it("mission CRUD (no runs → deletable); PATCH days replaces the plan", async () => {
    const t = tag();
    const items = await admin.get("/api/v1/admin/items?lang=BN&status=PUBLISHED&limit=2");
    const day = (n: number, itemId: string) => ({
      dayNumber: n,
      titleEn: `Day ${n}`,
      titleBn: `দিন ${n}`,
      tasks: [{ type: "LEARN_ITEMS", titleEn: "Learn", titleBn: "শেখো", targetCount: 1, itemIds: [itemId] }],
    });
    const m = await admin.post("/api/v1/admin/missions", {
      slug: `t-admin-mission-${t}`,
      titleEn: "Admin mission",
      titleBn: "অ্যাডমিন মিশন",
      durationDays: 1,
      track: "BANGLA",
      status: "DRAFT",
      days: [day(1, items.body.items[0].id)],
    });
    expect(m.status).toBe(201);
    expect(m.body.days).toHaveLength(1);
    // DRAFT → learners can't join
    expect((await learner.post(`/api/v1/missions/t-admin-mission-${t}/join`)).status).toBe(404);

    const p = await admin.patch(`/api/v1/admin/missions/${m.body.id}`, { durationDays: 2, days: [day(1, items.body.items[0].id), day(2, items.body.items[1].id)] });
    expect(p.status).toBe(200);
    expect(p.body.days.map((d: Json) => d.dayNumber)).toEqual([1, 2]);
    expect((await admin.get(`/api/v1/admin/missions/${m.body.id}`)).body.durationDays).toBe(2);
    expect((await admin.post("/api/v1/admin/missions", { slug: `x-${t}`, titleEn: "x", titleBn: "y", durationDays: 0, track: "BANGLA" })).status).toBe(422);
    expect((await admin.del(`/api/v1/admin/missions/${m.body.id}`)).status).toBe(200);
  });

  it("badge CRUD", async () => {
    const code = `T_BADGE_${tag().toUpperCase()}`;
    const b = await admin.post("/api/v1/admin/badges", { code, nameEn: "Test", nameBn: "টেস্ট", icon: "star" });
    expect(b.status).toBe(201);
    const p = await admin.patch(`/api/v1/admin/badges/${b.body.id}`, { nameEn: "Test 2", criteria: null });
    expect(p.status).toBe(200);
    expect(p.body.nameEn).toBe("Test 2");
    expect((await admin.del(`/api/v1/admin/badges/${b.body.id}`)).status).toBe(200);
  });
});

describe("admin: users + roles", () => {
  it("ADMIN promotes to EDITOR: content routes open, users/certificates stay ADMIN-only", async () => {
    const ed = await signUp({}, "editor");
    const list = await admin.get(`/api/v1/admin/users?q=${encodeURIComponent(ed.email)}`);
    expect(list.status).toBe(200);
    expect(list.body.items[0].id).toBe(ed.userId);
    const pr = await admin.patch(`/api/v1/admin/users/${ed.userId}`, { role: "EDITOR" });
    expect(pr.status).toBe(200);
    expect(pr.body.role).toBe("EDITOR");

    const editor = await signIn(ed.email, ed.password);
    expect((await editor.get("/api/v1/admin/stats")).status).toBe(200);
    expect((await editor.get("/api/v1/admin/items?limit=1")).status).toBe(200);
    expect((await editor.get("/api/v1/admin/users")).status).toBe(403);
    expect((await editor.patch("/api/v1/admin/certificates/PI-NPYM-58", { revoked: true })).status).toBe(403);
  });

  it("an admin can't remove their own admin role (409)", async () => {
    const me = await admin.get("/api/v1/me");
    const r = await admin.patch(`/api/v1/admin/users/${me.body.id}`, { role: "USER" });
    expect(r.status).toBe(409);
    expectEnvelope(r.body);
  });

  it("stats", async () => {
    const r = await admin.get("/api/v1/admin/stats");
    expect(r.status).toBe(200);
    expect(typeof r.body).toBe("object");
  });
});
