/**
 * Enums — the Prisma enums as zod string unions (same spelling as packages/db/prisma/schema.prisma).
 * share.ts has its own short track (`EN | BN | MIX`); convert with `toShareTrack()` / `fromShareTrack()`.
 */
import { z } from "zod";

export const Role = z.enum(["USER", "EDITOR", "ADMIN"]);
export type Role = z.infer<typeof Role>;

export const Track = z.enum(["ENGLISH", "BANGLA", "MIXED"]);
export type Track = z.infer<typeof Track>;

export const Lang = z.enum(["EN", "BN"]);
export type Lang = z.infer<typeof Lang>;

export const Voice = z.enum(["EN", "BN"]);
export type Voice = z.infer<typeof Voice>;

export const ItemType = z.enum(["IDIOM", "PHRASE", "PROVERB"]);
export type ItemType = z.infer<typeof ItemType>;

export const Difficulty = z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
export type Difficulty = z.infer<typeof Difficulty>;

export const PracticeLevel = z.enum(["EASY", "MEDIUM", "HARD", "AUTO"]);
export type PracticeLevel = z.infer<typeof PracticeLevel>;

export const ContentStatus = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export type ContentStatus = z.infer<typeof ContentStatus>;

export const QuestionType = z.enum(["MCQ_MEANING", "MCQ_REVERSE", "FILL_BLANK", "TRUE_FALSE", "MATCH"]);
export type QuestionType = z.infer<typeof QuestionType>;

export const MasteryStatus = z.enum(["NEW", "LEARNING", "REVIEW", "MASTERED"]);
export type MasteryStatus = z.infer<typeof MasteryStatus>;

export const PracticeMode = z.enum(["FLASHCARD", "QUIZ", "REVIEW", "MISSION"]);
export type PracticeMode = z.infer<typeof PracticeMode>;

export const AttemptStatus = z.enum(["IN_PROGRESS", "SUBMITTED", "EXPIRED"]);
export type AttemptStatus = z.infer<typeof AttemptStatus>;

export const MissionStatus = z.enum(["ACTIVE", "COMPLETED", "FAILED", "ABANDONED"]);
export type MissionStatus = z.infer<typeof MissionStatus>;

export const DayStatus = z.enum(["LOCKED", "AVAILABLE", "COMPLETED", "MISSED"]);
export type DayStatus = z.infer<typeof DayStatus>;

export const TaskType = z.enum(["LEARN_ITEMS", "PRACTICE", "QUIZ", "REVIEW", "EXAM"]);
export type TaskType = z.infer<typeof TaskType>;

export const XpSource = z.enum(["PRACTICE", "EXAM", "MISSION_DAY", "MISSION_COMPLETE", "STREAK_BONUS", "BADGE"]);
export type XpSource = z.infer<typeof XpSource>;

export const Platform = z.enum(["ANDROID", "IOS", "WEB"]);
export type Platform = z.infer<typeof Platform>;

export const ShareTarget = z.enum(["LINKEDIN_POST", "LINKEDIN_PROFILE", "FACEBOOK", "COPY_LINK", "SYSTEM_SHEET"]);
export type ShareTarget = z.infer<typeof ShareTarget>;

/** Tones in copy/share.json. "edited" = the user changed the caption before sharing. */
export const ShareTone = z.enum(["professional", "proud", "short"]);
export type ShareTone = z.infer<typeof ShareTone>;

/** share.ts short track */
export const ShareTrack = z.enum(["EN", "BN", "MIX"]);
export type ShareTrack = z.infer<typeof ShareTrack>;

/** Flashcard self-rating → SM-2 quality: AGAIN 1 · HARD 3 · GOOD 4 · EASY 5 */
export const FlashRating = z.enum(["AGAIN", "HARD", "GOOD", "EASY"]);
export type FlashRating = z.infer<typeof FlashRating>;

/** When a practice question shows its Bangla hint (from the practice level). */
export const HintPolicy = z.enum(["ALWAYS", "AFTER_WRONG", "NEVER"]);
export type HintPolicy = z.infer<typeof HintPolicy>;

export const ImportMode = z.enum(["SKIP_EXISTING", "SYNC_EXISTING"]);
export type ImportMode = z.infer<typeof ImportMode>;

const TRACK_TO_SHARE: Record<Track, ShareTrack> = { ENGLISH: "EN", BANGLA: "BN", MIXED: "MIX" };
const SHARE_TO_TRACK: Record<ShareTrack, Track> = { EN: "ENGLISH", BN: "BANGLA", MIX: "MIXED" };
export const toShareTrack = (t: Track): ShareTrack => TRACK_TO_SHARE[t];
export const fromShareTrack = (t: ShareTrack): Track => SHARE_TO_TRACK[t];
