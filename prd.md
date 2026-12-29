\# Product Requirements Document (PRD): Timefold

\*\*Version:\*\* 1.0 (Phase 1 — Capture, Seal & Vault)

\*\*Target Architecture:\*\* Cloudflare Free Tier ($0/month)

\*\*Purpose:\*\* Hand-off specification for end-to-end AI agent implementation.

\---

\## 1. Product Overview & Scope

\*\*Timefold\*\* is a web-based annual manifestation game. Players write their goals or predictions for the coming year in a chat app, take raw screenshots of those messages, and seal them inside a digital envelope until the end of the year.

\### Core Product Principles

1\. \*\*Raw Authenticity:\*\* Keep chat screenshots completely unmodified. Preserve timestamps, banter, and formatting.
2. \*\*Tactile Game Feel:\*\* The app must feel like handling physical stationery and wax seals, not filling out a web form. Motion, friction, and anticipation are primary product features.
3. \*\*Zero-Friction Social Entry:\*\* Friends join a group via a shared link and seal their screenshots in under 60 seconds without creating passwords or downloading an app.
4. \*\*Soft Restraint Over Hard Locks:\*\* Users own their screenshots and can view them anytime, but peeking requires deliberate friction and leaves a permanent mark on their peek counter.

\### Strict Scope Boundaries

