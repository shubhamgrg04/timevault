-- Signing in is now a 6-digit code typed into the page that asked for it, not a link.
-- magic_tokens stays so links in emails already sent keep working until they expire.
CREATE TABLE login_codes (
  id TEXT PRIMARY KEY, -- known only to the browser that asked, so nobody else can use up its tries
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL, -- keyed hash; matches nothing when the email has no vaults
  tries INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_login_codes_email ON login_codes(email, created_at);
CREATE INDEX idx_login_codes_created ON login_codes(created_at);
