/** Environment with local defaults (docs/AGENTS.md: every adapter falls back locally when its env var is missing). */
export const env = {
  authUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:4000",
  webUrl: process.env.WEB_URL ?? "http://localhost:3000",
  cronSecret: process.env.CRON_SECRET ?? "",
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  redisRestUrl: process.env.REDIS_REST_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "",
  redisRestToken: process.env.REDIS_REST_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "",
  resendKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "Bidyava <no-reply@phraseidioms.app>",
  r2Bucket: process.env.R2_BUCKET ?? "",
  r2PublicUrl: process.env.R2_PUBLIC_URL ?? "",
  expoAccessToken: process.env.EXPO_ACCESS_TOKEN ?? "",
  extraOrigins: (process.env.CORS_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
};

export const adapters = () => ({
  rateLimit: env.redisRestUrl ? "redis-rest" : "memory",
  storage: env.r2Bucket ? "r2" : "local",
  email: env.resendKey ? "resend" : "console",
  push: env.expoAccessToken ? "expo" : "log",
  google: env.googleClientId ? "enabled" : "disabled",
});
