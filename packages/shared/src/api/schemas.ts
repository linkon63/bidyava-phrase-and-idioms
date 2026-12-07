/**
 * API contract v1 — zod schemas + inferred types for every request and response in docs/PLAN.md §7.
 *
 * Conventions
 *  - Success → the JSON body itself. Error → `ErrorBody` with a proper HTTP status.
 *  - Lists that can grow are paginated: `{ items, nextCursor }` (pass `cursor=nextCursor` for the next page; null = end).
 *  - Timestamps are ISO-8601 strings (`2026-12-04T10:00:00.000Z`). Calendar dates are `YYYY-MM-DD` (user's time zone).
 *  - Bilingual content carries both `…En` and `…Bn`; the client picks by `uiLang`. Learning content is never translated.
 *  - Request schemas are what the server validates; response schemas are for client-side typing / optional parsing.
 */
import { z } from "zod";
import type { MessageKey } from "../copy";
import {
  AttemptStatus,
  ContentStatus,
  DayStatus,
  Difficulty,
  FlashRating,
  HintPolicy,
  ImportMode,
  ItemType,
  Lang,
  MasteryStatus,
  MissionStatus,
  Platform,
  PracticeLevel,
  PracticeMode,
  QuestionType,
  Role,
  ShareTarget,
  ShareTone,
  ShareTrack,
  TaskType,
  Track,
  Voice,
} from "./enums";

const Iso = z.string(); // ISO timestamp
const Day = z.string(); // YYYY-MM-DD
const Id = z.string().min(1);

// ---------------------------------------------------------------------------
// Envelope
// ---------------------------------------------------------------------------

export const ErrorCode = z.enum([
  "BAD_REQUEST",
  "VALIDATION",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "EXPIRED",
  "LIMIT_REACHED",
  "INTERNAL",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    /** key in packages/shared/copy/messages.json — show `say(messageKey, …)` in the user's voice */
    messageKey: z.string().optional() as z.ZodOptional<z.ZodType<MessageKey>>,
    /** vars for say(), e.g. { left: 3 } for auth.login_failed, { min: 15 } for auth.too_many_tries */
    vars: z.record(z.union([z.string(), z.number()])).optional(),
    /** zod issues for VALIDATION errors */
    issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});
export type ErrorBody = z.infer<typeof ErrorBody>;

export const paginated = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ items: z.array(item), nextCursor: z.string().nullable() });
export type Paginated<T> = { items: T[]; nextCursor: string | null };

export const OkResponse = z.object({ ok: z.literal(true) });
export type OkResponse = z.infer<typeof OkResponse>;

export const PageQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

/** level = ⌊√(xp/100)⌋ + 1 */
export const XpLevel = z.object({
  xp: z.number().int(),
  level: z.number().int(),
  /** xp where the current level started / the next one starts */
  levelStartXp: z.number().int(),
  nextLevelXp: z.number().int(),
  /** 0..1 progress inside the current level */
  progress: z.number(),
});
export type XpLevel = z.infer<typeof XpLevel>;

export const Streak = z.object({
  current: z.number().int(),
  longest: z.number().int(),
  /** today already counts (goal reached or a mission day completed) */
  todayCounted: z.boolean(),
  /** streak > 0, today not counted yet */
  atRisk: z.boolean(),
  lastActiveOn: Day.nullable(),
});
export type Streak = z.infer<typeof Streak>;

export const DailyGoal = z.object({
  date: Day,
  target: z.number().int(),
  answered: z.number().int(),
  correct: z.number().int(),
  remaining: z.number().int(),
  done: z.boolean(),
  xpToday: z.number().int(),
});
export type DailyGoal = z.infer<typeof DailyGoal>;

export const CategoryRef = z.object({ id: Id, slug: z.string(), nameEn: z.string(), nameBn: z.string(), icon: z.string().nullable() });
export type CategoryRef = z.infer<typeof CategoryRef>;

export const ItemProgressLite = z.object({
  status: MasteryStatus,
  bookmarked: z.boolean(),
  dueAt: Iso.nullable(),
});
export type ItemProgressLite = z.infer<typeof ItemProgressLite>;

/** Minimal item reference (equivalents, practice feedback, mission lists). */
export const ItemRef = z.object({
  id: Id,
  slug: z.string(),
  lang: Lang,
  text: z.string(),
  meaningEn: z.string(),
  meaningBn: z.string(),
});
export type ItemRef = z.infer<typeof ItemRef>;

export const ItemSummary = ItemRef.extend({
  type: ItemType,
  difficulty: Difficulty,
  category: CategoryRef.nullable(),
  /** null when the user never touched the item (or not signed in) */
  progress: ItemProgressLite.nullable(),
});
export type ItemSummary = z.infer<typeof ItemSummary>;

// ---------------------------------------------------------------------------
// Me
// ---------------------------------------------------------------------------

export const MeResponse = z.object({
  id: Id,
  name: z.string().nullable(),
  email: z.string().nullable(),
  image: z.string().nullable(),
  role: Role,
  /** learning track (Prisma: User.preferredTrack) */
  track: Track,
  /** content difficulty picked in onboarding (Prisma: User.level) — NOT the XP level, see `xp.level` */
  level: Difficulty,
  practiceLevel: PracticeLevel,
  dailyGoal: z.number().int(),
  uiLang: Lang,
  voice: Voice,
  timezone: z.string(),
  onboarded: z.boolean(),
  /** (+) daily reminder + notification prefs */
  reminderEnabled: z.boolean(),
  /** "HH:MM" in the user's time zone */
  reminderTime: z.string(),
  notifyStreak: z.boolean(),
  notifyMission: z.boolean(),
  notifyExam: z.boolean(),
  xp: XpLevel,
  streak: Streak,
  createdAt: Iso,
});
export type MeResponse = z.infer<typeof MeResponse>;

export const UpdateMeBody = z
  .object({
    name: z.string().trim().min(1).max(80),
    track: Track,
    level: Difficulty,
    practiceLevel: PracticeLevel,
    dailyGoal: z.number().int().min(1).max(100),
    uiLang: Lang,
    voice: Voice,
    /** IANA zone, e.g. "Asia/Dhaka" */
    timezone: z.string().min(1).max(64),
    onboarded: z.boolean(),
    image: z.string().url().nullable(),
    reminderEnabled: z.boolean(),
    reminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:MM"),
    notifyStreak: z.boolean(),
    notifyMission: z.boolean(),
    notifyExam: z.boolean(),
  })
  .partial();
