/** Admin helpers: serializers, slugs, equivalents, CSV import, question generation, mission day merge. */
import { prisma, type Prisma } from "@phrase/db";
import { generateQuestions, hashString, levelFromXp, dateToDay, type GenItem } from "@phrase/core";
import { normalizeIdiomKey, parseAndValidateIdiomsCsv, parseCsvStrict, type ValidIdiomCsvRow } from "@phrase/shared/csv";
import type { api } from "@phrase/shared";
import { categoryRef, itemRef, type Tx } from "./common";
import { QUESTION_INCLUDE, adminQuestion } from "./questions";

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

export const ADMIN_ITEM_INCLUDE = {
  category: true,
  examples: { orderBy: { sortOrder: "asc" } },
  equivalents: { include: { equivalent: true } },
  _count: { select: { questions: true } },
} satisfies Prisma.ItemInclude;
export type AdminItemRow = Prisma.ItemGetPayload<{ include: typeof ADMIN_ITEM_INCLUDE }>;

export function adminItem(i: AdminItemRow): api.AdminItem {
  return {
    ...itemRef(i),
    type: i.type,
    difficulty: i.difficulty,
    category: categoryRef(i.category),
    pronunciation: i.pronunciation,
    explanation: i.explanation,
    origin: i.origin,
    audioUrl: i.audioUrl,
    examples: i.examples.map((e) => ({ id: e.id, sentence: e.sentence, translation: e.translation })),
    equivalents: i.equivalents.map((e) => ({ ...itemRef(e.equivalent), note: e.note })),
    status: i.status,
    categoryId: i.categoryId,
    questionCount: i._count.questions,
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
  };
}

export function slugify(text: string, lang: "EN" | "BN"): string {
  const base = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (base && lang === "EN") return base;
  return `bn-${hashString(text).toString(36)}`;
}

export async function uniqueSlug(db: Tx | typeof prisma, slug: string, exceptId?: string) {
  let s = slug;
  for (let i = 2; ; i++) {
    const hit = await db.item.findUnique({ where: { slug: s }, select: { id: true } });
    if (!hit || hit.id === exceptId) return s;
    s = `${slug}-${i}`;
  }
}

export async function setEquivalents(tx: Tx, itemId: string, ids: string[]) {
  await tx.itemEquivalent.deleteMany({ where: { OR: [{ itemId }, { equivalentId: itemId }] } });
  const clean = [...new Set(ids.filter((x) => x !== itemId))];
  if (!clean.length) return;
  await tx.itemEquivalent.createMany({
    data: clean.flatMap((e) => [
      { itemId, equivalentId: e },
      { itemId: e, equivalentId: itemId },
    ]),
    skipDuplicates: true,
  });
}

export async function setExamples(tx: Tx, itemId: string, examples: { sentence: string; translation?: string | null }[]) {
  await tx.itemExample.deleteMany({ where: { itemId } });
  if (examples.length)
    await tx.itemExample.createMany({
      data: examples.map((e, i) => ({ itemId, sentence: e.sentence, translation: e.translation ?? null, sortOrder: i })),
    });
}

// ---------------------------------------------------------------------------
// CSV import
// ---------------------------------------------------------------------------

export function parseCsv(text: string): string[][] {
  return parseCsvStrict(text).records.map((r) => r.cells);
}

const SERVER_CHUNK_SIZE = 100;

