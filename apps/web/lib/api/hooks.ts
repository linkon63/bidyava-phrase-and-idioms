"use client";
/** TanStack Query hooks — the only way screens read or change data. */
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { api } from "./index";
import type {
  AdminCategoryBody, AdminExamBody, AdminImportBody, AdminItemBody, AdminMissionBody, AdminQuestionBody, AnswerPracticeBody, Difficulty, GenerateQuestionsBody,
  ItemListQuery, LogShareBody, Role, SaveExamAnswersBody, ShareTone, SignUpBody, StartPracticeBody, Track, UpdateCertificateBody, UpdateMeBody,
  AdminListParams, Lang, QuestionType, ContentStatus, VerifyResponse,
} from "./types";

export const qk = {
  session: ["session"] as const,
  me: ["me"] as const,
  home: ["home"] as const,
  categories: (track?: Track) => ["categories", track ?? null] as const,
  items: (q: Partial<ItemListQuery>) => ["items", q] as const,
  item: (slug: string) => ["item", slug] as const,
  practice: (id: string) => ["practice", id] as const,
  exams: (q?: object) => ["exams", q ?? null] as const,
  exam: (slug: string) => ["exam", slug] as const,
  attempt: (id: string) => ["attempt", id] as const,
  leaderboard: (examId: string) => ["leaderboard", examId] as const,
  xpBoard: (period: string) => ["xp-board", period] as const,
  missions: (q?: object) => ["missions", q ?? null] as const,
  mission: (slug: string) => ["mission", slug] as const,
  activeMissions: ["user-missions", "active"] as const,
  userMission: (id: string) => ["user-mission", id] as const,
  missionToday: (id: string) => ["user-mission", id, "today"] as const,
  progress: ["progress"] as const,
  badges: ["badges"] as const,
  certificates: ["certificates"] as const,
  certificate: (id: string) => ["certificate", id] as const,
  shareLinks: (id: string, tone: string) => ["certificate", id, "share", tone] as const,
  verify: (code: string) => ["verify", code] as const,
  admin: (...k: unknown[]) => ["admin", ...k] as QueryKey,
};

// Auth ----------------------------------------------------------------------
export const useSession = () => useQuery({ queryKey: qk.session, queryFn: api.getSession, staleTime: 60_000 });

function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}
export function useSignIn() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: api.signIn, onSuccess: (u) => { qc.setQueryData(qk.session, u); qc.invalidateQueries(); } });
}
export function useSignUp() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: SignUpBody) => api.signUp(b), onSuccess: (u) => { qc.setQueryData(qk.session, u); qc.invalidateQueries(); } });
}
export function useSignOut() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: api.signOut, onSuccess: () => { qc.clear(); qc.setQueryData(qk.session, null); } });
}
export const useSignInSocial = () => useMutation({ mutationFn: (callbackURL: string) => api.signInSocial("google", callbackURL) });
export const useRequestReset = () => useMutation({ mutationFn: (v: { email: string; redirectTo: string }) => api.requestPasswordReset(v.email, v.redirectTo) });
export function useResetPassword() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: (v: { token: string; password: string }) => api.resetPassword(v.token, v.password), onSuccess: inv });
}

// Me / home -------------------------------------------------------------------
export const useMe = (enabled = true) => useQuery({ queryKey: qk.me, queryFn: api.getMe, enabled, staleTime: 30_000 });
export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: UpdateMeBody) => api.updateMe(b),
    onSuccess: (me) => { qc.setQueryData(qk.me, me); qc.invalidateQueries({ queryKey: qk.home }); qc.invalidateQueries({ queryKey: ["categories"] }); },
  });
}
export function useDeleteMe() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => api.deleteMe(), onSuccess: () => { qc.clear(); qc.setQueryData(qk.session, null); } });
}
export const useHome = () => useQuery({ queryKey: qk.home, queryFn: api.getHome });

// Library ---------------------------------------------------------------------
export const useCategories = (track?: Track) => useQuery({ queryKey: qk.categories(track), queryFn: () => api.getCategories({ track }) });
export const useItems = (q: Partial<ItemListQuery>, enabled = true) =>
  useQuery({ queryKey: qk.items(q), queryFn: () => api.getItems(q), placeholderData: keepPreviousData, enabled });
export const useItem = (slug: string) => useQuery({ queryKey: qk.item(slug), queryFn: () => api.getItem(slug) });
export function useBookmark() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; bookmarked?: boolean }) => api.bookmarkItem(v.id, v.bookmarked),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["items"] }); qc.invalidateQueries({ queryKey: ["item"] }); },
  });
}
export function useLearned() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; learned?: boolean }) => api.markLearned(v.id, v.learned),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["items"] }); qc.invalidateQueries({ queryKey: ["item"] }); qc.invalidateQueries({ queryKey: qk.home }); },
  });
}

