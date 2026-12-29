import type { RequestStatus } from '../../../../shared/api'
import { hasArrived } from '../../../../shared/reveal'
import { CODE_MINUTES, makeCode } from '../../../../server/codes'
import { askEmail, sendEmail } from '../../../../server/email'
import { baseUrl, type Env } from '../../../../server/env'
import { HttpError, json } from '../../../../server/http'
import { answerKey, hashCode, MAX_SENDS, requireNeighbor, RESEND_AFTER_MS } from '../../../../server/requests'

/** Email an envelope's owner a code that lets the caller open it. Asking again replaces the code. */
export const onRequestPost: PagesFunction<Env, 'id'> = async ({ env, params, request }) => {
  const { target, asker } = await requireNeighbor(env, request, String(params.id))
  if (!hasArrived(target.reveal_at)) throw new HttpError(403, 'too_early', "It isn't time to open this yet.")
  if (target.opened_at) throw new HttpError(409, 'already_open', `${target.display_name} has already opened up.`)

  const code = makeCode(4)
  const now = Date.now()
  const iso = (ms: number) => new Date(ms).toISOString()
  // Claiming the send in one statement means a double tap can't send two emails.
  const claimed = await env.DB.prepare(
    `INSERT INTO open_requests (id, submission_id, requester_id, sent_at, code_hash, code_expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT (submission_id, requester_id) DO UPDATE SET sends = sends + 1, sent_at = excluded.sent_at,
         code_hash = excluded.code_hash, code_expires_at = excluded.code_expires_at, tries = 0
         WHERE status = 'pending' AND sends < ?7 AND (sent_at IS NULL OR sent_at < ?8)
       RETURNING id`,
  )
    .bind(
      crypto.randomUUID(),
      target.id,
      asker.id,
      iso(now),
      await hashCode(env, target.id, asker.id, code),
      iso(now + CODE_MINUTES * 60_000),
      MAX_SENDS,
      iso(now - RESEND_AFTER_MS),
    )
    .first<{ id: string }>()

  if (!claimed) {
    const existing = await env.DB.prepare('SELECT status, sends FROM open_requests WHERE submission_id = ? AND requester_id = ?')
      .bind(target.id, asker.id)
      .first<{ status: RequestStatus; sends: number }>()
    if (existing?.status === 'approved') return json({ status: 'approved' })
    if (existing?.status === 'declined') throw new HttpError(409, 'declined', `${target.display_name} said no.`)
    throw new HttpError(
      429,
      'already_asked',
      existing && existing.sends >= MAX_SENDS
        ? `That was the last of ${MAX_SENDS} codes. ${target.display_name} can still open it from their own vault.`
        : 'We just sent a code. Give it a minute before asking for another.',
    )
  }

  const sent = await sendEmail(env, {
    to: target.email,
    ...askEmail({
      asker: asker.display_name,
      groupName: target.group_name,
      imageCount: target.image_count,
      code,
      minutes: CODE_MINUTES,
      declineUrl: `${baseUrl(env, request)}/answer?r=${claimed.id}&k=${await answerKey(env, claimed.id)}`,
    }),
  })
  if (!sent) {
    await env.DB.prepare('UPDATE open_requests SET sends = sends - 1, sent_at = NULL WHERE id = ?').bind(claimed.id).run()
    throw new HttpError(502, 'email_failed', `The email to ${target.display_name} didn't go out. Try again.`)
  }
  return json({ status: 'pending' })
}
