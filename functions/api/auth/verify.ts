import { isSlug } from '../../../server/slug'
import type { Env } from '../../../server/env'
import { sessionCookie } from '../../../server/session'
import { findTokenEmail } from '../../../server/tokens'

export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
  const { searchParams } = new URL(request.url)
  const token = searchParams.get('token') ?? ''
  // Only ever a slug, never a URL, so this cannot be used to redirect off-site.
  const slug = searchParams.get('g')
  const email = token ? await findTokenEmail(env, token) : null
  const headers = new Headers({ 'Cache-Control': 'no-store', Location: destination(email, slug) })
  if (email) headers.set('Set-Cookie', await sessionCookie(env, email))
  return new Response(null, { status: 302, headers })
}

function destination(email: string | null, slug: string | null) {
  if (!email) return '/vault?link=expired'
  return isSlug(slug) ? `/g/${slug}` : '/vault'
}
