import type { Kind, PeekResult } from '../../../../shared/api'
import { signedImageUrl } from '../../../../server/crypto'
import type { Env } from '../../../../server/env'
import { HttpError, json } from '../../../../server/http'
import { KIND } from '../../../../server/reveal'
import { canAccess, requireSession } from '../../../../server/session'

export const onRequestPost: PagesFunction<Env, 'id'> = async ({ env, params, request }) => {
  const session = await requireSession(env, request)
  const id = String(params.id)
  const submission = await env.DB.prepare('SELECT id, email FROM submissions WHERE id = ?')
    .bind(id)
    .first<{ id: string; email: string }>()
  // Same answer for "missing" and "not yours" so ids on the public wall reveal nothing.
  if (!submission || !canAccess(session, submission)) {
    throw new HttpError(404, 'not_found', "That envelope isn't in your vaults.")
  }

  const [, stats, images] = await env.DB.batch([
    env.DB.prepare('INSERT INTO peeks (id, submission_id, peeked_at) VALUES (?, ?, ?)').bind(
      crypto.randomUUID(),
      id,
      new Date().toISOString(),
    ),
    env.DB.prepare(
      'SELECT COUNT(*) AS peek_count, MIN(peeked_at) AS first_peeked_at FROM peeks WHERE submission_id = ?',
    ).bind(id),
    env.DB.prepare(`SELECT i.id, ${KIND} FROM images i WHERE i.submission_id = ? ORDER BY i.sort_order`).bind(id),
  ])
  const { peek_count, first_peeked_at } = stats!.results[0] as { peek_count: number; first_peeked_at: string }

  return json({
    peek_count,
    first_peeked_at,
    images: await Promise.all(
      (images!.results as { id: string; kind: Kind }[]).map(async (image) => ({
        id: image.id,
        kind: image.kind,
        view_url: await signedImageUrl(env, image.id),
      })),
    ),
  } satisfies PeekResult)
}
