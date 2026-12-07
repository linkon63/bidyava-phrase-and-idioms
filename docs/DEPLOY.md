# Deployment guide

How to deploy the Phrase & Idioms web app and API to one Linux server.

**Contents:** [Overview](#overview) · [First deployment](#first-deployment) · [After going live](#after-going-live) · [Updating](#updating) · [Troubleshooting](#troubleshooting)

## Overview

| | Frontend | API |
|---|---|---|
| Folder | `apps/web` | `apps/api` |
| Domain | https://idioms.neocomerz.com | https://api-idioms.neocomerz.com |
| Port (localhost only) | `4034` | `4033` |
| PM2 name | `idioms-web` | `idioms-api` |

```
Browser ──► Nginx ──► idioms-web :4034 ──► /api/* ──┐
                                                    ▼
Mobile  ──► Nginx ─────────────────────────► idioms-api :4033 ──► PostgreSQL :5432
```

- **One clone, two processes.** Both apps share the code in `packages/`, so the whole repo must be on the server. Each app is built and restarted on its own.
- **The browser only talks to the frontend domain.** The frontend proxies `/api/*` to the API. The API domain is for the mobile app and password reset links.
- **Deploy the `dev` branch.** `main` is behind it.

### Server requirements

Ubuntu with Node.js 22+, PostgreSQL, Nginx, PM2 and Certbot installed.

## First deployment

Follow the steps in order. Do not move on until the current step works.

### Step 1: DNS

Point the A records of both domains to the server IP:

- `idioms.neocomerz.com`
- `api-idioms.neocomerz.com`

### Step 2: Database

Skip this step if the database already exists. Replace `DB_PASSWORD` with the real password.

```bash
sudo -u postgres psql <<'SQL'
CREATE USER "bidyava-idioms" WITH PASSWORD 'DB_PASSWORD';
CREATE DATABASE "bidyava-idioms" OWNER "bidyava-idioms";
SQL
```

> Never commit the real database password to the repo.

### Step 3: Clone over SSH

Create a key on the server, as the user who will run the apps:

```bash
ssh-keygen -t ed25519 -C "idioms-server" -f ~/.ssh/idioms_deploy -N ""

cat >> ~/.ssh/config <<'EOF'
Host github-idioms
    HostName github.com
    User git
    IdentityFile ~/.ssh/idioms_deploy
    IdentitiesOnly yes
EOF
chmod 600 ~/.ssh/config

cat ~/.ssh/idioms_deploy.pub
```

Add the printed key on GitHub: repository **Settings → Deploy keys → Add deploy key**. Leave "Allow write access" unchecked.

Then test the connection and clone:

```bash
ssh -T git@github-idioms     # expect "successfully authenticated"

sudo mkdir -p /var/www/bidyava-idioms && sudo chown $USER /var/www/bidyava-idioms
git clone -b dev git@github-idioms:linkon63/bidyava-phrase-and-idioms.git /var/www/bidyava-idioms
cd /var/www/bidyava-idioms
corepack enable
```

All commands from here on run in `/var/www/bidyava-idioms`.

### Step 4: Environment files

Env files are not in Git. Create these three on the server:

```
/var/www/bidyava-idioms/
├── packages/db/.env        ← migrations and seed
├── apps/api/.env.local     ← API
└── apps/web/.env.local     ← frontend
```

Generate two secrets and copy the output:

```bash
openssl rand -hex 32    # for BETTER_AUTH_SECRET
openssl rand -hex 24    # for CRON_SECRET
```

**`packages/db/.env`** (`nano packages/db/.env`)

```env
DATABASE_URL="postgresql://bidyava-idioms:DB_PASSWORD@localhost:5432/bidyava-idioms?schema=public"
```

**`apps/api/.env.local`** (`nano apps/api/.env.local`)

```env
DATABASE_URL="postgresql://bidyava-idioms:DB_PASSWORD@localhost:5432/bidyava-idioms?schema=public"
BETTER_AUTH_SECRET="paste-the-first-secret"
BETTER_AUTH_URL="https://api-idioms.neocomerz.com"
WEB_URL="https://idioms.neocomerz.com"
CRON_SECRET="paste-the-second-secret"
```

**`apps/web/.env.local`** (`nano apps/web/.env.local`)

```env
NEXT_PUBLIC_USE_MOCKS=0
API_ORIGIN=http://127.0.0.1:4033
NEXT_PUBLIC_SITE_URL=https://idioms.neocomerz.com
```

Notes:

- The project reads `DATABASE_URL` only. Separate `DB_HOST`, `DB_PORT` and similar variables are ignored.
- If the password contains characters such as `@ : / # ?`, URL-encode them.
- Frontend values are read **at build time**, so create that file before building.
- `RESEND_API_KEY` is optional, but without it users never receive emails. They are only printed to the API log. All optional variables are in [`apps/api/.env.example`](../apps/api/.env.example).

### Step 5: Install, migrate, build

```bash
pnpm install --frozen-lockfile
pnpm --filter @phrase/db generate
pnpm --filter @phrase/db exec prisma migrate deploy
pnpm db:seed                          # first deployment only
pnpm --filter @phrase/api build
pnpm --filter @phrase/web build
```

> Do not run `pnpm db:migrate` on the server. It is the development command.

### Step 6: Start with PM2

Do not use `pnpm start`: the scripts in `package.json` are fixed to ports 4000 and 3000. Create a PM2 config instead:

```bash
cat > ecosystem.config.cjs <<'EOF'
const app = (name, dir, port) => ({
  name,
  cwd: `${__dirname}/${dir}`,
  script: "node_modules/next/dist/bin/next",
  args: `start -p ${port} -H 127.0.0.1`,
  env: { NODE_ENV: "production" },
});

module.exports = {
  apps: [app("idioms-api", "apps/api", 4033), app("idioms-web", "apps/web", 4034)],
};
EOF

pm2 start ecosystem.config.cjs
pm2 save
pm2 startup           # run the command it prints
```

Check that both are running:

```bash
pm2 status
curl http://127.0.0.1:4033/api/health     # expect "ok":true and "db":true
curl -I http://127.0.0.1:4034/login       # expect 200
```

### Step 7: Nginx and SSL

> **Do not run `certbot --nginx` without `certonly` on this server.** Another site uses the wildcard `*.neocomerz.com`, and certbot can write this certificate into that site's config.

Get the certificate first (this does not edit any site config):

```bash
sudo certbot certonly --nginx --cert-name idioms.neocomerz.com -d idioms.neocomerz.com -d api-idioms.neocomerz.com
```

Then add the Nginx config. Both domains need their own `listen 443` block, otherwise the wildcard site answers HTTPS requests.

```bash
sudo tee /etc/nginx/sites-available/idioms >/dev/null <<'EOF'
server {
    listen 80;
    listen [::]:80;
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name idioms.neocomerz.com;
    ssl_certificate /etc/letsencrypt/live/idioms.neocomerz.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/idioms.neocomerz.com/privkey.pem;
    client_max_body_size 10m;
    location / {
        proxy_pass http://127.0.0.1:4034;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
server {
    listen 80;
    listen [::]:80;
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name api-idioms.neocomerz.com;
    ssl_certificate /etc/letsencrypt/live/idioms.neocomerz.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/idioms.neocomerz.com/privkey.pem;
    client_max_body_size 10m;
    location / {
        proxy_pass http://127.0.0.1:4033;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

sudo ln -sfn /etc/nginx/sites-available/idioms /etc/nginx/sites-enabled/idioms
sudo nginx -t && sudo systemctl reload nginx
```

## After going live

### Step 8: Change the seeded passwords

> **Do this immediately.** The seed creates `admin@phraseidioms.app` and `demo@phraseidioms.app` with passwords that are published in the README.

For each account:

1. Use "Forgot password" on the site with that email.
2. Run `pm2 logs idioms-api` and find the reset link.
3. Open the link and set a new password.

Running `db:seed` again restores the published passwords. The seed also adds fake learners and demo progress, which appear on the leaderboards.

### Step 9: Add cron jobs

Run `crontab -e` and add the lines below. Replace `SECRET` with `CRON_SECRET` from `apps/api/.env.local`. Times assume the server clock is UTC (`5 18` is 00:05 in Bangladesh).

```cron
0 * * * *    curl -fsS -H "Authorization: Bearer SECRET" http://127.0.0.1:4033/api/cron/missions-hourly
5 18 * * *   curl -fsS -H "Authorization: Bearer SECRET" http://127.0.0.1:4033/api/cron/streaks-daily
*/5 * * * *  curl -fsS -H "Authorization: Bearer SECRET" http://127.0.0.1:4033/api/cron/expire-attempts
```

### Step 10: Set up backups

- The PostgreSQL database.
- `apps/api/.storage/`: files written by the API stay on the server disk (R2 is not wired up yet).
- The three env files.

### Step 11: Mobile app (only when building it)

Set these before building the app:

```env
EXPO_PUBLIC_API_URL=https://api-idioms.neocomerz.com
EXPO_PUBLIC_USE_MOCKS=0
```

## Updating

### Step 1: Pull the latest code

```bash
cd /var/www/bidyava-idioms
git pull
pnpm install --frozen-lockfile
```

Next, deploy what changed. If `packages/` changed, or you are not sure, do both step 2 and step 3.

### Step 2: Deploy the API

```bash
pnpm --filter @phrase/db generate
pnpm --filter @phrase/db exec prisma migrate deploy
pnpm --filter @phrase/api build
pm2 restart idioms-api
```

### Step 3: Deploy the frontend

```bash
pnpm --filter @phrase/web build
pm2 restart idioms-web
```

### Step 4: Check

```bash
pm2 status
curl http://127.0.0.1:4033/api/health     # expect "ok":true and "db":true
curl -I http://127.0.0.1:4034/login       # expect 200
```

## Troubleshooting

Start with `pm2 status` and `pm2 logs idioms-api` (or `idioms-web`).

| Problem | Check |
|---|---|
| Health check shows `"db":false` | `DATABASE_URL` in `apps/api/.env.local`, and that PostgreSQL is running. Then `pm2 restart idioms-api`. |
| 502 Bad Gateway | The app is not running or is on another port. Check `pm2 status`. |
| Site loads but API calls fail | `API_ORIGIN` in `apps/web/.env.local`. Rebuild the frontend after fixing it. |
| Login is rejected as an invalid origin | `WEB_URL` in `apps/api/.env.local` must be exactly `https://idioms.neocomerz.com`. Restart the API. |
| `git pull` asks for a password or is denied | The deploy key. Test with `ssh -T git@github-idioms`. |
