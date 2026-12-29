import type { OpenedSubmission } from '../../../../shared/api'
import type { Env } from '../../../../server/env'
import { json } from '../../../../server/http'
import { KIND, requireRevealed, toRevealImage, type ImageRow } from '../../../../server/reveal'

/** Break the seal. Safe to repeat: later calls keep the original time and return fresh image URLs. */
export const onRequestPost: PagesFunction<Env, 'id'> = async ({ env, params, request }) => {
  const id = String(params.id)
  const { isOwner } = await requireRevealed(env, request, id)
  const [, meta, images] = await env.DB.batch([
    env.DB.prepare('INSERT INTO openings (submission_id, opened_at) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(
      id,
      new Date().toISOString(),
    ),
    env.DB.prepare(
      `SELECT opened_at, (SELECT COUNT(*) FROM peeks WHERE submission_id = ?1) AS peek_count
         FROM openings WHERE submission_id = ?1`,
    ).bind(id),
    env.DB.prepare(
      `SELECT i.id, ${KIND}, i.width, i.height, v.verdict FROM images i
         LEFT JOIN verdicts v ON v.image_id = i.id WHERE i.submission_id = ? ORDER BY i.sort_order`,
    ).bind(id),
  ])
  const { opened_at, peek_count } = meta!.results[0] as { opened_at: string; peek_count: number }
  return json({
    opened_at,
    peek_count: isOwner ? peek_count : null,
    images: await Promise.all((images!.results as unknown as ImageRow[]).map((row) => toRevealImage(env, row, true))),
  } satisfies OpenedSubmission)
}
