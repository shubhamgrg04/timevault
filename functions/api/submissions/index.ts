import type { Group, SealedSubmission } from '../../../shared/api'
import { MAX_DISPLAY_NAME, MAX_FILE_BYTES, MAX_IMAGES, MAX_NOTE, MAX_TOTAL_BYTES, NOTE_MIME } from '../../../shared/limits'
import { formatLook, parseLook } from '../../../shared/look'
import { soloRevealAt } from '../../../shared/reveal'
import { sign } from '../../../server/crypto'
import { formatReveal, sealedEmail, sendEmail } from '../../../server/email'
import { baseUrl, type Env } from '../../../server/env'
import { HttpError, json } from '../../../server/http'
import { buildIcs } from '../../../server/ics'
import { cookieAfterSealing, readSession } from '../../../server/session'
import { cleanBlur, cleanEmail, cleanText, cleanTimeZone, parseDimensions, sniffMime } from '../../../server/validate'

const MAX_SEALS_PER_HOUR = 10
const MAX_BODY_BYTES = MAX_TOTAL_BYTES + 2 * 1024 * 1024

const alreadySealed = () =>
  new HttpError(409, 'already_sealed', 'This email has already sealed an envelope in this vault.')

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) {
    throw new HttpError(413, 'too_large', 'Those photos are too large together. Take a few out.')
  }
  const form = await request.formData().catch(() => {
    throw new HttpError(400, 'bad_request', 'Expected a form upload.')
  })

  const displayName = cleanText(form.get('display_name'), 'Name', MAX_DISPLAY_NAME)
  const email = cleanEmail(form.get('email'))
  const look = parseLook(form.get('look'))
  const images = await readImages(form)
  const createdAt = new Date().toISOString()

  const slug = form.get('group_slug')
  const group = slug ? await findOpenGroup(env, String(slug)) : null
  if (group) {
    const existing = await env.DB.prepare('SELECT 1 FROM submissions WHERE group_id = ? AND email = ?')
      .bind(group.id, email)
      .first()
    if (existing) throw alreadySealed()
  }
  if (!(await logSeal(env, email))) {
    throw new HttpError(429, 'rate_limited', 'Too many vaults for this email just now. Try again in an hour.')
  }

  const submissionId = crypto.randomUUID()
  const revealAt = group?.reveal_at ?? soloRevealAt(createdAt)
  const rows = images.map((image, i) => {
    const id = crypto.randomUUID()
    // Fixed .webp suffix keeps keys derivable from ids; images.mime_type holds the real type.
    return { ...image, id, key: `submissions/${submissionId}/${id}.webp`, order: i }
  })
  const keys = rows.map((r) => r.key)

  try {
    await Promise.all(
      rows.map((r) => env.BUCKET.put(r.key, r.file, { httpMetadata: { contentType: r.mime } })),
    )
    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO submissions (id, group_id, email, display_name, created_at, look) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(submissionId, group?.id ?? null, email, displayName, createdAt, look && formatLook(look)),
      ...rows.map((r) =>
        env.DB.prepare(
          `INSERT INTO images (id, submission_id, r2_key, mime_type, width, height, blur_data_url, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(r.id, submissionId, r.key, r.mime, r.width, r.height, r.blur, r.order, createdAt),
      ),
    ])
  } catch (e) {
    await env.BUCKET.delete(keys).catch((err) => console.error('Orphaned R2 objects', keys, err))
    // Two seals racing past the check above meet the unique index here.
    if (group && /UNIQUE constraint failed: submissions/.test(String(e))) throw alreadySealed()
    // Everyone left while this was uploading, and the vault went with them.
    if (group && /FOREIGN KEY constraint failed/.test(String(e))) throw new HttpError(404, 'not_found', 'This vault is gone. Everyone has left it.')
    throw e
  }

  const base = baseUrl(env, request)
  const timeZone = cleanTimeZone(form.get('timezone'), request.cf?.timezone)
  const reveal = formatReveal(revealAt, group ? timeZone : 'UTC')
  const vaultUrl = `${base}/vault`
  const pageUrl = group ? `${base}/g/${group.slug}` : vaultUrl
  const emailSent = await sendEmail(env, {
    to: email,
    ...sealedEmail({
      groupName: group?.name ?? null,
      imageCount: rows.length,
      revealLabel: reveal.label,
      revealYear: reveal.year,
      vaultUrl,
    }),
    ics: buildIcs({
      // From before the rename. Changing it would orphan invites already in people's calendars.
      uid: `${submissionId}@timefold`,
      summary: group ? `Unseal ${group.name} — Timevault` : 'Unseal Your Vault',
      description: `Time to open the envelope: ${pageUrl}`,
      url: pageUrl,
      startsAt: revealAt,
    }),
  })

  return json(
    {
      id: submissionId,
      group_slug: group?.slug ?? null,
      reveal_at: revealAt,
      image_count: rows.length,
      email_sent: emailSent,
    } satisfies SealedSubmission,
    201,
    { 'Set-Cookie': await cookieAfterSealing(env, await readSession(env, request), email, submissionId) },
  )
}

/**
 * Sealing emails whoever was typed in, so it can't be used to flood them. Counting and
 * recording in one statement means sealing many at once can't slip past either.
 */
async function logSeal(env: Env, email: string): Promise<boolean> {
  const now = Date.now()
  const hourAgo = new Date(now - 60 * 60 * 1000).toISOString()
  const [, logged] = await env.DB.batch([
    env.DB.prepare('DELETE FROM seal_log WHERE sealed_at < ?').bind(hourAgo),
    env.DB.prepare('INSERT INTO seal_log (who, sealed_at) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM seal_log WHERE who = ?1) < ?3').bind(
      await sign(env.AUTH_SECRET, 'seal-log', email),
      new Date(now).toISOString(),
      MAX_SEALS_PER_HOUR,
    ),
  ])
  return !!logged!.meta.changes
}

async function readImages(form: FormData) {
  const files = form.getAll('images[]')
  const blurs = form.getAll('blur_data_urls[]')
  const dimensions = form.getAll('dimensions[]')
  if (files.length < 1 || files.length > MAX_IMAGES) {
    throw new HttpError(400, 'invalid_input', `Add between 1 and ${MAX_IMAGES} manifestations.`)
  }
  return Promise.all(
    files.map(async (file, i) => {
      if (typeof file === 'string') throw new HttpError(400, 'invalid_input', 'Photos must be image files.')
      if (file.size > MAX_FILE_BYTES) throw new HttpError(413, 'too_large', 'Each photo must be 10 MB or smaller.')
      const [width, height] = parseDimensions(dimensions[i])
      const blur = cleanBlur(blurs[i])
      // Typed ones arrive as small text files among the photos, which keeps everything in order.
      if (file.type.split(';')[0] === NOTE_MIME) {
        const text = cleanText(file.size > MAX_NOTE * 8 ? 'x'.repeat(MAX_NOTE + 1) : await file.text(), 'Each manifestation', MAX_NOTE)
        return { file: new TextEncoder().encode(text), mime: NOTE_MIME, width, height, blur }
      }
      // Only the first bytes: reading whole files here would hold every picture in memory twice.
      const mime = sniffMime(new Uint8Array(await file.slice(0, 16).arrayBuffer()))
      if (!mime) throw new HttpError(415, 'unsupported_type', 'Photos must be PNG, JPEG or WebP.')
      return { file, mime, width, height, blur }
    }),
  )
}

async function findOpenGroup(env: Env, slug: string): Promise<Group> {
  const group = await env.DB.prepare('SELECT id, slug, name, reveal_at FROM groups WHERE slug = ?')
    .bind(slug)
    .first<Group>()
  if (!group) throw new HttpError(404, 'not_found', 'No vault lives at this link.')
  if (new Date(group.reveal_at).getTime() <= Date.now()) {
    throw new HttpError(410, 'already_revealed', 'This vault has already reached its reveal date.')
  }
  return group
}
