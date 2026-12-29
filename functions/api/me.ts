import type { Me } from '../../shared/api'
import type { Env } from '../../server/env'
import { json } from '../../server/http'
import { canAccess, readSession } from '../../server/session'

/** Who this browser is signed in as. Being signed out is an ordinary answer, not an error. */
export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
  const session = await readSession(env, request)
  if (!session) return json({ user: null } satisfies Me)
  const { results } = await env.DB.prepare('SELECT id, email, display_name FROM submissions WHERE email = ? ORDER BY created_at DESC')
    .bind(session.email)
    .all<{ id: string; email: string; display_name: string }>()
  // An unproven session must not learn the name its email's real owner goes by.
  const name = results.find((row) => canAccess(session, row))?.display_name ?? null
  return json({ user: { email: session.email, name } } satisfies Me)
}