export type UpdateMeBody = z.infer<typeof UpdateMeBody>;

export const PushTokenBody = z.object({ token: z.string().min(1), platform: Platform });
export type PushTokenBody = z.infer<typeof PushTokenBody>;

// ---------------------------------------------------------------------------
// Missions (shared pieces used by Home)
// ---------------------------------------------------------------------------

export const MissionRef = z.object({
  id: Id,
  slug: z.string(),
  titleEn: z.string(),
  titleBn: z.string(),
  durationDays: z.number().int(),
  track: Track,
  difficulty: Difficulty,
  graceDays: z.number().int(),
  xpReward: z.number().int(),
  coverImage: z.string().nullable(),
});
export type MissionRef = z.infer<typeof MissionRef>;

export const UserMissionDayLite = z.object({
  dayNumber: z.number().int(),
  status: DayStatus,
  /** local date the day unlocks */
  unlocksOn: Day,
  completedAt: Iso.nullable(),
  titleEn: z.string(),
  titleBn: z.string(),
});
export type UserMissionDayLite = z.infer<typeof UserMissionDayLite>;

/** Start a practice session for this task with exactly these values. */
export const TaskPracticeHint = z.object({
  mode: PracticeMode,
  track: Track,
  count: z.number().int(),
  userMissionTaskId: Id,
});

export const UserTask = z.object({
  /** UserMissionTask.id — pass as `userMissionTaskId` when starting practice */
  id: Id,
  missionTaskId: Id,
  type: TaskType,
  titleEn: z.string(),
  titleBn: z.string(),
  targetCount: z.number().int(),
  progress: z.number().int(),
  completed: z.boolean(),
  completedAt: Iso.nullable(),
  /** EXAM tasks */
  examId: Id.nullable(),
  examSlug: z.string().nullable(),
  /** non-EXAM tasks: how to start it */
  practice: TaskPracticeHint.nullable(),
});
export type UserTask = z.infer<typeof UserTask>;

export const TodaySummary = z.object({
  dayNumber: z.number().int(),
  status: DayStatus,
  titleEn: z.string(),
  titleBn: z.string(),
  /** true when this is a MISSED day being caught up */
  isCatchUp: z.boolean(),
  tasksDone: z.number().int(),
  tasksTotal: z.number().int(),
  tasks: z.array(UserTask),
});
export type TodaySummary = z.infer<typeof TodaySummary>;

export const UserMissionSummary = z.object({
  id: Id,
  mission: MissionRef,
  status: MissionStatus,
  currentDay: z.number().int(),
  missedDays: z.number().int(),
  /** graceDays − missedDays (never below 0) */
  graceLeft: z.number().int(),
  daysCompleted: z.number().int(),
  startedAt: Iso,
  completedAt: Iso.nullable(),
  days: z.array(UserMissionDayLite),
  /** day to play now (null when everything unlocked is done, or mission not ACTIVE) */
  today: TodaySummary.nullable(),
  /** next locked day and when it opens (00:00 in the user's time zone) */
  nextUnlock: z.object({ dayNumber: z.number().int(), unlocksAt: Iso }).nullable(),
  certificateId: Id.nullable(),
});
export type UserMissionSummary = z.infer<typeof UserMissionSummary>;

// ---------------------------------------------------------------------------
// Exams (shared pieces used by Home)
// ---------------------------------------------------------------------------

export const ExamSummary = z.object({
  id: Id,
  slug: z.string(),
  titleEn: z.string(),
  titleBn: z.string(),
  descriptionEn: z.string().nullable(),
  descriptionBn: z.string().nullable(),
  track: Track,
  difficulty: Difficulty,
  durationMin: z.number().int(),
  passPercent: z.number().int(),
  isFree: z.boolean(),
  maxAttempts: z.number().int().nullable(),
  questionCount: z.number().int(),
  totalMarks: z.number().int(),
  /** the current user's attempts */
  myAttempts: z.number().int(),
  myBest: z.object({ percentage: z.number(), passed: z.boolean(), score: z.number().int() }).nullable(),
  inProgressAttemptId: Id.nullable(),
  /** true when maxAttempts is reached */
  locked: z.boolean(),
  /** (+) weekly challenge: the hero card on the exam list */
  weekly: z.boolean(),
  /** (+) weekly: when this week's round closes (next Saturday 00:00, user's time zone); null otherwise */
  endsAt: Iso.nullable(),
  /** (+) distinct learners who attempted it */
  participants: z.number().int(),
});
export type ExamSummary = z.infer<typeof ExamSummary>;

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

export const HomeResponse = z.object({
  user: z.object({
    id: Id,
    name: z.string().nullable(),
    firstName: z.string().nullable(),
    image: z.string().nullable(),
    track: Track,
    uiLang: Lang,
    voice: Voice,
    timezone: z.string(),
    practiceLevel: PracticeLevel,
  }),
  xp: XpLevel,
  streak: Streak,
  goal: DailyGoal,
  /** items with dueAt ≤ now (review) */
  dueCount: z.number().int(),
  /** most recently active ACTIVE mission, with today's tasks */
  activeMission: UserMissionSummary.nullable(),
  suggestedExam: ExamSummary.nullable(),
  /** "Idiom of the day" (stable per user per day), with its cross-language equivalent */
  dailyItem: ItemSummary.extend({ equivalent: ItemRef.nullable() }).nullable(),
  unreadBadges: z.number().int(),
});
export type HomeResponse = z.infer<typeof HomeResponse>;

// ---------------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------------

export const Category = CategoryRef.extend({
  sortOrder: z.number().int(),
  /** published items in this category for the requested track */
  itemCount: z.number().int(),
  /** (+) the user's items here that left NEW (LEARNING / REVIEW / MASTERED); 0 when signed out */
  learnedCount: z.number().int(),
  /** (+) the user's MASTERED items here; 0 when signed out */
  masteredCount: z.number().int(),
});
export type Category = z.infer<typeof Category>;

export const CategoriesQuery = z.object({ track: Track.optional() });
export const CategoriesResponse = z.object({ items: z.array(Category) });
export type CategoriesResponse = z.infer<typeof CategoriesResponse>;

