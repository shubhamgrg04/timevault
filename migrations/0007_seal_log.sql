-- Counts recent seals per email. Envelopes can now be deleted, so counting those would let
-- someone seal and leave over and over to flood an inbox.
CREATE TABLE seal_log (
  who TEXT NOT NULL, -- keyed hash of the email, so leaving doesn't leave the address behind
  sealed_at TEXT NOT NULL
);

CREATE INDEX idx_seal_log ON seal_log(who, sealed_at);