// Practice --------------------------------------------------------------------
export function useStartPractice() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: StartPracticeBody) => api.startPractice(b), onSuccess: (s) => { qc.setQueryData(qk.practice(s.sessionId), s); qc.invalidateQueries({ queryKey: qk.me }); } });
}
export const usePracticeSession = (id: string) => useQuery({ queryKey: qk.practice(id), queryFn: () => api.getPracticeSession(id), staleTime: Infinity });
export const useAnswerPractice = (id: string) => useMutation({ mutationFn: (b: AnswerPracticeBody) => api.answerPractice(id, b) });
export function useFinishPractice(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.finishPractice(id),
    onSuccess: () => { for (const k of [qk.home, qk.me, qk.progress, ["user-mission"], ["user-missions"], ["items"]]) qc.invalidateQueries({ queryKey: k }); },
  });
}

/** Finishes the session (idempotent on the server) and caches the summary for the summary screen. */
export function usePracticeSummary(id: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["practice", id, "summary"],
    queryFn: async () => {
      const r = await api.finishPractice(id);
      for (const k of [qk.home, qk.me, qk.progress, ["user-mission"], ["user-missions"], ["items"]]) qc.invalidateQueries({ queryKey: k });
      return r;
    },
    staleTime: Infinity,
    retry: 1,
  });
}

// Exams -----------------------------------------------------------------------
export const useExams = (q?: { track?: Track; difficulty?: Difficulty }) => useQuery({ queryKey: qk.exams(q), queryFn: () => api.getExams(q) });
export const useExam = (slug: string) => useQuery({ queryKey: qk.exam(slug), queryFn: () => api.getExam(slug) });
export function useStartExam() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (examId: string) => api.startExamAttempt(examId), onSuccess: (a) => { qc.setQueryData(qk.attempt(a.id), a); qc.invalidateQueries({ queryKey: ["exam"] }); qc.invalidateQueries({ queryKey: ["exams"] }); } });
}
export const useAttempt = (id: string) => useQuery({ queryKey: qk.attempt(id), queryFn: () => api.getExamAttempt(id), staleTime: Infinity });
export const useSaveExamAnswers = (id: string) => useMutation({ mutationFn: (b: SaveExamAnswersBody) => api.saveExamAnswers(id, b), retry: 3 });
export function useSubmitExam(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.submitExamAttempt(id),
    onSuccess: (a) => { qc.setQueryData(qk.attempt(id), a); for (const k of [["exam"], ["exams"], qk.home, qk.me, ["user-mission"], ["user-missions"]]) qc.invalidateQueries({ queryKey: k }); },
  });
}
export const useExamLeaderboard = (examId: string | undefined) =>
  useQuery({ queryKey: qk.leaderboard(examId ?? ""), queryFn: () => api.getExamLeaderboard(examId!, { limit: 50 }), enabled: !!examId });
export const useXpLeaderboard = (period: "week" | "all") => useQuery({ queryKey: qk.xpBoard(period), queryFn: () => api.getXpLeaderboard({ period, limit: 50 }) });

// Missions --------------------------------------------------------------------
export const useMissions = (q?: { track?: Track; duration?: number }) => useQuery({ queryKey: qk.missions(q), queryFn: () => api.getMissions(q) });
export const useMission = (slug: string) => useQuery({ queryKey: qk.mission(slug), queryFn: () => api.getMission(slug) });
export function useJoinMission() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.joinMission(id), onSuccess: () => { for (const k of [["missions"], ["mission"], ["user-missions"], qk.home]) qc.invalidateQueries({ queryKey: k }); } });
}
export const useActiveMissions = () => useQuery({ queryKey: qk.activeMissions, queryFn: api.getActiveMissions });
export const useUserMission = (id: string) => useQuery({ queryKey: qk.userMission(id), queryFn: () => api.getUserMission(id) });
export const useMissionToday = (id: string | undefined) => useQuery({ queryKey: qk.missionToday(id ?? ""), queryFn: () => api.getMissionToday(id!), enabled: !!id });
export function useAbandonMission() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.abandonMission(id), onSuccess: () => qc.invalidateQueries() });
}
export function useRestartMission() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.restartMission(id), onSuccess: () => qc.invalidateQueries() });
}

// Progress --------------------------------------------------------------------
export const useProgress = () => useQuery({ queryKey: qk.progress, queryFn: api.getProgress });
export const useBadges = () => useQuery({ queryKey: qk.badges, queryFn: api.getBadges });