export async function importItemsCsv(
  csv: string,
  opts: { mode?: api.ImportMode; publish?: boolean; dryRun?: boolean; rowOffset?: number },
): Promise<api.AdminImportResponse> {
  const mode: api.ImportMode = opts.mode ?? "SYNC_EXISTING";
  const cats = await prisma.category.findMany();
  const catBy = new Map<string, string>();
  for (const c of cats) {
    catBy.set(c.slug.toLowerCase(), c.id);
    catBy.set(c.nameEn.toLowerCase(), c.id);
  }

  const parsed = parseAndValidateIdiomsCsv(csv, {
    defaultStatus: opts.publish ? "PUBLISHED" : "DRAFT",
    rowOffset: opts.rowOffset,
    validCategories: catBy,
  });

  if (parsed.fatalErrors.length > 0) {
    return {
      total: 0,
      inserted: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      dryRun: !!opts.dryRun,
      mode,
      errors: parsed.fatalErrors,
    };
  }

  const invalidRowNumbers = new Set(parsed.errors.map((e) => e.row));
  const out: api.AdminImportResponse = {
    total: parsed.totalRows,
    inserted: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    failed: invalidRowNumbers.size,
    dryRun: !!opts.dryRun,
    mode,
    errors: [...parsed.errors],
  };

  const knownByIdiomKey = new Map<string, { id: string; slug: string; text: string }>();
  const knownSlugs = new Set<string>();

  const toItemData = (row: ValidIdiomCsvRow) => ({
    lang: row.lang,
    type: row.type,
    difficulty: row.difficulty,
    status: row.status,
    text: row.idiom,
    meaningEn: row.meaningEn,
    meaningBn: row.meaningBn,
    categoryId: row.categoryId,
    explanation: row.explanation,
    origin: row.origin,
    pronunciation: row.pronunciation,
  });

  const allocSlug = async (base: string): Promise<string> => {
    let candidate = base;
    for (let i = 2; ; i++) {
      if (!knownSlugs.has(candidate)) {
        const hit = await prisma.item.findUnique({ where: { slug: candidate }, select: { id: true } });
        if (!hit) {
          knownSlugs.add(candidate);
          return candidate;
        }
        knownSlugs.add(candidate);
      }
      candidate = `${base}-${i}`;
    }
  };

  for (let start = 0; start < parsed.validRows.length; start += SERVER_CHUNK_SIZE) {
    const chunk = parsed.validRows.slice(start, start + SERVER_CHUNK_SIZE);

    const textsToLookup = [...new Set(chunk.filter((r) => !knownByIdiomKey.has(r.idiomKey)).map((r) => r.idiom))];
    const slugsToLookup = [...new Set(chunk.map((r) => slugify(r.idiom, r.lang)).filter((s) => !knownSlugs.has(s)))];

    if (textsToLookup.length > 0 || slugsToLookup.length > 0) {
      const existingRows = await prisma.item.findMany({
        where: {
          OR: [
            ...(textsToLookup.length ? [{ text: { in: textsToLookup, mode: "insensitive" as const } }] : []),
            ...(slugsToLookup.length ? [{ slug: { in: slugsToLookup } }] : []),
          ],
        },
        select: { id: true, slug: true, text: true },
      });
      for (const item of existingRows) {
        knownSlugs.add(item.slug);
        const key = normalizeIdiomKey(item.text);
        if (!knownByIdiomKey.has(key)) {
          knownByIdiomKey.set(key, item);
        }
      }
    }

    const toInsert: { row: ValidIdiomCsvRow; slug: string }[] = [];
    const toUpdate: { row: ValidIdiomCsvRow; existingId: string }[] = [];

    for (const row of chunk) {
      const existing = knownByIdiomKey.get(row.idiomKey);
      if (existing) {
        if (mode === "SKIP_EXISTING") {
          out.skipped++;
        } else {
          toUpdate.push({ row, existingId: existing.id });
          out.updated++;
        }
      } else {
        const slug = await allocSlug(slugify(row.idiom, row.lang));
        knownByIdiomKey.set(row.idiomKey, { id: "__pending__", slug, text: row.idiom });
        toInsert.push({ row, slug });
        out.inserted++;
      }
    }

    if (opts.dryRun) continue;

    if (toInsert.length > 0) {
      try {
        const createdItems = await prisma.$transaction(async (tx) => {
          const inserted = await tx.item.createManyAndReturn({
            data: toInsert.map(({ row, slug }) => ({ slug, ...toItemData(row) })),
            select: { id: true, slug: true, text: true },
          });
          const bySlug = new Map(inserted.map((it) => [it.slug, it.id]));
          const examplesData = toInsert.flatMap(({ row, slug }) => {
            const itemId = bySlug.get(slug);
            if (!itemId || !row.example) return [];
            return [{ itemId, sentence: row.example, translation: row.exampleTranslation, sortOrder: 0 }];
          });
          if (examplesData.length > 0) {
            await tx.itemExample.createMany({ data: examplesData });
          }
          return inserted;
        });
        for (const item of createdItems) {
          knownSlugs.add(item.slug);
          knownByIdiomKey.set(normalizeIdiomKey(item.text), item);
        }
      } catch {
        for (const { row } of toInsert) {
          try {
            const created = await prisma.$transaction(async (tx) => {
              const s = await uniqueSlug(tx, slugify(row.idiom, row.lang));
              const it = await tx.item.create({
                data: { slug: s, ...toItemData(row) },
                select: { id: true, slug: true, text: true },
              });
              if (row.example) {
                await setExamples(tx, it.id, [{ sentence: row.example, translation: row.exampleTranslation }]);
              }
              return it;
            });
            knownSlugs.add(created.slug);
            knownByIdiomKey.set(normalizeIdiomKey(created.text), created);
          } catch {
            out.inserted = Math.max(0, out.inserted - 1);
            out.failed++;
            knownByIdiomKey.delete(row.idiomKey);
            out.errors.push({ row: row.rowNumber, idiom: row.idiom, message: "Failed to insert row" });
          }
        }
      }
    }

    if (toUpdate.length > 0) {
      const resolvedUpdates = toUpdate
        .map(({ row, existingId }) => ({
          row,
          targetId: existingId === "__pending__" ? knownByIdiomKey.get(row.idiomKey)?.id : existingId,
        }))
        .filter((u): u is { row: ValidIdiomCsvRow; targetId: string } => Boolean(u.targetId && u.targetId !== "__pending__"));

      if (resolvedUpdates.length > 0) {
        try {
          await prisma.$transaction(async (tx) => {
            for (const { row, targetId } of resolvedUpdates) {
              await tx.item.update({ where: { id: targetId }, data: toItemData(row) });
              if (row.example) {
                await setExamples(tx, targetId, [{ sentence: row.example, translation: row.exampleTranslation }]);
              }
            }
          });
        } catch {
          for (const { row, targetId } of resolvedUpdates) {
            try {
              await prisma.$transaction(async (tx) => {
                await tx.item.update({ where: { id: targetId }, data: toItemData(row) });
                if (row.example) {
                  await setExamples(tx, targetId, [{ sentence: row.example, translation: row.exampleTranslation }]);
                }
              });
            } catch {
              out.updated = Math.max(0, out.updated - 1);
              out.failed++;
              out.errors.push({ row: row.rowNumber, idiom: row.idiom, message: "Failed to update row" });
            }
          }
        }
      }
    }
  }

  out.created = out.inserted;
  out.errors.sort((a, b) => a.row - b.row);
  return out;
}

