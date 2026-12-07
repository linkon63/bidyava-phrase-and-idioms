/**
 * Better Auth — Prisma adapter, email + password (min 8), Google when GOOGLE_CLIENT_ID is set,
 * forgot/reset password (link printed to the console without RESEND_API_KEY), bearer tokens for mobile.
 * No OTP.
 */
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { bearer } from "better-auth/plugins/bearer";
import { prisma } from "@phrase/db";
import { isValidTimeZone } from "@phrase/core";
import { env } from "./env";
import { sendEmail } from "./email";

const ENUMS = {
  preferredTrack: ["ENGLISH", "BANGLA", "MIXED"],
  level: ["BEGINNER", "INTERMEDIATE", "ADVANCED"],
  uiLang: ["EN", "BN"],
  voice: ["EN", "BN"],
  practiceLevel: ["EASY", "MEDIUM", "HARD"],
} as const;

const DEFAULTS = {
  preferredTrack: "MIXED",
  level: "BEGINNER",
  uiLang: "BN",
  voice: "BN",
  practiceLevel: "MEDIUM",
  dailyGoal: 10,
  timezone: "Asia/Dhaka",
} as const;

const STATIC_TRUSTED_ORIGINS = Array.from(
  new Set([
    env.webUrl,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:19006",
    "http://127.0.0.1:19006",
    "phraseidioms://",
    "exp://",
    ...env.extraOrigins,
  ]),
);

const DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|10\.0\.2\.2|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

function devOriginOf(raw: string | null | undefined): string | null {
  if (!raw || raw === "null") return null;
  if (raw.startsWith("exp://") || raw.startsWith("phraseidioms://")) return raw;
  try {
    const o = new URL(raw).origin;
    return DEV_ORIGIN_RE.test(o) ? o : null;
  } catch {
    return null;
  }
}

export const trustedOrigins = (request?: Request): string[] => {
  if (process.env.NODE_ENV === "production" || !request) return STATIC_TRUSTED_ORIGINS;
  const extra = [devOriginOf(request.headers.get("origin")), devOriginOf(request.headers.get("referer"))].filter((x): x is string => !!x);
  return extra.length ? Array.from(new Set([...STATIC_TRUSTED_ORIGINS, ...extra])) : STATIC_TRUSTED_ORIGINS;
};

export const auth = betterAuth({
  baseURL: env.authUrl,
  basePath: "/api/auth",
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
    requireEmailVerification: false,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      console.log(`[auth] password reset link for ${user.email}: ${url}`);
      await sendEmail(
        user.email,
        "Reset your Bidyava: Phrases and Idioms password",
        `Hi ${user.name ?? ""},\n\nOpen this link to choose a new password (valid for 1 hour):\n${url}\n\nIf you didn't ask for this, ignore this email.`,
      );
    },
  },
  socialProviders: env.googleClientId
    ? { google: { clientId: env.googleClientId, clientSecret: env.googleClientSecret } }
    : {},
  user: {
    additionalFields: {
      role: { type: "string", required: false, input: false, defaultValue: "USER" },
      preferredTrack: { type: "string", required: false, input: true, defaultValue: "MIXED" },
      level: { type: "string", required: false, input: true, defaultValue: "BEGINNER" },
      dailyGoal: { type: "number", required: false, input: true, defaultValue: 10 },
      uiLang: { type: "string", required: false, input: true, defaultValue: "BN" },
      voice: { type: "string", required: false, input: true, defaultValue: "BN" },
      timezone: { type: "string", required: false, input: true, defaultValue: "Asia/Dhaka" },
      practiceLevel: { type: "string", required: false, input: true, defaultValue: "MEDIUM" },
      onboarded: { type: "boolean", required: false, input: false, defaultValue: false },
      reminderEnabled: { type: "boolean", required: false, input: true, defaultValue: true },
      reminderTime: { type: "string", required: false, input: true, defaultValue: "20:00" },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24,
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          // Better Auth merges `data` over the original input, so invalid values must be overwritten
          // with the defaults (deleting the key would let the raw value through to Prisma).
          const u = { ...user } as Record<string, unknown>;
          for (const [k, allowed] of Object.entries(ENUMS)) {
            if (u[k] !== undefined && !(allowed as readonly string[]).includes(String(u[k]))) u[k] = DEFAULTS[k as keyof typeof DEFAULTS];
          }
          if (u.dailyGoal !== undefined) {
            const n = Math.round(Number(u.dailyGoal));
            u.dailyGoal = !Number.isFinite(n) || n < 1 || n > 100 ? DEFAULTS.dailyGoal : n;
          }
          if (u.timezone !== undefined && (typeof u.timezone !== "string" || !isValidTimeZone(u.timezone))) u.timezone = DEFAULTS.timezone;
          if (u.reminderEnabled !== undefined && typeof u.reminderEnabled !== "boolean") u.reminderEnabled = true;
          if (u.reminderTime !== undefined && (typeof u.reminderTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(u.reminderTime))) u.reminderTime = "20:00";
          u.role = "USER";
          if (typeof u.email === "string") u.email = u.email.toLowerCase();
          return { data: u as typeof user };
        },
      },
    },
  },
  advanced: {
    database: { generateId: false }, // Prisma's cuid() defaults
  },
  plugins: [bearer()],
});

export type AuthSession = typeof auth.$Infer.Session;
