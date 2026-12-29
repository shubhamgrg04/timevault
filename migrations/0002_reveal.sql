-- Phase 2: the reveal. Additive only; no Phase 1 table changes.

-- A row exists once the owner has broken their own seal after the reveal date.
-- Until then nobody else can see their screenshots.
CREATE TABLE openings (
  submission_id TEXT PRIMARY KEY REFERENCES submissions(id) ON DELETE CASCADE,
  opened_at TEXT NOT NULL
);

-- How each prediction turned out, decided by its owner. Can be changed later.
CREATE TABLE verdicts (
  image_id TEXT PRIMARY KEY REFERENCES images(id) ON DELETE CASCADE,
  verdict TEXT NOT NULL CHECK (verdict IN ('done', 'partial', 'missed')),
  decided_at TEXT NOT NULL
);