// ---------------------------------------------------------------------------
// Question generation
// ---------------------------------------------------------------------------

export async function generateForItems(b: api.GenerateQuestionsBody): Promise<api.GenerateQuestionsResponse> {
  const where: Prisma.ItemWhereInput = b.itemIds?.length
    ? { id: { in: b.itemIds } }
    : { status: { not: "ARCHIVED" }, ...(b.lang ? { lang: b.lang } : {}), ...(b.categoryId ? { categoryId: b.categoryId } : {}) };
  const include = { examples: { orderBy: { sortOrder: "asc" } }, equivalents: true } satisfies Prisma.ItemInclude;
  const toGen = (i: Prisma.ItemGetPayload<{ include: typeof include }>): GenItem => ({
    id: i.id,
    lang: i.lang,
    text: i.text,
    meaningEn: i.meaningEn,
    meaningBn: i.meaningBn,
    categoryId: i.categoryId,
    difficulty: i.difficulty,
    examples: i.examples.map((e) => ({ sentence: e.sentence })),
    equivalentIds: i.equivalents.map((e) => e.equivalentId),
  });
  const items = (await prisma.item.findMany({ where, include })).map(toGen);
  const pool = (await prisma.item.findMany({ where: { status: { not: "ARCHIVED" } }, include })).map(toGen);
  const gen = generateQuestions(items, { types: b.types, pool, seed: `admin-${Date.now()}` });
  const skipExisting = b.skipExisting ?? true;
  const existing = skipExisting
    ? await prisma.question.findMany({ where: { itemId: { in: items.map((i) => i.id) } }, select: { itemId: true, type: true, lang: true } })
    : [];
  const has = new Set(existing.map((e) => `${e.itemId}:${e.type}:${e.lang}`));
  const status = b.status ?? "DRAFT";
  const byType: Record<string, number> = {};
  const created: string[] = [];
  let skipped = 0;
  for (const g of gen) {
    const key = `${g.itemId}:${g.type}:${g.lang}`;
    if (has.has(key)) {
      skipped++;
      continue;
    }
    has.add(key);
    const q = await prisma.question.create({
      data: {
        itemId: g.itemId,
        type: g.type,
        lang: g.lang,
        prompt: g.prompt,
        correctAnswer: g.correctAnswer,
        explanation: g.explanation,
        difficulty: g.difficulty,
        status,
        options: { create: g.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect, matchKey: o.matchKey, sortOrder: o.sortOrder })) },
      },
    });
    created.push(q.id);
    const t = g.bridge ? "BRIDGE" : g.type;
    byType[t] = (byType[t] ?? 0) + 1;
  }
  const rows = await prisma.question.findMany({ where: { id: { in: created } }, include: QUESTION_INCLUDE });
  return { created: created.length, skipped, byType, questions: rows.map(adminQuestion) };
}

