/**
 * In-memory mock of the whole API (NEXT_PUBLIC_USE_MOCKS=1). Same shapes as the real server, small latency,
 * state in ./store (localStorage). Default: signed in as Rahim Uddin (role ADMIN so /admin is reachable).
 */
import { ogText, shareCaption, shareLinks, shareTones, verifyUrl } from "@phrase/shared/share";
import { toShareTrack } from "@phrase/shared/api";
import { normalizeIdiomKey, parseAndValidateIdiomsCsv } from "@phrase/shared/csv";
import { ApiError } from "../errors";
import type {
  AdminItem, AdminQuestion, AnswerPracticeResponse, Api, BadgeItem, CertificateResponse, DailyGoal, ExamAttemptResponse,
  ExamSummary, ItemDetail, ItemRef, ItemSummary, LeaderboardEntry, MissionSummary, PracticeSessionResponse, SessionUser,
  Streak, TaskProgress, Track, UserMissionSummary, UserTask, VerifyResponse, XpLevel, MissionDetail, AdminExam, AdminMission,
  AdminUser, PracticeLevel, Difficulty,
} from "../types";
import {
  BADGES, CATEGORIES, EXAMS, ITEM_BY_ID, ITEM_BY_SLUG, ITEMS, MISSIONS, PEOPLE, missionTasks, trackLangs, type SeedItem,
  type SeedMission,
} from "./data";
import { answersMatch, buildQuiz, genQuestion } from "./questions";
import {
  addDays, dayStartIso, nextId, rng, save, shuffle, st, today, type MockAttempt, type MockCert,
  type MockSession, type MockUserMission, type Prog, type StoredQuestion,
} from "./store";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function lag<T>(fn: () => T, ms = 140): Promise<T> {
  if (typeof window !== "undefined") await sleep(ms + Math.random() * 160);
  const out = fn();
  save();
  return JSON.parse(JSON.stringify(out ?? null)) as T;
}
const notFound = (what = "Not found") => new ApiError(404, "NOT_FOUND", what, "error.not_found");
const iso = () => new Date().toISOString();

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------
export function xpLevel(xp: number): XpLevel {
  const level = Math.floor(Math.sqrt(xp / 100)) + 1;
  const levelStartXp = (level - 1) ** 2 * 100;
  const nextLevelXp = level ** 2 * 100;
  return { xp, level, levelStartXp, nextLevelXp, progress: (xp - levelStartXp) / (nextLevelXp - levelStartXp) };
}
function goal(): DailyGoal {
  const s = st();
  const target = s.me.dailyGoal;
  return { date: s.goal.date, target, answered: s.goal.answered, correct: s.goal.correct, remaining: Math.max(0, target - s.goal.answered), done: s.goal.answered >= target, xpToday: s.goal.xpToday };
}
function streak(): Streak {
  const s = st();
  const todayCounted = s.streak.lastActiveOn === today();
  return { current: s.streak.current, longest: s.streak.longest, todayCounted, atRisk: s.streak.current > 0 && !todayCounted, lastActiveOn: s.streak.lastActiveOn };
}
const catRef = (slug: string) => {
  const c = CATEGORIES.find((x) => x.slug === slug);
  return c ? { id: c.id, slug: c.slug, nameEn: c.nameEn, nameBn: c.nameBn, icon: c.icon } : null;
};
export const ref = (it: SeedItem): ItemRef => ({ id: it.id, slug: it.slug, lang: it.lang, text: it.text, meaningEn: it.meaningEn, meaningBn: it.meaningBn });
const progLite = (p?: Prog) => (p ? { status: p.status, bookmarked: p.bookmarked, dueAt: p.dueAt } : null);
export const summary = (it: SeedItem): ItemSummary => ({ ...ref(it), type: it.type, difficulty: it.difficulty, category: catRef(it.category), progress: progLite(st().progress[it.id]) });
function detail(it: SeedItem): ItemDetail {
  const p = st().progress[it.id];
  return {
    ...summary(it),
    pronunciation: it.pron ?? null, explanation: it.explanation ?? null, origin: it.origin ?? null, audioUrl: null,
    examples: [{ id: `ex-${it.id}`, sentence: it.example, translation: it.translation }],
    equivalents: it.eq.map((s) => ITEM_BY_SLUG.get(s)).filter(Boolean).map((e) => ({ ...ref(e!), note: null })),
    progressDetail: p ? { status: p.status, bookmarked: p.bookmarked, dueAt: p.dueAt, intervalDays: p.intervalDays, repetitions: p.repetitions, correctCount: p.correct, wrongCount: p.wrong, lastReviewedAt: p.lastReviewedAt } : null,
  };
}
const sessionUser = (): SessionUser | null => st().session;
function requireUser() {
  if (!st().session) throw new ApiError(401, "UNAUTHORIZED", "Sign in first", "error.session_expired");
}

// ---------------------------------------------------------------------------
// XP / goal / streak bookkeeping
// ---------------------------------------------------------------------------
function addXp(n: number) {
  const s = st();
  s.me.xp += n;
  s.goal.xpToday += n;
  const t = today();
  s.heat[t] = { xp: (s.heat[t]?.xp ?? 0) + n, questions: s.heat[t]?.questions ?? 0 };
}
function countAnswer(correct: boolean) {
  const s = st();
  s.goal.answered++;
  if (correct) s.goal.correct++;
  const t = today();
  s.heat[t] = { xp: s.heat[t]?.xp ?? 0, questions: (s.heat[t]?.questions ?? 0) + 1 };
  if (s.goal.answered >= s.me.dailyGoal) markActiveToday();
}
function markActiveToday(): boolean {
  const s = st();
  const t = today();
  if (s.streak.lastActiveOn === t) return false;
  s.streak.current = s.streak.lastActiveOn === addDays(t, -1) ? s.streak.current + 1 : 1;
  s.streak.longest = Math.max(s.streak.longest, s.streak.current);
  s.streak.lastActiveOn = t;
  return true;
}

