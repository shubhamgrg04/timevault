-- Groups table (nullable relation for solo vaults)
CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  reveal_at TEXT NOT NULL, -- ISO-8601 UTC timestamp
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Submissions (1 per participant per group, or solo)
CREATE TABLE submissions (
  id TEXT PRIMARY KEY,
  group_id TEXT REFERENCES groups(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_submissions_group ON submissions(group_id);
CREATE INDEX idx_submissions_email ON submissions(email);
CREATE UNIQUE INDEX idx_submissions_group_email
  ON submissions(group_id, email)
  WHERE group_id IS NOT NULL;

-- Uploaded screenshots (original in R2, tiny blurred preview in DB)
CREATE TABLE images (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  blur_data_url TEXT NOT NULL, -- Base64 tiny heavily-blurred JPEG/WebP (~2-4 KB)
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_images_submission ON images(submission_id);

-- Timestamped peek audit log (supports future Phase 2 stats)
CREATE TABLE peeks (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  peeked_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_peeks_submission ON peeks(submission_id);

-- Short-lived / reusable magic link tokens (store SHA-256 hash only)
CREATE TABLE magic_tokens (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_magic_tokens_hash ON magic_tokens(token_hash);