export async function replaceOptions(tx: Tx, questionId: string, options: NonNullable<api.AdminQuestionBody["options"]>) {
  await tx.questionOption.deleteMany({ where: { questionId } });
  if (options.length)
    await tx.questionOption.createMany({
      data: options.map((o, i) => ({ questionId, text: o.text, isCorrect: o.isCorrect ?? false, matchKey: o.matchKey ?? null, sortOrder: o.sortOrder ?? i })),
    });
}

// ---------------------------------------------------------------------------
// Exams
// ---------------------------------------------------------------------------

export const ADMIN_EXAM_INCLUDE = {
  questions: { orderBy: { sortOrder: "asc" }, include: { question: { include: QUESTION_INCLUDE } } },
  _count: { select: { attempts: true } },
} satisfies Prisma.ExamInclude;
export type AdminExamRow = Prisma.ExamGetPayload<{ include: typeof ADMIN_EXAM_INCLUDE }>;

export function adminExam(e: AdminExamRow): api.AdminExam {
  return {
    id: e.id,
    slug: e.slug,
    titleEn: e.titleEn,
    titleBn: e.titleBn,
    descriptionEn: e.descriptionEn,
    descriptionBn: e.descriptionBn,
    track: e.track,
    difficulty: e.difficulty,
    durationMin: e.durationMin,
    passPercent: e.passPercent,
    isFree: e.isFree,
    shuffleQuestions: e.shuffleQuestions,
    maxAttempts: e.maxAttempts,
    isWeekly: e.isWeekly,
    status: e.status,
    publishedAt: e.publishedAt?.toISOString() ?? null,
    createdAt: e.createdAt.toISOString(),
    attemptCount: e._count.attempts,
    questions: e.questions.map((q) => ({ questionId: q.questionId, sortOrder: q.sortOrder, marks: q.marks, question: adminQuestion(q.question) })),
  };
}

export async function replaceExamQuestions(tx: Tx, examId: string, qs: { questionId: string; marks?: number }[]) {
  await tx.examQuestion.deleteMany({ where: { examId } });
  const seen = new Set<string>();
  const data = qs.filter((q) => !seen.has(q.questionId) && seen.add(q.questionId)).map((q, i) => ({ examId, questionId: q.questionId, sortOrder: i, marks: q.marks ?? 1 }));
  if (data.length) await tx.examQuestion.createMany({ data });
}

// ---------------------------------------------------------------------------
// Missions
// ---------------------------------------------------------------------------

export const ADMIN_MISSION_INCLUDE = {
  days: { orderBy: { dayNumber: "asc" }, include: { tasks: { orderBy: { sortOrder: "asc" }, include: { items: true, exam: { select: { slug: true } } } } } },
} satisfies Prisma.MissionInclude;
export type AdminMissionRow = Prisma.MissionGetPayload<{ include: typeof ADMIN_MISSION_INCLUDE }>;

export async function missionRuns(ids: string[]) {
  const g = await prisma.userMission.groupBy({ by: ["missionId", "status"], where: { missionId: { in: ids } }, _count: { _all: true } });
  return (id: string) => {
    const r = g.filter((x) => x.missionId === id);
    const n = (s: string) => r.filter((x) => x.status === s).reduce((a, x) => a + x._count._all, 0);
    return { active: n("ACTIVE"), completed: n("COMPLETED"), failed: n("FAILED"), total: r.reduce((a, x) => a + x._count._all, 0) };
  };
}

export function adminMissionBase(m: Prisma.MissionGetPayload<object>, runs: api.AdminMission["runs"]) {
  return {
    id: m.id,
    slug: m.slug,
    titleEn: m.titleEn,
    titleBn: m.titleBn,
    durationDays: m.durationDays,
    track: m.track,
    difficulty: m.difficulty,
    graceDays: m.graceDays,
    xpReward: m.xpReward,
    coverImage: m.coverImage,
    descriptionEn: m.descriptionEn,
    descriptionBn: m.descriptionBn,
    badgeId: m.badgeId,
    status: m.status,
    createdAt: m.createdAt.toISOString(),
    runs,
  };
}