/** SM-2-ish update. quality 1..5 */
function srs(itemId: string, quality: number) {
  const s = st();
  const p: Prog = s.progress[itemId] ?? { status: "NEW", bookmarked: false, dueAt: null, intervalDays: 0, ease: 2.5, repetitions: 0, correct: 0, wrong: 0, lastReviewedAt: null };
  if (quality < 3) { p.repetitions = 0; p.intervalDays = 1; p.wrong++; }
  else {
    p.correct++;
    p.repetitions++;
    p.intervalDays = p.repetitions === 1 ? 1 : p.repetitions === 2 ? (quality >= 5 ? 4 : 3) : Math.round(Math.max(1, p.intervalDays) * p.ease);
    if (quality === 3) p.intervalDays = Math.max(2, Math.round(p.intervalDays * 0.8));
  }
  p.ease = Math.max(1.3, p.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  p.status = p.repetitions >= 4 && p.intervalDays >= 21 ? "MASTERED" : p.repetitions >= 2 ? "REVIEW" : "LEARNING";
  p.dueAt = new Date(Date.now() + p.intervalDays * 86_400_000).toISOString();
  p.lastReviewedAt = iso();
  s.progress[itemId] = p;
  return { status: p.status, intervalDays: p.intervalDays, easeFactor: Math.round(p.ease * 100) / 100, repetitions: p.repetitions, dueAt: p.dueAt };
}

// ---------------------------------------------------------------------------
// Missions
// ---------------------------------------------------------------------------
const missionById = (id: string) => MISSIONS.find((m) => m.id === id);
const missionRef = (m: SeedMission) => ({ id: m.id, slug: m.slug, titleEn: m.titleEn, titleBn: m.titleBn, durationDays: m.durationDays, track: m.track, difficulty: m.difficulty, graceDays: m.graceDays, xpReward: m.xpReward, coverImage: null });

/** Unlock days whose date has come; count missed days against grace. */
function refreshRun(um: MockUserMission) {
  if (um.status !== "ACTIVE") return;
  const t = today();
  for (const d of um.days) {
    const unlocksOn = addDays(um.startedOn, d.dayNumber - 1);
    if (d.status === "LOCKED" && unlocksOn <= t) d.status = "AVAILABLE";
  }
}
function taskView(m: SeedMission, um: MockUserMission, dayNumber: number): UserTask[] {
  const d = um.days[dayNumber - 1];
  return missionTasks(m, dayNumber).map((tpl, j) => {
    const tk = d.tasks[j];
    const exam = tpl.examSlug ? EXAMS.find((e) => e.slug === tpl.examSlug) : undefined;
    return {
      id: tk.id, missionTaskId: `mt-${m.id}-${dayNumber}-${j}`, type: tpl.type, titleEn: tpl.titleEn, titleBn: tpl.titleBn,
      targetCount: tpl.targetCount, progress: Math.min(tk.progress, tpl.targetCount), completed: !!tk.completedAt, completedAt: tk.completedAt,
      examId: exam?.id ?? null, examSlug: exam?.slug ?? null,
      practice: tpl.type === "EXAM" ? null : {
        mode: tpl.type === "REVIEW" ? "REVIEW" : tpl.type === "LEARN_ITEMS" ? "FLASHCARD" : "MISSION",
        track: m.track, count: tpl.targetCount, userMissionTaskId: tk.id,
      },
    };
  });
}
function runView(um: MockUserMission): UserMissionSummary {
  refreshRun(um);
  const m = missionById(um.missionId)!;
  const playable = um.status === "ACTIVE" ? um.days.find((d) => d.status === "AVAILABLE" || d.status === "MISSED") : undefined;
  const firstLocked = um.days.find((d) => d.status === "LOCKED");
  const done = um.days.filter((d) => d.status === "COMPLETED").length;
  const tasks = playable ? taskView(m, um, playable.dayNumber) : [];
  return {
    id: um.id, mission: missionRef(m), status: um.status,
    currentDay: playable?.dayNumber ?? Math.min(m.durationDays, done + 1),
    missedDays: um.missedDays, graceLeft: Math.max(0, m.graceDays - um.missedDays), daysCompleted: done,
    startedAt: um.startedAt, completedAt: um.completedAt,
    days: um.days.map((d) => ({ dayNumber: d.dayNumber, status: d.status, unlocksOn: addDays(um.startedOn, d.dayNumber - 1), completedAt: d.completedAt, titleEn: m.dayTitles[d.dayNumber - 1][0], titleBn: m.dayTitles[d.dayNumber - 1][1] })),
    today: playable ? {
      dayNumber: playable.dayNumber, status: playable.status, titleEn: m.dayTitles[playable.dayNumber - 1][0], titleBn: m.dayTitles[playable.dayNumber - 1][1],
      isCatchUp: playable.status === "MISSED", tasksDone: tasks.filter((x) => x.completed).length, tasksTotal: tasks.length, tasks,
    } : null,
    nextUnlock: um.status === "ACTIVE" && firstLocked ? { dayNumber: firstLocked.dayNumber, unlocksAt: dayStartIso(addDays(um.startedOn, firstLocked.dayNumber - 1)) } : null,
    certificateId: um.certificateId,
  };
}
const activeRuns = () => Object.values(st().missions).filter((u) => u.status === "ACTIVE").sort((a, b) => b.touchedAt.localeCompare(a.touchedAt));

function findTask(taskId: string) {
  for (const um of Object.values(st().missions)) {
    for (const d of um.days) {
      const j = d.tasks.findIndex((t) => t.id === taskId);
      if (j >= 0) return { um, day: d, j, task: d.tasks[j], m: missionById(um.missionId)! };
    }
  }
  return null;
}
/** Add progress to a mission task; completes day / mission (with certificate) when everything is done. */
function bumpTask(taskId: string | null | undefined, by: number): TaskProgress | null {
  if (!taskId) return null;
  const f = findTask(taskId);
  if (!f) return null;
  const { um, day, j, task, m } = f;
  const tpl = missionTasks(m, day.dayNumber)[j];
  um.touchedAt = iso();
  if (!task.completedAt) {
    task.progress = Math.min(tpl.targetCount, task.progress + by);
    if (task.progress >= tpl.targetCount) task.completedAt = iso();
  }
  let dayCompleted = false;
  let missionCompleted = false;
  if (day.status !== "COMPLETED" && day.tasks.every((t) => t.completedAt)) {
    day.status = "COMPLETED"; day.completedAt = iso(); dayCompleted = true;
    addXp(20); markActiveToday();
    if (um.days.every((d) => d.status === "COMPLETED")) {
      um.status = "COMPLETED"; um.completedAt = iso(); missionCompleted = true; addXp(m.xpReward);
      um.certificateId = issueCertificate(um, m).id;
    }
  }
  return { id: task.id, type: tpl.type, progress: task.progress, targetCount: tpl.targetCount, completed: !!task.completedAt, dayCompleted, missionCompleted, certificateId: um.certificateId };
}
function issueCertificate(um: MockUserMission, m: SeedMission): MockCert {
  const s = st();
  const r = rng(um.id);
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const code = `PI-${Array.from({ length: 4 }, () => abc[Math.floor(r() * abc.length)]).join("")}-${10 + Math.floor(r() * 89)}`;
  const c: MockCert = {
    id: nextId("cert"), code, holderName: s.me.name, missionId: m.id, userMissionId: um.id, track: m.track, items: m.itemCount,
    accuracy: 88, daysDone: m.durationDays, daysTotal: m.durationDays, finalScore: 13, finalTotal: 15, difficulty: m.difficulty,
    isPublic: true, views: 0, revokedAt: null, revokeReason: null, issuedAt: iso(), shareCount: 0,
  };
  s.certs[c.id] = c;
  return c;
}

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------
const SITE = "https://phraseidioms.app";
function certView(c: MockCert): CertificateResponse {
  const m = missionById(c.missionId)!;
  return {
    id: c.id, code: c.code, holderName: c.holderName, missionTitle: m.titleEn, track: c.track, shareTrack: toShareTrack(c.track),
    stats: { items: c.items, accuracy: c.accuracy, daysDone: c.daysDone, daysTotal: c.daysTotal, finalScore: c.finalScore, finalTotal: c.finalTotal, difficulty: c.difficulty },
    isPublic: c.isPublic, views: c.views, revokedAt: c.revokedAt, revokeReason: c.revokeReason, issuedAt: c.issuedAt,
    verifyUrl: verifyUrl(c.code), pdfUrl: null, imageUrl: `/v/${c.code}/opengraph-image`, userMissionId: c.userMissionId, missionSlug: m.slug, shareCount: c.shareCount,
  };
}
export const shareInput = (c: { code: string; holderName: string; missionTitle: string; shareTrack: "EN" | "BN" | "MIX"; stats: { daysTotal: number; items: number; accuracy: number }; issuedAt: string }) => ({
  code: c.code, name: c.holderName, mission: c.missionTitle, track: c.shareTrack, days: c.stats.daysTotal, items: c.stats.items, accuracy: c.stats.accuracy, issuedAt: new Date(c.issuedAt),
});

/** Public fixtures for /v/[code] states (also used server-side). */
const PUBLIC_EXTRA: Record<string, VerifyResponse> = {
  "PI-PRIV-07": { state: "private", certificate: { code: "PI-PRIV-07", missionTitle: "7 Days of Bagdhara", issuedAt: "2026-11-18T10:00:00.000Z" } },
  "PI-RVKD-13": { state: "revoked", certificate: { code: "PI-RVKD-13", missionTitle: "14-Day Mixed Master", issuedAt: "2026-10-09T10:00:00.000Z", revokedAt: "2026-11-01T09:00:00.000Z", revokeReason: "Issued in error" } },
};
function verify(code: string): VerifyResponse {
  const c = Object.values(st().certs).find((x) => x.code.toUpperCase() === code.toUpperCase());
  if (!c) return PUBLIC_EXTRA[code.toUpperCase()] ?? { state: "not_found", code, messageKey: "certificate.not_found" };
  const v = certView(c);
  if (c.revokedAt) return { state: "revoked", certificate: { code: c.code, missionTitle: v.missionTitle, issuedAt: c.issuedAt, revokedAt: c.revokedAt, revokeReason: c.revokeReason } };
  if (!c.isPublic) return { state: "private", certificate: { code: c.code, missionTitle: v.missionTitle, issuedAt: c.issuedAt } };
  c.views++;
  return {
    state: "valid",
    certificate: {
      code: c.code, missionTitle: v.missionTitle, issuedAt: c.issuedAt, holderName: c.holderName, track: c.track, shareTrack: v.shareTrack,
      stats: v.stats, views: c.views, verifyUrl: v.verifyUrl, pdfUrl: null, imageUrl: v.imageUrl, og: ogText(shareInput(v)),
      coveredTopics: [...new Set(ITEMS.filter((i) => trackLangs(c.track).includes(i.lang)).map((i) => CATEGORIES.find((k) => k.slug === i.category)?.nameEn).filter((x): x is string => !!x))].slice(0, 4),
      memberSince: st().me.createdAt,
    },
  };
}

// ---------------------------------------------------------------------------
// Exams
// ---------------------------------------------------------------------------
const examAttempts = (examId: string) => Object.values(st().attempts).filter((a) => a.examId === examId).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
function weekEnd(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}
function meView() {
  const s = st();
  return {
    reminderEnabled: true, reminderTime: "20:00", notifyStreak: true, notifyMission: true, notifyExam: false,
    ...s.me, xp: xpLevel(s.me.xp), streak: streak(),
  };
}
function examSummary(e: (typeof EXAMS)[number]): ExamSummary {
  const atts = examAttempts(e.id);
  const graded = atts.filter((a) => a.status !== "IN_PROGRESS");
  const best = graded.sort((a, b) => b.score - a.score)[0];
  const inProg = atts.find((a) => a.status === "IN_PROGRESS" && Date.parse(a.expiresAt) > Date.now());
  // seeded history so the list shows a "best" before the user has taken anything
  const seededBest = e.slug === "english-idioms-beginner" ? { percentage: 85, passed: true, score: 17 } : null;
  return {
    id: e.id, slug: e.slug, titleEn: e.titleEn, titleBn: e.titleBn, descriptionEn: e.descriptionEn, descriptionBn: e.descriptionBn,
    track: e.track, difficulty: e.difficulty, durationMin: e.durationMin, passPercent: e.passPercent, isFree: e.isFree, maxAttempts: e.maxAttempts,
    questionCount: e.questionCount, totalMarks: e.questionCount, myAttempts: atts.length + (seededBest ? 1 : 0),
    myBest: best ? { percentage: Math.round((best.score / best.questions.length) * 100), passed: (best.score / best.questions.length) * 100 >= e.passPercent, score: best.score } : seededBest,
    inProgressAttemptId: inProg?.id ?? null, locked: e.maxAttempts != null && atts.length >= e.maxAttempts,
    weekly: e.slug === "weekly-challenge", endsAt: e.slug === "weekly-challenge" ? weekEnd() : null, participants: e.participants,
  };
}
function gradeOne(q: StoredQuestion, a?: MockAttempt["answers"][string]) {
  if (!a) return false;
  if (q.pub.type === "MATCH") {
    const want = q.key.correctMatches ?? [];
    return !!a.matches && want.every((w) => a.matches!.some((m) => m.leftId === w.leftId && m.rightId === w.rightId));
  }
  if (q.pub.type === "FILL_BLANK" && a.answerText) return answersMatch(a.answerText, q.key.correctAnswer ?? "");
  return !!a.selectedOptionId && a.selectedOptionId === q.key.correctOptionId;
}
function finalizeAttempt(a: MockAttempt, expired = false) {
  if (a.status !== "IN_PROGRESS") return;
  const e = EXAMS.find((x) => x.id === a.examId)!;
  a.score = a.questions.filter((q) => gradeOne(q, a.answers[q.pub.id])).length;
  a.status = expired ? "EXPIRED" : "SUBMITTED";
  a.submittedAt = expired ? a.expiresAt : iso();
  const pct = (a.score / a.questions.length) * 100;
  a.xpEarned = a.score * 2 + (pct >= e.passPercent ? 20 : 0);
  addXp(a.xpEarned);
  // mission EXAM task
  for (const um of activeRuns()) {
    const m = missionById(um.missionId)!;
    const v = runView(um);
    const t = v.today?.tasks.find((x) => x.type === "EXAM" && x.examId === e.id && !x.completed);
    if (t && pct >= e.passPercent) bumpTask(t.id, 1);
    void m;
  }
}
function attemptView(a: MockAttempt): ExamAttemptResponse {
  if (a.status === "IN_PROGRESS" && Date.parse(a.expiresAt) <= Date.now()) finalizeAttempt(a, true);
  const e = EXAMS.find((x) => x.id === a.examId)!;
  const graded = a.status !== "IN_PROGRESS";
  const total = a.questions.length;
  const pct = Math.round((a.score / total) * 1000) / 10;
  const byD = (["BEGINNER", "INTERMEDIATE", "ADVANCED"] as Difficulty[]).map((d) => {
    const qs = a.questions.filter((q) => q.difficulty === d);
    return { difficulty: d, total: qs.length, correct: qs.filter((q) => gradeOne(q, a.answers[q.pub.id])).length };
  }).filter((x) => x.total > 0);
  const durationSec = Math.round(((graded ? Date.parse(a.submittedAt!) : Date.now()) - Date.parse(a.startedAt)) / 1000);
  const first = graded && examAttempts(e.id).filter((x) => x.status !== "IN_PROGRESS" && (x.score / x.questions.length) * 100 >= e.passPercent)[0]?.id === a.id;
  return {
    id: a.id,
    exam: { id: e.id, slug: e.slug, titleEn: e.titleEn, titleBn: e.titleBn, track: e.track, difficulty: e.difficulty, durationMin: e.durationMin, passPercent: e.passPercent },
    status: a.status, attemptNumber: a.attemptNumber, resumed: false, startedAt: a.startedAt, expiresAt: a.expiresAt, submittedAt: a.submittedAt,
    serverNow: iso(), remainingSec: graded ? 0 : Math.max(0, Math.round((Date.parse(a.expiresAt) - Date.now()) / 1000)),
    questions: a.questions.map((q) => {
      const ans = a.answers[q.pub.id];
      const ok = gradeOne(q, ans);
      return {
        ...q.pub, difficulty: q.difficulty, hint: null,
        answer: ans ? { selectedOptionId: ans.selectedOptionId ?? null, answerText: ans.answerText ?? null, matches: ans.matches } : null,
        review: graded ? {
          isCorrect: ok, marksAwarded: ok ? 1 : 0, correctOptionId: q.key.correctOptionId, correctAnswer: q.key.correctAnswer,
          correctMatches: q.key.correctMatches, explanation: q.key.explanation, item: q.key.itemId ? ref(ITEM_BY_ID.get(q.key.itemId)!) : null,
        } : null,
      };
    }),
    result: graded ? {
      score: a.score, totalMarks: total, percentage: pct, passed: pct >= e.passPercent, xpEarned: a.xpEarned, correctCount: a.score,
      durationSec, byDifficulty: byD, rank: { position: Math.max(1, Math.round(e.participants * (1 - pct / 100) * 0.6)), of: e.participants, percentile: Math.round(pct * 0.95) },
      firstPass: first, missionTask: null,
    } : null,
  };
}
function leaderboard(kind: "exam" | "xp", total: number, limit = 20, marks = 30): { items: LeaderboardEntry[]; me: LeaderboardEntry | null; total: number } {
  const s = st();
  const meName = `${s.me.name.split(" ")[0]} ${s.me.name.split(" ")[1]?.[0] ?? ""}.`;
  const rows = [...PEOPLE].sort((a, b) => b[2] - a[2]).map(([n, , xp], i) => {
    const [f, l] = n.split(" ");
    const pct = Math.max(40, 98 - i * 4);
    return { userId: `u-${i}`, name: `${f} ${l[0]}.`, xp, pct, time: 300 + i * 41 };
  });
  const items: LeaderboardEntry[] = rows.map((r, i) => ({
    rank: i + 1, userId: r.userId, name: r.name, image: null,
    score: kind === "xp" ? r.xp : Math.round((r.pct / 100) * marks), totalMarks: kind === "xp" ? null : marks,
    percentage: kind === "xp" ? null : r.pct, timeSec: kind === "xp" ? null : r.time, isMe: false,
  }));
  const meScore = kind === "xp" ? s.me.xp : Math.round(0.8 * marks);
  const pos = kind === "xp" ? items.filter((x) => x.score > meScore).length + 1 : 7;
  const me: LeaderboardEntry = { rank: pos, userId: s.me.id, name: meName, image: null, score: meScore, totalMarks: kind === "xp" ? null : marks, percentage: kind === "xp" ? null : 80, timeSec: kind === "xp" ? null : 512, isMe: true };
  items.splice(pos - 1, 0, me);
  items.forEach((x, i) => (x.rank = i + 1));
  return { items: items.slice(0, limit), me, total };
}

// ---------------------------------------------------------------------------
// Practice
// ---------------------------------------------------------------------------
const LEVEL_CFG: Record<PracticeLevel, { hint: "ALWAYS" | "AFTER_WRONG" | "NEVER"; time: number | null; xp: number }> = {
  EASY: { hint: "ALWAYS", time: null, xp: 1 }, MEDIUM: { hint: "AFTER_WRONG", time: null, xp: 2 }, HARD: { hint: "NEVER", time: 20, xp: 3 }, AUTO: { hint: "AFTER_WRONG", time: null, xp: 2 },
};
function practiceView(ses: MockSession): PracticeSessionResponse {
  const lv = ses.level ?? "MEDIUM";
  const cfg = LEVEL_CFG[lv];
  return {
    sessionId: ses.id, mode: ses.mode, track: ses.track, level: ses.level, hintPolicy: ses.mode === "FLASHCARD" ? "ALWAYS" : cfg.hint,
    timeLimitSec: ses.mode === "FLASHCARD" ? null : cfg.time, xpPerCorrect: cfg.xp, userMissionTaskId: ses.userMissionTaskId, startedAt: ses.startedAt,
    questions: ses.questions.map((q) => {
      const it = q.key.itemId ? ITEM_BY_ID.get(q.key.itemId) : undefined;
      const eq = it?.eq.map((s) => ITEM_BY_SLUG.get(s)).find(Boolean);
      return {
        ...q.pub, itemId: q.key.itemId,
        card: q.flash && it ? { item: { ...ref(it), type: it.type, difficulty: it.difficulty }, example: { id: `ex-${it.id}`, sentence: it.example, translation: it.translation }, equivalent: eq ? ref(eq) : null } : null,
      };
    }),
    answeredQuestionIds: Object.keys(ses.answers),
  };
}
function pickItems(track: Track, mode: string, category: string | undefined, level: PracticeLevel | null, seed: string): SeedItem[] {
  const s = st();
  const langs = trackLangs(track);
  const r = rng(seed);
  let pool = ITEMS.filter((it) => langs.includes(it.lang) && (!category || it.category === category));
  if (mode === "REVIEW") {
    const due = pool.filter((it) => { const p = s.progress[it.id]; return p?.dueAt && Date.parse(p.dueAt) <= Date.now(); });
    pool = due.length ? due : pool.filter((it) => s.progress[it.id]);
  } else if (level === "EASY") pool = pool.filter((it) => it.difficulty !== "ADVANCED");
  else if (level === "HARD") pool = [...pool.filter((it) => it.difficulty !== "BEGINNER"), ...pool.filter((it) => it.difficulty === "BEGINNER")];
  const fresh = shuffle(pool.filter((it) => s.progress[it.id]?.status !== "MASTERED"), r);
  const rest = shuffle(pool.filter((it) => s.progress[it.id]?.status === "MASTERED"), r);
  let out = [...fresh, ...rest];
  if (track === "MIXED") {
    // 50/50 interleave EN and BN
    const en = out.filter((x) => x.lang === "EN");
    const bn = out.filter((x) => x.lang === "BN");
    out = [];
    for (let i = 0; i < Math.max(en.length, bn.length); i++) { if (en[i]) out.push(en[i]); if (bn[i]) out.push(bn[i]); }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Admin helpers
// ---------------------------------------------------------------------------
const created = "2026-10-20T09:00:00.000Z";
function adminItem(it: SeedItem): AdminItem {
  const d = detail(it);
  const { progress: _p, progressDetail: _pd, ...rest } = d;
  void _p; void _pd;
  return { ...rest, status: it.id.endsWith("7") ? "DRAFT" : "PUBLISHED", categoryId: CATEGORIES.find((c) => c.slug === it.category)?.id ?? null, questionCount: 4 + (Number(it.id.slice(2)) % 3), createdAt: created, updatedAt: "2026-12-01T09:00:00.000Z" };
}
function adminQuestions(): AdminQuestion[] {
  const r = rng("admin-q");
  return ITEMS.slice(0, 40).flatMap((it, i) => (["MCQ_MEANING", "FILL_BLANK", "TRUE_FALSE"] as const).map((t, j) => {
    const q = genQuestion(it, t, r, { level: "MEDIUM", hint: false });
    return {
      id: q.pub.id, itemId: it.id, item: ref(it), type: t, lang: it.lang, prompt: q.pub.prompt, correctAnswer: q.key.correctAnswer, explanation: q.key.explanation,
      difficulty: it.difficulty, status: (i + j) % 5 === 0 ? "DRAFT" : "PUBLISHED", createdAt: created,
      options: q.pub.options.map((o, k) => ({ id: o.id, text: o.text, isCorrect: o.id === q.key.correctOptionId, matchKey: null, sortOrder: k })),
    } satisfies AdminQuestion;
  }));
}
let ADMIN_Q: AdminQuestion[] | null = null;
const adminQ = () => (ADMIN_Q ??= adminQuestions());

function adminExam(e: (typeof EXAMS)[number]): AdminExam {
  const qs = adminQ().filter((q) => trackLangs(e.track).includes(q.lang)).slice(0, e.questionCount);
  return {
    id: e.id, slug: e.slug, titleEn: e.titleEn, titleBn: e.titleBn, descriptionEn: e.descriptionEn, descriptionBn: e.descriptionBn, track: e.track,
    difficulty: e.difficulty, durationMin: e.durationMin, passPercent: e.passPercent, isFree: e.isFree, shuffleQuestions: true, maxAttempts: e.maxAttempts, isWeekly: e.slug === "weekly-challenge",
    status: "PUBLISHED", publishedAt: created, createdAt: created, attemptCount: e.participants,
    questions: qs.map((q, i) => ({ questionId: q.id, sortOrder: i, marks: 1, question: q })),
  };
}
function adminMission(m: SeedMission): AdminMission {
  return {
    ...missionRef(m), descriptionEn: m.descriptionEn, descriptionBn: m.descriptionBn, badgeId: m.badgeId, status: m.id === "ms-pro30" ? "DRAFT" : "PUBLISHED", createdAt: created,
    runs: { active: Math.round(m.joinedCount * 0.3), completed: Math.round((m.joinedCount * m.completionRate) / 100), failed: Math.round(m.joinedCount * 0.08), total: m.joinedCount },
    days: m.dayTitles.map(([en, bn], i) => ({
      id: `md-${m.id}-${i + 1}`, dayNumber: i + 1, titleEn: en, titleBn: bn, xpReward: 20,
      tasks: missionTasks(m, i + 1).map((t, j) => {
        const ex = t.examSlug ? EXAMS.find((e) => e.slug === t.examSlug) : undefined;
        return { id: `mt-${m.id}-${i + 1}-${j}`, type: t.type, titleEn: t.titleEn, titleBn: t.titleBn, targetCount: t.targetCount, examId: ex?.id ?? null, examSlug: ex?.slug ?? null, sortOrder: j, itemIds: t.type === "LEARN_ITEMS" ? ITEMS.filter((x) => trackLangs(m.track).includes(x.lang)).slice(i * 3, i * 3 + 10).map((x) => x.id) : [] };
      }),
    })),
  };
}
function adminUsers(): AdminUser[] {
  const s = st();
  const me: AdminUser = { id: s.me.id, name: s.me.name, email: s.me.email, image: null, role: s.me.role, track: s.me.track, xp: s.me.xp, level: xpLevel(s.me.xp).level, currentStreak: s.streak.current, lastActiveOn: today(), onboarded: true, createdAt: s.me.createdAt, counts: { attempts: Object.keys(s.attempts).length + 3, missions: Object.keys(s.missions).length, certificates: Object.keys(s.certs).length } };
  return [me, ...PEOPLE.map(([n, e, xp, track], i) => ({
    id: `u-${i}`, name: n, email: e, image: null, role: (i === 2 ? "EDITOR" : "USER") as AdminUser["role"], track: track as Track, xp, level: xpLevel(xp).level,
    currentStreak: (17 * (i + 3)) % 40, lastActiveOn: addDays(today(), -(i % 4)), onboarded: true, createdAt: `2026-${String(9 + (i % 3)).padStart(2, "0")}-1${i % 9}T10:00:00.000Z`,
    counts: { attempts: (i * 7) % 15, missions: i % 4, certificates: i % 3 },
  }))];
}
const page = <T,>(items: T[], cursor?: string, limit = 20) => {
  const start = cursor ? Number(cursor) : 0;
  const slice = items.slice(start, start + limit);
  return { items: slice, nextCursor: start + limit < items.length ? String(start + limit) : null };
};

// ---------------------------------------------------------------------------
// The API
// ---------------------------------------------------------------------------
const ACCOUNTS: Record<string, { password: string; name: string; role: SessionUser["role"] }> = {
  "demo@phraseidioms.app": { password: "demo12345", name: "Rahim Uddin", role: "USER" },
  "admin@phraseidioms.app": { password: "admin12345", name: "Admin", role: "ADMIN" },
};
let failedLogins = 0;

export const mockApi: Api = {
  getSession: () => lag(() => sessionUser(), 60),
  signUp: (b) => lag(() => {
    if (!/^\S+@\S+\.\S+$/.test(b.email)) throw new ApiError(400, "INVALID_EMAIL", "Invalid email", "auth.email_invalid");
    if (ACCOUNTS[b.email.toLowerCase()]) throw new ApiError(422, "USER_ALREADY_EXISTS", "Exists", "auth.email_taken");
    if (b.password.length < 8) throw new ApiError(400, "PASSWORD_TOO_SHORT", "Too short", "auth.password_weak");
    const s = st();
    s.session = { id: s.me.id, name: b.name, email: b.email, role: "USER", image: null };
    Object.assign(s.me, { name: b.name, email: b.email, role: "USER", onboarded: true }, b.track ? { track: b.track } : {}, b.level ? { level: b.level } : {}, b.dailyGoal ? { dailyGoal: b.dailyGoal } : {});
    return s.session;
  }, 500),
  signIn: (b) => lag(() => {
    const acc = ACCOUNTS[b.email.trim().toLowerCase()];
    if (!acc || acc.password !== b.password) {
      failedLogins++;
      if (failedLogins >= 5) throw new ApiError(429, "RATE_LIMITED", "Too many", "auth.too_many_tries", { min: 15 });
      throw new ApiError(401, "INVALID_EMAIL_OR_PASSWORD", "Invalid", "auth.login_failed", { left: 5 - failedLogins });
    }
    failedLogins = 0;
    const s = st();
    s.session = { id: s.me.id, name: acc.name, email: b.email.toLowerCase(), role: acc.role, image: null };
    s.me.role = acc.role; s.me.name = acc.name === "Admin" ? s.me.name : acc.name; s.me.email = b.email.toLowerCase();
    return s.session;
  }, 500),
  signOut: () => lag(() => { st().session = null; }),
  signInSocial: (_p, callbackURL) => lag(() => {
    const s = st();
    s.session = { id: s.me.id, name: s.me.name, email: s.me.email ?? "rahim@gmail.com", role: s.me.role, image: null };
    return { url: callbackURL };
  }, 400),
  requestPasswordReset: (email) => lag(() => {
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError(400, "INVALID_EMAIL", "Invalid email", "auth.email_invalid");
  }, 500),
  resetPassword: (token, pw) => lag(() => {
    if (token === "expired") throw new ApiError(400, "INVALID_TOKEN", "Expired", "auth.reset_expired");
    if (pw.length < 8) throw new ApiError(400, "PASSWORD_TOO_SHORT", "Too short", "auth.password_weak");
    const s = st();
    s.session = { id: s.me.id, name: s.me.name, email: s.me.email, role: s.me.role, image: null };
  }, 500),

  deleteMe: () => lag(() => {
    requireUser();
    st().session = null;
  }, 300),
  getMe: () => lag(() => {
    requireUser();
    const s = st();
    return meView();
  }, 80),
  updateMe: (b) => lag(() => {
    const s = st();
    Object.assign(s.me, b);
    if (s.session && b.name) s.session.name = b.name;
    return meView();
  }),
  getHome: () => lag(() => {
    requireUser();
    const s = st();
    const run = activeRuns()[0];
    const daily = ITEM_BY_SLUG.get(s.me.track === "BANGLA" ? "dumurer-ful" : "once-in-a-blue-moon")!;
    const eq = daily.eq.map((x) => ITEM_BY_SLUG.get(x)).find(Boolean);
    const dueCount = Object.values(s.progress).filter((p) => p.dueAt && Date.parse(p.dueAt) <= Date.now()).length;
    const exam = EXAMS[0];
    return {
      user: { id: s.me.id, name: s.me.name, firstName: s.me.name.split(" ")[0], image: s.me.image, track: s.me.track, uiLang: s.me.uiLang, voice: s.me.voice, timezone: s.me.timezone, practiceLevel: s.me.practiceLevel },
      xp: xpLevel(s.me.xp), streak: streak(), goal: goal(), dueCount,
      activeMission: run ? runView(run) : null, suggestedExam: examSummary(exam),
      dailyItem: { ...summary(daily), equivalent: eq ? ref(eq) : null }, unreadBadges: s.seenBadges ? 0 : 1,
    };
  }),

  getCategories: (q) => lag(() => {
    const langs = trackLangs(q?.track ?? "MIXED");
    const prog = st().progress;
    return {
      items: CATEGORIES.map((c) => {
        const mine = ITEMS.filter((i) => i.category === c.slug && langs.includes(i.lang));
        const touched = mine.filter((i) => prog[i.id] && prog[i.id].status !== "NEW");
        return { ...c, itemCount: mine.length, learnedCount: touched.length, masteredCount: touched.filter((i) => prog[i.id].status === "MASTERED").length };
      }),
    };
  }),
  getItems: (q) => lag(() => {
    const s = st();
    const langs = trackLangs(q.track ?? "MIXED");
    const needle = q.q?.trim().toLowerCase();
    let list = ITEMS.filter((it) =>
      langs.includes(it.lang) && (!q.category || it.category === q.category) && (!q.difficulty || it.difficulty === q.difficulty) &&
      (q.bookmarked !== "1" || s.progress[it.id]?.bookmarked) && (!q.status || (s.progress[it.id]?.status ?? "NEW") === q.status) &&
      (!needle || [it.text, it.meaningEn, it.meaningBn].some((x) => x.toLowerCase().includes(needle))));
    list = list.sort((a, b) => a.text.localeCompare(b.text));
    return page(list.map(summary), q.cursor, q.limit ?? 30);
  }),
  getItem: (slug) => lag(() => {
    const it = ITEM_BY_SLUG.get(slug) ?? ITEM_BY_ID.get(slug);
    if (!it) throw notFound();
    return detail(it);
  }),
  bookmarkItem: (id, bookmarked) => lag(() => {
    const s = st();
    const p = s.progress[id] ?? { status: "NEW", bookmarked: false, dueAt: null, intervalDays: 0, ease: 2.5, repetitions: 0, correct: 0, wrong: 0, lastReviewedAt: null };
    p.bookmarked = bookmarked ?? !p.bookmarked;
    s.progress[id] = p;
    return { itemId: id, bookmarked: p.bookmarked };
  }, 60),
  markLearned: (id, learned) => lag(() => {
    const s = st();
    const p = s.progress[id] ?? { status: "NEW", bookmarked: false, dueAt: null, intervalDays: 0, ease: 2.5, repetitions: 0, correct: 0, wrong: 0, lastReviewedAt: null };
    if (learned === false) { p.status = "NEW"; p.dueAt = null; }
    else if (p.status === "NEW") { p.status = "LEARNING"; p.intervalDays = 1; p.dueAt = new Date(Date.now() + 86_400_000).toISOString(); }
    s.progress[id] = p;
    return { itemId: id, status: p.status, missionTask: null };
  }, 80),

  startPractice: (b) => lag(() => {
    requireUser();
    const s = st();
    const task = b.userMissionTaskId ? findTask(b.userMissionTaskId) : null;
    const track = b.track ?? (task ? task.m.track : s.me.track);
    const level: PracticeLevel | null = b.mode === "REVIEW" ? null : (b.level ?? s.me.practiceLevel);
    if (b.level) s.me.practiceLevel = b.level;
    const count = b.count ?? s.me.dailyGoal;
    const id = nextId("ps");
    const r = rng(id);
    const items = pickItems(track, b.mode, b.category, level, id);
    const cfg = LEVEL_CFG[level ?? "MEDIUM"];
    const questions = b.mode === "FLASHCARD"
      ? items.slice(0, count).map((it) => genQuestion(it, "MCQ_MEANING", r, { level, flash: true }))
      : buildQuiz(items, count, r, { level, hint: cfg.hint === "ALWAYS" });
    const ses: MockSession = {
      id, mode: b.mode, track, level, userMissionTaskId: b.userMissionTaskId ?? null, startedAt: iso(), questions, answers: {}, finished: false,
      masteredBefore: Object.entries(s.progress).filter(([, p]) => p.status === "MASTERED").map(([k]) => k),
    };
    s.sessions[id] = ses;
    if (task) task.um.touchedAt = iso();
    return practiceView(ses);
  }, 250),
  getPracticeSession: (id) => lag(() => {
    const ses = st().sessions[id];
    if (!ses) throw notFound();
    return practiceView(ses);
  }),
  answerPractice: (id, b) => lag((): AnswerPracticeResponse => {
    const s = st();
    const ses = s.sessions[id];
    if (!ses) throw notFound();
    const q = ses.questions.find((x) => x.pub.id === b.questionId);
    if (!q) throw notFound();
    const cfg = LEVEL_CFG[ses.level ?? "MEDIUM"];
    let isCorrect: boolean;
    let quality: number;
    if (q.flash) {
      const rq = { AGAIN: 1, HARD: 3, GOOD: 4, EASY: 5 }[b.rating ?? "GOOD"];
      isCorrect = rq >= 3; quality = rq;
    } else {
      isCorrect = gradeOne(q, { selectedOptionId: b.selectedOptionId, answerText: b.answerText, matches: b.matches });
      const slow = b.timeMs != null && b.timeMs > 12_000;
      quality = isCorrect ? (slow ? 3 : 4) : 1;
    }
    const already = ses.answers[q.pub.id];
    let xp = 0;
    let srsOut = null;
    if (!already) {
      xp = isCorrect ? cfg.xp : 0;
      for (const iid of q.itemIds) srsOut = srs(iid, quality);
      ses.answers[q.pub.id] = { isCorrect, xp, itemIds: q.itemIds };
      if (xp) addXp(xp);
      countAnswer(isCorrect);
    }
    const missionTask = !already && isCorrect ? bumpTask(ses.userMissionTaskId, 1) : null;
    const answered = Object.values(ses.answers);
    const it = q.key.itemId ? ITEM_BY_ID.get(q.key.itemId) : undefined;
    return {
      questionId: q.pub.id, isCorrect, correctOptionId: q.key.correctOptionId, correctAnswer: q.key.correctAnswer, correctMatches: q.key.correctMatches,
      explanation: it ? `${it.example}` : q.key.explanation, hint: !isCorrect && cfg.hint !== "NEVER" && it ? it.meaningBn : null,
      item: it ? ref(it) : null, srs: srsOut, xpEarned: xp,
      session: { answered: answered.length, correct: answered.filter((a) => a.isCorrect).length, total: ses.questions.length, xpEarned: answered.reduce((n, a) => n + a.xp, 0) },
      goal: goal(), missionTask,
    };
  }, 120),
  finishPractice: (id) => lag(() => {
    const s = st();
    const ses = s.sessions[id];
    if (!ses) throw notFound();
    const answers = Object.values(ses.answers);
    const correct = answers.filter((a) => a.isCorrect).length;
    const before = xpLevel(s.me.xp).level;
    let finishBonusXp = 0;
    let streakBonusXp = 0;
    let extendedToday = false;
    if (!ses.finished) {
      ses.finished = true;
      finishBonusXp = answers.length >= ses.questions.length ? 5 : 0;
      if (finishBonusXp) addXp(finishBonusXp);
      const wasCounted = s.streak.lastActiveOn === today();
      if (s.goal.answered >= s.me.dailyGoal && !wasCounted) { extendedToday = markActiveToday(); }
      if (extendedToday && s.streak.current % 7 === 0) { streakBonusXp = 10; addXp(10); }
    }
    const itemIds = [...new Set(ses.questions.flatMap((q) => q.itemIds))];
    const xpEarned = answers.reduce((n, a) => n + a.xp, 0) + finishBonusXp + streakBonusXp;
    const task = ses.userMissionTaskId ? findTask(ses.userMissionTaskId) : null;
    return {
      sessionId: id, mode: ses.mode, track: ses.track, level: ses.level, total: ses.questions.length, answered: answers.length, correct,
      accuracy: answers.length ? Math.round((correct / answers.length) * 100) : 0, xpEarned, finishBonusXp, streakBonusXp,
      masteredCount: itemIds.filter((i) => s.progress[i]?.status === "MASTERED" && !ses.masteredBefore.includes(i)).length,
      durationSec: Math.round((Date.now() - Date.parse(ses.startedAt)) / 1000),
      items: itemIds.filter((i) => ses.answers[ses.questions.find((q) => q.itemIds.includes(i))!.pub.id]).map((i) => {
        const p = s.progress[i];
        const q = ses.questions.find((x) => x.itemIds.includes(i))!;
        return { item: ref(ITEM_BY_ID.get(i)!), isCorrect: ses.answers[q.pub.id]?.isCorrect ?? false, status: p?.status ?? "NEW", intervalDays: p?.intervalDays ?? 1, dueAt: p?.dueAt ?? iso() };
      }),
      streak: { ...streak(), extendedToday }, goal: goal(), xp: xpLevel(s.me.xp), leveledUp: xpLevel(s.me.xp).level > before,
      missionTask: task ? (() => { const tpl = missionTasks(task.m, task.day.dayNumber)[task.j]; return { id: task.task.id, type: tpl.type, progress: task.task.progress, targetCount: tpl.targetCount, completed: !!task.task.completedAt, dayCompleted: task.day.status === "COMPLETED", missionCompleted: task.um.status === "COMPLETED", certificateId: task.um.certificateId }; })() : null,
    };
  }),

  getExams: (q) => lag(() => ({ items: EXAMS.filter((e) => (!q?.track || e.track === q.track) && (!q?.difficulty || e.difficulty === q.difficulty)).map(examSummary) })),
  getExam: (slug) => lag(() => {
    const e = EXAMS.find((x) => x.slug === slug || x.id === slug);
    if (!e) throw notFound();
    const atts = examAttempts(e.id);
    const types = e.track === "MIXED" ? [["MCQ_MEANING", 0.4], ["MCQ_REVERSE", 0.3], ["FILL_BLANK", 0.2], ["TRUE_FALSE", 0.1]] : [["MCQ_MEANING", 0.5], ["MCQ_REVERSE", 0.3], ["FILL_BLANK", 0.2]];
    return {
      ...examSummary(e),
      typeBreakdown: types.map(([t, f]) => ({ type: t as "MCQ_MEANING", count: Math.round(e.questionCount * (f as number)) })),
      attempts: [
        ...atts.map((a) => ({ id: a.id, status: a.status, startedAt: a.startedAt, submittedAt: a.submittedAt, score: a.score, totalMarks: a.questions.length, percentage: a.status === "IN_PROGRESS" ? null : Math.round((a.score / a.questions.length) * 100), passed: a.status === "IN_PROGRESS" ? null : (a.score / a.questions.length) * 100 >= e.passPercent, xpEarned: a.xpEarned })).reverse(),
        ...(e.slug === "english-idioms-beginner" ? [{ id: "att-seed", status: "SUBMITTED" as const, startedAt: "2026-11-28T10:00:00.000Z", submittedAt: "2026-11-28T10:08:20.000Z", score: 26, totalMarks: 30, percentage: 87, passed: true, xpEarned: 72 }] : []),
      ],
      participants: e.participants,
    };
  }),
  startExamAttempt: (examId) => lag(() => {
    requireUser();
    const s = st();
    const e = EXAMS.find((x) => x.id === examId || x.slug === examId);
    if (!e) throw notFound();
    const existing = examAttempts(e.id).find((a) => a.status === "IN_PROGRESS" && Date.parse(a.expiresAt) > Date.now());
    if (existing) return { ...attemptView(existing), resumed: true };
    if (e.maxAttempts != null && examAttempts(e.id).length >= e.maxAttempts) throw new ApiError(409, "LIMIT_REACHED", "No attempts left", "error.generic");
    const id = nextId("att");
    const r = rng(id);
    const pool = shuffle(ITEMS.filter((it) => trackLangs(e.track).includes(it.lang)), r);
    const types = ["MCQ_MEANING", "MCQ_REVERSE", "FILL_BLANK", "MCQ_MEANING", "TRUE_FALSE"] as const;
    const questions: StoredQuestion[] = [];
    for (let i = 0; questions.length < e.questionCount; i++) questions.push(genQuestion(pool[i % pool.length], types[i % types.length], r, { level: "MEDIUM", hint: false }));
    questions.forEach((q, i) => { if (questions.findIndex((x) => x.pub.id === q.pub.id) !== i) q.pub.id = `${q.pub.id}-${i}`; });
    const a: MockAttempt = {
      id, examId: e.id, startedAt: iso(), expiresAt: new Date(Date.now() + e.durationMin * 60_000).toISOString(), submittedAt: null,
      status: "IN_PROGRESS", attemptNumber: examAttempts(e.id).length + 1, questions, answers: {}, score: 0, xpEarned: 0,
    };
    s.attempts[id] = a;
    return attemptView(a);
  }, 300),
  getExamAttempt: (id) => lag(() => {
    const a = st().attempts[id];
    if (!a) throw notFound();
    return attemptView(a);
  }),
  saveExamAnswers: (id, b) => lag(() => {
    const a = st().attempts[id];
    if (!a) throw notFound();
    if (a.status !== "IN_PROGRESS" || Date.parse(a.expiresAt) <= Date.now()) throw new ApiError(409, "EXPIRED", "Time is up", "exam.expired");
    for (const x of b.answers) a.answers[x.questionId] = { selectedOptionId: x.selectedOptionId, answerText: x.answerText, matches: x.matches };
    return { saved: b.answers.length, answeredCount: Object.keys(a.answers).length, remainingSec: Math.round((Date.parse(a.expiresAt) - Date.now()) / 1000) };
  }, 90),
  submitExamAttempt: (id) => lag(() => {
    const a = st().attempts[id];
    if (!a) throw notFound();
    finalizeAttempt(a);
    return attemptView(a);
  }, 400),
  getExamLeaderboard: (examId, q) => lag(() => {
    const e = EXAMS.find((x) => x.id === examId || x.slug === examId);
    if (!e) throw notFound();
    return leaderboard("exam", e.participants, q?.limit ?? 20, e.questionCount);
  }),
  getXpLeaderboard: (q) => lag(() => leaderboard("xp", 5321, q?.limit ?? 20)),

  getMissions: (q) => lag(() => ({ items: MISSIONS.filter((m) => (!q?.track || m.track === q.track) && (!q?.duration || m.durationDays === q.duration)).map(missionSummary) })),
  getMission: (slug) => lag((): MissionDetail => {
    const m = MISSIONS.find((x) => x.slug === slug || x.id === slug);
    if (!m) throw notFound();
    return {
      ...missionSummary(m),
      days: m.dayTitles.map(([en, bn], i) => ({
        dayNumber: i + 1, titleEn: en, titleBn: bn, xpReward: 20,
        tasks: missionTasks(m, i + 1).map((t, j) => { const ex = t.examSlug ? EXAMS.find((e) => e.slug === t.examSlug) : undefined; return { id: `mt-${m.id}-${i + 1}-${j}`, type: t.type, titleEn: t.titleEn, titleBn: t.titleBn, targetCount: t.targetCount, examId: ex?.id ?? null, examSlug: ex?.slug ?? null, sortOrder: j }; }),
      })),
    };
  }),
  joinMission: (missionId) => lag(() => {
    requireUser();
    const s = st();
    const m = MISSIONS.find((x) => x.id === missionId || x.slug === missionId);
    if (!m) throw notFound();
    const existing = Object.values(s.missions).find((u) => u.missionId === m.id && u.status === "ACTIVE");
    if (existing) return runView(existing);
    const t = today();
    const id = nextId("um");
    const um: MockUserMission = {
      id, missionId: m.id, status: "ACTIVE", startedOn: t, startedAt: iso(), completedAt: null, missedDays: 0, certificateId: null, touchedAt: iso(),
      days: Array.from({ length: m.durationDays }, (_, i) => ({ dayNumber: i + 1, status: i === 0 ? "AVAILABLE" as const : "LOCKED" as const, completedAt: null, tasks: missionTasks(m, i + 1).map((_, j) => ({ id: `${id}-t${i + 1}-${j}`, progress: 0, completedAt: null })) })),
    };
    s.missions[id] = um;
    return runView(um);
  }, 300),
  getActiveMissions: () => lag(() => ({ items: activeRuns().map(runView) })),
  getUserMission: (id) => lag(() => {
    const um = st().missions[id];
    if (!um) throw notFound();
    return runView(um);
  }),
  getMissionToday: (id) => lag(() => {
    const um = st().missions[id];
    if (!um) throw notFound();
    const v = runView(um);
    const m = missionById(um.missionId)!;
    const day = v.today?.dayNumber ?? v.currentDay;
    const items = ITEMS.filter((x) => trackLangs(m.track).includes(x.lang)).slice((day - 1) * 3, (day - 1) * 3 + 10);
    return { userMission: v, day: v.today, items: items.map(summary), dayXp: 20 };
  }),
  abandonMission: (id) => lag(() => {
    const um = st().missions[id];
    if (!um) throw notFound();
    um.status = "ABANDONED";
    return runView(um);
  }),
  restartMission: (id) => lag(() => {
    const um = st().missions[id];
    if (!um) throw notFound();
    um.status = "ABANDONED";
    return mockApi.joinMission(um.missionId) as unknown as UserMissionSummary;
  }),

  getProgress: () => lag(() => {
    const s = st();
    const progress = Object.values(s.progress);
    const t = today();
    const heatmap = Array.from({ length: 105 }, (_, i) => {
      const d = addDays(t, i - 104);
      const h = s.heat[d];
      const q = h?.questions ?? 0;
      return { date: d, xp: h?.xp ?? 0, questions: q, intensity: q === 0 ? 0 : q < s.me.dailyGoal * 0.5 ? 1 : q < s.me.dailyGoal ? 2 : q < s.me.dailyGoal * 2 ? 3 : 4 };
    });
    const earned = BADGES.filter((b) => b.earnedAt);
    return {
      xp: xpLevel(s.me.xp), streak: streak(), goal: goal(),
      totals: {
        itemsSeen: progress.length, learning: progress.filter((p) => p.status === "LEARNING").length, review: progress.filter((p) => p.status === "REVIEW").length,
        mastered: progress.filter((p) => p.status === "MASTERED").length, bookmarked: progress.filter((p) => p.bookmarked).length,
        dueNow: progress.filter((p) => p.dueAt && Date.parse(p.dueAt) <= Date.now()).length,
        questionsAnswered: heatmap.reduce((n, d) => n + d.questions, 0), accuracy: 86, practiceSessions: 41 + Object.keys(s.sessions).length,
        examsTaken: 3 + Object.keys(s.attempts).length, examsPassed: 2, missionsCompleted: Object.values(s.missions).filter((m) => m.status === "COMPLETED").length,
        certificates: Object.keys(s.certs).length, activeDays: heatmap.filter((d) => d.questions > 0).length,
      },
      heatmap,
      badges: { earned: earned.length, total: BADGES.length, recent: earned.slice(-3).reverse().map(({ id, code, nameEn, nameBn, icon }) => ({ id, code, nameEn, nameBn, icon })) },
      memberSince: s.me.createdAt,
    };
  }),
  getBadges: () => lag(() => {
    st().seenBadges = true;
    const items: BadgeItem[] = BADGES.map((b) => ({ id: b.id, code: b.code, nameEn: b.nameEn, nameBn: b.nameBn, icon: b.icon, descriptionEn: b.descriptionEn, descriptionBn: b.descriptionBn, earned: !!b.earnedAt, earnedAt: b.earnedAt }));
    return { items, earned: items.filter((b) => b.earned).length, total: items.length };
  }),

  getCertificates: () => lag(() => ({ items: Object.values(st().certs).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)).map(certView) })),
  getCertificate: (id) => lag(() => {
    const c = st().certs[id] ?? Object.values(st().certs).find((x) => x.code === id);
    if (!c) throw notFound();
    return certView(c);
  }),
  getShareLinks: (id, tone = "professional") => lag(() => {
    const c = st().certs[id];
    if (!c) throw notFound();
    const input = shareInput(certView(c));
    const caption = shareCaption(input, tone);
    return { tone, tones: shareTones, caption, ...shareLinks(input, caption), og: ogText(input) };
  }, 80),
  logShare: (id) => lag(() => {
    const c = st().certs[id];
    if (!c) throw notFound();
    c.shareCount++;
    return { id: nextId("sh"), shareCount: c.shareCount };
  }, 60),
  updateCertificate: (id, b) => lag(() => {
    const c = st().certs[id];
    if (!c) throw notFound();
    if (b.isPublic !== undefined) c.isPublic = b.isPublic;
    if (b.holderName) c.holderName = b.holderName;
    return certView(c);
  }),
  verifyCertificate: (code) => lag(() => verify(code), 60),

  admin: {
    stats: () => lag(() => {
      const t = today();
      return {
        users: { total: 5321, newLast7d: 412, activeToday: 1268, activeLast7d: 3104 },
        byTrack: [{ track: "ENGLISH" as Track, count: 2610 }, { track: "BANGLA" as Track, count: 1180 }, { track: "MIXED" as Track, count: 1531 }],
        content: { items: ITEMS.length, publishedItems: ITEMS.length - 6, categories: CATEGORIES.length, questions: adminQ().length, draftQuestions: adminQ().filter((q) => q.status === "DRAFT").length, exams: EXAMS.length, missions: MISSIONS.length, badges: BADGES.length, itemsWithoutAudio: ITEMS.length, itemsWithoutExamples: 0 },
        engagement: { examAttempts7d: 2210, practiceSessions7d: 18_420, missionCompletionRate: 52, certificatesIssued: 1374, certificateShares: 2215 },
        dailyActive: Array.from({ length: 14 }, (_, i) => { const r = rng(`dau${i}`)(); return { date: addDays(t, i - 13), users: Math.round(980 + r * 420 + i * 12), goalReached: Math.round(520 + r * 260 + i * 9) }; }),
        topMissions: MISSIONS.map((m) => ({ id: m.id, titleEn: m.titleEn, titleBn: m.titleBn, joined: m.joinedCount, completionRate: m.completionRate, status: (m.id === "ms-pro30" ? "DRAFT" : "PUBLISHED") as "PUBLISHED" })),
      };
    }),
    categories: () => lag(() => ({ items: CATEGORIES.map((c) => ({ ...c, itemCount: ITEMS.filter((i) => i.category === c.slug).length })) })),
    createCategory: (b) => lag(() => ({ id: nextId("cat"), slug: b.slug, nameEn: b.nameEn, nameBn: b.nameBn, icon: b.icon ?? null, sortOrder: b.sortOrder ?? 99, itemCount: 0 })),
    updateCategory: (id, b) => lag(() => {
      const c = CATEGORIES.find((x) => x.id === id);
      if (!c) throw notFound();
      return { ...c, ...b, icon: b.icon ?? c.icon, sortOrder: b.sortOrder ?? c.sortOrder, itemCount: ITEMS.filter((i) => i.category === c.slug).length };
    }),
    deleteCategory: () => lag(() => undefined),
    items: (q) => lag(() => {
      const needle = q?.q?.toLowerCase();
      const list = ITEMS.filter((it) => (!q?.lang || it.lang === q.lang) && (!q?.category || it.category === q.category) && (!q?.difficulty || it.difficulty === q.difficulty) && (!needle || it.text.toLowerCase().includes(needle) || it.meaningBn.includes(needle))).map(adminItem).filter((x) => !q?.status || x.status === q.status);
      return page(list, q?.cursor, q?.limit ?? 25);
    }),
    item: (id) => lag(() => { const it = ITEM_BY_ID.get(id) ?? ITEM_BY_SLUG.get(id); if (!it) throw notFound(); return adminItem(it); }),
    createItem: (b) => lag(() => ({ ...adminItem(ITEMS[0]), id: nextId("it"), slug: b.slug ?? b.text.toLowerCase().replace(/[^a-z0-9]+/g, "-"), text: b.text, lang: b.lang, type: b.type, meaningEn: b.meaningEn, meaningBn: b.meaningBn, status: b.status ?? "DRAFT" })),
    updateItem: (id, b) => lag(() => {
      const it = ITEM_BY_ID.get(id);
      if (!it) throw notFound();
      const patch: Partial<SeedItem> = {};
      if (b.text) patch.text = b.text;
      if (b.meaningEn) patch.meaningEn = b.meaningEn;
      if (b.meaningBn) patch.meaningBn = b.meaningBn;
      if (b.difficulty) patch.difficulty = b.difficulty;
      if (b.examples?.[0]) { patch.example = b.examples[0].sentence; patch.translation = b.examples[0].translation ?? ""; }
      Object.assign(it, patch);
      return { ...adminItem(it), status: b.status ?? adminItem(it).status };
    }),
    deleteItem: () => lag(() => undefined),
    importItems: (b) => lag(() => {
      const mode = b.mode ?? "SYNC_EXISTING";
      const cats = new Map<string, string>();
      for (const c of CATEGORIES) {
        cats.set(c.slug.toLowerCase(), c.slug);
        cats.set(c.nameEn.toLowerCase(), c.slug);
      }
      const parsed = parseAndValidateIdiomsCsv(b.csv, {
        defaultStatus: b.publish ? "PUBLISHED" : "DRAFT",
        rowOffset: b.rowOffset,
        validCategories: cats,
      });
      if (parsed.fatalErrors.length > 0) {
        return { total: 0, inserted: 0, created: 0, updated: 0, skipped: 0, failed: 0, dryRun: !!b.dryRun, mode, errors: parsed.fatalErrors };
      }
      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      const failed = parsed.totalRows - parsed.validRows.length;
      const seenInFile = new Map<string, SeedItem>();
      for (const it of ITEMS) seenInFile.set(normalizeIdiomKey(it.text), it);

      for (const row of parsed.validRows) {
        const hit = seenInFile.get(row.idiomKey);
        if (hit) {
          if (mode === "SKIP_EXISTING") {
            skipped++;
          } else {
            updated++;
            if (!b.dryRun) {
              hit.lang = row.lang;
              hit.type = row.type;
              hit.text = row.idiom;
              hit.meaningEn = row.meaningEn;
              hit.meaningBn = row.meaningBn;
              hit.difficulty = row.difficulty;
              if (row.categoryId) hit.category = row.categoryId;
              if (row.example) {
                hit.example = row.example;
                hit.translation = row.exampleTranslation ?? "";
              }
              if (row.pronunciation !== null) hit.pron = row.pronunciation;
              if (row.explanation !== null) hit.explanation = row.explanation;
              if (row.origin !== null) hit.origin = row.origin;
            }
          }
        } else {
          inserted++;
          const slugBase = row.idiom.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || `item-${ITEMS.length + 1}`;
          const newItem: SeedItem = {
            id: nextId("it"),
            slug: slugBase,
            lang: row.lang,
            type: row.type,
            text: row.idiom,
            meaningEn: row.meaningEn,
            meaningBn: row.meaningBn,
            difficulty: row.difficulty,
            category: row.categoryId ?? "easy",
            example: row.example,
            translation: row.exampleTranslation ?? "",
            eq: [],
            pron: row.pronunciation ?? undefined,
            explanation: row.explanation ?? undefined,
            origin: row.origin ?? undefined,
          };
          seenInFile.set(row.idiomKey, newItem);
          if (!b.dryRun) {
            ITEMS.unshift(newItem);
            ITEM_BY_ID.set(newItem.id, newItem);
            ITEM_BY_SLUG.set(newItem.slug, newItem);
          }
        }
      }
      return {
        total: parsed.totalRows,
        inserted,
        created: inserted,
        updated,
        skipped,
        failed,
        dryRun: !!b.dryRun,
        mode,
        errors: parsed.errors,
      };
    }, 240),
    questions: (q) => lag(() => {
      const needle = q?.q?.toLowerCase();
      return page(adminQ().filter((x) => (!q?.status || x.status === q.status) && (!q?.type || x.type === q.type) && (!q?.lang || x.lang === q.lang) && (!q?.itemId || x.itemId === q.itemId) && (!needle || x.prompt.toLowerCase().includes(needle))), q?.cursor, q?.limit ?? 25);
    }),
    updateQuestion: (id, b) => lag(() => {
      const x = adminQ().find((y) => y.id === id);
      if (!x) throw notFound();
      if (b.status) x.status = b.status;
      if (b.prompt) x.prompt = b.prompt;
      if (b.explanation !== undefined) x.explanation = b.explanation ?? null;
      return x;
    }),
    generateQuestions: (b) => lag(() => {
      const r = rng(`gen${Date.now()}`);
      const types = b.types?.length ? b.types : (["MCQ_MEANING", "MCQ_REVERSE", "FILL_BLANK", "TRUE_FALSE"] as const);
      const items = (b.itemIds?.length ? b.itemIds.map((i) => ITEM_BY_ID.get(i)!).filter(Boolean) : ITEMS.filter((i) => !b.lang || i.lang === b.lang)).slice(0, 12);
      const out: AdminQuestion[] = [];
      for (const it of items) for (const t of types) {
        if (t === "MATCH") continue;
        const q = genQuestion(it, t, r, { level: "MEDIUM", hint: false });
        out.push({ id: nextId("q"), itemId: it.id, item: ref(it), type: t, lang: it.lang, prompt: q.pub.prompt, correctAnswer: q.key.correctAnswer, explanation: q.key.explanation, difficulty: it.difficulty, status: b.status ?? "DRAFT", createdAt: iso(), options: q.pub.options.map((o, k) => ({ id: o.id, text: o.text, isCorrect: o.id === q.key.correctOptionId, matchKey: null, sortOrder: k })) });
      }
      const skipped = b.skipExisting === false ? 0 : Math.round(out.length * 0.25);
      const kept = out.slice(skipped);
      adminQ().unshift(...kept);
      return { created: kept.length, skipped, byType: Object.fromEntries(types.map((t) => [t, kept.filter((q) => q.type === t).length])), questions: kept };
    }, 700),
    exams: (q) => lag(() => page(EXAMS.map((e) => { const { questions, ...x } = adminExam(e); return { ...x, questionCount: questions.length }; }).filter((x) => !q?.status || x.status === q.status), q?.cursor, q?.limit ?? 25)),
    exam: (id) => lag(() => { const e = EXAMS.find((x) => x.id === id || x.slug === id); if (!e) throw notFound(); return adminExam(e); }),
    createExam: (b) => lag(() => {
      if (EXAMS.some((x) => x.slug === b.slug)) throw new ApiError(409, "CONFLICT", "Slug already used", "error.generic");
      const e = {
        id: nextId("ex"), slug: b.slug, titleEn: b.titleEn, titleBn: b.titleBn, descriptionEn: b.descriptionEn ?? "", descriptionBn: b.descriptionBn ?? "",
        track: b.track, difficulty: b.difficulty ?? "BEGINNER", durationMin: b.durationMin ?? 15, passPercent: b.passPercent ?? 60, isFree: b.isFree ?? true,
        maxAttempts: b.maxAttempts ?? null, questionCount: b.questions?.length ?? 0, participants: 0,
      };
      EXAMS.unshift(e);
      return adminExam(e);
    }),
    updateExam: (id, b) => lag(() => {
      const e = EXAMS.find((x) => x.id === id);
      if (!e) throw notFound();
      const { questions: qs, ...rest } = b;
      Object.assign(e, Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)));
      const ex = adminExam(e);
      if (qs) { const all = adminQ(); ex.questions = qs.map((q, i) => ({ questionId: q.questionId, sortOrder: i, marks: q.marks ?? 1, question: all.find((y) => y.id === q.questionId) })); e.questionCount = qs.length; }
      return ex;
    }),
    missions: (q) => lag(() => page(MISSIONS.map((m) => { const { days, ...x } = adminMission(m); return { ...x, dayCount: days.length }; }).filter((x) => !q?.status || x.status === q.status), q?.cursor, q?.limit ?? 25)),
    mission: (id) => lag(() => { const m = MISSIONS.find((x) => x.id === id || x.slug === id); if (!m) throw notFound(); return adminMission(m); }),
    createMission: (b) => lag(() => {
      if (MISSIONS.some((x) => x.slug === b.slug)) throw new ApiError(409, "CONFLICT", "Slug already used", "error.generic");
      const m: (typeof MISSIONS)[number] = {
        id: nextId("ms"), slug: b.slug, titleEn: b.titleEn, titleBn: b.titleBn, descriptionEn: b.descriptionEn ?? "", descriptionBn: b.descriptionBn ?? "",
        durationDays: b.durationDays, track: b.track, difficulty: b.difficulty ?? "BEGINNER", graceDays: b.graceDays ?? (b.durationDays >= 15 ? 2 : 1),
        xpReward: b.xpReward ?? 200, badgeId: b.badgeId ?? null, itemCount: 0, joinedCount: 0, completionRate: 0,
        dayTitles: b.days?.map((d) => [d.titleEn, d.titleBn] as [string, string]) ?? Array.from({ length: b.durationDays }, (_, i) => [`Day ${i + 1}`, `দিন ${i + 1}`] as [string, string]),
      };
      MISSIONS.unshift(m);
      return adminMission(m);
    }),
    updateMission: (id, b) => lag(() => {
      const m = MISSIONS.find((x) => x.id === id);
      if (!m) throw notFound();
      const { days, badgeId, status, coverImage, ...rest } = b;
      void status; void coverImage;
      Object.assign(m, Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)));
      if (badgeId !== undefined) m.badgeId = badgeId;
      if (days) m.dayTitles = days.map((d) => [d.titleEn, d.titleBn]);
      return adminMission(m);
    }),
    users: (q) => lag(() => {
      const needle = q?.q?.toLowerCase();
      return page(adminUsers().filter((u) => (!q?.role || u.role === q.role) && (!needle || u.name?.toLowerCase().includes(needle) || u.email?.toLowerCase().includes(needle))), q?.cursor, q?.limit ?? 25);
    }),
    updateUser: (id, b) => lag(() => {
      const u = adminUsers().find((x) => x.id === id);
      if (!u) throw notFound();
      return { ...u, ...b };
    }),
  },
};

function missionSummary(m: SeedMission): MissionSummary {
  const runs = Object.values(st().missions).filter((u) => u.missionId === m.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const run = runs[0];
  const badge = BADGES.find((b) => b.id === m.badgeId);
  return {
    ...missionRef(m), descriptionEn: m.descriptionEn, descriptionBn: m.descriptionBn,
    badge: badge ? { id: badge.id, code: badge.code, nameEn: badge.nameEn, nameBn: badge.nameBn, icon: badge.icon } : null,
    itemCount: m.itemCount, joinedCount: m.joinedCount, completionRate: m.completionRate,
    myRun: run ? { userMissionId: run.id, status: run.status, currentDay: runView(run).currentDay } : null,
  };
}

/** Server-side verify for /v/[code] when mocks are on (no localStorage on the server). */
export const mockVerify = (code: string) => verify(code);
