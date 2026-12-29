import { sha256Hex } from './crypto'
import type { Env } from './env'

/** Whose sign-in link this is. We no longer send any, but ones already in inboxes work until they expire. */
export async function findTokenEmail(env: Env, token: string): Promise<string | null> {
  const row = await env.DB.prepare('SELECT email FROM magic_tokens WHERE token_hash = ? AND expires_at > ?')
    .bind(await sha256Hex(token), new Date().toISOString())
    .first<{ email: string }>()
  return row?.email ?? null
}
