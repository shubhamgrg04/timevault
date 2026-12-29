import type { Env } from '../../server/env'
import { errorResponse, HttpError } from '../../server/http'

export const onRequest: PagesFunction<Env> = async ({ next }) => {
  let res: Response
  try {
    res = await next()
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e)
    res = errorResponse(e instanceof HttpError ? e : new HttpError(500, 'server_error', 'Something went wrong. Try again.'))
  }
  res = new Response(res.body, res)
  res.headers.set('X-Content-Type-Options', 'nosniff')
  res.headers.set('Referrer-Policy', 'no-referrer')
  return res
}