export const ItemListQuery = PageQuery.extend({
  /** default: the user's track */
  track: Track.optional(),
  /** category slug */
  category: z.string().optional(),
  difficulty: Difficulty.optional(),
  q: z.string().trim().max(100).optional(),
  /** "1" → only bookmarked */
  bookmarked: z.enum(["0", "1"]).optional(),
  status: MasteryStatus.optional(),
});
export type ItemListQuery = z.infer<typeof ItemListQuery>;

export const ItemListResponse = paginated(ItemSummary);
export type ItemListResponse = z.infer<typeof ItemListResponse>;

export const ItemExample = z.object({ id: Id, sentence: z.string(), translation: z.string().nullable() });
export type ItemExample = z.infer<typeof ItemExample>;

export const ItemDetail = ItemSummary.extend({
  pronunciation: z.string().nullable(),
  explanation: z.string().nullable(),
  origin: z.string().nullable(),
  audioUrl: z.string().nullable(),
  examples: z.array(ItemExample),
  equivalents: z.array(ItemRef.extend({ note: z.string().nullable() })),
  progressDetail: z
    .object({
      status: MasteryStatus,
      bookmarked: z.boolean(),
      dueAt: Iso.nullable(),
      intervalDays: z.number().int(),
      repetitions: z.number().int(),
      correctCount: z.number().int(),
      wrongCount: z.number().int(),
      lastReviewedAt: Iso.nullable(),
    })
    .nullable(),
});
export type ItemDetail = z.infer<typeof ItemDetail>;

/** omit `bookmarked` to toggle */
export const BookmarkBody = z.object({ bookmarked: z.boolean().optional() });
export type BookmarkBody = z.infer<typeof BookmarkBody>;
export const BookmarkResponse = z.object({ itemId: Id, bookmarked: z.boolean() });
export type BookmarkResponse = z.infer<typeof BookmarkResponse>;

/** learned=true (default) moves a NEW item into LEARNING and counts for "learn N" mission tasks; false resets to NEW */
export const LearnedBody = z.object({ learned: z.boolean().optional(), userMissionTaskId: Id.optional() });
export type LearnedBody = z.infer<typeof LearnedBody>;
export const LearnedResponse = z.object({ itemId: Id, status: MasteryStatus, missionTask: z.lazy(() => TaskProgress).nullable() });
export type LearnedResponse = z.infer<typeof LearnedResponse>;

// ---------------------------------------------------------------------------
// Practice
// ---------------------------------------------------------------------------

export const StartPracticeBody = z.object({
  mode: PracticeMode,
  /** default: the user's track (MISSION: the mission's track) */
  track: Track.optional(),
  /** FLASHCARD / QUIZ; ignored for REVIEW; MISSION uses the mission difficulty. Saved as User.practiceLevel */
  level: PracticeLevel.optional(),
  /** default: the user's dailyGoal (1..50) */
  count: z.number().int().min(1).max(50).optional(),
  /** optional category slug filter */
  category: z.string().optional(),
  /** required for MISSION; correct answers add to this task's progress */
  userMissionTaskId: Id.optional(),
});
export type StartPracticeBody = z.infer<typeof StartPracticeBody>;

export const OptionPublic = z.object({ id: Id, text: z.string() });
export type OptionPublic = z.infer<typeof OptionPublic>;

/** A question as the learner sees it — never contains the answer (except flashcards, which show the card back). */
export const QuestionPublic = z.object({
  id: Id,
  type: QuestionType,
  lang: Lang,
  /** instruction line ("এর মানে কী?", "Fill in the blank") */
  instructionEn: z.string(),
  instructionBn: z.string(),
  /** idiom / meaning / sentence with "_____" / statement / (MATCH) generic text */
  prompt: z.string(),
  /** MCQ_* / TRUE_FALSE / FILL_BLANK word-bank chips. Empty for MATCH. */
  options: z.array(OptionPublic),
  /** MATCH only: tap a left option, then its right option */
  match: z.object({ left: z.array(OptionPublic), right: z.array(OptionPublic) }).nullable(),
  /** Bangla hint (meaningBn); null when the level's hint policy says NEVER */
  hint: z.string().nullable(),
  /** exams: marks for this question */
  marks: z.number().int().optional(),
});
export type QuestionPublic = z.infer<typeof QuestionPublic>;

export const PracticeQuestion = QuestionPublic.extend({
  itemId: Id.nullable(),
  /** FLASHCARD mode only: the full card (front = text, back = meanings + example) */
  card: z
    .object({
      item: ItemRef.extend({ type: ItemType, difficulty: Difficulty }),
      example: ItemExample.nullable(),
      equivalent: ItemRef.nullable(),
    })
    .nullable(),
});
export type PracticeQuestion = z.infer<typeof PracticeQuestion>;

export const PracticeSessionResponse = z.object({
  sessionId: Id,
  mode: PracticeMode,
  track: Track,
  level: PracticeLevel.nullable(),
  /** active concrete level for AUTO sessions (EASY | MEDIUM | HARD) */
  currentLevel: PracticeLevel.nullable().optional(),
  hintPolicy: HintPolicy,
  /** seconds per question (HARD = 20), null = no timer */
  timeLimitSec: z.number().int().nullable(),
  xpPerCorrect: z.number().int(),
  /** total planned questions (useful when AUTO serves 1 question at a time) */
  totalQuestions: z.number().int().optional(),
  userMissionTaskId: Id.nullable(),
  startedAt: Iso,
  questions: z.array(PracticeQuestion),
  /** answers already given (when resuming with GET) */
  answeredQuestionIds: z.array(Id),
});
export type PracticeSessionResponse = z.infer<typeof PracticeSessionResponse>;

export const MatchPair = z.object({ leftId: Id, rightId: Id });
export type MatchPair = z.infer<typeof MatchPair>;

export const AnswerPracticeBody = z.object({
  questionId: Id,
  /** MCQ_* / TRUE_FALSE / FILL_BLANK chip */
  selectedOptionId: Id.optional(),
  /** FILL_BLANK typed text (normalised match) */
  answerText: z.string().max(300).optional(),
  /** MATCH */
  matches: z.array(MatchPair).max(10).optional(),
  /** FLASHCARD self-rating */
  rating: FlashRating.optional(),
  timeMs: z.number().int().min(0).max(3_600_000).optional(),
});
export type AnswerPracticeBody = z.infer<typeof AnswerPracticeBody>;

