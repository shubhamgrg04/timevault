import type { Kind, RevealImage } from '../shared/api'
import { hasArrived, soloRevealAt, type Verdict } from '../shared/reveal'
import { signedImageUrl } from './crypto'
import type { Env } from './env'
import { HttpError } from './http'
import { isGranted } from './requests'
import { canAccess, requireSession } from './session'

/** SQL for whether an `images i` row is a photo or typed words. */
export const KIND = "CASE i.mime_type WHEN 'text/plain' THEN 'text' ELSE 'photo' END AS kind"

export interface ImageRow {
  id: string
  kind: Kind
  width: number | null
  height: number | null
  verdict: Verdict | null
}

export async function toRevealImage(env: Env, row: ImageRow, visible: boolean): Promise<RevealImage> {
  const { id, kind, width, height, verdict } = row
  return { id, kind, width, height, verdict, view_url: visible ? await signedImageUrl(env, id) : null }
}

/**
 * Lets through the submission's owner, and anyone in the group they've said yes to,
 * once the reveal date has come.
 */
export async function requireRevealed(env: Env, request: Request, submissionId: string) {
  const session = await requireSession(env, request)
  const row = await env.DB.prepare(
    `SELECT s.id, s.email, s.created_at, g.reveal_at
       FROM submissions s LEFT JOIN groups g ON g.id = s.group_id WHERE s.id = ?`,
  )
    .bind(submissionId)
    .first<{ id: string; email: string; created_at: string; reveal_at: string | null }>()
  const isOwner = !!row && canAccess(session, row)
  if (!row || (!isOwner && !(await isGranted(env, session, row.id)))) throw new HttpError(404, 'not_found', "That envelope isn't in your vaults.")
  if (!hasArrived(row.reveal_at ?? soloRevealAt(row.created_at))) {
    throw new HttpError(403, 'too_early', "It isn't time to open this yet.")
  }
  return { isOwner }
}
