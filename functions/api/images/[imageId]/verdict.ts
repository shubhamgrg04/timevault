import { isVerdict } from '../../../../shared/reveal'
import type { Env } from '../../../../server/env'
import { HttpError, json, readJson } from '../../../../server/http'
import { requireRevealed } from '../../../../server/reveal'

export const onRequestPost: PagesFunction<Env, 'imageId'> = async ({ env, params, request }) => {
  const imageId = String(params.imageId)
  const { verdict } = await readJson(request)
  if (!isVerdict(verdict)) throw new HttpError(400, 'invalid_input', 'Choose how this one turned out.')

  const image = await env.DB.prepare(
    `SELECT i.submission_id, o.opened_at FROM images i
       LEFT JOIN openings o ON o.submission_id = i.submission_id WHERE i.id = ?`,
  )
    .bind(imageId)
    .first<{ submission_id: string; opened_at: string | null }>()
  await requireRevealed(env, request, image?.submission_id ?? '')
  if (!image?.opened_at) throw new HttpError(409, 'still_sealed', 'Break the seal first.')

  await env.DB.prepare(
    `INSERT INTO verdicts (image_id, verdict, decided_at) VALUES (?, ?, ?)
       ON CONFLICT(image_id) DO UPDATE SET verdict = excluded.verdict, decided_at = excluded.decided_at`,
  )
    .bind(imageId, verdict, new Date().toISOString())
    .run()
  return json({ verdict })
}