export const TaskProgress = z.object({
  id: Id,
  type: TaskType,
  progress: z.number().int(),
  targetCount: z.number().int(),
  completed: z.boolean(),
  /** set when this answer finished the whole mission day */
  dayCompleted: z.boolean(),
  missionCompleted: z.boolean(),
  certificateId: Id.nullable(),
});
export type TaskProgress = z.infer<typeof TaskProgress>;

export const SrsState = z.object({
  status: MasteryStatus,
  intervalDays: z.number().int(),
  easeFactor: z.number(),
  repetitions: z.number().int(),
  dueAt: Iso,
});
export type SrsState = z.infer<typeof SrsState>;

export const AnswerPracticeResponse = z.object({
  questionId: Id,
  isCorrect: z.boolean(),
  /** MCQ_* / TRUE_FALSE / FILL_BLANK chip */
  correctOptionId: Id.nullable(),
  /** human-readable right answer (option text or FILL_BLANK answer) */
  correctAnswer: z.string().nullable(),
  correctMatches: z.array(MatchPair).nullable(),
  explanation: z.string().nullable(),
  hint: z.string().nullable(),
  item: ItemRef.nullable(),
  srs: SrsState.nullable(),
  xpEarned: z.number().int(),
  session: z.object({ answered: z.number().int(), correct: z.number().int(), total: z.number().int(), xpEarned: z.number().int() }),
  goal: DailyGoal,
  missionTask: TaskProgress.nullable(),
  /** AUTO sessions: next adaptive question and its active level settings */
  nextQuestion: PracticeQuestion.nullable().optional(),
  currentLevel: PracticeLevel.nullable().optional(),
  hintPolicy: HintPolicy.optional(),
  timeLimitSec: z.number().int().nullable().optional(),
  xpPerCorrect: z.number().int().optional(),
});
export type AnswerPracticeResponse = z.infer<typeof AnswerPracticeResponse>;

export const PracticeSummary = z.object({
  sessionId: Id,
  mode: PracticeMode,
  track: Track,
  level: PracticeLevel.nullable(),
  total: z.number().int(),
  answered: z.number().int(),
  correct: z.number().int(),
  /** 0..100 */
  accuracy: z.number().int(),
  /** answers + finish bonus (+ streak bonus) */
  xpEarned: z.number().int(),
  finishBonusXp: z.number().int(),
  streakBonusXp: z.number().int(),
  /** items that became MASTERED in this session */
  masteredCount: z.number().int(),
  durationSec: z.number().int(),
  items: z.array(
    z.object({
      item: ItemRef,
      isCorrect: z.boolean(),
      status: MasteryStatus,
      intervalDays: z.number().int(),
      dueAt: Iso,
    }),
  ),
  streak: Streak.extend({ extendedToday: z.boolean() }),
  goal: DailyGoal,
  xp: XpLevel,
  leveledUp: z.boolean(),
  missionTask: TaskProgress.nullable(),
});
export type PracticeSummary = z.infer<typeof PracticeSummary>;

// ---------------------------------------------------------------------------
// Exams
// ---------------------------------------------------------------------------

export const ExamListQuery = z.object({ track: Track.optional(), difficulty: Difficulty.optional() });
export const ExamListResponse = z.object({ items: z.array(ExamSummary) });
export type ExamListResponse = z.infer<typeof ExamListResponse>;

export const AttemptLite = z.object({
  id: Id,
  status: AttemptStatus,
  startedAt: Iso,
  submittedAt: Iso.nullable(),
  score: z.number().int(),
  totalMarks: z.number().int(),
  percentage: z.number().nullable(),
  passed: z.boolean().nullable(),
  xpEarned: z.number().int(),
});
export type AttemptLite = z.infer<typeof AttemptLite>;

export const ExamDetail = ExamSummary.extend({
  /** question count per type, for the detail screen */
  typeBreakdown: z.array(z.object({ type: QuestionType, count: z.number().int() })),
  attempts: z.array(AttemptLite),
});
export type ExamDetail = z.infer<typeof ExamDetail>;

export const ExamAnswerInput = z.object({
  questionId: Id,
  selectedOptionId: Id.nullable().optional(),
  answerText: z.string().max(300).nullable().optional(),
  matches: z.array(MatchPair).max(10).optional(),
});
export type ExamAnswerInput = z.infer<typeof ExamAnswerInput>;

export const SaveExamAnswersBody = z.object({ answers: z.array(ExamAnswerInput).min(1).max(200) });
export type SaveExamAnswersBody = z.infer<typeof SaveExamAnswersBody>;
export const SaveExamAnswersResponse = z.object({ saved: z.number().int(), answeredCount: z.number().int(), remainingSec: z.number().int() });
export type SaveExamAnswersResponse = z.infer<typeof SaveExamAnswersResponse>;

export const ExamReview = z.object({
  isCorrect: z.boolean(),
  marksAwarded: z.number().int(),
  correctOptionId: Id.nullable(),
  correctAnswer: z.string().nullable(),
  correctMatches: z.array(MatchPair).nullable(),
  explanation: z.string().nullable(),
  item: ItemRef.nullable(),
});

export const ExamAttemptQuestion = QuestionPublic.extend({
  difficulty: Difficulty,
  /** what the learner saved */
  answer: ExamAnswerInput.omit({ questionId: true }).nullable(),
  /** only after grading */
  review: ExamReview.nullable(),
});
export type ExamAttemptQuestion = z.infer<typeof ExamAttemptQuestion>;

/**
 * One shape for start (POST /exams/:id/attempts), GET /exam-attempts/:id and submit.
 * IN_PROGRESS → `review` null, `result` null. SUBMITTED / EXPIRED → graded.
 */
