import type { Env } from '../../../server/env'
import { HttpError, json, readJson } from '../../../server/http'
import { finishLogin } from '../../../server/login'
import { sessionCookie } from '../../../server/session'

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const { id, code } = await readJson(request)
  if (typeof id !== 'string' || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    throw new HttpError(400, 'invalid_input', 'Enter the 6-digit code.')
  }
  const email = await finishLogin(env, id, code)
  return json({ ok: true }, 200, { 'Set-Cookie': await sessionCookie(env, email) })
}
