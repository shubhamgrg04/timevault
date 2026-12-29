import { loginEmail, sendEmail } from '../../../server/email'
import type { Env } from '../../../server/env'
import { json, readJson } from '../../../server/http'
import { startLogin } from '../../../server/login'
import { cleanEmail } from '../../../server/validate'
import type { LoginStart } from '../../../shared/api'

/** Emails a sign-in code. Never says whether the email has any vaults. */
export const onRequestPost: PagesFunction<Env> = async ({ env, request, waitUntil }) => {
  const email = cleanEmail((await readJson(request)).email)
  const { id, code } = await startLogin(env, email)
  // After the response, so its timing gives nothing away either.
  if (code) waitUntil(sendEmail(env, { to: email, ...loginEmail(code) }))
  return json({ id } satisfies LoginStart)
}
