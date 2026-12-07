/**
 * API types. The contract lives in @phrase/shared/api (zod schemas + inferred types, PLAN §7);
 * this file re-exports it and adds the few web-only shapes (Better Auth session, the Api interface).
 */
export type * from "@phrase/shared/api";
import type {
  ActiveMissionsResponse, AdminCategory, AdminCategoryBody, AdminExam, AdminExamBody, AdminImportBody, AdminImportResponse, AdminItem,
  AdminItemBody, AdminMission, AdminMissionBody, AdminQuestion, AdminQuestionBody, AdminStatsResponse, AdminUser,
  AnswerPracticeBody, AnswerPracticeResponse, BadgesResponse, BookmarkResponse, CategoriesResponse, CertificateListResponse,
  CertificateResponse, Difficulty, ExamAttemptResponse, ExamDetail, ExamListResponse, GenerateQuestionsBody,
  GenerateQuestionsResponse, HomeResponse, ItemDetail, ItemListQuery, ItemListResponse, Lang, LeaderboardResponse,
  LearnedResponse, LogShareBody, MeResponse, MissionDetail, MissionListResponse, MissionTodayResponse, Paginated,
  PracticeSessionResponse, PracticeSummary, ProgressResponse, Role, SaveExamAnswersBody, SaveExamAnswersResponse,
  ShareLinksResponse, ShareTone, StartPracticeBody, Track, UpdateCertificateBody, UpdateMeBody, UserMissionSummary,
  VerifyResponse, ContentStatus, QuestionType, Voice,
} from "@phrase/shared/api";

/** Better Auth session user (subset). */
export type SessionUser = { id: string; name: string | null; email: string; role: Role; image: string | null };

export type SignUpBody = {
  name: string; email: string; password: string;
  track?: Track; level?: Difficulty; dailyGoal?: number; uiLang?: Lang; voice?: Voice; timezone?: string; reminderEnabled?: boolean;
};

export type AdminListParams = { q?: string; status?: ContentStatus; cursor?: string; limit?: number };

