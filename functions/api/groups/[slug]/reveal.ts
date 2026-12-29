import type { GroupReveal, RequestStatus, RevealEnvelope } from '../../../../shared/api'
import { hasArrived } from '../../../../shared/reveal'
import type { Env } from '../../../../server/env'
import { HttpError, json } from '../../../../server/http'
import { KIND, toRevealImage, type ImageRow } from '../../../../server/reveal'
import { canAccess, readSession } from '../../../../server/session'

type EnvelopeRow = Omit<RevealEnvelope, 'images' | 'is_mine' | 'request'> & { email: string }

/**
 * The room everyone watches on reveal day (polled). Pictures need two things: their owner
 * has opened them, and the viewer sealed something here too. The link alone isn't enough.
 */
export const onRequestGet: PagesFunction<Env, 'slug'> = async ({ env, params, request }) => {
  const group = await env.DB.prepare('SELECT id, reveal_at FROM groups WHERE slug = ?')
    .bind(String(params.slug))
    .first<{ id: string; reveal_at: string }>()
  if (!group) throw new HttpError(404, 'not_found', 'No vault lives at this link.')
  if (!hasArrived(group.reveal_at)) throw new HttpError(403, 'too_early', "It isn't time to open this yet.")

  const [[envelopes, images, requests], session] = await Promise.all([
    env.DB.batch([
      env.DB.prepare(
        `SELECT s.id, s.email, s.display_name, s.created_at, s.look, o.opened_at,
                (SELECT COUNT(*) FROM images i WHERE i.submission_id = s.id) AS image_count
           FROM submissions s LEFT JOIN openings o ON o.submission_id = s.id
          WHERE s.group_id = ? ORDER BY s.created_at, s.id`,
      ).bind(group.id),
      env.DB.prepare(
        `SELECT i.id, ${KIND}, i.submission_id, i.width, i.height, v.verdict
           FROM images i
           JOIN submissions s ON s.id = i.submission_id
           JOIN openings o ON o.submission_id = s.id
           LEFT JOIN verdicts v ON v.image_id = i.id
          WHERE s.group_id = ? ORDER BY i.sort_order`,
      ).bind(group.id),
      env.DB.prepare(
        `SELECT r.submission_id, r.requester_id, r.status
           FROM open_requests r JOIN submissions s ON s.id = r.submission_id
          WHERE s.group_id = ? AND (r.status <> 'pending' OR r.sent_at IS NOT NULL)`,
      ).bind(group.id),
    ]),
    readSession(env, request),
  ])
  const rows = envelopes!.results as unknown as EnvelopeRow[]
  const imageRows = images!.results as unknown as (ImageRow & { submission_id: string })[]
  const isMine = (row: EnvelopeRow) => !!session && canAccess(session, row)
  const me = rows.find(isMine)
  const isMember = !!me
  // Only the viewer's own requests: who else asked, and what they heard, is between those two.
  const asked = new Map(
    (requests!.results as unknown as { submission_id: string; requester_id: string; status: RequestStatus }[])
      .filter((r) => r.requester_id === me?.id)
      .map((r) => [r.submission_id, r.status]),
  )

  return json({
    is_member: isMember,
    envelopes: await Promise.all(
      // As on the wall, `email` is read only to work out ownership and never returned.
      rows.map(async ({ email, ...row }) => ({
        ...row,
        is_mine: isMine({ email, ...row }),
        request: asked.get(row.id) ?? null,
        images: await Promise.all(
          imageRows.filter((i) => i.submission_id === row.id).map((i) => toRevealImage(env, i, isMember)),
        ),
      })),
    ),
  } satisfies GroupReveal)
}
