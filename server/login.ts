import { CODE_MINUTES, deadCode, makeCode, MAX_TRIES, wrongCode } from './codes'
import { randomToken, sign, verify } from './crypto'
import type { Env } from './env'
import { HttpError } from './http'

export const LOGIN_DIGITS = 6
const HOUR_MS = 60 * 60 * 1000
/** With five tries each, the daily cap keeps guessing to 100 of 1,000,000 codes. */
const MAX_PER_HOUR = 10
const MAX_PER_DAY = 20

const subject = (id: string, code: string) => `${id}.${code}`

/**
 * Starts a sign-in. `code` is what to email, or null when that email has no vaults. The
 * caller must not let the difference show, so everything else happens either way.
 */
export async function startLogin(env: Env, email: string): Promise<{ id: string; code: string | null }> {
  const now = Date.now()
  const ago = (ms: number) => new Date(now - ms).toISOString()
  const known = await env.DB.prepare('SELECT 1 FROM submissions WHERE email = ? LIMIT 1').bind(email).first()
  const id = randomToken()
  const code = makeCode(LOGIN_DIGITS)
  // Without vaults no code may work: whoever guessed it would be signed in before the owner's first seal.
  const hash = await sign(env.AUTH_SECRET, 'login-code', known ? subject(id, code) : randomToken())
  const [, inserted] = await env.DB.batch([
    env.DB.prepare('DELETE FROM login_codes WHERE created_at < ?').bind(ago(24 * HOUR_MS)),
    // Counting and inserting in one statement, so asking many times at once can't slip past the caps.
    env.DB.prepare(
      `INSERT INTO login_codes (id, email, code_hash, expires_at, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5
        WHERE (SELECT COUNT(*) FROM login_codes WHERE email = ?2 AND created_at > ?6) < ?7
          AND (SELECT COUNT(*) FROM login_codes WHERE email = ?2) < ?8`,
    ).bind(id, email, hash, new Date(now + CODE_MINUTES * 60_000).toISOString(), ago(0), ago(HOUR_MS), MAX_PER_HOUR, MAX_PER_DAY),
  ])
  if (!inserted!.meta.changes) throw new HttpError(429, 'rate_limited', 'Too many codes for this email just now. Try again later.')
  return { id, code: known ? code : null }
}

/** Trades a code for the email it proves. Each code works once. */
export async function finishLogin(env: Env, id: string, code: string): Promise<string> {
  // Spend the try before looking, so guesses sent all at once still count one by one.
  const row = await env.DB.prepare(
    'UPDATE login_codes SET tries = tries + 1 WHERE id = ? AND expires_at > ? AND tries < ? RETURNING email, code_hash, tries',
  )
    .bind(id, new Date().toISOString(), MAX_TRIES)
    .first<{ email: string; code_hash: string; tries: number }>()
  if (!row) throw deadCode()
  if (!(await verify(env.AUTH_SECRET, 'login-code', subject(id, code), row.code_hash))) throw wrongCode(row.tries)
  // Kept rather than deleted, because the caps count it.
  const { meta } = await env.DB.prepare("UPDATE login_codes SET code_hash = '', tries = ? WHERE id = ? AND code_hash = ?")
    .bind(MAX_TRIES, id, row.code_hash)
    .run()
  if (!meta.changes) throw deadCode()
  return row.email
}
