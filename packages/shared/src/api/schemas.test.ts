import { describe, expect, it } from "vitest";
import {
  AdminBadgeBody,
  AdminCategoryBody,
  AdminImportBody,
  AdminImportResponse,
  AdminItemBody,
  AnswerPracticeBody,
  ErrorBody,
  GenerateQuestionsBody,
  LogShareBody,
  SaveExamAnswersBody,
  StartPracticeBody,
  UpdateCertificateBody,
  UpdateMeBody,
  VerifyResponse,
} from "./schemas";
import { paths, withQuery } from "./paths";

const ok = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => expect(s.safeParse(v).success, JSON.stringify(v)).toBe(true);
const bad = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => expect(s.safeParse(v).success, JSON.stringify(v)).toBe(false);

describe("request schemas", () => {
  it("UpdateMeBody", () => {
    ok(UpdateMeBody, {});
    ok(UpdateMeBody, { dailyGoal: 1, track: "MIXED", voice: "BN", timezone: "Asia/Dhaka", image: null });
    ok(UpdateMeBody, { dailyGoal: 100 });
    bad(UpdateMeBody, { dailyGoal: 0 });
    bad(UpdateMeBody, { dailyGoal: 101 });
    bad(UpdateMeBody, { dailyGoal: 2.5 });
    bad(UpdateMeBody, { track: "FRENCH" });
    bad(UpdateMeBody, { name: "   " });
    bad(UpdateMeBody, { image: "not a url" });
  });

  it("StartPracticeBody", () => {
    ok(StartPracticeBody, { mode: "QUIZ" });
    ok(StartPracticeBody, { mode: "QUIZ", level: "HARD", count: 50, track: "BANGLA" });
    bad(StartPracticeBody, { mode: "QUIZ", count: 0 });
    bad(StartPracticeBody, { mode: "QUIZ", count: 51 });
    bad(StartPracticeBody, { mode: "EXAM" });
    bad(StartPracticeBody, { level: "EASY" });
  });

  it("AnswerPracticeBody", () => {
    ok(AnswerPracticeBody, { questionId: "q", selectedOptionId: "o", timeMs: 1200 });
    ok(AnswerPracticeBody, { questionId: "q", matches: [{ leftId: "a", rightId: "b" }] });
    ok(AnswerPracticeBody, { questionId: "q", rating: "GOOD" });
    bad(AnswerPracticeBody, { selectedOptionId: "o" });
    bad(AnswerPracticeBody, { questionId: "q", rating: "MEH" });
    bad(AnswerPracticeBody, { questionId: "q", timeMs: -1 });
    bad(AnswerPracticeBody, { questionId: "" });
  });

  it("SaveExamAnswersBody needs at least one answer", () => {
    ok(SaveExamAnswersBody, { answers: [{ questionId: "q", selectedOptionId: null }] });
    bad(SaveExamAnswersBody, { answers: [] });
    bad(SaveExamAnswersBody, {});
  });

  it("UpdateCertificateBody needs something to update", () => {
    ok(UpdateCertificateBody, { isPublic: false });
    ok(UpdateCertificateBody, { holderName: "Rahim Uddin" });
    bad(UpdateCertificateBody, {});
    bad(UpdateCertificateBody, { holderName: " A " });
    const r = UpdateCertificateBody.safeParse({});
    expect(!r.success && r.error.issues[0].message).toBe("nothing to update");
  });

  it("LogShareBody accepts a tone or 'edited'", () => {
    ok(LogShareBody, { target: "LINKEDIN_POST", tone: "proud" });
    ok(LogShareBody, { target: "FACEBOOK", tone: "edited" });
    ok(LogShareBody, { target: "COPY_LINK" });
    bad(LogShareBody, { target: "TWITTER" });
    bad(LogShareBody, { target: "FACEBOOK", tone: "angry" });
  });

  it("admin bodies", () => {
    ok(AdminCategoryBody, { slug: "work-study", nameEn: "Work", nameBn: "কাজ" });
    bad(AdminCategoryBody, { slug: "Work Study", nameEn: "Work", nameBn: "কাজ" });
    ok(AdminBadgeBody, { code: "STREAK_7", nameEn: "x", nameBn: "y", icon: "flame" });
    bad(AdminBadgeBody, { code: "STREAK_7", nameEn: "x", nameBn: "y" }); // icon required
    bad(AdminBadgeBody, { code: "streak-7", nameEn: "x", nameBn: "y", icon: "flame" });
    ok(AdminItemBody, { type: "IDIOM", lang: "EN", text: "Break the ice", meaningEn: "start", meaningBn: "শুরু" });
    bad(AdminItemBody, { type: "IDIOM", lang: "FR", text: "x", meaningEn: "y", meaningBn: "z" });
    bad(AdminItemBody, { type: "IDIOM", lang: "EN", text: "", meaningEn: "y", meaningBn: "z" });
    ok(AdminImportBody, { csv: "a,b", dryRun: true });
    ok(AdminImportBody, { csv: "a,b", mode: "SKIP_EXISTING", rowOffset: 100 });
    ok(AdminImportBody, { csv: "a,b", mode: "SYNC_EXISTING", publish: true });
    bad(AdminImportBody, { csv: "" });
    bad(AdminImportBody, { csv: "a,b", mode: "MERGE" });
    bad(AdminImportBody, { csv: "a,b", rowOffset: -1 });
    ok(AdminImportResponse, { total: 3, inserted: 1, created: 1, updated: 1, skipped: 1, failed: 0, dryRun: false, mode: "SKIP_EXISTING", errors: [] });
    bad(AdminImportResponse, { created: 1, updated: 0, skipped: 0, dryRun: false, errors: [] });
    ok(GenerateQuestionsBody, {});
    ok(GenerateQuestionsBody, { itemIds: ["a"], types: ["MCQ_MEANING", "MATCH"], status: "DRAFT" });
    bad(GenerateQuestionsBody, { types: ["ESSAY"] });
  });
});

