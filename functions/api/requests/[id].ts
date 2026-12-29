import type { OpenRequest } from '../../../shared/api'
import type { Env } from '../../../server/env'
import { HttpError, json, readJson } from '../../../server/http'
import { isAnswerKey } from '../../../server/requests'

async function load(env: Env, id: string, key: unknown): Promise<OpenRequest> {
  const row =
    (await isAnswerKey(env, id, key)) &&
    (await env.DB.prepare(
      `SELECT r.status, a.display_name AS asker, s.id AS envelope_id, s.look, g.name AS group_name, g.slug AS group_slug,
              o.opened_at, (SELECT COUNT(*) FROM images i WHERE i.submission_id = s.id) AS image_count
         FROM open_requests r
         JOIN submissions a ON a.id = r.requester_id
         JOIN submissions s ON s.id = r.submission_id
         JOIN groups g ON g.id = s.group_id
         LEFT JOIN openings o ON o.submission_id = s.id
        WHERE r.id = ?`,
    )
      .bind(id)
      .first<OpenRequest>())
  if (!row) throw new HttpError(404, 'not_found', "This link doesn't work. Try the one in your latest email.")
  return row
}

export const onRequestGet: PagesFunction<Env, 'id'> = async ({ env, params, request }) =>
  json(await load(env, String(params.id), new URL(request.url).searchParams.get('k')))

/** Say no (or take back a yes), or lift an earlier no. Saying yes takes the code, never this link. */
export const onRequestPost: PagesFunction<Env, 'id'> = async ({ env, params, request }) => {
  const id = String(params.id)
  const { key, decline } = await readJson(request)
  if (typeof decline !== 'boolean') throw new HttpError(400, 'invalid_input', 'Choose an answer.')
  const row = await load(env, id, key)
  if (decline) {
    await env.DB.prepare("UPDATE open_requests SET status = 'declined', answered_at = ?, code_hash = NULL WHERE id = ?")
      .bind(new Date().toISOString(), id)
      .run()
  } else if (row.status === 'declined') {
    // Back to never having asked.
    await env.DB.prepare(
      "UPDATE open_requests SET status = 'pending', answered_at = NULL, sent_at = NULL, sends = 0 WHERE id = ? AND status = 'declined'",
    )
      .bind(id)
      .run()
  }
  return json(await load(env, id, key))
}