\* \*\*In Scope (Phase 1 — Ship Now):\*\* Solo and group capsule creation, guest screenshot uploads, client-side blur generation, press-and-hold sealing ceremony, group envelope wall, passwordless magic-link vault access, hold-to-peek viewer with timestamped peek logging, and automated confirmation emails with \`.ics\` calendar invites.
\* \*\*Explicit Non-Goals (Never Build):\*\* No OCR or text extraction, no voice notes/audio/video, no native mobile apps, no password-based auth, no social feeds or comments.
\* \*\*Deferred to Phase 2 (Next Year):\*\* Live synced group reveal room, "Guess Who" mode, and group voting. \*Phase 1 database schema and storage keys must be structured so Phase 2 plugs directly into existing data without migrations.\*

\---

\## 2. Functional Requirements

\### 2.1 User Flows

\#### Flow A: Create a Group Session (Host)

1\. Host lands on \`/\` and selects \*\*Create a Group Capsule\*\*.
2. Host enters:
\* \*\*Group Name\*\* (e.g., \*"2027 Manifestations"\*, max 50 chars).
\* \*\*Reveal Date\*\* (defaults to \`Dec 31, 2027, 8:00 PM\` local time; editable).


3. System generates a unique, human-readable URL slug (e.g., \`/g/2027-manifestations-x4k9\`).
4. Host is taken to the Group Wall with a one-tap \*\*Copy Invite Link\*\* button and a prompt to seal their own screenshots first.

\#### Flow B: Join Group & Seal Screenshots (Guest / Zero-Friction)

1\. Friend opens \`/g/{slug}\`.
2. Sees the \*\*Group Wall\*\*: group title, live countdown to the reveal date, and sealed envelopes of everyone who has already participated (displaying only Name, Date Sealed, and Image Count—zero content visible).
3. Taps \*\*Add Your Screenshots\*\*.
4. Selects \*\*1 to 5 image files\*\* (PNG, JPEG, WebP; max 10 MB per file).
5. Enters \*\*Display Name\*\* (shown on the Group Wall) and \*\*Email Address\*\* (private; used solely for magic-link ownership and the year-end reminder).
6. Completes the \*\*Fold & Seal Ceremony\*\* (1.2-second press-and-hold).
7. System uploads the original images + client-generated blurred thumbnails, appends the new sealed envelope to the Group Wall, and sends a confirmation email containing:
\* A \*\*Personal Vault Magic Link\*\* (to view their own submission anytime).
\* An attached \*\*\`.ics\` calendar invite\*\* for the group's reveal date with the group URL embedded.



\#### Flow C: Solo Vault (No Group)

1\. User lands on \`/\` and selects \*\*Seal for Myself\*\*.
2. Follows the exact same upload, email entry, and Fold & Seal flow as Flow B, with \`group\_id = null\`.
3. Receives the confirmation email with their magic link and \`.ics\` invite.

\#### Flow D: Personal Vault & Hold-to-Peek

1\. User opens their magic link from email (or requests a fresh magic link via \`/vault\` by entering their email).
2. Sees all their sealed capsules (both solo and group submissions).
3. Each screenshot is rendered \*\*heavily blurred by default\*\* using the pre-generated low-res blur thumbnail. The full-resolution image is \*\*not fetched\*\* on page load.
4. Displays the capsule's integrity badge:
\* \`0 Peeks — Intact\`
\* \`Peeked N×\` (with date of first peek, e.g., \*"First cracked Feb 14"\*).


5. To view the unblurred screenshots, user must press and hold \*\*Hold to Peek\*\* for \*\*1.5 seconds\*\*.
6. A warning text displays during the hold: \*"Releasing cancels. Completing adds +1 to your peek count."\*
7. Once the 1.5s hold completes:
\* Client calls the authenticated peek endpoint.
\* Server logs a new timestamped row in \`peeks\` and streams/returns short-lived access to the full-res images.
\* Images unblur for the current session only (refreshing or leaving the page returns them to the blurred state).



\### 2.2 Edge Cases & Validation Rules

\* \*\*Duplicate Email in Same Group:\*\* Allow a user with the same email to view/add up to the 5-image cap per group, or block duplicate submissions cleanly with a prompt to open their existing vault via magic link. \*(Default for MVP: 1 submission per email per group; if email already exists in \`group\_id\`, prompt to send a magic link instead of creating duplicates.)\*
\* \*\*Invalid/Unsupported Files:\*\* Reject non-image MIME types and files >10 MB client-side before upload with a concise inline message.
\* \*\*Interrupted Hold-to-Seal / Hold-to-Peek:\*\* Releasing the pointer/finger before 100% progress must cleanly cancel the action without firing any network request.
\* \*\*Other People's Envelopes:\*\* Clicking another participant's envelope on the Group Wall never exposes images or emails; it triggers a tactile locked feedback animation.

\---

\## 3. Design System, Animations & Interaction Spec

This section is critical. The visual identity must evoke \*\*heavyweight folded paper, letterpress ink, and a red wax seal\*\*.

\### 3.1 Strict 4-Color Palette (Hard Constraint)

The entire UI must use \*\*strictly these 4 hex colors\*\*. Do not introduce green for success, blue for links, yellow for warnings, or extra grays. Use opacity variants (\`rgba\`) of these 4 tokens for borders, shadows, and frosted surfaces.

| Token | Name | Hex | Role |
\| --- | --- | --- | --- |
| \`--color-paper\` | Warm Alabaster | \`#F5F2EB\` | App background, envelope body, card surfaces |
| \`--color-ink\` | Letterpress Ink | \`#1A1918\` | Primary typography, borders, primary buttons, icons |
| \`--color-stone\` | Muted Stone | \`#7A756D\` | Secondary labels, timestamps, placeholders, subtle dividers |
| \`--color-seal\` | Wax Terracotta | \`#B84A39\` | Wax seal emblem, press-and-hold progress rings, peek warnings, intact badges |

\* \*\*Surface Texture:\*\* Apply a subtle, non-distracting SVG fractal-noise paper grain overlay at \`3%\` opacity across \`--color-paper\` so surfaces feel physical rather than flat digital white.
\* \*\*Typography:\*\* Pair a refined editorial serif for headings/dates/envelope names (e.g., \*Instrument Serif\* or \*Newsreader\*) with a clean geometric sans or monospace for metadata, countdowns, and peek stamps (e.g., \*Inter\* + \*JetBrains Mono\*).

\### 3.2 Core Choreography & Game-Like Interactions

Use \*\*Framer Motion\*\* (with spring physics) and the \*\*Web Vibration API\*\* (\`navigator.vibrate\`) where supported on mobile. Respect \`prefers-reduced-motion\`.

\#### 1. Screenshot Drop Stack (Upload Stage)

\* When screenshots are added, they land in a physical overlapping stack on screen.
\* Each image card receives a deterministic slight tilt (\`-3deg\` to \`+3deg\`) and a crisp \`--color-paper\` Polaroid-style border with a soft \`--color-ink\` drop shadow (\`rgba(26, 25, 24, 0.08)\`).
\* Users can tap a card to cycle it to the front or remove it before sealing.
\* \*\*Physics:\*\* \`type: "spring", stiffness: 320, damping: 26\`.

\#### 2. The "Fold & Seal" Ceremony (Primary Ritual)

\* Triggered after entering Name + Email and tapping \*\*Ready to Seal\*\*.
\* \*\*Step 1 (Pack):\*\* The tilted screenshot stack straightens to \`0deg\`, scales down, and slides smoothly into an illustrated CSS/SVG open paper envelope (\`duration: 0.45s, ease: \[0.22, 1, 0.36, 1\]\`).
\* \*\*Step 2 (Fold):\*\* The top triangular flap of the envelope folds shut using a 3D perspective rotation (\`rotateX(0deg -&gt; -180deg)\` with \`transform-origin: top\`).
\* \*\*Step 3 (Press-and-Hold Wax Seal):\*\* A circular wax seal target appears at the flap's tip.
\* User holds for \*\*1200ms\*\*.
\* An SVG progress ring in \`--color-seal\` fills clockwise around the emblem while the envelope subtly scales down (\`1.0 -&gt; 0.97\`) as if being pressed onto a desk.
\* Mobile haptics: subtle pulse at start (\`10ms\`) and crisp double-tap on completion (\`\[20, 40, 30\]\`).


\* \*\*Step 4 (Stamp Impact):\*\* At 100%, the wax seal stamps down with overshoot spring physics (\`scale: 1.35 -&gt; 0.95 -&gt; 1.0\`), displaying the embossed year (e.g., \`2027\`). The sealed envelope then transitions onto the Group Wall or Vault confirmation screen.

\#### 3. The Group Wall ("The Desk")

\* Displays sealed envelopes in a responsive grid (1 col mobile, 2–3 cols desktop) with subtle alternating tilts (\`±1.2deg\`).
\* Each envelope shows:
\* Participant's \*\*Display Name\*\* (serif).
\* \*\*Metadata\*\* (monospace): \`3 screenshots · Sealed Dec 29\`.
\* Embossed \`--color-seal\` wax stamp in the center.


\* \*\*Locked Interaction:\*\* Tapping someone else's envelope triggers a horizontal micro-shake (\`x: \[0, -5, 5, -3, 3, 0\]\`, \`0.3s\`) and a fleeting inline stamp: \*"Sealed until Dec 31, 2027"\*.

\#### 4. The "Hold-to-Peek" Mechanic (Vault)

\* \*\*Default State:\*\* Displays the client-generated blurred thumbnail stretched inside a crisp frame with a frosted glass veil and a centered \`--color-ink\` / \`--color-seal\` pill button: \*\*Hold to Peek\*\*.
\* \*\*During Hold (0ms -&gt; 1500ms):\*\*
\* Circular SVG ring fills in \`--color-seal\`.
\* A subtle warning caption fades in underneath: \*"Adds +1 to your peek count"\*.
\* The card gently vibrates/tightens (\`scale: 1.0 -&gt; 0.985\`), building tension.
\* \*\*Crucial:\*\* Do not reveal readable pixels during the hold.


\* \*\*On Release Early (&lt;1500ms):\*\* Progress ring snaps back to \`0%\` (\`spring\`), card returns to \`scale: 1.0\`, no API call is fired.
\* \*\*On Completion (1500ms):\*\*
\* Button enters brief loading pulse while fetching the full-res image from \`/api/submissions/:id/peek\`.
\* Once loaded, the frosted veil dissolves (\`opacity: 0\`, \`filter: blur(24px) -&gt; blur(0px)\`, \`0.5s\`), and the top-right badge flips with a mechanical counter tick (\`0 Peeks\` -&gt; \`Peeked 1×\`).
\* Provide a \*\*Re-Seal / Hide\*\* button so the user can manually re-blur immediately without refreshing.



\---

\## 4. Technical Requirements & Architecture

\### 4.1 Tech Stack (Cloudflare Free Tier)

\* \*\*Frontend:\*\* React 19 + TypeScript + Vite + Tailwind CSS + Framer Motion.
\* \*\*Backend / API:\*\* Cloudflare Pages Functions (\`/functions/api/\*\*\`).
\* \*\*Database:\*\* Cloudflare D1 (SQLite) — binding name \`DB\`.
\* \*\*Object Storage:\*\* Cloudflare R2 (Private Bucket, public access disabled) — binding name \`BUCKET\`.
\* \*\*Email Delivery:\*\* Resend REST API (called directly via \`fetch\` inside Pages Functions — no Node SDK required, keeping Workers bundle minimal).
\* \*\*Environment Variables (Cloudflare Secrets):\*\*
\* \`RESEND\_API\_KEY\`
\* \`APP\_BASE\_URL\` (e.g., \`\[https://timefold.app\](https://timefold.app)\`)
\* \`AUTH\_SECRET\` (32+ byte random string for HMAC-SHA256 signing of session cookies & magic tokens)
\* \`EMAIL\_FROM\` (e.g., \`Timefold &lt;seal@timefold.app&gt;\`)



\### 4.2 Database Schema (Cloudflare D1)

Create \`migrations/0001\_init.sql\`:

\`\`\`sql
-- Groups table (nullable relation for solo vaults)
CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  reveal\_at TEXT NOT NULL, -- ISO-8601 UTC timestamp
  created\_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Submissions (1 per participant per group, or solo)
CREATE TABLE submissions (
  id TEXT PRIMARY KEY,
  group\_id TEXT REFERENCES groups(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display\_name TEXT NOT NULL,
  created\_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx\_submissions\_group ON submissions(group\_id);
CREATE INDEX idx\_submissions\_email ON submissions(email);
CREATE UNIQUE INDEX idx\_submissions\_group\_email
  ON submissions(group\_id, email)
  WHERE group\_id IS NOT NULL;

-- Uploaded screenshots (original in R2, tiny blurred preview in DB)
CREATE TABLE images (
  id TEXT PRIMARY KEY,
  submission\_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  r2\_key TEXT NOT NULL UNIQUE,
  mime\_type TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  blur\_data\_url TEXT NOT NULL, -- Base64 tiny heavily-blurred JPEG/WebP (\~2-4 KB)
  sort\_order INTEGER NOT NULL DEFAULT 0,
  created\_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx\_images\_submission ON images(submission\_id);

-- Timestamped peek audit log (supports future Phase 2 stats)
CREATE TABLE peeks (
  id TEXT PRIMARY KEY,
  submission\_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  peeked\_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx\_peeks\_submission ON peeks(submission\_id);

-- Short-lived / reusable magic link tokens (store SHA-256 hash only)
CREATE TABLE magic\_tokens (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  token\_hash TEXT NOT NULL UNIQUE,
  expires\_at TEXT NOT NULL,
  created\_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx\_magic\_tokens\_hash ON magic\_tokens(token\_hash);

\`\`\`

\### 4.3 Client-Side Image Processing (Before Upload)

To guarantee that full-resolution screenshots are never exposed before a peek and to stay well within Cloudflare R2's 10 GB free tier:

1\. \*\*Blur Thumbnail Generation:\*\* Using an offscreen HTML \`&lt;canvas&gt;\`, downscale each selected image to \*\*32px wide\*\* (preserving aspect ratio), apply \`ctx.filter = 'blur(4px)'\`, and export as \`image/webp\` (fallback \`image/jpeg\`) at \`0.5\` quality. Resulting \`blur\_data\_url\` is \~1–3 KB and completely unreadable.
2. \*\*Original Optimization:\*\* Re-encode oversized screenshots (&gt;2000px width) down to max \`1600px\` width at \`0.85\` WebP/JPEG quality via \`&lt;canvas&gt;\` to strip unnecessary EXIF metadata and keep storage lean while keeping chat text razor-sharp.

\### 4.4 API Contract (Cloudflare Pages Functions)

| Method & Route | Auth | Purpose & Behavior |
\| --- | --- | --- |
| \`POST /api/groups\` | Public | Creates a group (\`name\`, \`reveal\_at\`). Generates unique \`slug\`. Returns \`{ id, slug, name, reveal\_at }\`. |
| \`GET /api/groups/:slug\` | Public | Returns group metadata + list of sealed envelopes (\`id\`, \`display\_name\`, \`image\_count\`, \`created\_at\`). \*\*Never\*\* returns \`email\`, \`r2\_key\`, or \`blur\_data\_url\`. |
| \`POST /api/submissions\` | Public | Accepts \`multipart/form-data\`: \`group\_slug\` (optional), \`display\_name\`, \`email\`, \`images\[\]\` (1–5 files), \`blur\_data\_urls\[\]\`, \`dimensions\[\]\`. Uploads originals to private R2 (\`submissions/{submission\_id}/{image\_id}.webp\`), writes D1 rows, sets an HTTP-only session cookie for the user's email, generates a magic link token, and triggers Resend email with \`.ics\` attachment. |
| \`POST /api/auth/magic-link\` | Public | Accepts \`{ email }\`. Generates token, stores SHA-256 hash in \`magic\_tokens\` (valid 7 days), emails login link. Always returns \`200 OK\` to prevent email enumeration. |
| \`GET /api/auth/verify?token=...\` | Public | Verifies token hash & expiry in D1, sets signed HTTP-only \`Secure; SameSite=Lax\` session cookie (\`tf\_session\`) containing \`{ email, exp }\`, and redirects to \`/vault\`. |
| \`GET /api/vault\` | Cookie | Returns all submissions belonging to the authenticated \`email\`, including \`group\_name\`, \`reveal\_at\`, \`peek\_count\`, \`first\_peeked\_at\`, and each image's \`id\` + \`blur\_data\_url\`. \*\*Does not return full-res images.\*\* |
| \`POST /api/submissions/:id/peek\` | Cookie | Verifies authenticated \`email\` owns \`:id\`. Inserts a row into \`peeks\`. Generates short-lived HMAC-signed view tokens (valid 5 minutes) for each image in the submission and returns \`{ peek\_count, first\_peeked\_at, images: \[{ id, view\_url }\] }\`. |
| \`GET /api/images/:imageId?sig=...&exp=...\` | Signed URL | Validates HMAC signature and \`exp\` timestamp. Streams the object directly from private R2 bucket with \`Cache-Control: private, no-store\`. |

\### 4.5 Email & \`.ics\` Calendar Invite Specification

When a submission is sealed, send a single clean, minimalist HTML email via Resend using the same 4-color palette:

\* \*\*Subject:\*\* \`Sealed: Your 2027 Timefold\` (or \`Sealed: {Group Name} on Timefold\`)
\* \*\*Body:\*\* Confirmation of how many screenshots were sealed, the reveal date, a primary CTA button (\*\*Open My Vault\*\*) linked to the magic login URL, and a note reminding them that opening their vault won't count as a peek until they hold to unblur.
\* \*\*Attachment:\*\* \`timefold-reveal.ics\` (\`text/calendar; charset=utf-8; method=PUBLISH\`) containing:
\* \`SUMMARY\`: \`Unseal {Group Name} — Timefold\` (or \`Unseal Your Timefold\`)
\* \`DTSTART\` / \`DTEND\`: Group \`reveal\_at\` (1-hour duration)
\* \`DESCRIPTION\`: Direct link to the Group Wall or \`/vault\`
\* \`VALARM\`: 1-day prior reminder (\`TRIGGER:-P1D\`)



\### 4.6 Security & Privacy Guardrails

\* \*\*Private R2 Enforcement:\*\* R2 bucket must have public access \*\*disabled\*\*. All image reads pass through \`/api/images/:imageId\` with a 5-minute HMAC signature minted only after \`/peek\` logs the event.
\* \*\*No Peek Bypass:\*\* Returning only \`blur\_data\_url\` in \`/api/vault\` guarantees that inspecting DevTools Network tab cannot reveal the original screenshot without incrementing the peek counter.
\* \*\*Input Sanitization & Limits:\*\* Enforce max 5 images per submission, max 10 MB per raw file, strict image MIME check (\`image/png\`, \`image/jpeg\`, \`image/webp\`), and sanitize all \`.ics\` fields against newline injection.
\* \*\*Session Security:\*\* Sign \`tf\_session\` cookie with Web Crypto API (\`crypto.subtle\` HMAC-SHA256). Use \`HttpOnly; Secure; SameSite=Lax; Path=/\`.

\---

\## 5. AI Agent Implementation Roadmap

Implement the project in this exact order to verify each layer cleanly:

1\. \*\*Project & Cloudflare Setup:\*\* Initialize Vite + React + TypeScript + Tailwind + Framer Motion. Configure \`wrangler.toml\` with D1 (\`DB\`) and R2 (\`BUCKET\`) bindings, and run \`0001\_init.sql\` locally via Wrangler.
2. \*\*Design Tokens & Motion Primitives:\*\* Define the 4 CSS variables (\`--color-paper\`, \`--color-ink\`, \`--color-stone\`, \`--color-seal\`), paper-grain overlay, typography, and reusable components: \`&lt;EnvelopeCard/&gt;\`, \`&lt;WaxSealButton/&gt;\` (press-and-hold radial ring), and \`&lt;BlurredScreenshotCard/&gt;\`.
3. \*\*Backend API & Auth:\*\* Implement Pages Functions for groups, submissions (multipart R2 upload), Web Crypto HMAC session/image signing, magic-link verification, \`/api/vault\`, \`/api/submissions/:id/peek\`, and \`/api/images/:imageId\`.
4. \*\*Resend & \`.ics\` Generator:\*\* Build a pure TypeScript RFC-5545 \`.ics\` string builder and wire up Resend \`fetch\` calls (with a clean console-log fallback when \`RESEND\_API\_KEY\` is unset in local dev).
5. \*\*Frontend Pages & Choreography:\*\*
\* \`/\` — Minimalist landing page (Create Group vs. Seal for Myself + "Already sealed? Open Vault").
\* \`/g/:slug\` — Group Wall ("The Desk") with countdown, locked envelope shake, and slide-over/modal Guest Upload + Fold & Seal Ceremony.
\* \`/solo\` — Solo Upload + Fold & Seal Ceremony.
\* \`/vault\` — Magic-link request form (if logged out) and Personal Vault with Hold-to-Peek interaction and peek integrity badges.


6. \*\*Verification Checklist:\*\*
\* Confirm zero colors outside the 4 hex tokens exist in CSS/Tailwind config.
\* Verify DevTools Network tab on \`/vault\` loads \*\*only\*\* tiny blurred data URLs until a full 1.5s hold completes.
\* Verify releasing Hold-to-Seal or Hold-to-Peek at 80% triggers zero API calls.
\* Verify \`.ics\` file imports cleanly into Google Calendar and Apple Calendar.