export const ExamAttemptResponse = z.object({
  id: Id,
  exam: z.object({
    id: Id,
    slug: z.string(),
    titleEn: z.string(),
    titleBn: z.string(),
    track: Track,
    difficulty: Difficulty,
    durationMin: z.number().int(),
    passPercent: z.number().int(),
  }),
  status: AttemptStatus,
  /** 1-based attempt number for this user + exam */
  attemptNumber: z.number().int(),
  resumed: z.boolean(),
  startedAt: Iso,
  expiresAt: Iso,
  submittedAt: Iso.nullable(),
  /** server clock, to sync the client timer */
  serverNow: Iso,
  remainingSec: z.number().int(),
  questions: z.array(ExamAttemptQuestion),
  result: z
    .object({
      score: z.number().int(),
      totalMarks: z.number().int(),
      percentage: z.number(),
      passed: z.boolean(),
      xpEarned: z.number().int(),
      correctCount: z.number().int(),
      durationSec: z.number().int(),
      byDifficulty: z.array(z.object({ difficulty: Difficulty, correct: z.number().int(), total: z.number().int() })),
      rank: z.object({ position: z.number().int(), of: z.number().int(), percentile: z.number().int() }).nullable(),
      firstPass: z.boolean(),
      missionTask: TaskProgress.nullable(),
    })
    .nullable(),
});
export type ExamAttemptResponse = z.infer<typeof ExamAttemptResponse>;

export const LeaderboardEntry = z.object({
  rank: z.number().int(),
  userId: Id,
  /** first name + initial ("Rahim U.") */
  name: z.string(),
  image: z.string().nullable(),
  /** exam: best score; XP board: xp */
  score: z.number(),
  totalMarks: z.number().int().nullable(),
  percentage: z.number().nullable(),
  timeSec: z.number().int().nullable(),
  isMe: z.boolean(),
});
export type LeaderboardEntry = z.infer<typeof LeaderboardEntry>;

export const LeaderboardQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).optional() });
export const LeaderboardResponse = z.object({
  items: z.array(LeaderboardEntry),
  me: LeaderboardEntry.nullable(),
  total: z.number().int(),
});
export type LeaderboardResponse = z.infer<typeof LeaderboardResponse>;

/** (addition) XP leaderboard for the Leaderboard screen tabs */
export const XpLeaderboardQuery = z.object({
  period: z.enum(["week", "all"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

// ---------------------------------------------------------------------------
// Missions
// ---------------------------------------------------------------------------

export const BadgeRef = z.object({ id: Id, code: z.string(), nameEn: z.string(), nameBn: z.string(), icon: z.string() });
export type BadgeRef = z.infer<typeof BadgeRef>;

export const MissionListQuery = z.object({ track: Track.optional(), duration: z.coerce.number().int().optional() });

export const MissionSummary = MissionRef.extend({
  descriptionEn: z.string().nullable(),
  descriptionBn: z.string().nullable(),
  badge: BadgeRef.nullable(),
  /** distinct items across all LEARN tasks */
  itemCount: z.number().int(),
  joinedCount: z.number().int(),
  /** 0..100 */
  completionRate: z.number().int(),
  /** the user's latest run of this mission */
  myRun: z.object({ userMissionId: Id, status: MissionStatus, currentDay: z.number().int() }).nullable(),
});
export type MissionSummary = z.infer<typeof MissionSummary>;
export const MissionListResponse = z.object({ items: z.array(MissionSummary) });
export type MissionListResponse = z.infer<typeof MissionListResponse>;

export const MissionTaskTemplate = z.object({
  id: Id,
  type: TaskType,
  titleEn: z.string(),
  titleBn: z.string(),
  targetCount: z.number().int(),
  examId: Id.nullable(),
  examSlug: z.string().nullable(),
  sortOrder: z.number().int(),
});
export const MissionDetail = MissionSummary.extend({
  days: z.array(
    z.object({
      dayNumber: z.number().int(),
      titleEn: z.string(),
      titleBn: z.string(),
      xpReward: z.number().int(),
      tasks: z.array(MissionTaskTemplate),
    }),
  ),
});
export type MissionDetail = z.infer<typeof MissionDetail>;

export const ActiveMissionsResponse = z.object({ items: z.array(UserMissionSummary) });
export type ActiveMissionsResponse = z.infer<typeof ActiveMissionsResponse>;

export const MissionTodayResponse = z.object({
  userMission: UserMissionSummary,
  /** the day to play (same as userMission.today), null when nothing is playable right now */
  day: TodaySummary.nullable(),
  /** items of the day's LEARN task (or the day's practice pool) */
  items: z.array(ItemSummary),
  dayXp: z.number().int(),
});
export type MissionTodayResponse = z.infer<typeof MissionTodayResponse>;

export const JoinMissionResponse = UserMissionSummary;
export type JoinMissionResponse = z.infer<typeof JoinMissionResponse>;

// ---------------------------------------------------------------------------
// Progress & badges
// ---------------------------------------------------------------------------

export const HeatmapDay = z.object({
  date: Day,
  xp: z.number().int(),
  questions: z.number().int(),
  /** 0 (none) .. 4 (≥ 2× daily goal) */
  intensity: z.number().int(),
});

export const ProgressResponse = z.object({
  xp: XpLevel,
  streak: Streak,
  goal: DailyGoal,
  totals: z.object({
    itemsSeen: z.number().int(),
    learning: z.number().int(),
    review: z.number().int(),
    mastered: z.number().int(),
    bookmarked: z.number().int(),
    dueNow: z.number().int(),
    questionsAnswered: z.number().int(),
    accuracy: z.number().int(),
    practiceSessions: z.number().int(),
    examsTaken: z.number().int(),
    examsPassed: z.number().int(),
    missionsCompleted: z.number().int(),
    certificates: z.number().int(),
    activeDays: z.number().int(),
  }),
  /** last 105 days (15 weeks), oldest first */
  heatmap: z.array(HeatmapDay),
  badges: z.object({ earned: z.number().int(), total: z.number().int(), recent: z.array(BadgeRef) }),
  memberSince: Iso,
});
export type ProgressResponse = z.infer<typeof ProgressResponse>;

export const BadgeItem = BadgeRef.extend({
  descriptionEn: z.string().nullable(),
  descriptionBn: z.string().nullable(),
  earned: z.boolean(),
  earnedAt: Iso.nullable(),
});
export type BadgeItem = z.infer<typeof BadgeItem>;
export const BadgesResponse = z.object({ items: z.array(BadgeItem), earned: z.number().int(), total: z.number().int() });
export type BadgesResponse = z.infer<typeof BadgesResponse>;

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------

export const CertificateStats = z.object({
  items: z.number().int(),
  /** final exam % (0..100), or practice accuracy if the mission had no exam */
  accuracy: z.number().int(),
  daysDone: z.number().int(),
  daysTotal: z.number().int(),
  finalScore: z.number().int().nullable(),
  finalTotal: z.number().int().nullable(),
  difficulty: Difficulty.optional(),
});
export type CertificateStats = z.infer<typeof CertificateStats>;

export const CertificateResponse = z.object({
  id: Id,
  code: z.string(),
  holderName: z.string(),
  missionTitle: z.string(),
  track: Track,
  shareTrack: ShareTrack,
  stats: CertificateStats,
  isPublic: z.boolean(),
  views: z.number().int(),
  revokedAt: Iso.nullable(),
  revokeReason: z.string().nullable(),
  issuedAt: Iso,
  /** https://phraseidioms.app/v/{code} */
  verifyUrl: z.string(),
  pdfUrl: z.string().nullable(),
  imageUrl: z.string().nullable(),
  userMissionId: Id,
  missionSlug: z.string().nullable(),
  shareCount: z.number().int(),
});
export type CertificateResponse = z.infer<typeof CertificateResponse>;
export const CertificateListResponse = z.object({ items: z.array(CertificateResponse) });
export type CertificateListResponse = z.infer<typeof CertificateListResponse>;

export const ShareLinksQuery = z.object({ tone: ShareTone.optional() });
export const ShareLinksResponse = z.object({
  tone: ShareTone,
  tones: z.array(z.object({ id: ShareTone, label: z.string() })),
  caption: z.string(),
  url: z.string(),
  linkedinPost: z.string(),
  linkedinUrlOnly: z.string(),
  linkedinAddToProfile: z.string(),
  facebook: z.string(),
  og: z.object({ title: z.string(), description: z.string(), badge: z.string() }),
});
export type ShareLinksResponse = z.infer<typeof ShareLinksResponse>;

export const LogShareBody = z.object({ target: ShareTarget, tone: z.union([ShareTone, z.literal("edited")]).optional() });
export type LogShareBody = z.infer<typeof LogShareBody>;
export const LogShareResponse = z.object({ id: Id, shareCount: z.number().int() });

/** holderName may be corrected until the certificate is first shared (addition to §7) */
export const UpdateCertificateBody = z
  .object({ isPublic: z.boolean(), holderName: z.string().trim().min(2).max(80) })
  .partial()
  .refine((b) => b.isPublic !== undefined || b.holderName !== undefined, { message: "nothing to update" });
export type UpdateCertificateBody = z.infer<typeof UpdateCertificateBody>;

const VerifyCore = z.object({ code: z.string(), missionTitle: z.string(), issuedAt: Iso });
/**
 * GET /certificates/verify/:code (public). HTTP 200 for valid/private/revoked, 404 for not_found.
 * The not_found body also carries the standard `error` envelope.
 */
export const VerifyResponse = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("valid"),
    certificate: VerifyCore.extend({
      holderName: z.string(),
      track: Track,
      shareTrack: ShareTrack,
      stats: CertificateStats,
      views: z.number().int(),
      verifyUrl: z.string(),
      pdfUrl: z.string().nullable(),
      imageUrl: z.string().nullable(),
      og: z.object({ title: z.string(), description: z.string(), badge: z.string() }),
      /** (+) English category names of the mission's items ("Body & health", …) */
      coveredTopics: z.array(z.string()),
      /** (+) when the holder joined Bidyava: Phrases and Idioms */
      memberSince: Iso,
    }),
  }),
  z.object({ state: z.literal("private"), certificate: VerifyCore }),
  z.object({
    state: z.literal("revoked"),
    certificate: VerifyCore.extend({ revokedAt: Iso, revokeReason: z.string().nullable() }),
  }),
  z.object({
    state: z.literal("not_found"),
    code: z.string(),
    messageKey: z.literal("certificate.not_found"),
    error: ErrorBody.shape.error.optional(),
  }),
]);
export type VerifyResponse = z.infer<typeof VerifyResponse>;
export type VerifyState = VerifyResponse["state"];

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export const AdminListQuery = PageQuery.extend({
  q: z.string().trim().max(100).optional(),
  status: ContentStatus.optional(),
});

