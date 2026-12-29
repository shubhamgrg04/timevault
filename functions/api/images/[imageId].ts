import { NOTE_MIME } from '../../../shared/limits'
import { verifyImageUrl } from '../../../server/crypto'
import type { Env } from '../../../server/env'
import { HttpError } from '../../../server/http'

export const onRequestGet: PagesFunction<Env, 'imageId'> = async ({ env, params, request }) => {
  const id = String(params.imageId)
  if (!(await verifyImageUrl(env, id, new URL(request.url)))) {
    throw new HttpError(403, 'invalid_signature', 'This view link has expired.')
  }
  const row = await env.DB.prepare('SELECT r2_key, mime_type FROM images WHERE id = ?')
    .bind(id)
    .first<{ r2_key: string; mime_type: string }>()
  const object = row && (await env.BUCKET.get(row.r2_key))
  if (!object) throw new HttpError(404, 'not_found', 'That one is missing.')
  return new Response(object.body, {
    headers: {
      'Content-Type': row.mime_type === NOTE_MIME ? `${NOTE_MIME}; charset=utf-8` : row.mime_type,
      'Content-Length': String(object.size),
      'Cache-Control': 'private, no-store',
    },
  })
}