/** One function per endpoint. Implemented by ./http (real API) and ./mock (in-memory). */
export interface Api {
  // Auth (Better Auth, /api/auth/*)
  getSession(): Promise<SessionUser | null>;
  signUp(b: SignUpBody): Promise<SessionUser>;
  signIn(b: { email: string; password: string }): Promise<SessionUser>;
  signOut(): Promise<void>;
  /** Google via Better Auth: returns the provider URL to redirect to. */
  signInSocial(provider: "google", callbackURL: string): Promise<{ url: string }>;
  requestPasswordReset(email: string, redirectTo: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<void>;

  // Me / Home
  getMe(): Promise<MeResponse>;
  updateMe(b: UpdateMeBody): Promise<MeResponse>;
  /** DELETE /me — removes the account; the session cookie dies with it. */
  deleteMe(): Promise<void>;
  getHome(): Promise<HomeResponse>;

  // Library
  getCategories(q?: { track?: Track }): Promise<CategoriesResponse>;
  getItems(q: Partial<ItemListQuery>): Promise<ItemListResponse>;
  getItem(slug: string): Promise<ItemDetail>;
  bookmarkItem(id: string, bookmarked?: boolean): Promise<BookmarkResponse>;
  markLearned(id: string, learned?: boolean): Promise<LearnedResponse>;

  // Practice
  startPractice(b: StartPracticeBody): Promise<PracticeSessionResponse>;
  getPracticeSession(id: string): Promise<PracticeSessionResponse>;
  answerPractice(id: string, b: AnswerPracticeBody): Promise<AnswerPracticeResponse>;
  finishPractice(id: string): Promise<PracticeSummary>;

  // Exams
  getExams(q?: { track?: Track; difficulty?: Difficulty }): Promise<ExamListResponse>;
  getExam(slug: string): Promise<ExamDetail>;
  startExamAttempt(examId: string): Promise<ExamAttemptResponse>;
  getExamAttempt(attemptId: string): Promise<ExamAttemptResponse>;
  saveExamAnswers(attemptId: string, b: SaveExamAnswersBody): Promise<SaveExamAnswersResponse>;
  submitExamAttempt(attemptId: string): Promise<ExamAttemptResponse>;
  getExamLeaderboard(examId: string, q?: { limit?: number }): Promise<LeaderboardResponse>;
  getXpLeaderboard(q?: { period?: "week" | "all"; limit?: number }): Promise<LeaderboardResponse>;

  // Missions
  getMissions(q?: { track?: Track; duration?: number }): Promise<MissionListResponse>;
  getMission(slug: string): Promise<MissionDetail>;
  joinMission(missionId: string): Promise<UserMissionSummary>;
  getActiveMissions(): Promise<ActiveMissionsResponse>;
  getUserMission(id: string): Promise<UserMissionSummary>;
  getMissionToday(id: string): Promise<MissionTodayResponse>;
  abandonMission(id: string): Promise<UserMissionSummary>;
  restartMission(id: string): Promise<UserMissionSummary>;

  // Progress
  getProgress(): Promise<ProgressResponse>;
  getBadges(): Promise<BadgesResponse>;

  // Certificates
  getCertificates(): Promise<CertificateListResponse>;
  getCertificate(id: string): Promise<CertificateResponse>;
  getShareLinks(id: string, tone?: ShareTone): Promise<ShareLinksResponse>;
  logShare(id: string, b: LogShareBody): Promise<{ id: string; shareCount: number }>;
  updateCertificate(id: string, b: UpdateCertificateBody): Promise<CertificateResponse>;
  verifyCertificate(code: string): Promise<VerifyResponse>;

  // Admin
  admin: {
    stats(): Promise<AdminStatsResponse>;
    categories(): Promise<{ items: AdminCategory[] }>;
    createCategory(b: AdminCategoryBody): Promise<AdminCategory>;
    updateCategory(id: string, b: Partial<AdminCategoryBody>): Promise<AdminCategory>;
    deleteCategory(id: string): Promise<void>;
    items(q?: AdminListParams & { lang?: Lang; category?: string; difficulty?: Difficulty }): Promise<Paginated<AdminItem>>;
    item(id: string): Promise<AdminItem>;
    createItem(b: AdminItemBody): Promise<AdminItem>;
    updateItem(id: string, b: Partial<AdminItemBody>): Promise<AdminItem>;
    deleteItem(id: string): Promise<void>;
    importItems(b: AdminImportBody): Promise<AdminImportResponse>;
    questions(q?: AdminListParams & { type?: QuestionType; lang?: Lang; difficulty?: Difficulty; itemId?: string }): Promise<Paginated<AdminQuestion>>;
    updateQuestion(id: string, b: Partial<AdminQuestionBody>): Promise<AdminQuestion>;
    generateQuestions(b: GenerateQuestionsBody): Promise<GenerateQuestionsResponse>;
    exams(q?: AdminListParams): Promise<Paginated<Omit<AdminExam, "questions"> & { questionCount: number }>>;
    exam(id: string): Promise<AdminExam>;
    createExam(b: AdminExamBody): Promise<AdminExam>;
    updateExam(id: string, b: Partial<AdminExamBody>): Promise<AdminExam>;
    missions(q?: AdminListParams): Promise<Paginated<Omit<AdminMission, "days"> & { dayCount: number }>>;
    mission(id: string): Promise<AdminMission>;
    createMission(b: AdminMissionBody): Promise<AdminMission>;
    updateMission(id: string, b: Partial<AdminMissionBody>): Promise<AdminMission>;
    users(q?: { q?: string; role?: Role; cursor?: string; limit?: number }): Promise<Paginated<AdminUser>>;
    updateUser(id: string, b: { role?: Role; name?: string }): Promise<AdminUser>;
  };
}