// Categories
export const AdminCategory = z.object({
  id: Id,
  slug: z.string(),
  nameEn: z.string(),
  nameBn: z.string(),
  icon: z.string().nullable(),
  sortOrder: z.number().int(),
  itemCount: z.number().int(),
});
export type AdminCategory = z.infer<typeof AdminCategory>;
export const AdminCategoryBody = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(80),
  nameEn: z.string().min(1).max(120),
  nameBn: z.string().min(1).max(120),
  icon: z.string().max(40).nullable().optional(),
  sortOrder: z.number().int().optional(),
});
export type AdminCategoryBody = z.infer<typeof AdminCategoryBody>;
export const AdminCategoryPatch = AdminCategoryBody.partial();
export const AdminCategoryList = z.object({ items: z.array(AdminCategory) });

// Items
export const AdminItemQuery = AdminListQuery.extend({
  lang: Lang.optional(),
  category: z.string().optional(),
  difficulty: Difficulty.optional(),
});
export const AdminItemExampleInput = z.object({ sentence: z.string().min(1), translation: z.string().nullable().optional() });
export const AdminItemBody = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(120).optional(),
  type: ItemType,
  lang: Lang,
  text: z.string().min(1).max(200),
  pronunciation: z.string().max(200).nullable().optional(),
  meaningEn: z.string().min(1).max(500),
  meaningBn: z.string().min(1).max(500),
  explanation: z.string().max(2000).nullable().optional(),
  origin: z.string().max(2000).nullable().optional(),
  difficulty: Difficulty.optional(),
  audioUrl: z.string().nullable().optional(),
  categoryId: Id.nullable().optional(),
  status: ContentStatus.optional(),
  examples: z.array(AdminItemExampleInput).max(10).optional(),
  /** ids of cross-language equivalents (stored both ways) */
  equivalentIds: z.array(Id).max(10).optional(),
});
export type AdminItemBody = z.infer<typeof AdminItemBody>;
export const AdminItemPatch = AdminItemBody.partial();
export type AdminItemPatch = z.infer<typeof AdminItemPatch>;
export const AdminItem = ItemDetail.omit({ progress: true, progressDetail: true }).extend({
  status: ContentStatus,
  categoryId: Id.nullable(),
  questionCount: z.number().int(),
  createdAt: Iso,
  updatedAt: Iso,
});
export type AdminItem = z.infer<typeof AdminItem>;
export const AdminItemList = paginated(AdminItem);

