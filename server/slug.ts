import { HttpError } from './http'

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

export function makeSlug(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '')
  const suffix = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ALPHABET[b % ALPHABET.length]).join('')
  return `${base || 'vault'}-${suffix}`
}

export const isSlug = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9-]{1,60}$/.test(value)

/** Runs `insert` with new slugs until one is free. It resolves to false when the slug was taken. */
export async function withFreshSlug(name: string, insert: (slug: string) => Promise<boolean>): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = makeSlug(name)
    if (await insert(slug)) return slug
  }
  throw new HttpError(503, 'slug_collision', 'Could not create a link for that name. Try again.')
}
