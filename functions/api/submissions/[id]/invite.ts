import type { Group, InvitedGroup } from '../../../../shared/api'
import { MAX_GROUP_NAME } from '../../../../shared/limits'
import { soloRevealAt } from '../../../../shared/reveal'
import { formatReveal, movedEmail, sendEmail } from '../../../../server/email'
import { baseUrl, type Env } from '../../../../server/env'
import { HttpError, json, readJson } from '../../../../server/http'
import { buildIcs } from '../../../../server/ics'
import { canAccess, requireSession } from '../../../../server/session'
import { withFreshSlug } from '../../../../server/slug'
import { cleanRevealAt, cleanText, cleanTimeZone, localTime } from '../../../../server/validate'

interface Row {
  id: string
  email: string
  created_at: string
  group_id: string | null
  opened: number
}

/** Turns a vault that was only yours into one friends can join, keeping your envelope in it. */
export const onRequestPost: PagesFunction<Env, 'id'> = async ({ env, params, request }) => {
  const session = await requireSession(env, request)
  const id = String(params.id)
  const find = () =>
    env.DB.prepare('SELECT id, email, created_at, group_id, EXISTS (SELECT 1 FROM openings WHERE submission_id = submissions.id) AS opened FROM submissions WHERE id = ?')
      .bind(id)
      .first<Row>()
  const row = await find()
  if (!row || !canAccess(session, row)) throw new HttpError(404, 'not_found', "That envelope isn't in your vaults.")
  // Already done, say in another tab: point at the vault that exists.
  if (row.group_id) return json(await existing(env, row.group_id))
  if (row.opened) throw new HttpError(409, 'already_open', "This one is already open, so friends can't join it.")

  const body = await readJson(request)
  const name = cleanText(body.name, 'Vault name', MAX_GROUP_NAME)
  const reveal_at = cleanRevealAt(body.reveal_at)
  const groupId = crypto.randomUUID()
  let joined: string | null = null

  const slug = await withFreshSlug(name, async (candidate) => {
    // One transaction, so two taps can't leave an empty vault behind.
    const [, moved] = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO groups (id, slug, name, reveal_at, created_at)
         SELECT ?1, ?2, ?3, ?4, ?5
          WHERE EXISTS (SELECT 1 FROM submissions WHERE id = ?6 AND group_id IS NULL)
            AND NOT EXISTS (SELECT 1 FROM openings WHERE submission_id = ?6)
             ON CONFLICT(slug) DO NOTHING`,
      ).bind(groupId, candidate, name, reveal_at, new Date().toISOString(), id),
      env.DB.prepare(
        'UPDATE submissions SET group_id = ?1 WHERE id = ?2 AND group_id IS NULL AND EXISTS (SELECT 1 FROM groups WHERE id = ?1)',
      ).bind(groupId, id),
    ])
    if (moved!.meta.changes) return true
    const now = await find()
    joined = now?.group_id ?? null
    if (!joined && now?.opened) throw new HttpError(409, 'already_open', "This one is already open, so friends can't join it.")
    return !!joined
  })
  if (joined) return json(await existing(env, joined))

  const timeZone = cleanTimeZone(body.timezone, request.cf?.timezone)
  const group: Group = { id: groupId, slug, name, reveal_at }
  // The invite they already have says Dec 31, 8 PM. Only a different time needs a new one.
  const calendar =
    localTime(reveal_at, timeZone) === soloRevealAt(row.created_at)
      ? 'same'
      : (await sendNewDate(env, request, row, group, timeZone))
        ? 'sent'
        : 'failed'
  return json({ ...group, calendar } satisfies InvitedGroup, 201)
}

async function existing(env: Env, groupId: string): Promise<InvitedGroup> {
  const group = await env.DB.prepare('SELECT id, slug, name, reveal_at FROM groups WHERE id = ?').bind(groupId).first<Group>()
  return { ...group!, calendar: 'same' }
}

function sendNewDate(env: Env, request: Request, row: Row, group: Group, timeZone: string) {
  const base = baseUrl(env, request)
  const url = `${base}/g/${group.slug}`
  return sendEmail(env, {
    to: row.email,
    ...movedEmail({ groupName: group.name, revealLabel: formatReveal(group.reveal_at, timeZone).label, vaultUrl: `${base}/vault` }),
    ics: buildIcs({
      uid: `${row.id}@timefold`,
      sequence: 1,
      summary: `Unseal ${group.name} — Timevault`,
      description: `Time to open the envelope: ${url}`,
      url,
      startsAt: group.reveal_at,
    }),
  })
}
