import type { ApiError } from '../shared/api'

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  const res = new Response(JSON.stringify(data), { status, headers })
  res.headers.set('Content-Type', 'application/json; charset=utf-8')
  if (!res.headers.has('Cache-Control')) res.headers.set('Cache-Control', 'no-store')
  return res
}

export const errorResponse = (e: HttpError) =>
  json({ error: e.code, message: e.message } satisfies ApiError, e.status)

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'bad_request', 'Expected a JSON body.')
  }
  return body as Record<string, unknown>
}
