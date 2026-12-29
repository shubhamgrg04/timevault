import type { Left } from '../../../../shared/api'
import type { Env } from '../../../../server/env'
import { HttpError, json } from '../../../../server/http'
import { canAccess, requireSession } from '../../../../server/session'

/** Leave a vault. Your envelope and everything in it goes, and the last one out takes the vault too. */
export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ env, params, request }) => {
  const session = await requireSession(env, request)
  const id = String(params.id)
  const row = await env.DB.prepare('SELECT id, email FROM submissions WHERE id = ?').bind(id).first<{ id: string; email: string }>()
  if (!row || !canAccess(session, row)) throw new HttpError(404, 'not_found', "That envelope isn't in your vaults.")

  // Files first: if this fails the envelope is still listed, so leaving can be tried again.
  // The other way round, a failure would strand photos that nothing points to.
  const { results: images } = await env.DB.prepare('SELECT r2_key FROM images WHERE submission_id = ?').bind(id).all<{ r2_key: string }>()
  if (images.length) await env.BUCKET.delete(images.map((i) => i.r2_key))

  // One transaction, and everything hanging off these rows cascades. A friend sealing at this
  // very moment lands either before it, which keeps the vault, or after, and is told it's gone.
  const [vault] = await env.DB.batch([
    env.DB.prepare(
      `DELETE FROM groups WHERE id = (SELECT group_id FROM submissions WHERE id = ?1)
          AND NOT EXISTS (SELECT 1 FROM submissions s WHERE s.group_id = groups.id AND s.id <> ?1)
        RETURNING id`,
    ).bind(id),
    env.DB.prepare('DELETE FROM submissions WHERE id = ?').bind(id),
    // Sign-in links from older emails have nothing left to open.
    env.DB.prepare('DELETE FROM magic_tokens WHERE email = ?1 AND NOT EXISTS (SELECT 1 FROM submissions WHERE email = ?1)').bind(row.email),
  ])
  return json({ vault_deleted: vault!.results.length > 0 } satisfies Left)
}
