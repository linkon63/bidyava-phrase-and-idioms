# bidyava-phrase-and-idioms

Phrase & Idioms is a web and mobile app for learning and practising phrases and idioms in **English**, **Bangla (বাগধারা / প্রবাদ)**, or both mixed. Learners practise with spaced repetition, take free exams, and join 7-day and 15-day missions that end with a shareable certificate. Admins manage content from `/admin`.

## What's in the repo

| Path | What | Port |
|---|---|---|
| `apps/api` | Next.js 15 API (route handlers only): `/api/v1/*`, `/api/auth/*` (Better Auth), `/api/cron/*` | 4000 |
| `apps/web` | Next.js 15 learner web app, `/admin`, public certificate pages `/v/[code]` | 3000 |
| `apps/mobile` | Expo (Expo Router) app for iOS and Android. **Not** in the pnpm workspace: it has its own `package-lock.json` and is installed with `npm` | 8081 |
| `packages/db` | Prisma 6 schema, migrations, seed (`@phrase/db`) | |
| `packages/core` | Pure business logic: SRS, exam grading, missions, XP/streaks (`@phrase/core`) | |
| `packages/shared` | Copy/voice strings, share captions, API contract (zod schemas) (`@phrase/shared`) | |
| `tests/` | Vitest unit and API integration tests, Playwright e2e flows | |
| `design/`, `docs/` | HTML mock-ups, screenshots, plan and diagrams | |

## Requirements

- **Node.js** 22 or newer
- **pnpm** 11 (`corepack enable` picks up the version pinned in `package.json`)
- **PostgreSQL** 14 or newer, running on `localhost:5432`
- For mobile: the **Expo Go** app on your phone, or an iOS simulator / Android emulator

Redis, Cloudflare R2, Resend and Expo push are optional. When their env vars are empty the API uses local fallbacks: in-memory rate limits, files under `apps/api/.storage/`, and emails printed to the API console.

## Install

```bash
git clone https://github.com/linkon63/bidyava-phrase-and-idioms.git
cd bidyava-phrase-and-idioms

# workspace packages (api, web, db, core, shared)
corepack enable
pnpm install

# mobile app (separate install)
cd apps/mobile && npm install && cd ../..
```

### 1. Create the databases

```bash
createdb phrase_idioms        # dev
createdb phrase_idioms_test   # used by the API integration tests
```

### 2. Set up environment files

Copy each template and fill in your values. Replace `USER` in the database URLs with your Postgres user.

```bash
cp packages/db/.env.example          packages/db/.env
cp packages/db/.env.test.example     packages/db/.env.test
cp apps/api/.env.example             apps/api/.env.local
cp apps/web/.env.example             apps/web/.env.local
cp apps/mobile/.env.example          apps/mobile/.env
```

In `apps/api/.env.local`, set at least:

| Variable | Value |
|---|---|
| `DATABASE_URL` | same as `packages/db/.env` |
| `BETTER_AUTH_SECRET` | a random secret, e.g. `openssl rand -hex 32` |
| `BETTER_AUTH_URL` | `http://localhost:4000` |
| `WEB_URL` | `http://localhost:3000` |
| `CRON_SECRET` | any string |

Everything else in that file can stay empty for local development.

To run the web or mobile app without the API, set `NEXT_PUBLIC_USE_MOCKS=1` (web) or `EXPO_PUBLIC_USE_MOCKS=1` (mobile). They will then use built-in mock data.

### 3. Migrate and seed

```bash
pnpm db:migrate   # applies Prisma migrations and generates the client
pnpm db:seed      # loads idioms, questions, exams, missions, badges and demo accounts
```

The seed creates two accounts:

| Role | Email | Password |
|---|---|---|
| Learner | `demo@phraseidioms.app` | `demo12345` |
| Admin | `admin@phraseidioms.app` | `admin12345` |

## Run

Start each app in its own terminal from the repo root:

```bash
pnpm dev:api                          # API  → http://localhost:4000
pnpm dev:web                          # Web  → http://localhost:3000 (admin at /admin)
cd apps/mobile && npx expo start      # Mobile → scan the QR code with Expo Go
```

The web app proxies `/api/*` to the API on port 4000, so start the API first. For mobile, `npx expo start --ios`, `--android` or `--web` open a simulator, an emulator or the browser.

`pnpm db:studio` opens Prisma Studio for browsing the database.

## Tests

```bash
pnpm test           # unit + API integration
pnpm test:unit      # pure logic, no DB needed
pnpm test:api       # starts the API on port 4100 against phrase_idioms_test
pnpm typecheck      # tsc across the workspace
```

End-to-end flows need the stack running against the seeded dev database:

```bash
pnpm test:e2e:web       # needs dev:api + dev:web running
pnpm test:e2e:mobile    # needs dev:api + `npx expo start --web` in apps/mobile
```

They use headless Chrome. Set `CHROME_PATH` if Chrome is not in `/Applications`. See [tests/README.md](tests/README.md) for details.

## Build for production

```bash
pnpm --filter @phrase/api build && pnpm --filter @phrase/api start
pnpm --filter @phrase/web build && pnpm --filter @phrase/web start
cd apps/mobile && npx expo export   # or build with EAS
```

## More docs

- [docs/DEPLOY.md](docs/DEPLOY.md): deploying the web app and API to a server
- [docs/PLAN.md](docs/PLAN.md): product plan, API list, core logic
- [docs/AGENTS.md](docs/AGENTS.md): who owns which folder, conventions, current status
- [docs/VOICE.md](docs/VOICE.md): Bangla message voices
- [design/](design/): screen mock-ups (`design/html/index.html` is the gallery)
