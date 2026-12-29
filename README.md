# Timevault

**Dream it. Seal it.** Write down what you want from the year, seal it in an envelope, and leave it shut until December 31. Do it alone or with friends, then open everything together and see what came true.

**[Open Timevault](https://timevault.shubhamgrg.com)**. It runs in the browser, with no app to install and no password.

[![Watch the two-minute Timevault video on YouTube](docs/preview.gif)](https://youtu.be/iwxBsd_Brb4)

## How it works

| | |
| --- | --- |
| ![Typing a manifestation on a phone](docs/write.jpg) | ![Holding the seal shut](docs/seal.jpg) |
| **1. Write it down.** Type your manifestations or add photos, up to 25 per envelope. If one is vague, like "Travel more", Timevault asks "How many trips?" | **2. Seal it.** Pick an envelope color and a seal, then press and hold. The seal falls asleep on top, and you get an email with a calendar invite. |
| ![A shared vault full of sealed envelopes](docs/friends.jpg) | ![Stamping a vision board as halfway done](docs/reveal.jpg) |
| **3. Invite friends.** Share a link and everyone seals their own. You can see who's in and how many they wrote, but not what they wrote. | **4. Open it.** On reveal day, hold to wake your seal and stamp each one: Came true, Halfway or Not this year. |

## Ways to use it

| Who | What goes in | When it opens |
| --- | --- | --- |
| Just you | Goals for the year | December 31, 8 PM |
| Best friends | Predictions about each other | New Year's Eve, or any date you pick |
| A wedding | Wishes from the guests | The first anniversary |
| Your team | Bets on how the launch will go | Launch day |

Shared vaults can open on any date up to 10 years away.

## Good to know

- **You can peek, but it counts.** Hold for a second and a half to see your own envelope early. Every peek is counted, and only you see the count.
- **Friends see inside only after you open yours.** Reveal day alone exposes nothing.
- **Someone missing on reveal day?** Ask to open their envelope. They get a 4-digit code by email and can share it or say no.
- **Signing in** uses a code sent to your email.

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
| `docs/` | Video and images for this README |

React + Vite frontend, Cloudflare Pages Functions, D1, private R2, Resend. [prd.md](prd.md) is the original spec; the app has grown since.

The Cloudflare resources are named `timefold`, the project's first name.
