import { deadCode, MAX_TRIES, wrongCode } from '../../../../server/codes'
import type { Env } from '../../../../server/env'
import { HttpError, json, readJson } from '../../../../server/http'
import { isCode, requireNeighbor } from '../../../../server/requests'

/** Trade the emailed code for permission to open that one envelope. */
export const onRequestPost: PagesFunction<Env, 'id'> = async ({ env, params, request }) => {
  const { target, asker } = await requireNeighbor(env, request, String(params.id))
  const { code } = await readJson(request)
  if (typeof code !== 'string' || !/^\d{4}$/.test(code)) throw new HttpError(400, 'invalid_input', 'Enter the 4-digit code.')

  // Spend the try before looking, so guesses sent all at once still count one by one.
  const now = new Date().toISOString()
  const row = await env.DB.prepare(
    `UPDATE open_requests SET tries = tries + 1
      WHERE submission_id = ? AND requester_id = ? AND status = 'pending' AND code_hash IS NOT NULL
        AND code_expires_at > ? AND tries < ?
      RETURNING id, code_hash, tries`,
  )
    .bind(target.id, asker.id, now, MAX_TRIES)
    .first<{ id: string; code_hash: string; tries: number }>()
  if (!row) throw deadCode()

  if (!(await isCode(env, target.id, asker.id, code, row.code_hash))) {
    throw wrongCode(row.tries)
  }
  // The owner may have said no, or a newer code gone out, in the meantime.
  const approved = await env.DB.prepare(
    `UPDATE open_requests SET status = 'approved', answered_at = ?, code_hash = NULL
      WHERE id = ? AND status = 'pending' AND code_hash = ? RETURNING id`,
  )
    .bind(now, row.id, row.code_hash)
    .first()
  if (!approved) throw deadCode()
  return json({ status: 'approved' })
}