// Certificates ------------------------------------------------------------------
export const useCertificates = () => useQuery({ queryKey: qk.certificates, queryFn: api.getCertificates });
export const useCertificate = (id: string) => useQuery({ queryKey: qk.certificate(id), queryFn: () => api.getCertificate(id) });
export const useShareLinks = (id: string, tone: ShareTone, enabled = true) =>
  useQuery({ queryKey: qk.shareLinks(id, tone), queryFn: () => api.getShareLinks(id, tone), enabled, placeholderData: keepPreviousData });
export function useLogShare(id: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: LogShareBody) => api.logShare(id, b), onSuccess: () => qc.invalidateQueries({ queryKey: qk.certificate(id) }) });
}
export function useUpdateCertificate(id: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: UpdateCertificateBody) => api.updateCertificate(id, b), onSuccess: (c) => { qc.setQueryData(qk.certificate(id), c); qc.invalidateQueries({ queryKey: qk.certificates }); } });
}
export const useVerify = (code: string, initialData?: VerifyResponse) =>
  useQuery({ queryKey: qk.verify(code), queryFn: () => api.verifyCertificate(code), initialData, staleTime: initialData ? 60_000 : 0 });

// Admin -----------------------------------------------------------------------
export const useAdminStats = () => useQuery({ queryKey: qk.admin("stats"), queryFn: api.admin.stats });
export const useAdminCategories = () => useQuery({ queryKey: qk.admin("categories"), queryFn: api.admin.categories });
export function useAdminSaveCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id?: string; body: AdminCategoryBody }) => (v.id ? api.admin.updateCategory(v.id, v.body) : api.admin.createCategory(v.body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "categories"] }),
  });
}
export const useAdminItems = (q: AdminListParams & { lang?: Lang; category?: string; difficulty?: Difficulty }) =>
  useQuery({ queryKey: qk.admin("items", q), queryFn: () => api.admin.items(q), placeholderData: keepPreviousData });
export const useAdminItem = (id: string | null) => useQuery({ queryKey: qk.admin("item", id), queryFn: () => api.admin.item(id!), enabled: !!id && id !== "new" });
export function useAdminSaveItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id?: string; body: AdminItemBody }) => (v.id ? api.admin.updateItem(v.id, v.body) : api.admin.createItem(v.body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}
export const useAdminImport = () => useMutation({ mutationFn: (b: AdminImportBody) => api.admin.importItems(b) });
export const useAdminQuestions = (q: AdminListParams & { type?: QuestionType; lang?: Lang; status?: ContentStatus }) =>
  useQuery({ queryKey: qk.admin("questions", q), queryFn: () => api.admin.questions(q), placeholderData: keepPreviousData });
export function useAdminUpdateQuestion() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { id: string; body: Partial<AdminQuestionBody> }) => api.admin.updateQuestion(v.id, v.body), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "questions"] }) });
}
export function useAdminGenerate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: GenerateQuestionsBody) => api.admin.generateQuestions(b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "questions"] });
      qc.invalidateQueries({ queryKey: ["admin", "items"] });
      qc.invalidateQueries({ queryKey: ["admin", "item"] });
    },
  });
}
export const useAdminExams = () => useQuery({ queryKey: qk.admin("exams"), queryFn: () => api.admin.exams() });
export function useAdminCreateExam() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: AdminExamBody) => api.admin.createExam(b), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "exams"] }) });
}
export const useAdminExam = (id: string) => useQuery({ queryKey: qk.admin("exam", id), queryFn: () => api.admin.exam(id) });
export function useAdminUpdateExam() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { id: string; body: Partial<AdminExamBody> }) => api.admin.updateExam(v.id, v.body), onSuccess: (e) => { qc.setQueryData(qk.admin("exam", e.id), e); qc.invalidateQueries({ queryKey: ["admin", "exams"] }); } });
}
export const useAdminMissions = () => useQuery({ queryKey: qk.admin("missions"), queryFn: () => api.admin.missions() });
export function useAdminCreateMission() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: AdminMissionBody) => api.admin.createMission(b), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "missions"] }) });
}
export const useAdminMission = (id: string) => useQuery({ queryKey: qk.admin("mission", id), queryFn: () => api.admin.mission(id) });
export function useAdminUpdateMission() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { id: string; body: Partial<AdminMissionBody> }) => api.admin.updateMission(v.id, v.body), onSuccess: (m) => { qc.setQueryData(qk.admin("mission", m.id), m); qc.invalidateQueries({ queryKey: ["admin", "missions"] }); } });
}
export const useAdminUsers = (q: { q?: string; role?: Role }) => useQuery({ queryKey: qk.admin("users", q), queryFn: () => api.admin.users(q), placeholderData: keepPreviousData });
export function useAdminUpdateUser() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { id: string; body: { role?: Role; name?: string } }) => api.admin.updateUser(v.id, v.body), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }) });
}
