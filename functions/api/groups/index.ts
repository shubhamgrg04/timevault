import type { Group } from '../../../shared/api'
import { MAX_GROUP_NAME } from '../../../shared/limits'
import type { Env } from '../../../server/env'
import { json, readJson } from '../../../server/http'
import { withFreshSlug } from '../../../server/slug'
import { cleanRevealAt, cleanText } from '../../../server/validate'

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const body = await readJson(request)
  const name = cleanText(body.name, 'Vault name', MAX_GROUP_NAME)
  const reveal_at = cleanRevealAt(body.reveal_at)
  const id = crypto.randomUUID()
  const slug = await withFreshSlug(name, async (candidate) => {
    const { meta } = await env.DB.prepare(
      'INSERT INTO groups (id, slug, name, reveal_at, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(slug) DO NOTHING',
    )
      .bind(id, candidate, name, reveal_at, new Date().toISOString())
      .run()
    return !!meta.changes
  })
  return json({ id, slug, name, reveal_at } satisfies Group, 201)
}
