import type { Envelope, Group, GroupWall } from '../../../shared/api'
import type { Env } from '../../../server/env'
import { HttpError, json } from '../../../server/http'
import { canAccess, readSession } from '../../../server/session'

export const onRequestGet: PagesFunction<Env, 'slug'> = async ({ env, params, request }) => {
  const group = await env.DB.prepare('SELECT id, slug, name, reveal_at FROM groups WHERE slug = ?')
    .bind(String(params.slug))
    .first<Group>()
  if (!group) throw new HttpError(404, 'not_found', 'No vault lives at this link.')

  const [{ results }, session] = await Promise.all([
    env.DB.prepare(
      `SELECT s.id, s.email, s.display_name, s.created_at, s.look,
              (SELECT COUNT(*) FROM images i WHERE i.submission_id = s.id) AS image_count
         FROM submissions s WHERE s.group_id = ? ORDER BY s.created_at, s.id`,
    )
      .bind(group.id)
      .all<Omit<Envelope, 'is_mine'> & { email: string }>(),
    readSession(env, request),
  ])

  // `email` is only read to compute is_mine; it must never reach the response.
  const envelopes = results.map(({ email, ...envelope }) => ({
    ...envelope,
    is_mine: !!session && canAccess(session, { id: envelope.id, email }),
  }))
  return json({ ...group, envelopes } satisfies GroupWall)
}
