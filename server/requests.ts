import { sign, verify } from './crypto'
import type { Env } from './env'
import { HttpError } from './http'
import { canAccess, requireSession, type Session } from './session'

export const RESEND_AFTER_MS = 60 * 1000
/** With five tries each, this caps guessing at 25 of 10,000 codes, and the owner gets an email for every five. */
export const MAX_SENDS = 5

const codeSubject = (envelopeId: string, askerId: string, code: string) => `${envelopeId}.${askerId}.${code}`
export const hashCode = (env: Env, envelopeId: string, askerId: string, code: string) =>
  sign(env.AUTH_SECRET, 'open-code', codeSubject(envelopeId, askerId, code))
export const isCode = (env: Env, envelopeId: string, askerId: string, code: string, hash: string) =>
  verify(env.AUTH_SECRET, 'open-code', codeSubject(envelopeId, askerId, code), hash)

/**
 * For the "say no" link in the email. It can refuse this one request, never approve it,
 * and never signs anyone in. Derived rather than stored, so every email carries the same link.
 */
export const answerKey = (env: Env, requestId: string) => sign(env.AUTH_SECRET, 'open-request', requestId)
export const isAnswerKey = (env: Env, requestId: string, key: unknown) =>
  typeof key === 'string' && !!key ? verify(env.AUTH_SECRET, 'open-request', requestId, key) : Promise.resolve(false)

export interface Target {
  id: string
  email: string
  display_name: string
  group_name: string
  reveal_at: string
  opened_at: string | null
  image_count: number
}

/** Someone else's envelope, and the caller's own one in the same group. */
export async function requireNeighbor(env: Env, request: Request, id: string) {
  const session = await requireSession(env, request)
  const target = await env.DB.prepare(
    `SELECT s.id, s.email, s.display_name, s.group_id, g.name AS group_name, g.reveal_at, o.opened_at,
            (SELECT COUNT(*) FROM images i WHERE i.submission_id = s.id) AS image_count
       FROM submissions s JOIN groups g ON g.id = s.group_id LEFT JOIN openings o ON o.submission_id = s.id
      WHERE s.id = ?`,
  )
    .bind(id)
    .first<Target & { group_id: string }>()
  const asker =
    target &&
    (await env.DB.prepare('SELECT id, email, display_name FROM submissions WHERE group_id = ? AND email = ?')
      .bind(target.group_id, session.email)
      .first<{ id: string; email: string; display_name: string }>())
  // One answer for "missing", "another group" and "you never sealed here".
  if (!target || !asker || asker.id === id || !canAccess(session, asker)) {
    throw new HttpError(404, 'not_found', "That envelope isn't in one of your groups.")
  }
  return { target, asker }
}

/** Whether the owner of `submissionId` has said yes to whoever holds this session. */
export async function isGranted(env: Env, session: Session, submissionId: string): Promise<boolean> {
  const { results } = await env.DB.prepare(
    `SELECT s.id, s.email FROM open_requests r JOIN submissions s ON s.id = r.requester_id
      WHERE r.submission_id = ? AND r.status = 'approved' AND s.email = ?`,
  )
    .bind(submissionId, session.email)
    .all<{ id: string; email: string }>()
  return results.some((row) => canAccess(session, row))
}