/**
 * CSV import. Send either JSON `{ csv: "<text>", mode?, publish?: boolean, dryRun?: boolean, rowOffset?: number }`
 * or multipart form-data with a `file` field. Header row (order free):
 *   idiom (or text),lang,type,meaning_en,meaning_bn,difficulty,category,example,example_translation,explanation,origin,pronunciation,status
 * Rows match existing idioms by normalized `idiom` text.
 */
export const AdminImportBody = z.object({
  csv: z.string().min(1),
  mode: ImportMode.optional(),
  publish: z.boolean().optional(),
  dryRun: z.boolean().optional(),
  rowOffset: z.number().int().min(0).optional(),
});
export type AdminImportBody = z.infer<typeof AdminImportBody>;

export const AdminImportRowError = z.object({
  row: z.number().int(),
  idiom: z.string().optional(),
  field: z.string().optional(),
  message: z.string(),
});
export type AdminImportRowError = z.infer<typeof AdminImportRowError>;

export const AdminImportResponse = z.object({
  total: z.number().int(),
  inserted: z.number().int(),
  created: z.number().int(),
  updated: z.number().int(),
  skipped: z.number().int(),
  failed: z.number().int(),
  dryRun: z.boolean(),
  mode: ImportMode,
  errors: z.array(AdminImportRowError),
});
export type AdminImportResponse = z.infer<typeof AdminImportResponse>;

// Questions
export const AdminQuestionQuery = AdminListQuery.extend({
  itemId: Id.optional(),
  type: QuestionType.optional(),
  lang: Lang.optional(),
  difficulty: Difficulty.optional(),
});
export const AdminOptionInput = z.object({
  text: z.string().min(1).max(500),
  isCorrect: z.boolean().optional(),
  matchKey: z.string().max(20).nullable().optional(),
  sortOrder: z.number().int().optional(),
});
export const AdminQuestionBody = z.object({
  itemId: Id.nullable().optional(),
  type: QuestionType,
  lang: Lang,
  prompt: z.string().min(1).max(2000),
  correctAnswer: z.string().max(300).nullable().optional(),
  explanation: z.string().max(2000).nullable().optional(),
  difficulty: Difficulty.optional(),
  status: ContentStatus.optional(),
  /** MATCH: left options sortOrder 0..n−1, right options sortOrder 100+, pairs share matchKey */
  options: z.array(AdminOptionInput).max(12).optional(),
});
export type AdminQuestionBody = z.infer<typeof AdminQuestionBody>;
export const AdminQuestionPatch = AdminQuestionBody.partial();
export const AdminQuestion = z.object({
  id: Id,
  itemId: Id.nullable(),
  item: ItemRef.nullable(),
  type: QuestionType,
  lang: Lang,
  prompt: z.string(),
  correctAnswer: z.string().nullable(),
  explanation: z.string().nullable(),
  difficulty: Difficulty,
  status: ContentStatus,
  createdAt: Iso,
  options: z.array(
    z.object({ id: Id, text: z.string(), isCorrect: z.boolean(), matchKey: z.string().nullable(), sortOrder: z.number().int() }),
  ),
});
export type AdminQuestion = z.infer<typeof AdminQuestion>;
export const AdminQuestionList = paginated(AdminQuestion);

export const GenerateQuestionsBody = z.object({
  /** default: every item matching the filters */
  itemIds: z.array(Id).max(500).optional(),
  lang: Lang.optional(),
  categoryId: Id.optional(),
  types: z.array(QuestionType).optional(),
  /** default DRAFT (an editor reviews before publishing) */
  status: ContentStatus.optional(),
  /** skip item+type pairs that already have a question (default true) */
  skipExisting: z.boolean().optional(),
});
export type GenerateQuestionsBody = z.infer<typeof GenerateQuestionsBody>;
export const GenerateQuestionsResponse = z.object({
  created: z.number().int(),
  skipped: z.number().int(),
  byType: z.record(z.number().int()),
  questions: z.array(AdminQuestion),
});
export type GenerateQuestionsResponse = z.infer<typeof GenerateQuestionsResponse>;

// Exams
export const AdminExamQuestionInput = z.object({ questionId: Id, marks: z.number().int().min(1).max(10).optional() });
export const AdminExamBody = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(120),
  titleEn: z.string().min(1).max(200),
  titleBn: z.string().min(1).max(200),
  descriptionEn: z.string().max(2000).nullable().optional(),
  descriptionBn: z.string().max(2000).nullable().optional(),
  track: Track,
  difficulty: Difficulty.optional(),
  durationMin: z.number().int().min(1).max(300).optional(),
  passPercent: z.number().int().min(1).max(100).optional(),
  isFree: z.boolean().optional(),
  shuffleQuestions: z.boolean().optional(),
  maxAttempts: z.number().int().min(1).nullable().optional(),
  /** (+) weekly challenge */
  isWeekly: z.boolean().optional(),
  status: ContentStatus.optional(),
  /** replaces the question list, in order */
  questions: z.array(AdminExamQuestionInput).max(200).optional(),
});
export type AdminExamBody = z.infer<typeof AdminExamBody>;
export const AdminExamPatch = AdminExamBody.partial();
export const AdminExam = z.object({
  id: Id,
  slug: z.string(),
  titleEn: z.string(),
  titleBn: z.string(),
  descriptionEn: z.string().nullable(),
  descriptionBn: z.string().nullable(),
  track: Track,
  difficulty: Difficulty,
  durationMin: z.number().int(),
  passPercent: z.number().int(),
  isFree: z.boolean(),
  shuffleQuestions: z.boolean(),
  maxAttempts: z.number().int().nullable(),
  isWeekly: z.boolean(),
  status: ContentStatus,
  publishedAt: Iso.nullable(),
  createdAt: Iso,
  attemptCount: z.number().int(),
  questions: z.array(z.object({ questionId: Id, sortOrder: z.number().int(), marks: z.number().int(), question: AdminQuestion.optional() })),
});
export type AdminExam = z.infer<typeof AdminExam>;
export const AdminExamList = paginated(AdminExam.omit({ questions: true }).extend({ questionCount: z.number().int() }));

