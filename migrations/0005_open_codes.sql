-- Saying yes is now a 4-digit code: emailed to the owner, typed in on the asker's screen.
ALTER TABLE open_requests ADD COLUMN code_hash TEXT; -- keyed hash; four digits are guessable from a plain one
ALTER TABLE open_requests ADD COLUMN code_expires_at TEXT;
ALTER TABLE open_requests ADD COLUMN tries INTEGER NOT NULL DEFAULT 0; -- wrong guesses at the current code
-- Requests already out were sent without a code, so let them be asked again.
UPDATE open_requests SET sent_at = NULL, sends = 0 WHERE status = 'pending';
