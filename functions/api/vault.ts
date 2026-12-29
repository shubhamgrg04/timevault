import type { Vault, VaultCapsule, VaultImage } from '../../shared/api'
import { soloRevealAt } from '../../shared/reveal'
import type { Env } from '../../server/env'
import { json } from '../../server/http'
import { KIND } from '../../server/reveal'
import { canAccess, requireSession } from '../../server/session'

type CapsuleRow = Omit<VaultCapsule, 'images' | 'reveal_at'> & { email: string; reveal_at: string | null }

export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
  const session = await requireSession(env, request)
  const [capsules, images] = await env.DB.batch([
    env.DB.prepare(
      `SELECT s.id, s.email, s.display_name, s.created_at, s.look,
              g.name AS group_name, g.slug AS group_slug, g.reveal_at,
              COUNT(p.id) AS peek_count, MIN(p.peeked_at) AS first_peeked_at,
              o.opened_at,
              (SELECT COUNT(*) FROM submissions f WHERE f.group_id = s.group_id AND f.id <> s.id) AS others
         FROM submissions s
         LEFT JOIN groups g ON g.id = s.group_id
         LEFT JOIN peeks p ON p.submission_id = s.id
         LEFT JOIN openings o ON o.submission_id = s.id
        WHERE s.email = ?
        GROUP BY s.id ORDER BY s.created_at DESC`,
    ).bind(session.email),
    env.DB.prepare(
      `SELECT i.id, ${KIND}, i.submission_id, i.width, i.height, i.blur_data_url
         FROM images i JOIN submissions s ON s.id = i.submission_id
        WHERE s.email = ? ORDER BY i.sort_order`,
    ).bind(session.email),
  ])
  const imageRows = images!.results as (VaultImage & { submission_id: string })[]

  const submissions = (capsules!.results as CapsuleRow[])
    .filter((row) => canAccess(session, row))
    .map(({ email: _email, ...row }) => ({
      ...row,
      reveal_at: row.reveal_at ?? soloRevealAt(row.created_at),
      images: imageRows
        .filter((i) => i.submission_id === row.id)
        .map(({ submission_id: _submission, ...image }) => image),
    }))
  return json({ email: session.email, verified: !session.scope, submissions } satisfies Vault)
}
