-- Someone in a group asking to open another person's envelope from their own screen.
-- Approval lets the asker open that one envelope and mark its predictions.
CREATE TABLE open_requests (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE, -- the envelope
  requester_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,  -- the asker's own envelope
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  sends INTEGER NOT NULL DEFAULT 1,
  sent_at TEXT, -- null when the last email failed to send
  answered_at TEXT,
  UNIQUE (submission_id, requester_id)
);

CREATE INDEX idx_open_requests_requester ON open_requests(requester_id);