describe("response schemas", () => {
  it("ErrorBody", () => {
    ok(ErrorBody, { error: { code: "VALIDATION", message: "Invalid", messageKey: "error.generic", issues: [{ path: "count", message: "too big" }] } });
    ok(ErrorBody, { error: { code: "RATE_LIMITED", message: "x", messageKey: "auth.too_many_tries", vars: { min: 15 } } });
    bad(ErrorBody, { code: "X", message: "y" });
  });

  it("VerifyResponse is a discriminated union on state", () => {
    const core = { code: "PI-7K2X-9A", missionTitle: "M", issuedAt: "2026-01-01T00:00:00.000Z" };
    ok(VerifyResponse, { state: "private", certificate: core });
    ok(VerifyResponse, { state: "revoked", certificate: { ...core, revokedAt: core.issuedAt, revokeReason: null } });
    ok(VerifyResponse, { state: "not_found", code: "PI-ZZZZ-22", messageKey: "certificate.not_found" });
    bad(VerifyResponse, { state: "not_found", code: "PI-ZZZZ-22", messageKey: "error.generic" });
    bad(VerifyResponse, { state: "expired", certificate: core });
    bad(VerifyResponse, { state: "valid", certificate: core });
  });
});

describe("paths", () => {
  it("withQuery drops empty values and encodes", () => {
    expect(withQuery("/x")).toBe("/x");
    expect(withQuery("/x", { a: undefined, b: null, c: "" })).toBe("/x");
    expect(withQuery("/x", { q: "a b&c", n: 2, f: false })).toBe("/x?q=a%20b%26c&n=2&f=false");
  });
  it("builders", () => {
    expect(paths.items({ track: "ENGLISH", q: "moon" })).toBe("/api/v1/items?track=ENGLISH&q=moon");
    expect(paths.certificateVerify("PI-7K2X-9A")).toBe("/api/v1/certificates/verify/PI-7K2X-9A");
    expect(paths.item("a/b")).toBe("/api/v1/items/a%2Fb");
    expect(paths.admin.questions({ itemId: "i1", limit: 5 })).toBe("/api/v1/admin/questions?itemId=i1&limit=5");
    expect(paths.cron.missionsHourly()).toBe("/api/cron/missions-hourly");
    expect(paths.auth.signInEmail()).toBe("/api/auth/sign-in/email");
  });
});
