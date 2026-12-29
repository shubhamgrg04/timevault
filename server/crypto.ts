import type { Env } from './env'

const encoder = new TextEncoder()

export function toBase64Url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const bin = atob(value.replace(/-/g, '+').replace(/_/g, '/'))
    return Uint8Array.from(bin, (c) => c.charCodeAt(0))
  } catch {
    return null
  }
}

/** Standard base64 of a UTF-8 string, chunk-free and safe for non-Latin text. */
export function utf8ToBase64(text: string): string {
  let s = ''
  for (const b of encoder.encode(text)) s += String.fromCharCode(b)
  return btoa(s)
}

/** Reused across requests: a full reveal signs hundreds of image URLs every few seconds. */
let cached: { secret: string; key: CryptoKey } | null = null

async function hmacKey(secret: string | undefined): Promise<CryptoKey> {
  // Fail closed: an empty key would make every signature forgeable.
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET must be set to at least 32 characters')
  if (cached?.secret === secret) return cached.key
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])
  cached = { secret, key }
  return key
}

/** `purpose` separates domains so a cookie signature can never pass as an image signature. */
export async function sign(secret: string | undefined, purpose: string, value: string): Promise<string> {
  const key = await hmacKey(secret)
  return toBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${purpose}\n${value}`))))
}

export async function verify(
  secret: string | undefined,
  purpose: string,
  value: string,
  signature: string,
): Promise<boolean> {
  const key = await hmacKey(secret)
  const sig = fromBase64Url(signature)
  return !!sig && crypto.subtle.verify('HMAC', key, sig, encoder.encode(`${purpose}\n${value}`))
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
}

export const randomToken = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)))

export const IMAGE_URL_TTL_SECONDS = 5 * 60

export async function signedImageUrl(env: Env, imageId: string, now = Date.now()): Promise<string> {
  const exp = Math.floor(now / 1000) + IMAGE_URL_TTL_SECONDS
  const sig = await sign(env.AUTH_SECRET, 'image', `${imageId}.${exp}`)
  return `/api/images/${imageId}?exp=${exp}&sig=${sig}`
}

export async function verifyImageUrl(env: Env, imageId: string, url: URL, now = Date.now()): Promise<boolean> {
  const exp = url.searchParams.get('exp') ?? ''
  const sig = url.searchParams.get('sig') ?? ''
  if (!/^\d{1,12}$/.test(exp) || Number(exp) * 1000 < now) return false
  return verify(env.AUTH_SECRET, 'image', `${imageId}.${exp}`, sig)
}
