# Timevault

Formerly Timefold. The Cloudflare resources and the calendar invite ids still use that name, and `timefold.shubhamgrg.com` must keep working for links already sent.

Seal your manifestations, typed or as photos, in an envelope until the end of the year. The spec is in [prd.md](prd.md).

React + Vite frontend, Cloudflare Pages Functions, D1, private R2, Resend.

## Run locally

```sh
npm install
cp .dev.vars.example .dev.vars      # then set AUTH_SECRET: openssl rand -hex 32
npm run db:migrate:local
npm run dev                         # http://localhost:5173
```

Without `RESEND_API_KEY`, emails (including sign-in codes) print to the terminal. Use Chrome or Firefox locally: the session cookie is `Secure`, which Safari refuses over `http://localhost`.

## Test

```sh
npm test            # unit tests and the palette check
npm run test:e2e    # full flows against wrangler with local D1/R2; needs Google Chrome
```

## Deploy

```sh
npx wrangler d1 create timefold              # put the printed id in wrangler.toml
npx wrangler r2 bucket create timefold-originals   # leave public access off
npx wrangler pages project create timefold
npx wrangler pages secret put AUTH_SECRET
npx wrangler pages secret put RESEND_API_KEY
npm run db:migrate:remote
npm run deploy
```

Set `APP_BASE_URL` and `EMAIL_FROM` in `wrangler.toml`. The sender's domain must be verified in Resend.

## Layout

| Path | Contents |
| --- | --- |
| `src/` | React app. `lib/useHold.ts` drives both press-and-hold interactions |
| `functions/api/` | API routes |
| `server/` | Signing, sessions, tokens, email, `.ics` |
| `shared/` | Limits and response types used by both sides |
| `migrations/` | D1 schema |