export function adminMission(m: AdminMissionRow, runs: api.AdminMission["runs"]): api.AdminMission {
  return {
    ...adminMissionBase(m, runs),
    days: m.days.map((d) => ({
      id: d.id,
      dayNumber: d.dayNumber,
      titleEn: d.titleEn,
      titleBn: d.titleBn,
      xpReward: d.xpReward,
      tasks: d.tasks.map((t) => ({
        id: t.id,
        type: t.type,
        titleEn: t.titleEn,
        titleBn: t.titleBn,
        targetCount: t.targetCount,
        examId: t.examId,
        examSlug: t.exam?.slug ?? null,
        sortOrder: t.sortOrder,
        itemIds: t.items.map((i) => i.itemId),
      })),
    })),
  };
}

/**
 * Replace the day/task plan. Days and tasks are updated in place by dayNumber / position so running
 * user missions keep their progress; removed days/tasks are deleted.
 */
export async function replaceMissionDays(tx: Tx, missionId: string, days: NonNullable<api.AdminMissionBody["days"]>) {
  const existing = await tx.missionDay.findMany({ where: { missionId }, include: { tasks: { orderBy: { sortOrder: "asc" } } } });
  const keep = new Set(days.map((d) => d.dayNumber));
  await tx.missionDay.deleteMany({ where: { missionId, dayNumber: { notIn: [...keep] } } });
  for (const d of days) {
    const cur = existing.find((x) => x.dayNumber === d.dayNumber);
    const day = cur
      ? await tx.missionDay.update({ where: { id: cur.id }, data: { titleEn: d.titleEn, titleBn: d.titleBn, xpReward: d.xpReward ?? 20 } })
      : await tx.missionDay.create({ data: { missionId, dayNumber: d.dayNumber, titleEn: d.titleEn, titleBn: d.titleBn, xpReward: d.xpReward ?? 20 } });
    const oldTasks = cur?.tasks ?? [];
    for (let i = 0; i < d.tasks.length; i++) {
      const t = d.tasks[i];
      const data = { type: t.type, titleEn: t.titleEn, titleBn: t.titleBn, targetCount: t.targetCount ?? 5, examId: t.examId ?? null, sortOrder: i };
      const task = oldTasks[i]
        ? await tx.missionTask.update({ where: { id: oldTasks[i].id }, data })
        : await tx.missionTask.create({ data: { missionDayId: day.id, ...data } });
      await tx.missionTaskItem.deleteMany({ where: { taskId: task.id } });
      if (t.itemIds?.length) await tx.missionTaskItem.createMany({ data: [...new Set(t.itemIds)].map((itemId) => ({ taskId: task.id, itemId })) });
    }
    const extra = oldTasks.slice(d.tasks.length).map((t) => t.id);
    if (extra.length) await tx.missionTask.deleteMany({ where: { id: { in: extra } } });
  }
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export const ADMIN_USER_INCLUDE = { _count: { select: { examAttempts: true, missions: true, certificates: true } } } satisfies Prisma.UserInclude;
export function adminUser(u: Prisma.UserGetPayload<{ include: typeof ADMIN_USER_INCLUDE }>): api.AdminUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image,
    role: u.role,
    track: u.preferredTrack,
    xp: u.xp,
    level: levelFromXp(u.xp),
    currentStreak: u.currentStreak,
    lastActiveOn: u.lastActiveOn ? dateToDay(u.lastActiveOn) : null,
    onboarded: u.onboarded,
    createdAt: u.createdAt.toISOString(),
    counts: { attempts: u._count.examAttempts, missions: u._count.missions, certificates: u._count.certificates },
  };
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------

export const ADMIN_BADGE_INCLUDE = { _count: { select: { users: true } } } satisfies Prisma.BadgeInclude;
export const badgeView = (b: Prisma.BadgeGetPayload<{ include: typeof ADMIN_BADGE_INCLUDE }>) => ({
  id: b.id, code: b.code, nameEn: b.nameEn, nameBn: b.nameBn, icon: b.icon,
  descriptionEn: b.descriptionEn, descriptionBn: b.descriptionBn, criteria: b.criteria ?? null, earnedCount: b._count.users,
});
