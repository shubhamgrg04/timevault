import { fromBase64Url, sign, toBase64Url, verify } from './crypto'
import type { Env } from './env'
import { HttpError } from './http'

const COOKIE = 'tf_session'
const TTL_SECONDS = 30 * 24 * 60 * 60
const MAX_SCOPE = 20

export interface Session {
  email: string
  exp: number
  /**
   * Set when the session came from sealing rather than from an emailed code. Anyone can
   * type anyone's email into the seal form, so until the inbox is proven the session
   * only reaches the submissions made with it, never the rest of that email's vault.
   */
  scope?: string[]
}

export async function readSession(env: Env, request: Request): Promise<Session | null> {
  const raw = (request.headers.get('Cookie') ?? '')
    .split(/;\s*/)
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1)
  if (!raw) return null
  const [payload, sig] = raw.split('.')
  if (!payload || !sig || !(await verify(env.AUTH_SECRET, 'session', payload, sig))) return null
  const bytes = fromBase64Url(payload)
  if (!bytes) return null
  const session = JSON.parse(new TextDecoder().decode(bytes)) as Session
  return session.exp * 1000 > Date.now() ? session : null
}

export async function requireSession(env: Env, request: Request): Promise<Session> {
  const session = await readSession(env, request)
  if (!session) throw new HttpError(401, 'unauthorized', 'Sign in to open your vaults.')
  return session
}

export const canAccess = (session: Session, submission: { id: string; email: string }) =>
  session.email === submission.email && (!session.scope || session.scope.includes(submission.id))

export async function sessionCookie(env: Env, email: string, scope?: string[]): Promise<string> {
  const session: Session = { email, exp: Math.floor(Date.now() / 1000) + TTL_SECONDS }
  if (scope) session.scope = scope.slice(-MAX_SCOPE)
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(session)))
  const sig = await sign(env.AUTH_SECRET, 'session', payload)
  return `${COOKIE}=${payload}.${sig}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${TTL_SECONDS}`
}

/** Session to grant after sealing `submissionId` with `email`. */
export function cookieAfterSealing(env: Env, current: Session | null, email: string, submissionId: string) {
  if (current?.email === email) {
    return sessionCookie(env, email, current.scope && [...current.scope, submissionId])
  }
  return sessionCookie(env, email, [submissionId])
}

export const clearedCookie = `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