// Missions
export const AdminMissionTaskInput = z.object({
  type: TaskType,
  titleEn: z.string().min(1).max(200),
  titleBn: z.string().min(1).max(200),
  targetCount: z.number().int().min(1).max(500).optional(),
  examId: Id.nullable().optional(),
  itemIds: z.array(Id).max(100).optional(),
});
export const AdminMissionDayInput = z.object({
  dayNumber: z.number().int().min(1),
  titleEn: z.string().min(1).max(200),
  titleBn: z.string().min(1).max(200),
  xpReward: z.number().int().min(0).optional(),
  tasks: z.array(AdminMissionTaskInput).max(10),
});
export const AdminMissionBody = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(120),
  titleEn: z.string().min(1).max(200),
  titleBn: z.string().min(1).max(200),
  descriptionEn: z.string().max(2000).nullable().optional(),
  descriptionBn: z.string().max(2000).nullable().optional(),
  durationDays: z.number().int().min(1).max(60),
  track: Track,
  difficulty: Difficulty.optional(),
  graceDays: z.number().int().min(0).max(10).optional(),
  xpReward: z.number().int().min(0).optional(),
  coverImage: z.string().nullable().optional(),
  badgeId: Id.nullable().optional(),
  status: ContentStatus.optional(),
  /** replaces all days/tasks (running user missions keep their own copies) */
  days: z.array(AdminMissionDayInput).max(60).optional(),
});
export type AdminMissionBody = z.infer<typeof AdminMissionBody>;
export const AdminMissionPatch = AdminMissionBody.partial();
export const AdminMission = MissionRef.extend({
  descriptionEn: z.string().nullable(),
  descriptionBn: z.string().nullable(),
  badgeId: Id.nullable(),
  status: ContentStatus,
  createdAt: Iso,
  runs: z.object({ active: z.number().int(), completed: z.number().int(), failed: z.number().int(), total: z.number().int() }),
  days: z.array(
    z.object({
      id: Id,
      dayNumber: z.number().int(),
      titleEn: z.string(),
      titleBn: z.string(),
      xpReward: z.number().int(),
      tasks: z.array(MissionTaskTemplate.extend({ itemIds: z.array(Id) })),
    }),
  ),
});
export type AdminMission = z.infer<typeof AdminMission>;
export const AdminMissionList = paginated(AdminMission.omit({ days: true }).extend({ dayCount: z.number().int() }));

// Users
export const AdminUserQuery = PageQuery.extend({ q: z.string().trim().max(100).optional(), role: Role.optional() });
export const AdminUser = z.object({
  id: Id,
  name: z.string().nullable(),
  email: z.string().nullable(),
  image: z.string().nullable(),
  role: Role,
  track: Track,
  xp: z.number().int(),
  level: z.number().int(),
  currentStreak: z.number().int(),
  lastActiveOn: Day.nullable(),
  onboarded: z.boolean(),
  createdAt: Iso,
  counts: z.object({ attempts: z.number().int(), missions: z.number().int(), certificates: z.number().int() }),
});
export type AdminUser = z.infer<typeof AdminUser>;
export const AdminUserList = paginated(AdminUser);
/** role changes need ADMIN */
export const AdminUserPatch = z.object({ role: Role, name: z.string().min(1).max(80) }).partial();

// Certificates (revoke)
export const AdminCertificatePatch = z.object({
  revoked: z.boolean(),
  revokeReason: z.string().max(500).nullable().optional(),
});

// Badges
export const AdminBadgeBody = z.object({
  code: z.string().regex(/^[A-Z0-9_]+$/).max(60),
  nameEn: z.string().min(1).max(120),
  nameBn: z.string().min(1).max(120),
  descriptionEn: z.string().max(500).nullable().optional(),
  descriptionBn: z.string().max(500).nullable().optional(),
  icon: z.string().min(1).max(40),
  criteria: z.record(z.unknown()).nullable().optional(),
});
export const AdminBadgePatch = AdminBadgeBody.partial();
export const AdminBadge = BadgeRef.extend({
  descriptionEn: z.string().nullable(),
  descriptionBn: z.string().nullable(),
  criteria: z.unknown().nullable(),
  earnedCount: z.number().int(),
});
export const AdminBadgeList = z.object({ items: z.array(AdminBadge) });

// Dashboard
export const AdminStatsResponse = z.object({
  users: z.object({ total: z.number().int(), newLast7d: z.number().int(), activeToday: z.number().int(), activeLast7d: z.number().int() }),
  byTrack: z.array(z.object({ track: Track, count: z.number().int() })),
  content: z.object({
    items: z.number().int(),
    publishedItems: z.number().int(),
    categories: z.number().int(),
    questions: z.number().int(),
    draftQuestions: z.number().int(),
    exams: z.number().int(),
    missions: z.number().int(),
    badges: z.number().int(),
    itemsWithoutAudio: z.number().int(),
    itemsWithoutExamples: z.number().int(),
  }),
  engagement: z.object({
    examAttempts7d: z.number().int(),
    practiceSessions7d: z.number().int(),
    missionCompletionRate: z.number().int(),
    certificatesIssued: z.number().int(),
    certificateShares: z.number().int(),
  }),
  dailyActive: z.array(z.object({ date: Day, users: z.number().int(), goalReached: z.number().int() })),
  topMissions: z.array(z.object({ id: Id, titleEn: z.string(), titleBn: z.string(), joined: z.number().int(), completionRate: z.number().int(), status: ContentStatus })),
});
export type AdminStatsResponse = z.infer<typeof AdminStatsResponse>;

// ---------------------------------------------------------------------------
// Cron + health
// ---------------------------------------------------------------------------

export const CronResponse = z.object({ ok: z.literal(true), job: z.string(), processed: z.record(z.number().int()), ranAt: Iso });
export type CronResponse = z.infer<typeof CronResponse>;
export const HealthResponse = z.object({ ok: z.boolean(), db: z.boolean(), time: Iso, adapters: z.record(z.string()) });
export type HealthResponse = z.infer<typeof HealthResponse>;
